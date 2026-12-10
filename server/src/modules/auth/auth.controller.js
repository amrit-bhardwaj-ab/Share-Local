/**
 * modules/auth/auth.controller.js
 *
 * HTTP handlers for user authentication and session management.
 */

import { AuthService } from './auth.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { refreshCookieOptions, clearRefreshCookieOptions } from '../../utils/tokenUtils.js';
import { persistUploadedImage } from '../../middleware/upload.js';
import { ApiError } from '../../utils/ApiError.js';

export class AuthController {
  /**
   * POST /api/v1/auth/register
   */
  static register = asyncHandler(async (req, res) => {
    const { user, accessToken, refreshToken, emailDeliveryMode } =
      await AuthService.register(req.body);

    // Set refresh token in HttpOnly cookie
    res.cookie('refreshToken', refreshToken, refreshCookieOptions);

    return sendSuccess(res, 201, 'Account created. Please verify your email with the 6-digit OTP.', {
      user,
      accessToken,
      emailDeliveryMode,
    });
  });

  /**
   * POST /api/v1/auth/verify-email
   */
  static verifyEmail = asyncHandler(async (req, res) => {
    const { user, alreadyVerified } = await AuthService.verifyEmail(
      req.user.userId,
      req.body.otp
    );
    return sendSuccess(
      res,
      200,
      alreadyVerified ? 'Email already verified' : 'Email verified successfully!',
      { user }
    );
  });

  /**
   * POST /api/v1/auth/resend-verification
   */
  static resendVerification = asyncHandler(async (req, res) => {
    const { emailDeliveryMode } = await AuthService.resendVerificationOtp(req.user.userId);
    return sendSuccess(res, 200, 'A new 6-digit verification code has been sent to your email.', {
      emailDeliveryMode,
    });
  });

  /**
   * POST /api/v1/auth/login
   */
  static login = asyncHandler(async (req, res) => {
    const { user, accessToken, refreshToken } = await AuthService.login(req.body);

    // Set refresh token in HttpOnly cookie
    res.cookie('refreshToken', refreshToken, refreshCookieOptions);

    return sendSuccess(res, 200, 'Logged in successfully', {
      user,
      accessToken,
    });
  });

  /**
   * POST /api/v1/auth/refresh
   */
  static refresh = asyncHandler(async (req, res) => {
    // Read refresh token from HttpOnly cookie or authorization header
    const token = req.cookies?.refreshToken || req.body?.refreshToken;
    const { accessToken, refreshToken, user } = await AuthService.refresh(token);

    // Rotate refresh token in cookie
    res.cookie('refreshToken', refreshToken, refreshCookieOptions);

    return sendSuccess(res, 200, 'Token refreshed', {
      user,
      accessToken,
    });
  });

  /**
   * POST /api/v1/auth/logout
   */
  static logout = asyncHandler(async (req, res) => {
    if (req.user?.userId) {
      await AuthService.logout(req.user.userId);
    }

    // Clear refresh cookie
    res.clearCookie('refreshToken', clearRefreshCookieOptions);

    return sendSuccess(res, 200, 'Logged out successfully');
  });

  /**
   * GET /api/v1/auth/me
   */
  static getMe = asyncHandler(async (req, res) => {
    const user = await AuthService.getMe(req.user.userId);
    return sendSuccess(res, 200, 'User profile retrieved', user);
  });

  /**
   * PATCH /api/v1/auth/profile
   */
  static updateProfile = asyncHandler(async (req, res) => {
    const updated = await AuthService.updateProfile(req.user.userId, req.body);
    return sendSuccess(res, 200, 'Profile updated successfully', updated);
  });

  /**
   * POST /api/v1/auth/avatar
   */
  static uploadAvatar = asyncHandler(async (req, res) => {
    if (!req.file) {
      throw ApiError.badRequest('Please select an image file for your profile photo');
    }
    const uploaded = await persistUploadedImage(req.file, 'sharelocal/avatars');
    const updated = await AuthService.updateProfile(req.user.userId, {
      avatarUrl: uploaded.url,
    });
    return sendSuccess(res, 200, 'Profile photo updated', updated);
  });

  /**
   * PATCH /api/v1/auth/location
   */
  static updateLocation = asyncHandler(async (req, res) => {
    const updated = await AuthService.updateLocation(req.user.userId, req.body);
    return sendSuccess(res, 200, 'Location updated successfully', updated);
  });

  /**
   * POST /api/v1/auth/change-password
   */
  static changePassword = asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    await AuthService.changePassword(req.user.userId, currentPassword, newPassword);
    return sendSuccess(res, 200, 'Password changed successfully');
  });

  static forgotPassword = asyncHandler(async (req, res) => {
    const result = await AuthService.forgotPassword(req.body.email);
    return sendSuccess(
      res,
      200,
      'If an account exists for this email, a 6-digit password reset code has been sent.',
      result
    );
  });

  static resetPassword = asyncHandler(async (req, res) => {
    await AuthService.resetPassword(req.body);
    return sendSuccess(res, 200, 'Password reset successful! You can now sign in.');
  });

  static deactivateAccount = asyncHandler(async (req, res) => {
    await AuthService.deactivateAccount(req.user.userId, req.body.password);
    res.clearCookie('refreshToken', clearRefreshCookieOptions);
    return sendSuccess(res, 200, 'Account deactivated successfully');
  });

  static deleteAccount = asyncHandler(async (req, res) => {
    await AuthService.deleteAccount(req.user.userId, req.body.password);
    res.clearCookie('refreshToken', clearRefreshCookieOptions);
    return sendSuccess(res, 200, 'Account permanently deleted');
  });
}

