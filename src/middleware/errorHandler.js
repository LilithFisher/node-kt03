import { config } from '../config/index.js';

export const errorHandler = (err, req, res, next) => {
  if (config.nodeEnv !== 'test') {
    console.error(err);
  }

  // Ошибка превышения размера тела запроса (10kb)
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Размер тела запроса превышает 10kb' });
  }

  // Ошибки Prisma
  if (err.code === 'P2025') {
    return res.status(404).json({ error: 'Запись не найдена' });
  }

  if (err.code === 'P2002') {
    return res.status(409).json({
      error: 'Нарушение уникальности данных',
      fields: err.meta?.target,
    });
  }

  if (err.code === 'P2003') {
    return res.status(400).json({
      error: 'Связанная запись не найдена (проверьте корректность ID)',
    });
  }

  const response = {
    error: err.message || 'Внутренняя ошибка сервера',
  };

  if (config.nodeEnv !== 'production') {
    response.stack = err.stack;
  }

  res.status(err.status || 500).json(response);
};
