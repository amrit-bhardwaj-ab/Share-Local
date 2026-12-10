/**
 * middleware/auth.js
 *
 * Authentication and authorization middleware.
 *
 * Verifies JWT access tokens and populates req.user.
 */

import { verifyAccessToken } from '../utils/tokenUtils.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import User from '../modules/users/users.model.js';

/**
 * protect — requires a valid JWT to access the route.
 * Attaches req.user with the user document.
 *
 * Format: Authorization: Bearer <access_token>
 */
export const protect = asyncHandler(async (req, res, next) => {
  let token;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  }

  if (!token) {
    throw ApiError.unauthorized('Authentication required to access this resource');
  }

  // Verify the token
  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Access token expired', [], 'TOKEN_EXPIRED');
    }
    throw new ApiError(401, 'Invalid authentication token', [], 'INVALID_TOKEN');
  }

  const user = await User.findById(decoded.userId);
  if (!user) {
    throw ApiError.unauthorized('User associated with this token no longer exists');
  }

  if (user.isBanned) {
    throw ApiError.forbidden(`Account suspended: ${user.bannedReason || 'Terms violation'}`);
  }

  if (user.isDeactivated) {
    throw ApiError.forbidden('Account has been deactivated');
  }

  // Attach user to request
  req.user = {
    userId: user._id.toString(),
    _id: user._id,
    role: user.role,
    email: user.email,
    name: user.name,
    isVerified: user.isVerified,
    userDoc: user,
  };

  next();
});

/**
 * requireVerifiedEmail — ensures user has completed email OTP verification
 * before publishing listings or sending exchange requests.
 */
export const requireVerifiedEmail = (req, res, next) => {
  if (!req.user?.isVerified) {
    return next(
      new ApiError(
        403,
        'Please verify your email address with the 6-digit OTP code before performing this action.',
        [],
        'EMAIL_NOT_VERIFIED'
      )
    );
  }
  next();
};

/**
 * restrictTo — limits access to users with specific roles.
 */
export const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(ApiError.forbidden(`Access restricted to: ${roles.join(', ')}`));
    }
    next();
  };
};

/**
 * optionalAuth — attaches req.user if a valid token is present,
 * but does NOT reject guest requests.
 */
export const optionalAuth = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const token = authHeader.split(' ')[1];
      const decoded = verifyAccessToken(token);
      const user = await User.findById(decoded.userId);
      if (user && !user.isBanned && !user.isDeactivated) {
        req.user = {
          userId: user._id.toString(),
          _id: user._id,
          role: user.role,
          email: user.email,
          name: user.name,
          userDoc: user,
        };
      }
    } catch {
      req.user = null;
    }
  } else {
    req.user = null;
  }
  next();
});
