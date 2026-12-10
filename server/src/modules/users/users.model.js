/**
 * modules/users/users.model.js
 *
 * Mongoose schema and model for Users.
 *
 * Features:
 * - Secure password hashing with bcryptjs
 * - GeoJSON 2dsphere index for proximity searches & local community discovery
 * - Public profile transformation (hides sensitive fields)
 * - Trust score & reputation metrics
 */

import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    // ── Identity ─────────────────────────────────────────────────────────────
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [60, 'Name cannot exceed 60 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address'],
    },
    passwordHash: {
      type: String,
      select: false, // Don't return password hash in regular queries
    },
    avatarUrl: {
      type: String,
      default: null,
    },
    bio: {
      type: String,
      maxlength: [500, 'Bio cannot exceed 500 characters'],
      default: '',
    },
    phoneNumber: {
      type: String,
      trim: true,
      default: null,
    },

    // ── Auth & Role ──────────────────────────────────────────────────────────
    role: {
      type: String,
      enum: ['user', 'moderator', 'admin'],
      default: 'user',
    },
    authProvider: {
      type: String,
      enum: ['local', 'google', 'github'],
      default: 'local',
    },
    oauthId: {
      type: String,
      default: null,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    verifyToken: {
      type: String,
      default: null,
      select: false,
    },
    verifyOtpHash: {
      type: String,
      default: null,
      select: false,
    },
    verifyOtpExpiry: {
      type: Date,
      default: null,
      select: false,
    },
    verifyOtpAttempts: {
      type: Number,
      default: 0,
      select: false,
    },
    resetToken: {
      type: String,
      default: null,
      select: false,
    },
    resetTokenExpiry: {
      type: Date,
      default: null,
      select: false,
    },
    refreshToken: {
      type: String,
      default: null,
      select: false,
    },

    // ── Affiliations ─────────────────────────────────────────────────────────
    institution: {
      type: Schema.Types.ObjectId,
      ref: 'Institution',
      default: null,
    },
    institutionName: {
      type: String,
      trim: true,
      maxlength: [120, 'Institution name cannot exceed 120 characters'],
      default: '',
    },
    institutionVerified: {
      type: Boolean,
      default: false,
    },
    communities: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Community',
      },
    ],

    // ── Geospatial Location (GeoJSON Point) ──────────────────────────────────
    // Format: [longitude, latitude]
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [lng, lat]
        default: [0, 0],
      },
    },
    locationLabel: {
      type: String,
      default: '',
    },
    city: {
      type: String,
      default: '',
    },
    state: {
      type: String,
      default: '',
    },
    country: {
      type: String,
      default: '',
    },
    neighbourhood: {
      type: String,
      default: '',
    },

    // ── Trust & Reputation (Earned over time, starts at 0) ───────────────────
    trustScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    totalExchanges: {
      type: Number,
      default: 0,
    },
    cancelledAfterAcceptCount: {
      type: Number,
      default: 0,
    },
    damagedReturnCount: {
      type: Number,
      default: 0,
    },
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    totalReviews: {
      type: Number,
      default: 0,
    },

    // ── Preferences & Safety ─────────────────────────────────────────────────
    notifyByEmail: {
      type: Boolean,
      default: true,
    },
    notifyInApp: {
      type: Boolean,
      default: true,
    },
    isBanned: {
      type: Boolean,
      default: false,
    },
    bannedReason: {
      type: String,
      default: null,
    },
    isDeactivated: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        delete ret.passwordHash;
        delete ret.refreshToken;
        delete ret.verifyToken;
        delete ret.verifyOtpHash;
        delete ret.verifyOtpExpiry;
        delete ret.verifyOtpAttempts;
        delete ret.resetToken;
        delete ret.resetTokenExpiry;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// ── Indexes ────────────────────────────────────────────────────────────────
userSchema.index({ location: '2dsphere' });
userSchema.index({ institution: 1 });
userSchema.index({ role: 1 });

// ── Password Hash Middleware ───────────────────────────────────────────────
userSchema.pre('save', async function (next) {
  // Only hash password if it has been modified (or is new)
  if (!this.isModified('passwordHash') || !this.passwordHash) {
    return next();
  }

  try {
    const salt = await bcrypt.genSalt(12);
    this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// ── Instance Methods ───────────────────────────────────────────────────────
/**
 * Compares plain text password against stored hash
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.passwordHash) return false;
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

/**
 * Returns safe public representation for other users to view
 */
userSchema.methods.toPublicProfile = function () {
  return {
    id: this._id,
    _id: this._id,
    name: this.name,
    avatarUrl: this.avatarUrl,
    bio: this.bio,
    city: this.city,
    state: this.state,
    country: this.country,
    neighbourhood: this.neighbourhood,
    locationLabel: this.locationLabel,
    isVerified: this.isVerified,
    institution: this.institution,
    institutionName: this.institutionName,
    institutionVerified: this.institutionVerified,
    trustScore: this.trustScore,
    totalExchanges: this.totalExchanges,
    averageRating: this.averageRating,
    totalReviews: this.totalReviews,
    createdAt: this.createdAt,
  };
};

/**
 * Returns safe authenticated user profile (includes own email, phone, and coordinates)
 */
userSchema.methods.toAuthUser = function () {
  return {
    id: this._id,
    _id: this._id,
    name: this.name,
    email: this.email,
    phoneNumber: this.phoneNumber,
    avatarUrl: this.avatarUrl,
    bio: this.bio,
    role: this.role,
    isVerified: this.isVerified,
    city: this.city,
    state: this.state,
    country: this.country,
    neighbourhood: this.neighbourhood,
    locationLabel: this.locationLabel,
    location: this.location,
    institution: this.institution,
    institutionName: this.institutionName,
    institutionVerified: this.institutionVerified,
    trustScore: this.trustScore,
    totalExchanges: this.totalExchanges,
    averageRating: this.averageRating,
    totalReviews: this.totalReviews,
    notifyByEmail: this.notifyByEmail,
    notifyInApp: this.notifyInApp,
    createdAt: this.createdAt,
  };
};

const User = mongoose.model('User', userSchema);
export default User;

