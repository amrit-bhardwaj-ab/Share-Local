/**
 * config/env.js
 *
 * Centralized environment variable access & production safety checks.
 */

import dotenv from 'dotenv';

dotenv.config();

function getEnv(key, required = true, defaultValue = '') {
  let value = process.env[key];
  if (typeof value === 'string') {
    value = value.trim();
  }
  if (value === undefined || value === '') {
    if (required) {
      throw new Error(`Missing required environment variable: ${key}`);
    }
    return defaultValue;
  }
  return value;
}

const NODE_ENV = getEnv('NODE_ENV', false) || 'development';
const isProduction = NODE_ENV === 'production';

const DEV_ACCESS_FALLBACK =
  'dev_jwt_access_secret_sharelocal_min_64_characters_super_secure_key_12345';
const DEV_REFRESH_FALLBACK =
  'dev_jwt_refresh_secret_sharelocal_min_64_characters_super_secure_key_67890';

const MONGODB_URI = getEnv('MONGODB_URI', isProduction, 'mongodb://127.0.0.1:27017/sharelocal');
const JWT_ACCESS_SECRET = getEnv('JWT_ACCESS_SECRET', isProduction, DEV_ACCESS_FALLBACK);
const JWT_REFRESH_SECRET = getEnv('JWT_REFRESH_SECRET', isProduction, DEV_REFRESH_FALLBACK);

if (isProduction) {
  if (
    JWT_ACCESS_SECRET === DEV_ACCESS_FALLBACK ||
    JWT_REFRESH_SECRET === DEV_REFRESH_FALLBACK ||
    JWT_ACCESS_SECRET.length < 32 ||
    JWT_REFRESH_SECRET.length < 32
  ) {
    throw new Error(
      'Production startup aborted: JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be unique random strings of at least 32 characters.'
    );
  }
}

export const env = {
  NODE_ENV,
  PORT: parseInt(getEnv('PORT', false) || '5000', 10),

  MONGODB_URI,

  JWT_ACCESS_SECRET,
  JWT_REFRESH_SECRET,
  JWT_ACCESS_EXPIRES_IN: getEnv('JWT_ACCESS_EXPIRES_IN', false) || '15m',
  JWT_REFRESH_EXPIRES_IN: getEnv('JWT_REFRESH_EXPIRES_IN', false) || '7d',

  CLOUDINARY_CLOUD_NAME: getEnv('CLOUDINARY_CLOUD_NAME', false),
  CLOUDINARY_API_KEY: getEnv('CLOUDINARY_API_KEY', false),
  CLOUDINARY_API_SECRET: getEnv('CLOUDINARY_API_SECRET', false),

  GEMINI_API_KEY: getEnv('GEMINI_API_KEY', false),

  BREVO_API_KEY: getEnv('BREVO_API_KEY', false),
  SMTP_HOST: getEnv('SMTP_HOST', false),
  SMTP_PORT: parseInt(getEnv('SMTP_PORT', false) || '587', 10),
  SMTP_USER: getEnv('SMTP_USER', false),
  SMTP_PASS: getEnv('SMTP_PASS', false),
  EMAIL_FROM: getEnv('EMAIL_FROM', false) || 'noreply@sharelocal.in',
  EMAIL_FROM_NAME: getEnv('EMAIL_FROM_NAME', false) || 'ShareLocal',

  CLIENT_URL: getEnv('CLIENT_URL', false) || 'http://localhost:5173',
  ADMIN_EMAILS: getEnv('ADMIN_EMAILS', false)
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),

  RATE_LIMIT_WINDOW_MS: parseInt(getEnv('RATE_LIMIT_WINDOW_MS', false) || '900000', 10),
  RATE_LIMIT_MAX_REQUESTS: parseInt(getEnv('RATE_LIMIT_MAX_REQUESTS', false) || '100', 10),

  MAX_FILE_SIZE_MB: parseInt(getEnv('MAX_FILE_SIZE_MB', false) || '5', 10),
  MAX_FILES_PER_LISTING: parseInt(getEnv('MAX_FILES_PER_LISTING', false) || '6', 10),

  get isDevelopment() {
    return this.NODE_ENV === 'development';
  },
  get isProduction() {
    return this.NODE_ENV === 'production';
  },
};
