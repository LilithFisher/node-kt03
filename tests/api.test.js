import request from 'supertest';
import app from '../src/app.js';
import { prisma } from '../src/config/index.js';

describe('Интеграционные тесты Auth, RBAC и Security', () => {
  let user1Token;
  let user2Token;
  let user1PostId;

  // Очищаем таблицы перед запуском тестов
  beforeAll(async () => {
    await prisma.post.deleteMany();
    await prisma.tag.deleteMany();
    await prisma.user.deleteMany();
  });

  // Закрываем соединение с БД после всех тестов
  afterAll(async () => {
    await prisma.$disconnect();
  });

  // 1 Регистрация: успех
  test('1. POST /auth/register — успешная регистрация пользователя (201)', async () => {
    const res = await request(app).post('/auth/register').send({
      email: 'alice@example.com',
      name: 'Alice',
      password: 'password123',
    });

    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.email).toBe('alice@example.com');
    expect(res.body).not.toHaveProperty('password');
  });

  // 2 Регистрация: дублирующийся email
  test('2. POST /auth/register — ошибка при дублирующемся email (409)', async () => {
    const res = await request(app).post('/auth/register').send({
      email: 'alice@example.com',
      name: 'Alice Duplicate',
      password: 'password123',
    });

    expect(res.statusCode).toBe(409);
  });

  // 3 Логин: успех
  test('3. POST /auth/login — успешный вход и получение токенов (200)', async () => {
    const res = await request(app).post('/auth/login').send({
      email: 'alice@example.com',
      password: 'password123',
    });

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('accessToken');
    expect(res.headers['set-cookie']).toBeDefined();

    user1Token = res.body.accessToken;
  });

  // 4 Логин: неверный пароль
  test('4. POST /auth/login — ошибка при неверном пароле (401)', async () => {
    const res = await request(app).post('/auth/login').send({
      email: 'alice@example.com',
      password: 'wrongpassword',
    });

    expect(res.statusCode).toBe(401);
  });

  // 5 Защищённый маршрут: с токеном
  test('5. GET /auth/me — доступ разрешён с валидным токеном (200)', async () => {
    const res = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${user1Token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.email).toBe('alice@example.com');
  });

  // 6 Защищённый маршрут: без токена
  test('6. GET /auth/me — отказ в доступе без токена (401)', async () => {
    const res = await request(app).get('/auth/me');

    expect(res.statusCode).toBe(401);
  });

  // 7 RBAC: USER не имеет доступа к GET /api/users
  test('7. GET /api/users — обычный USER получает 403', async () => {
    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${user1Token}`);

    expect(res.statusCode).toBe(403);
  });

  // 8 RBAC ownership: другой пользователь получает 403 при удалении чужого поста
  test('8. DELETE /api/posts/:id — чужой пользователь получает 403', async () => {
    // Создаём пост от имени первого пользователя
    const postRes = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        title: 'Пост Алисы',
        content: 'Секретный текст',
      });

    expect(postRes.statusCode).toBe(201);
    user1PostId = postRes.body.id;

    // Регистрируем и логиним второго пользователя
    await request(app).post('/auth/register').send({
      email: 'bob@example.com',
      name: 'Bob',
      password: 'password123',
    });

    const loginRes = await request(app).post('/auth/login').send({
      email: 'bob@example.com',
      password: 'password123',
    });
    user2Token = loginRes.body.accessToken;

    // Боб пытается удалить пост Алисы
    const deleteRes = await request(app)
      .delete(`/api/posts/${user1PostId}`)
      .set('Authorization', `Bearer ${user2Token}`);

    expect(deleteRes.statusCode).toBe(403);
  });

  // 9 RBAC ownership: владелец успешно удаляет свой пост
  test('9. DELETE /api/posts/:id — владелец удаляет свой пост (204)', async () => {
    const deleteRes = await request(app)
      .delete(`/api/posts/${user1PostId}`)
      .set('Authorization', `Bearer ${user1Token}`);

    expect(deleteRes.statusCode).toBe(204);
  });
});
