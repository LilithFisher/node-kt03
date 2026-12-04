export const errorHandler = (err, req, res, next) => {
  console.error(err);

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

  res.status(err.status || 500).json({
    error: err.message || 'Внутренняя ошибка сервера',
  });
};
