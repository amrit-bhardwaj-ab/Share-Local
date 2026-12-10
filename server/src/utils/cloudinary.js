/**
 * utils/cloudinary.js
 *
 * Cloudinary v2 configuration and stream upload / delete helpers.
 */

import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';

export function isCloudinaryConfigured() {
  return Boolean(
    env.CLOUDINARY_CLOUD_NAME &&
      env.CLOUDINARY_API_KEY &&
      env.CLOUDINARY_API_SECRET &&
      !env.CLOUDINARY_CLOUD_NAME.includes('your_') &&
      !env.CLOUDINARY_API_KEY.includes('your_') &&
      !env.CLOUDINARY_API_SECRET.includes('your_')
  );
}

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

/**
 * Uploads an in-memory image Buffer directly to Cloudinary with automatic optimization.
 */
export function uploadBufferToCloudinary(buffer, folder = 'sharelocal/listings') {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        transformation: [
          { width: 1400, height: 1400, crop: 'limit' },
          { quality: 'auto', fetch_format: 'auto' },
        ],
      },
      (error, result) => {
        if (error) return reject(error);
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    stream.end(buffer);
  });
}

/**
 * Deletes an image from Cloudinary by publicId (best-effort cleanup).
 */
export async function deleteFromCloudinary(publicId) {
  if (!publicId || !isCloudinaryConfigured()) return;
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    console.warn('Cloudinary delete warning:', err.message);
  }
}

export { cloudinary };

