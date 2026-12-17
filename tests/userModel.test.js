import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { test } from 'node:test';

mongoose.set('bufferCommands', false);
const { default: User } = await import('../model/user/User.js');

test('password is hashed by the async save hook', async () => {
  const password = 'StrongPass123';
  const user = new User({
    name: 'Test User',
    email: 'test@example.com',
    password,
    mobile: '9876543210',
    address: 'Bhopal'
  });

  await assert.rejects(user.save(), (error) => {
    assert.match(error.message, /before initial connection/);
    return true;
  });

  assert.notEqual(user.password, password);
  assert.equal(await bcrypt.compare(password, user.password), true);
  assert.equal(await user.comparePassword(password), true);
  assert.equal(await user.comparePassword('WrongPass123'), false);
});
