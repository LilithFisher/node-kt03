import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import usersRouter from './routes/users.js';
import postsRouter from './routes/posts.js';
import { errorHandler } from './middleware/errorHandler.js';
import authRouter from './routes/auth.js';
import adminRouter from './routes/admin.js';

const app = express();

app.use(helmet());

// Ограничение размера тела запроса до 10kb
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

app.use('/api/users', usersRouter);
app.use('/api/posts', postsRouter);
app.use('/auth', authRouter);
app.use('/admin', adminRouter);

// Обработка 404
app.use((req, res) => {
  res.status(404).json({ error: 'Маршрут не найден' });
});

app.use(errorHandler);

export default app;
 
