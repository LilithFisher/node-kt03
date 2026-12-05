import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';

export const generateTokens = (payload) => {
  const accessToken = jwt.sign(payload, config.jwtAccessSecret, {
    expiresIn: '15m',
  });

  const refreshToken = jwt.sign(payload, config.jwtRefreshSecret, {
    expiresIn: '7d',
  });

  return { accessToken, refreshToken };
};

export const verifyAccessToken = (token) => {
  return jwt.verify(token, config.jwtAccessSecret);
};

export const verifyRefreshToken = (token) => {
  return jwt.verify(token, config.jwtRefreshSecret);
};
