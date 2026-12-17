import assert from 'node:assert/strict';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import { after, before, test } from 'node:test';
import { errorHandler } from '../middleware/errorHandler.js';
import {
  deleteProfileImage,
  detectImageType,
  PROFILE_IMAGE_DIR,
  saveProfileImage,
  uploadProfileImage
} from '../middleware/uploadMiddleware.js';

const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]);
const JPG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
const WEBP_BYTES = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBPVP8 ')]);
const TEST_OWNER = 'test-owner-000000000000';

// Minimal app: runs the real multer middleware and saves like the controller does.
const app = express();
app.put('/image', uploadProfileImage, async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'Please choose an image to upload' });
    const url = await saveProfileImage(req.file.buffer, TEST_OWNER);
    return res.json({ success: true, url });
  } catch (error) {
    return next(error);
  }
});
app.use(errorHandler);

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  if (existsSync(PROFILE_IMAGE_DIR)) {
    for (const file of await readdir(PROFILE_IMAGE_DIR)) {
      if (file.startsWith(TEST_OWNER)) await rm(path.join(PROFILE_IMAGE_DIR, file));
    }
  }
});

const sendFile = (bytes, type, fileName, field = 'image') => {
  const form = new FormData();
  form.append(field, new Blob([bytes], { type }), fileName);
  return fetch(`${baseUrl}/image`, { method: 'PUT', body: form });
};

test('detectImageType recognises real images by their bytes', () => {
  assert.equal(detectImageType(PNG_BYTES), 'png');
  assert.equal(detectImageType(JPG_BYTES), 'jpg');
  assert.equal(detectImageType(WEBP_BYTES), 'webp');
  assert.equal(detectImageType(Buffer.from('<svg onload=alert(1)></svg>')), null);
  assert.equal(detectImageType(Buffer.alloc(4)), null);
});

test('a valid PNG upload is saved under /uploads/profile with a server-chosen name', async () => {
  const response = await sendFile(PNG_BYTES, 'image/png', '../../evil name.png');
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.match(result.url, new RegExp(`^/uploads/profile/${TEST_OWNER}-[0-9a-f-]{36}\\.png$`));
  assert.ok(existsSync(path.join(PROFILE_IMAGE_DIR, path.basename(result.url))));

  await deleteProfileImage(result.url);
  assert.ok(!existsSync(path.join(PROFILE_IMAGE_DIR, path.basename(result.url))));
});

test('rejects a disallowed mimetype', async () => {
  const response = await sendFile(Buffer.from('%PDF-1.7'), 'application/pdf', 'doc.pdf');
  const result = await response.json();
  assert.equal(response.status, 400);
  assert.equal(result.message, 'Only JPG, PNG or WEBP images are allowed');
});

test('rejects a file that claims to be an image but is not', async () => {
  const response = await sendFile(Buffer.from('<?php echo "hi"; ?>   '), 'image/png', 'shell.png');
  const result = await response.json();
  assert.equal(response.status, 400);
  assert.equal(result.message, 'File is not a valid JPG, PNG or WEBP image');
});

test('rejects images larger than 2 MB', async () => {
  const big = Buffer.concat([PNG_BYTES, Buffer.alloc(2 * 1024 * 1024)]);
  const response = await sendFile(big, 'image/png', 'big.png');
  const result = await response.json();
  assert.equal(response.status, 400);
  assert.equal(result.message, 'Image must be 2 MB or smaller');
});

test('rejects a file sent under the wrong field name', async () => {
  const response = await sendFile(PNG_BYTES, 'image/png', 'a.png', 'photo');
  const result = await response.json();
  assert.equal(response.status, 400);
  assert.equal(result.message, 'Send the image in the "image" field');
});

test('deleteProfileImage ignores paths outside the profile folder', async () => {
  await assert.doesNotReject(deleteProfileImage('/etc/passwd'));
  await assert.doesNotReject(deleteProfileImage('/uploads/profile/../../server.js'));
  assert.ok(existsSync(path.resolve(PROFILE_IMAGE_DIR, '..', '..', 'server.js')));
});
