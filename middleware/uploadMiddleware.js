import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { AppError } from './errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const UPLOADS_ROOT = path.resolve(__dirname, '..', 'uploads');
export const PROFILE_IMAGE_DIR = path.join(UPLOADS_ROOT, 'profile');
export const PROFILE_IMAGE_URL_PREFIX = '/uploads/profile/';
export const MAX_PROFILE_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

// Keep the file in memory so its real content can be checked before anything touches disk.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PROFILE_IMAGE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new AppError('Only JPG, PNG or WEBP images are allowed', 400));
    }
    return cb(null, true);
  }
});

/** Accepts a single image in the `image` form field. */
export const uploadProfileImage = upload.single('image');

/**
 * Detects the image type from its first bytes. The browser-supplied mimetype
 * can be faked, so this is the check that decides what the file really is.
 */
export const detectImageType = (buffer) => {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
};

/** Writes a validated image to disk and returns its public URL path. */
export const saveProfileImage = async (buffer, ownerId) => {
  const extension = detectImageType(buffer);
  if (!extension) {
    throw new AppError('File is not a valid JPG, PNG or WEBP image', 400);
  }

  await mkdir(PROFILE_IMAGE_DIR, { recursive: true });
  const fileName = `${ownerId}-${randomUUID()}.${extension}`;
  await writeFile(path.join(PROFILE_IMAGE_DIR, fileName), buffer, { flag: 'wx' });
  return `${PROFILE_IMAGE_URL_PREFIX}${fileName}`;
};

/** Deletes an image previously saved by saveProfileImage. Ignores anything else. */
export const deleteProfileImage = async (imageUrl) => {
  if (typeof imageUrl !== 'string' || !imageUrl.startsWith(PROFILE_IMAGE_URL_PREFIX)) return;

  const fileName = path.basename(imageUrl);
  const filePath = path.join(PROFILE_IMAGE_DIR, fileName);
  if (path.dirname(filePath) !== PROFILE_IMAGE_DIR) return;

  try {
    await unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Could not delete old profile image:', error.message);
  }
};
