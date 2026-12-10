/**
 * modules/auth/auth.service.js
 *
 * Core authentication and user management service.
 * Handles user creation, real email domain validation + 6-digit OTP verification,
 * credentials verification, tokens, and profile updates.
 */

import crypto from 'crypto';
import User from '../users/users.model.js';
import Listing from '../listings/listing.model.js';
import Exchange from '../exchanges/exchanges.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertRealEmailDomain } from '../../utils/emailUtils.js';
import { sendVerificationOtpEmail, sendPasswordResetOtpEmail } from '../../utils/mailer.js';
import { calculateTrustScore } from '../../utils/reputationUtils.js';
import { env } from '../../config/env.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '../../utils/tokenUtils.js';

function hashOtp(otp) {
  return crypto.createHash('sha256').update(String(otp)).digest('hex');
}

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 999999));
}

export class AuthService {
  /**
   * Register a new user account and dispatch email verification OTP
   */
  static async register(data) {
    const {
      name,
      email: rawEmail,
      password,
      phoneNumber = '',
      bio = '',
      city,
      state = '',
      country = '',
      neighbourhood,
      locationLabel,
      coordinates,
      institutionId,
      institutionName = '',
      avatarUrl = '',
    } = data;

    // Strict email & DNS MX check so dummy/invalid email domains cannot register
    const email = await assertRealEmailDomain(rawEmail);

    // Check if email is already registered
    const existing = await User.findOne({ email });
    if (existing) {
      throw ApiError.conflict('An account with this email address already exists');
    }

    // Prepare location GeoJSON (use user's GPS/IP coordinates or [0, 0] if unavailable)
    const location = {
      type: 'Point',
      coordinates:
        coordinates && coordinates.length === 2 ? coordinates : [0, 0],
    };

    const otp = generateSixDigitOtp();

    const user = new User({
      name,
      email,
      passwordHash: password,
      phoneNumber: phoneNumber || null,
      bio,
      avatarUrl: avatarUrl || null,
      city,
      state,
      country,
      neighbourhood,
      locationLabel: locationLabel || [neighbourhood, city].filter(Boolean).join(', '),
      location,
      institution: institutionId || null,
      institutionName,
      institutionVerified: false,
      isVerified: false,
      verifyOtpHash: hashOtp(otp),
      verifyOtpExpiry: new Date(Date.now() + 15 * 60 * 1000),
      verifyOtpAttempts: 0,
    });

    // Earned trust score starts low (0–10 for profile completeness, grows with verification & exchanges)
    user.trustScore = calculateTrustScore(user);

    await user.save();

    // Send 6-digit OTP email; roll back user if email transport fails so retry isn't blocked by 409
    let mailResult;
    try {
      mailResult = await sendVerificationOtpEmail({
        to: user.email,
        name: user.name,
        otp,
      });
    } catch (err) {
      await User.findByIdAndDelete(user._id).catch(() => {});
      throw new ApiError(
        502,
        'Could not send verification email right now. Please try again in a moment.',
        [],
        'EMAIL_DELIVERY_FAILED'
      );
    }

    // Generate tokens so user can reach the /verify-email screen cleanly
    const accessToken = generateAccessToken(user._id, user.role);
    const refreshToken = generateRefreshToken(user._id);

    user.refreshToken = hashOtp(refreshToken);
    await user.save();

    return {
      user: user.toAuthUser(),
      accessToken,
      refreshToken,
      emailDeliveryMode: mailResult.deliveredVia,
    };
  }

  /**
   * Verify user's email address with 6-digit OTP
   */
  static async verifyEmail(userId, otp) {
    const user = await User.findById(userId).select(
      '+verifyOtpHash +verifyOtpExpiry +verifyOtpAttempts'
    );
    if (!user) {
      throw ApiError.notFound('User');
    }

    if (user.isVerified) {
      return {
        user: user.toAuthUser(),
        alreadyVerified: true,
      };
    }

    if (!user.verifyOtpHash || !user.verifyOtpExpiry) {
      throw ApiError.badRequest(
        'No active verification code found. Please request a new verification code.'
      );
    }

    if (user.verifyOtpExpiry < new Date()) {
      throw ApiError.badRequest(
        'Your verification code has expired. Please click "Resend Code" to get a new one.'
      );
    }

    if ((user.verifyOtpAttempts || 0) >= 5) {
      throw ApiError.tooManyRequests(
        'Too many invalid attempts. Please request a new verification code.'
      );
    }

    const incomingHash = hashOtp(otp);
    if (incomingHash !== user.verifyOtpHash) {
      user.verifyOtpAttempts = (user.verifyOtpAttempts || 0) + 1;
      await user.save();
      const remaining = Math.max(0, 5 - user.verifyOtpAttempts);
      throw ApiError.badRequest(
        `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
      );
    }

    user.isVerified = true;
    user.verifyOtpHash = null;
    user.verifyOtpExpiry = null;
    user.verifyOtpAttempts = 0;
    if (env.ADMIN_EMAILS.includes(user.email.toLowerCase())) {
      user.role = 'admin';
    }
    user.trustScore = calculateTrustScore(user);
    await user.save();

    return {
      user: user.toAuthUser(),
      alreadyVerified: false,
    };
  }

  /**
   * Resend a fresh 6-digit verification OTP to the authenticated user's email
   */
  static async resendVerificationOtp(userId) {
    const user = await User.findById(userId);
    if (!user) {
      throw ApiError.notFound('User');
    }

    if (user.isVerified) {
      throw ApiError.badRequest('Your email address is already verified.');
    }

    const otp = generateSixDigitOtp();
    user.verifyOtpHash = hashOtp(otp);
    user.verifyOtpExpiry = new Date(Date.now() + 15 * 60 * 1000);
    user.verifyOtpAttempts = 0;
    await user.save();

    const mailResult = await sendVerificationOtpEmail({
      to: user.email,
      name: user.name,
      otp,
    });

    return {
      emailDeliveryMode: mailResult.deliveredVia,
    };
  }

  /**
   * Login with email and password
   */
  static async login({ email, password }) {
    const user = await User.findOne({ email }).select('+passwordHash +refreshToken');
    if (!user) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    if (user.isBanned) {
      throw ApiError.forbidden(`Account suspended: ${user.bannedReason || 'Terms violation'}`);
    }

    if (user.isDeactivated) {
      throw ApiError.forbidden('This account has been deactivated');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    if (user.isVerified && env.ADMIN_EMAILS.includes(user.email.toLowerCase()) && user.role !== 'admin') {
      user.role = 'admin';
    }

    const accessToken = generateAccessToken(user._id, user.role);
    const refreshToken = generateRefreshToken(user._id);

    user.refreshToken = hashOtp(refreshToken);
    await user.save();

    return {
      user: user.toAuthUser(),
      accessToken,
      refreshToken,
    };
  }

  /**
   * Refresh access token using HttpOnly refresh token
   */
  static async refresh(token) {
    if (!token) {
      throw ApiError.unauthorized('No refresh token provided');
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(token);
    } catch {
      throw ApiError.unauthorized('Invalid or expired refresh token');
    }

    const user = await User.findById(decoded.userId).select('+refreshToken');
    if (!user || user.refreshToken !== hashOtp(token)) {
      throw ApiError.unauthorized('Refresh token is invalid or has been revoked');
    }

    if (user.isBanned || user.isDeactivated) {
      throw ApiError.forbidden('Account access revoked');
    }

    const newAccessToken = generateAccessToken(user._id, user.role);
    const newRefreshToken = generateRefreshToken(user._id);

    user.refreshToken = hashOtp(newRefreshToken);
    await user.save();

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      user: user.toAuthUser(),
    };
  }

  /**
   * Logout user by invalidating the refresh token
   */
  static async logout(userId) {
    if (userId) {
      await User.findByIdAndUpdate(userId, { refreshToken: null });
    }
  }

  /**
   * Get current authenticated user profile
   */
  static async getMe(userId) {
    const user = await User.findById(userId).populate('institution', 'name slug logoUrl');
    if (!user) {
      throw ApiError.notFound('User profile');
    }
    return user.toAuthUser();
  }

  /**
   * Update user profile information
   */
  static async updateProfile(userId, updateData) {
    const user = await User.findById(userId);
    if (!user) {
      throw ApiError.notFound('User');
    }

    const allowed = [
      'name',
      'bio',
      'avatarUrl',
      'phoneNumber',
      'city',
      'state',
      'country',
      'neighbourhood',
      'institutionName',
      'notifyByEmail',
      'notifyInApp',
    ];

    allowed.forEach((field) => {
      if (updateData[field] !== undefined) {
        if (field === 'institutionName' && updateData[field] !== user.institutionName) {
          user.institutionVerified = false;
        }
        user[field] = updateData[field];
      }
    });

    user.trustScore = calculateTrustScore(user);
    await user.save();
    return user.toAuthUser();
  }

  /**
   * Send password reset 6-digit OTP
   */
  static async forgotPassword(email) {
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      // Do not reveal whether account exists
      return { emailDeliveryMode: 'smtp' };
    }

    const otp = generateSixDigitOtp();
    user.resetToken = hashOtp(otp);
    user.resetTokenExpiry = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    const mailResult = await sendPasswordResetOtpEmail({
      to: user.email,
      name: user.name,
      otp,
    });

    return { emailDeliveryMode: mailResult.deliveredVia };
  }

  /**
   * Reset password with 6-digit OTP
   */
  static async resetPassword({ email, otp, newPassword }) {
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select(
      '+resetToken +resetTokenExpiry +passwordHash'
    );
    if (!user || !user.resetToken || !user.resetTokenExpiry) {
      throw ApiError.badRequest('Invalid or expired password reset request.');
    }

    if (user.resetTokenExpiry < new Date()) {
      throw ApiError.badRequest('Your password reset code has expired. Request a new one.');
    }

    if (hashOtp(otp) !== user.resetToken) {
      throw ApiError.badRequest('Invalid 6-digit reset code.');
    }

    user.passwordHash = newPassword;
    user.resetToken = null;
    user.resetTokenExpiry = null;
    user.refreshToken = null;
    await user.save();
  }

  /**
   * Update user location (GPS or manual selection)
   */
  static async updateLocation(
    userId,
    { longitude, latitude, locationLabel, city, state, country, neighbourhood }
  ) {
    const user = await User.findById(userId);
    if (!user) {
      throw ApiError.notFound('User');
    }

    user.location = {
      type: 'Point',
      coordinates: [longitude, latitude],
    };

    if (locationLabel) user.locationLabel = locationLabel;
    if (city) user.city = city;
    if (state) user.state = state;
    if (country) user.country = country;
    if (neighbourhood !== undefined) user.neighbourhood = neighbourhood;

    user.trustScore = calculateTrustScore(user);
    await user.save();
    return user.toAuthUser();
  }

  /**
   * Send password reset 6-digit OTP
   */
  static async forgotPassword(email) {
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      // Do not reveal whether account exists
      return { emailDeliveryMode: 'smtp' };
    }

    const otp = generateSixDigitOtp();
    user.resetToken = hashOtp(otp);
    user.resetTokenExpiry = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    const mailResult = await sendPasswordResetOtpEmail({
      to: user.email,
      name: user.name,
      otp,
    });

    return { emailDeliveryMode: mailResult.deliveredVia };
  }

  /**
   * Reset password with 6-digit OTP
   */
  static async resetPassword({ email, otp, newPassword }) {
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select(
      '+resetToken +resetTokenExpiry +passwordHash'
    );
    if (!user || !user.resetToken || !user.resetTokenExpiry) {
      throw ApiError.badRequest('Invalid or expired password reset request.');
    }

    if (user.resetTokenExpiry < new Date()) {
      throw ApiError.badRequest('Your password reset code has expired. Request a new one.');
    }

    if (hashOtp(otp) !== user.resetToken) {
      throw ApiError.badRequest('Invalid 6-digit reset code.');
    }

    user.passwordHash = newPassword;
    user.resetToken = null;
    user.resetTokenExpiry = null;
    user.refreshToken = null;
    await user.save();
  }

  /**
   * Change user password
   */
  static async changePassword(userId, currentPassword, newPassword) {
    const user = await User.findById(userId).select('+passwordHash');
    if (!user) {
      throw ApiError.notFound('User');
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      throw ApiError.badRequest('Current password does not match');
    }

    user.passwordHash = newPassword;
    await user.save();
  }

  /**
   * Deactivate user account (hides active listings and revokes refresh session)
   */
  static async deactivateAccount(userId, password) {
    const user = await User.findById(userId).select('+passwordHash');
    if (!user) throw ApiError.notFound('User');

    const isMatch = await user.comparePassword(password);
    if (!isMatch) throw ApiError.unauthorized('Incorrect password');

    user.isDeactivated = true;
    user.refreshToken = null;
    await user.save();

    await Listing.updateMany(
      { owner: userId, status: 'active' },
      { $set: { status: 'inactive' } }
    );
  }

  /**
   * Permanently delete user account (blocks if open active exchanges exist)
   */
  static async deleteAccount(userId, password) {
    const user = await User.findById(userId).select('+passwordHash');
    if (!user) throw ApiError.notFound('User');

    const isMatch = await user.comparePassword(password);
    if (!isMatch) throw ApiError.unauthorized('Incorrect password');

    const openExchange = await Exchange.findOne({
      $or: [{ provider: userId }, { requester: userId }],
      status: { $in: ['confirmed', 'in_progress', 'return_pending', 'disputed'] },
    });

    if (openExchange) {
      throw ApiError.badRequest(
        'Please complete or cancel your active exchanges before deleting your account.'
      );
    }

    await Listing.updateMany({ owner: userId }, { $set: { status: 'inactive' } });
    await User.findByIdAndDelete(userId);
  }
}
