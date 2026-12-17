import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';

const getSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET must be configured');
  }
  return secret;
};

const getAccessExpiresIn = () => process.env.JWT_ACCESS_EXPIRES_IN || process.env.JWT_EXPIRES_IN || '15m';
const getRefreshExpiresIn = () => process.env.JWT_REFRESH_EXPIRES_IN || '30d';

export const validateJwtConfig = () => {
  const secret = getSecret();
  try {
    jwt.sign({ id: 'startup-check', tokenType: 'access' }, secret, { expiresIn: getAccessExpiresIn() });
  } catch {
    throw new Error('JWT_ACCESS_EXPIRES_IN or JWT_EXPIRES_IN must be a valid token duration');
  }

  try {
    jwt.sign({ id: 'startup-check', tokenType: 'refresh' }, secret, { expiresIn: getRefreshExpiresIn() });
  } catch {
    throw new Error('JWT_REFRESH_EXPIRES_IN must be a valid token duration');
  }
};

export const generateAccessToken = (id, tokenVersion = 0) => {
  return jwt.sign(
    { id, tokenVersion, tokenType: 'access' },
    getSecret(),
    { expiresIn: getAccessExpiresIn() }
  );
};

export const generateRefreshToken = (id, tokenVersion = 0) => {
  return jwt.sign(
    { id, tokenVersion, tokenType: 'refresh', jti: randomUUID() },
    getSecret(),
    { expiresIn: getRefreshExpiresIn() }
  );
};

export const generateToken = generateAccessToken;

export const verifyToken = (token) => jwt.verify(token, getSecret());

export const hashRefreshToken = (token) => createHash('sha256').update(token).digest('hex');

export const refreshTokenMatchesHash = (token, tokenHash) => {
  if (typeof tokenHash !== 'string' || !/^[a-f\d]{64}$/i.test(tokenHash)) {
    return false;
  }

  const tokenBuffer = Buffer.from(hashRefreshToken(token), 'hex');
  const hashBuffer = Buffer.from(tokenHash, 'hex');
  return timingSafeEqual(tokenBuffer, hashBuffer);
};
