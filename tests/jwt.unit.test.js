import {
  generateTokens,
  verifyAccessToken,
  verifyRefreshToken,
} from '../src/utils/jwt.js';

describe('Unit-тесты для JWT-утилиты', () => {
  const samplePayload = { id: 1, email: 'test@example.com', role: 'USER' };

  test('generateTokens создаёт пару accessToken и refreshToken', () => {
    const tokens = generateTokens(samplePayload);

    expect(tokens).toHaveProperty('accessToken');
    expect(tokens).toHaveProperty('refreshToken');
    expect(typeof tokens.accessToken).toBe('string');
    expect(typeof tokens.refreshToken).toBe('string');
  });

  test('verifyAccessToken корректно декодирует валидный accessToken', () => {
    const { accessToken } = generateTokens(samplePayload);
    const decoded = verifyAccessToken(accessToken);

    expect(decoded.id).toBe(samplePayload.id);
    expect(decoded.email).toBe(samplePayload.email);
    expect(decoded.role).toBe(samplePayload.role);
  });

  test('verifyRefreshToken выбрасывает ошибку на невалидный токен', () => {
    expect(() => verifyRefreshToken('invalid.token.string')).toThrow();
  });
});
