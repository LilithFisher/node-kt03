import { Router } from 'express';
import Joi from 'joi';
import { prisma } from '../config/index.js';
import { validate } from '../middleware/validate.js';

const router = Router();

const createPostSchema = Joi.object({
  title: Joi.string().min(1).required(),
  content: Joi.string().allow('', null).optional(),
  published: Joi.boolean().optional(),
  authorId: Joi.number().integer().required(),
  tags: Joi.array().items(Joi.string().min(1)).optional(),
});

const updatePostSchema = Joi.object({
  title: Joi.string().min(1).optional(),
  content: Joi.string().allow('', null).optional(),
  published: Joi.boolean().optional(),
  authorId: Joi.number().integer().optional(),
  tags: Joi.array().items(Joi.string().min(1)).optional(),
}).min(1);

// GET /api/posts — Список с фильтрацией (search, published, authorId) и пагинацией
router.get('/', async (req, res, next) => {
  try {
    const { search, published, authorId } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 10);
    const skip = (page - 1) * limit;

    // Формируем динамический объект фильтрации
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
          author: true,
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

// GET /api/posts/:id — Пост с автором и тегами
router.get('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'Некорректный ID поста' });
    }

    const post = await prisma.post.findUnique({
      where: { id },
      include: {
        author: true,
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

// POST /api/posts — Создать пост с тегами через connectOrCreate
router.post('/', validate(createPostSchema), async (req, res, next) => {
  try {
    const { title, content, published, authorId, tags } = req.body;

    // Убираем дубликаты тегов, если пользователь передал одинаковые строки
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
        author: true,
        tags: true,
      },
    });

    res.status(201).json(post);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/posts/:id — Обновить пост
router.patch('/:id', validate(updatePostSchema), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'Некорректный ID поста' });
    }

    const { title, content, published, authorId, tags } = req.body;
    const uniqueTags = tags ? [...new Set(tags.map((t) => t.trim()))] : undefined;

    const post = await prisma.post.update({
      where: { id },
      data: {
        ...(title !== undefined && { title }),
        ...(content !== undefined && { content }),
        ...(published !== undefined && { published }),
        ...(authorId !== undefined && { authorId }),
        ...(uniqueTags !== undefined && {
          tags: {
            set: [], // отвязываем старые теги перед привязкой нового списка
            connectOrCreate: uniqueTags.map((tagName) => ({
              where: { name: tagName },
              create: { name: tagName },
            })),
          },
        }),
      },
      include: {
        author: true,
        tags: true,
      },
    });

    res.json(post);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/posts/:id — Удалить пост
router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'Некорректный ID поста' });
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
