/**
 * modules/auth/auth.routes.js
 *
 * Route definitions for authentication and profile endpoints.
 */

import { Router } from 'express';
import { AuthController } from './auth.controller.js';
import { validate } from '../../middleware/validate.js';
import { protect } from '../../middleware/auth.js';
import { authLimiter } from '../../middleware/rateLimiter.js';
import { uploadAvatarImage } from '../../middleware/upload.js';
import {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  updateProfileSchema,
  updateLocationSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  passwordConfirmSchema,
} from './auth.validator.js';

const router = Router();

// ── Public Routes (with rate limiting for safety) ──────────────────────────
router.post('/register', authLimiter, validate(registerSchema), AuthController.register);
router.post('/login', authLimiter, validate(loginSchema), AuthController.login);
router.post('/refresh', AuthController.refresh);
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), AuthController.forgotPassword);
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), AuthController.resetPassword);

// ── Protected Routes (Require valid JWT) ────────────────────────────────────
router.post('/verify-email', protect, validate(verifyEmailSchema), AuthController.verifyEmail);
router.post('/resend-verification', protect, authLimiter, AuthController.resendVerification);
router.post('/logout', protect, AuthController.logout);
router.get('/me', protect, AuthController.getMe);
router.patch('/profile', protect, validate(updateProfileSchema), AuthController.updateProfile);
router.post('/avatar', protect, uploadAvatarImage.single('avatar'), AuthController.uploadAvatar);
router.patch('/location', protect, validate(updateLocationSchema), AuthController.updateLocation);
router.post('/change-password', protect, validate(changePasswordSchema), AuthController.changePassword);
router.post('/deactivate', protect, validate(passwordConfirmSchema), AuthController.deactivateAccount);
router.delete('/account', protect, validate(passwordConfirmSchema), AuthController.deleteAccount);

export default router;

