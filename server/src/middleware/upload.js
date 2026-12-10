/**
 * middleware/upload.js
 *
 * Multer file upload middleware for listing photos and user avatars.
 * Uploads to Cloudinary when configured in .env, or falls back to local /uploads/.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';
import { isCloudinaryConfigured, uploadBufferToCloudinary } from '../utils/cloudinary.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../../uploads');

const storage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new ApiError(400, 'Only JPG, PNG, and WebP images are allowed'), false);
  }
};

export const uploadListingImages = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: (env.MAX_FILE_SIZE_MB || 5) * 1024 * 1024,
    files: env.MAX_FILES_PER_LISTING || 6,
  },
});

export const uploadAvatarImage = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: (env.MAX_FILE_SIZE_MB || 5) * 1024 * 1024,
    files: 1,
  },
});

/**
 * Persists an uploaded multer file buffer to Cloudinary (preferred) or local disk fallback.
 */
export async function persistUploadedImage(file, folder = 'sharelocal/listings') {
  if (!file?.buffer) {
    throw ApiError.badRequest('Invalid uploaded image file');
  }

  if (isCloudinaryConfigured()) {
    return uploadBufferToCloudinary(file.buffer, folder);
  }

  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
  const safeName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
  await fs.promises.writeFile(path.join(uploadsDir, safeName), file.buffer);

  return {
    url: `/uploads/${safeName}`,
    publicId: null,
  };
}
