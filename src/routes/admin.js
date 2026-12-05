import { Router } from 'express';
import Joi from 'joi';
import { prisma } from '../config/index.js';
import { validate } from '../middleware/validate.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/rbac.js';

const router = Router();

const roleSchema = Joi.object({
  role: Joi.string().valid('USER', 'MODERATOR', 'ADMIN').required(),
});

// PATCH /admin/users/:id/role — Смена роли (только ADMIN)
router.patch(
  '/users/:id/role',
  authenticate,
  authorizeRoles('ADMIN'),
  validate(roleSchema),
  async (req, res, next) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: 'Некорректный ID пользователя' });
      }

      const user = await prisma.user.update({
        where: { id },
        data: { role: req.body.role },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
        },
      });

      res.json(user);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
