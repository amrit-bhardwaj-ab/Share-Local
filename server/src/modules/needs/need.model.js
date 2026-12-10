/**
 * modules/needs/need.model.js
 *
 * Public "Looking For" / Need Requests posted by neighbours who cannot find
 * a specific item or service nearby.
 */

import mongoose from 'mongoose';

const { Schema } = mongoose;

const needResponseSchema = new Schema(
  {
    responder: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 600,
    },
    listing: {
      type: Schema.Types.ObjectId,
      ref: 'Listing',
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const needSchema = new Schema(
  {
    title: {
      type: String,
      required: [true, 'Need title is required'],
      trim: true,
      minlength: [4, 'Title must be at least 4 characters'],
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [1500, 'Description cannot exceed 1500 characters'],
    },
    category: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    exchangeMode: {
      type: String,
      enum: ['give', 'lend', 'rent', 'sell', 'service'],
      default: 'lend',
    },
    urgency: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    budgetMax: {
      type: Number,
      min: 0,
      default: 0,
    },
    neededUntil: {
      type: Date,
      default: null,
    },
    city: {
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
    seeker: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['open', 'fulfilled', 'closed'],
      default: 'open',
    },
    responses: [needResponseSchema],
    fulfilledBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    fulfilledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

needSchema.index({ location: '2dsphere' });
needSchema.index({ status: 1, exchangeMode: 1, createdAt: -1 });
needSchema.index({ seeker: 1, status: 1 });

const Need = mongoose.model('Need', needSchema);
export default Need;

