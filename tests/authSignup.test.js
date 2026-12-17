import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import { after, before, test } from 'node:test';
import { AppError, errorHandler } from '../middleware/errorHandler.js';
import User from '../model/user/User.js';
import userAuthRoutes from '../routes/user/authRoutes.js';
import { signupValidation } from '../validators/authValidator.js';
import {
  generateAccessToken,
  generateRefreshToken,
  generateToken,
  hashRefreshToken,
  verifyToken
} from '../utils/jwt.js';

const app = express();
app.use(express.json());
app.use('/api', userAuthRoutes);
app.use((req, res, next) => next(new AppError('Route not found', 404)));
app.use(errorHandler);

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve, reject) => {
  server.close((error) => error ? reject(error) : resolve());
}));

test('signup rejects invalid input before the controller runs', async () => {
  const response = await fetch(`${baseUrl}/api/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'A',
      email: 'invalid-email',
      address: '',
      mobile: '',
      password: 'weak-password'
    })
  });

  const result = await response.json();
  assert.equal(response.status, 400);
  assert.equal(result.message, 'Validation failed');
  assert.ok(result.errors.some((error) => error.field === 'email'));
  assert.ok(!JSON.stringify(result).includes('weak-password'));
});

test('signup creates the account without issuing authentication tokens', async (t) => {
  const originalFindOne = User.findOne;
  const originalCreate = User.create;
  t.after(() => {
    User.findOne = originalFindOne;
    User.create = originalCreate;
  });

  User.findOne = () => ({ select: async () => null });
  User.create = async (data) => ({
    ...data,
    _id: { toString: () => 'new-user-id' },
    toJSON() {
      return { name: this.name, email: this.email, mobile: this.mobile };
    }
  });

  const response = await fetch(`${baseUrl}/api/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'Test User',
      email: 'new-user@gmail.com',
      address: 'Bhopal MP',
      mobile: '9876543210',
      password: 'Test@123'
    })
  });
  const result = await response.json();

  assert.equal(response.status, 201);
  assert.equal(result.success, true);
  assert.equal(result.token, undefined);
  assert.equal(result.accessToken, undefined);
  assert.equal(result.refreshToken, undefined);
});

test('user responses do not expose the stored refresh-token hash', () => {
  const user = new User({
    name: 'Test User',
    email: 'test@gmail.com',
    mobile: '9876543210',
    address: 'Bhopal MP',
    password: 'Test@123',
    refreshTokenHash: hashRefreshToken('refresh-token')
  });

  assert.equal(user.toJSON().refreshTokenHash, undefined);
});

test('login requires an email or mobile number', async () => {
  const response = await fetch(`${baseUrl}/api/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password: 'Test@123' })
  });
  const result = await response.json();

  assert.equal(response.status, 400);
  assert.equal(result.message, 'Validation failed');
  assert.ok(result.errors.some((error) => error.message === 'Email or mobile is required'));
});

test('login accepts email or mobile, updates FCM token, and returns a JWT', async (t) => {
  const originalFindOne = User.findOne;
  const originalSecret = process.env.JWT_SECRET;
  t.after(() => {
    User.findOne = originalFindOne;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });
  process.env.JWT_SECRET = 'login-test-secret';

  const cases = [
    [{ email: 'test@gmail.com', password: 'Test@123', fcm_token: 'new-fcm' }, { email: 'test@gmail.com' }],
    [{ mobile: '9876543210', password: 'Test@123' }, { mobile: '9876543210' }]
  ];

  for (const [body, expectedQuery] of cases) {
    const user = {
      _id: { toString: () => 'test-user-id' },
      isActive: true,
      fcm_token: 'old-fcm',
      comparePassword: async (password) => password === 'Test@123',
      save: async () => {},
      toJSON() {
        return { fcm_token: this.fcm_token, lastLogin: this.lastLogin };
      }
    };

    let actualQuery;
    User.findOne = (query) => {
      actualQuery = query;
      return { select: async (selection) => {
        assert.equal(selection, '+password');
        return user;
      } };
    };

    const response = await fetch(`${baseUrl}/api/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });
    const result = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(actualQuery, expectedQuery);
    assert.equal(verifyToken(result.accessToken).id, 'test-user-id');
    assert.equal(result.token, undefined);
    assert.equal(verifyToken(result.accessToken).tokenType, 'access');
    assert.equal(verifyToken(result.refreshToken).tokenType, 'refresh');
    assert.equal(user.refreshTokenHash, hashRefreshToken(result.refreshToken));
    assert.notEqual(user.refreshTokenHash, result.refreshToken);
    assert.ok(result.user.lastLogin);
    assert.equal(result.user.fcm_token, body.fcm_token || 'old-fcm');
  }
});

test('refresh-token endpoint rotates stored refresh tokens and issues new tokens', async (t) => {
  const originalFindById = User.findById;
  const originalFindOneAndUpdate = User.findOneAndUpdate;
  const originalSecret = process.env.JWT_SECRET;
  t.after(() => {
    User.findById = originalFindById;
    User.findOneAndUpdate = originalFindOneAndUpdate;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });
  process.env.JWT_SECRET = 'refresh-test-secret';

  const user = {
    _id: { toString: () => 'test-user-id' },
    isActive: true,
    tokenVersion: 0
  };
  const originalRefreshToken = generateRefreshToken('test-user-id', 0);
  user.refreshTokenHash = hashRefreshToken(originalRefreshToken);
  User.findById = () => ({
    select: async (selection) => {
      assert.equal(selection, '+refreshTokenHash');
      return user;
    }
  });
  User.findOneAndUpdate = async (filter, update) => {
    if (filter.refreshTokenHash !== user.refreshTokenHash || !user.isActive) return null;
    user.refreshTokenHash = update.$set.refreshTokenHash;
    return user;
  };

  const response = await fetch(`${baseUrl}/api/refresh-token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken: originalRefreshToken })
  });
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(verifyToken(result.accessToken).tokenType, 'access');
  assert.equal(verifyToken(result.refreshToken).tokenType, 'refresh');
  assert.equal(result.token, undefined);
  assert.equal(user.refreshTokenHash, hashRefreshToken(result.refreshToken));

  const rotatedTokenResponse = await fetch(`${baseUrl}/api/refresh-token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken: originalRefreshToken })
  });
  assert.equal(rotatedTokenResponse.status, 401);

  const accessTokenResponse = await fetch(`${baseUrl}/api/refresh-token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken: generateAccessToken('test-user-id', 0) })
  });
  assert.equal(accessTokenResponse.status, 401);

  user.tokenVersion += 1;
  const revokedRefreshTokenResponse = await fetch(`${baseUrl}/api/refresh-token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken: result.refreshToken })
  });
  assert.equal(revokedRefreshTokenResponse.status, 401);
});

test('logout revokes the user token and clears their FCM token', async (t) => {
  const originalFindById = User.findById;
  const originalFindByIdAndUpdate = User.findByIdAndUpdate;
  const originalSecret = process.env.JWT_SECRET;
  t.after(() => {
    User.findById = originalFindById;
    User.findByIdAndUpdate = originalFindByIdAndUpdate;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });
  process.env.JWT_SECRET = 'logout-test-secret';

  const user = {
    _id: { toString: () => 'test-user-id' },
    isActive: true,
    tokenVersion: 0,
    fcm_token: 'device-fcm-token',
  };
  User.findById = () => ({
    select: async (selection) => {
      assert.equal(selection, '+refreshTokenHash');
      return user;
    },
    then: (resolve, reject) => Promise.resolve(user).then(resolve, reject)
  });
  const token = generateToken('test-user-id', user.tokenVersion);
  const refreshToken = generateRefreshToken('test-user-id', user.tokenVersion);
  user.refreshTokenHash = hashRefreshToken(refreshToken);
  User.findByIdAndUpdate = async (_id, update) => {
    user.tokenVersion += update.$inc.tokenVersion;
    user.fcm_token = undefined;
    user.refreshTokenHash = undefined;
    return user;
  };

  const refreshAsAccessResponse = await fetch(`${baseUrl}/api/logout/test-user-id`, {
    method: 'POST',
    headers: { authorization: `Bearer ${refreshToken}` }
  });
  assert.equal(refreshAsAccessResponse.status, 401);
  assert.equal(user.tokenVersion, 0);

  const response = await fetch(`${baseUrl}/api/logout/test-user-id`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` }
  });
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.message, 'Logout successful');
  assert.equal(user.tokenVersion, 1);
  assert.equal(user.fcm_token, undefined);
  assert.equal(user.refreshTokenHash, undefined);

  const staleTokenResponse = await fetch(`${baseUrl}/api/logout/test-user-id`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` }
  });
  assert.equal(staleTokenResponse.status, 401);

  const revokedRefreshTokenResponse = await fetch(`${baseUrl}/api/refresh-token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken })
  });
  assert.equal(revokedRefreshTokenResponse.status, 401);
});

test('logout cannot be used to log out another user', async (t) => {
  const originalFindById = User.findById;
  const originalFindByIdAndUpdate = User.findByIdAndUpdate;
  const originalSecret = process.env.JWT_SECRET;
  t.after(() => {
    User.findById = originalFindById;
    User.findByIdAndUpdate = originalFindByIdAndUpdate;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });
  process.env.JWT_SECRET = 'logout-test-secret';

  let updateCount = 0;
  const user = {
    _id: { toString: () => 'test-user-id' },
    isActive: true,
    tokenVersion: 0,
    fcm_token: 'device-fcm-token'
  };
  User.findById = async () => user;
  User.findByIdAndUpdate = async () => { updateCount += 1; return user; };

  const response = await fetch(`${baseUrl}/api/logout/another-user-id`, {
    method: 'POST',
    headers: { authorization: `Bearer ${generateToken('test-user-id')}` }
  });

  assert.equal(response.status, 403);
  assert.equal(updateCount, 0);
  assert.equal(user.fcm_token, 'device-fcm-token');
});

test('the supplied Postman signup payload passes validation', async (t) => {
  const validationApp = express();
  validationApp.use(express.json());
  validationApp.post('/signup', signupValidation, (req, res) => res.status(204).end());

  const validationServer = validationApp.listen(0, '127.0.0.1');
  await once(validationServer, 'listening');
  t.after(() => new Promise((resolve, reject) => {
    validationServer.close((error) => error ? reject(error) : resolve());
  }));

  const response = await fetch(`http://127.0.0.1:${validationServer.address().port}/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'Test User',
      email: 'test@gmail.com',
      password: 'Test@123',
      address: 'Bhopal MP',
      mobile: '9876543210',
      fcm_token: 'test_fcm_token',
      dob: '1998-05-20'
    })
  });

  assert.equal(response.status, 204);
});

test('unknown routes return a JSON 404 response', async () => {
  const response = await fetch(`${baseUrl}/api/not-a-route`);
  const result = await response.json();

  assert.equal(response.status, 404);
  assert.equal(result.message, 'Route not found');
});

