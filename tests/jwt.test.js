import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  generateAccessToken,
  generateRefreshToken,
  validateJwtConfig,
  verifyToken
} from '../utils/jwt.js';

test('JWT helpers generate access and refresh tokens with configured expiry', (t) => {
  const originalSecret = process.env.JWT_SECRET;
  const originalAccessExpiresIn = process.env.JWT_ACCESS_EXPIRES_IN;
  const originalRefreshExpiresIn = process.env.JWT_REFRESH_EXPIRES_IN;
  const originalExpiresIn = process.env.JWT_EXPIRES_IN;
  t.after(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
    if (originalAccessExpiresIn === undefined) delete process.env.JWT_ACCESS_EXPIRES_IN;
    else process.env.JWT_ACCESS_EXPIRES_IN = originalAccessExpiresIn;
    if (originalRefreshExpiresIn === undefined) delete process.env.JWT_REFRESH_EXPIRES_IN;
    else process.env.JWT_REFRESH_EXPIRES_IN = originalRefreshExpiresIn;
    if (originalExpiresIn === undefined) delete process.env.JWT_EXPIRES_IN;
    else process.env.JWT_EXPIRES_IN = originalExpiresIn;
  });

  process.env.JWT_SECRET = 'test-secret';
  process.env.JWT_ACCESS_EXPIRES_IN = '1h';
  process.env.JWT_REFRESH_EXPIRES_IN = '2d';
  delete process.env.JWT_EXPIRES_IN;
  validateJwtConfig();

  const accessToken = verifyToken(generateAccessToken('user-id'));
  const refreshToken = verifyToken(generateRefreshToken('user-id'));
  assert.equal(accessToken.tokenType, 'access');
  assert.equal(accessToken.exp - accessToken.iat, 3600);
  assert.equal(refreshToken.tokenType, 'refresh');
  assert.equal(refreshToken.exp - refreshToken.iat, 172800);
});

test('JWT config validation rejects missing secrets and invalid expiry values', (t) => {
  const originalSecret = process.env.JWT_SECRET;
  const originalAccessExpiresIn = process.env.JWT_ACCESS_EXPIRES_IN;
  const originalRefreshExpiresIn = process.env.JWT_REFRESH_EXPIRES_IN;
  const originalExpiresIn = process.env.JWT_EXPIRES_IN;
  t.after(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
    if (originalAccessExpiresIn === undefined) delete process.env.JWT_ACCESS_EXPIRES_IN;
    else process.env.JWT_ACCESS_EXPIRES_IN = originalAccessExpiresIn;
    if (originalRefreshExpiresIn === undefined) delete process.env.JWT_REFRESH_EXPIRES_IN;
    else process.env.JWT_REFRESH_EXPIRES_IN = originalRefreshExpiresIn;
    if (originalExpiresIn === undefined) delete process.env.JWT_EXPIRES_IN;
    else process.env.JWT_EXPIRES_IN = originalExpiresIn;
  });

  delete process.env.JWT_SECRET;
  assert.throws(validateJwtConfig, /JWT_SECRET must be configured/);

  process.env.JWT_SECRET = 'test-secret';
  process.env.JWT_ACCESS_EXPIRES_IN = 'not-a-duration';
  process.env.JWT_REFRESH_EXPIRES_IN = '30d';
  assert.throws(validateJwtConfig, /JWT_ACCESS_EXPIRES_IN or JWT_EXPIRES_IN must be a valid token duration/);

  process.env.JWT_ACCESS_EXPIRES_IN = '15m';
  process.env.JWT_REFRESH_EXPIRES_IN = 'not-a-duration';
  assert.throws(validateJwtConfig, /JWT_REFRESH_EXPIRES_IN must be a valid token duration/);
});
