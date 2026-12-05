import rateLimit from 'express-rate-limit';
import { config } from '../config/index.js';

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: 10, 
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => config.nodeEnv === 'test',
  message: {
    error: 'Слишком много попыток входа. Попробуйте снова через 15 минут.',
  },
});
