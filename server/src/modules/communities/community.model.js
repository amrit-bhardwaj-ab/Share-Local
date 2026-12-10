/**
 * modules/communities/community.model.js
 *
 * Mongoose schema for Colleges, Universities, Workplaces, and Neighbourhood Communities.
 * Supports open join, invite codes, institutional domain email verification, and admin approval.
 */

import mongoose from 'mongoose';

const { Schema } = mongoose;

const memberSubSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['admin', 'moderator', 'member'],
      default: 'member',
    },
    status: {
      type: String,
      enum: ['active', 'pending'],
      default: 'active',
    },
    verifiedMethod: {
      type: String,
      enum: ['open', 'invite_code', 'domain_email', 'admin_approval', 'creator'],
      default: 'open',
    },
    verifiedEmail: {
      type: String,
      default: null,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const communitySchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Community or institution name is required'],
      trim: true,
      minlength: 3,
      maxlength: 120,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: 1000,
    },
    type: {
      type: String,
      enum: ['college', 'university', 'neighbourhood', 'workplace', 'interest'],
      required: true,
    },
    joinPolicy: {
      type: String,
      enum: ['open', 'invite_code', 'domain_email', 'admin_approval'],
      default: 'open',
    },
    inviteCode: {
      type: String,
      trim: true,
      uppercase: true,
      default: null,
      select: false,
    },
    allowedEmailDomains: [
      {
        type: String,
        lowercase: true,
        trim: true,
      },
    ],
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
    },
    state: {
      type: String,
      trim: true,
      default: '',
    },
    neighbourhood: {
      type: String,
      trim: true,
      default: '',
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        default: [0, 0],
      },
    },
    creator: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    members: [memberSubSchema],
    isVerifiedInstitution: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

communitySchema.index({ location: '2dsphere' });
communitySchema.index({ type: 1, city: 1 });
communitySchema.index({ 'members.user': 1, 'members.status': 1 });

const Community = mongoose.model('Community', communitySchema);
export default Community;

