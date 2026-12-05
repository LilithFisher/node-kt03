import { Router } from 'express';
import Joi from 'joi';
import { prisma } from '../config/index.js';
import { validate } from '../middleware/validate.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

const createPostSchema = Joi.object({
  title: Joi.string().min(1).required(),
  content: Joi.string().allow('', null).optional(),
  published: Joi.boolean().optional(),
  authorId: Joi.number().integer().optional(),
  tags: Joi.array().items(Joi.string().min(1)).optional(),
});

const updatePostSchema = Joi.object({
  title: Joi.string().min(1).optional(),
  content: Joi.string().allow('', null).optional(),
  published: Joi.boolean().optional(),
  tags: Joi.array().items(Joi.string().min(1)).optional(),
}).min(1);

// 1 GET /api/posts — Список с фильтрацией и пагинацией (доступно всем)
router.get('/', async (req, res, next) => {
  try {
    const { search, published, authorId } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 10);
    const skip = (page - 1) * limit;

    const where = {};

    if (search) {
      where.title = {
        contains: String(search),
      };
    }

    if (published !== undefined) {
      if (published === 'true') where.published = true;
      else if (published === 'false') where.published = false;
    }

    if (authorId !== undefined) {
      const parsedAuthorId = parseInt(authorId, 10);
      if (!isNaN(parsedAuthorId)) {
        where.authorId = parsedAuthorId;
      }
    }

    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          author: { select: { id: true, email: true, name: true, role: true } },
          tags: true,
        },
      }),
      prisma.post.count({ where }),
    ]);

    res.json({
      data: posts,
      meta: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    next(err);
  }
});

// 2 GET /api/posts/:id — Пост с автором и тегами
router.get('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'Некорректный ID поста' });
    }

    const post = await prisma.post.findUnique({
      where: { id },
      include: {
        author: { select: { id: true, email: true, name: true, role: true } },
        tags: true,
      },
    });

    if (!post) {
      return res.status(404).json({ error: 'Пост не найден' });
    }

    res.json(post);
  } catch (err) {
    next(err);
  }
});

// 3POST /api/posts — Создать пост (USER, MODERATOR, ADMIN)
router.post('/', authenticate, validate(createPostSchema), async (req, res, next) => {
  try {
    const { title, content, published, tags } = req.body;
    // Берём authorId из авторизованного пользователя (или из body, если передан)
    const authorId = req.body.authorId || req.user.id;
    const uniqueTags = tags ? [...new Set(tags.map((t) => t.trim()))] : [];

    const post = await prisma.post.create({
      data: {
        title,
        content,
        published,
        authorId,
        ...(uniqueTags.length > 0 && {
          tags: {
            connectOrCreate: uniqueTags.map((tagName) => ({
              where: { name: tagName },
              create: { name: tagName },
            })),
          },
        }),
      },
      include: {
        author: { select: { id: true, email: true, name: true, role: true } },
        tags: true,
      },
    });

    res.status(201).json(post);
  } catch (err) {
    next(err);
  }
});

// 4 PATCH /api/posts/:id — Обновить пост (USER — только свой; MODERATOR/ADMIN — любой)
router.patch('/:id', authenticate, validate(updatePostSchema), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'Некорректный ID поста' });
    }

    const existingPost = await prisma.post.findUnique({ where: { id } });
    if (!existingPost) {
      return res.status(404).json({ error: 'Пост не найден' });
    }

    // Проверка ownership
    const isPrivileged = req.user.role === 'MODERATOR' || req.user.role === 'ADMIN';
    if (!isPrivileged && existingPost.authorId !== req.user.id) {
      return res.status(403).json({ error: 'Вы можете редактировать только свои посты' });
    }

    const { title, content, published, tags } = req.body;
    const uniqueTags = tags ? [...new Set(tags.map((t) => t.trim()))] : undefined;

    const post = await prisma.post.update({
      where: { id },
      data: {
        ...(title !== undefined && { title }),
        ...(content !== undefined && { content }),
        ...(published !== undefined && { published }),
        ...(uniqueTags !== undefined && {
          tags: {
            set: [],
            connectOrCreate: uniqueTags.map((tagName) => ({
              where: { name: tagName },
              create: { name: tagName },
            })),
          },
        }),
      },
      include: {
        author: { select: { id: true, email: true, name: true, role: true } },
        tags: true,
      },
    });

    res.json(post);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/posts/:id — Удалить пост (USER — только свой; MODERATOR/ADMIN — любой)
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'Некорректный ID поста' });
    }

    const existingPost = await prisma.post.findUnique({ where: { id } });
    if (!existingPost) {
      return res.status(404).json({ error: 'Пост не найден' });
    }

    // Проверка ownership
    const isPrivileged = req.user.role === 'MODERATOR' || req.user.role === 'ADMIN';
    if (!isPrivileged && existingPost.authorId !== req.user.id) {
      return res.status(403).json({ error: 'Вы можете удалять только свои посты' });
    }

    await prisma.post.delete({
      where: { id },
    });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
