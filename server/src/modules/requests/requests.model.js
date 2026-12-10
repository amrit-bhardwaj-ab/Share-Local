/**
 * modules/requests/requests.model.js
 *
 * Mongoose schema and model for Exchange Requests.
 * Captures mode-specific terms (buy offer/payment, rental/lending duration & dates, service booking mode).
 */

import mongoose from 'mongoose';

const { Schema } = mongoose;

const requestSchema = new Schema(
  {
    listing: {
      type: Schema.Types.ObjectId,
      ref: 'Listing',
      required: [true, 'Listing is required'],
    },
    requester: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Requester is required'],
    },
    provider: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Provider is required'],
    },
    exchangeMode: {
      type: String,
      enum: ['give', 'lend', 'rent', 'sell', 'service'],
      required: true,
    },
    message: {
      type: String,
      maxlength: [500, 'Message cannot exceed 500 characters'],
      default: '',
    },
    proposedDate: {
      type: Date,
      default: null,
    },
    proposedDuration: {
      type: Number,
      default: 1,
    },
    durationUnit: {
      type: String,
      enum: ['hours', 'days', 'weeks', 'sessions', 'not_applicable'],
      default: 'not_applicable',
    },
    proposedPrice: {
      type: Number,
      default: 0,
    },
    totalEstimatedAmount: {
      type: Number,
      default: 0,
    },
    preferredPaymentMethod: {
      type: String,
      enum: ['upi', 'cash', 'free', 'not_applicable'],
      default: 'not_applicable',
    },
    preferredServiceMode: {
      type: String,
      enum: ['in_person', 'online', 'not_applicable'],
      default: 'not_applicable',
    },
    depositAgreed: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'cancelled', 'completed'],
      default: 'pending',
    },
    rejectionReason: {
      type: String,
      default: null,
    },
    // Auto-expire unanswered requests after 7 days
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  },
  { timestamps: true }
);

// ── Indexes ────────────────────────────────────────────────────────────────
requestSchema.index({ listing: 1, status: 1 });
requestSchema.index({ requester: 1, status: 1 });
requestSchema.index({ provider: 1, status: 1 });
requestSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL index

const Request = mongoose.model('Request', requestSchema);
export default Request;
