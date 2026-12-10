/**
 * modules/listings/listing.model.js
 *
 * Mongoose schema and model for Marketplace Listings (Items & Services).
 *
 * Supports:
 * - Both Items and Services in one unified collection
 * - All exchange modes: Give (Free), Lend, Rent, Sell, and Services
 * - Mode-specific metadata (rental/lending terms, sale details, service details)
 * - Visibility scoping (public vs community_only)
 * - Geospatial queries via 2dsphere index on location coordinates
 * - Full-text search on title, description, and tags
 */

import mongoose from 'mongoose';

const { Schema } = mongoose;

const listingSchema = new Schema(
  {
    // ── Core Details ─────────────────────────────────────────────────────────
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    listingType: {
      type: String,
      enum: ['item', 'service'],
      required: [true, 'Listing type (item or service) is required'],
    },
    category: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
    },
    tags: [
      {
        type: String,
        trim: true,
        lowercase: true,
      },
    ],

    // ── Exchange Mode & Visibility ───────────────────────────────────────────
    exchangeMode: {
      type: String,
      enum: ['give', 'lend', 'rent', 'sell', 'service'],
      required: [true, 'Exchange mode is required'],
    },
    visibility: {
      type: String,
      enum: ['public', 'community_only'],
      default: 'public',
    },
    community: {
      type: Schema.Types.ObjectId,
      ref: 'Community',
      default: null,
    },

    // ── Pricing ──────────────────────────────────────────────────────────────
    pricing: {
      isFree: {
        type: Boolean,
        default: false,
      },
      amount: {
        type: Number,
        min: 0,
        default: 0,
      },
      currency: {
        type: String,
        default: 'INR',
      },
      unit: {
        type: String,
        enum: ['flat', 'per_hour', 'per_day', 'per_week', 'per_session', 'negotiable'],
        default: 'flat',
      },
    },

    // ── Item-Specific Attributes ─────────────────────────────────────────────
    condition: {
      type: String,
      enum: ['new', 'like_new', 'good', 'fair', 'poor', 'not_applicable'],
      default: 'good',
    },
    depositRequired: {
      type: Boolean,
      default: false,
    },
    depositAmount: {
      type: Number,
      min: 0,
      default: 0,
    },

    // ── Mode-Specific Details ────────────────────────────────────────────────
    availability: {
      availableFrom: { type: Date, default: null },
      availableUntil: { type: Date, default: null },
      pickupInstructions: { type: String, trim: true, maxlength: 500, default: '' },
    },
    lendingTerms: {
      minDuration: { type: Number, min: 1, default: 1 },
      maxDuration: { type: Number, min: 1, default: 14 },
      durationUnit: {
        type: String,
        enum: ['hours', 'days', 'weeks'],
        default: 'days',
      },
      terms: { type: String, trim: true, maxlength: 1000, default: '' },
    },
    saleDetails: {
      isNegotiable: { type: Boolean, default: false },
      itemAge: { type: String, trim: true, maxlength: 100, default: '' },
      hasBillOrWarranty: { type: Boolean, default: false },
      paymentMethods: {
        type: [String],
        default: ['upi', 'cash'],
      },
    },
    serviceDetails: {
      deliveryMode: {
        type: String,
        enum: ['in_person', 'online', 'both'],
        default: 'in_person',
      },
      serviceAreaKm: { type: Number, min: 1, max: 100, default: 10 },
      workingDays: { type: String, trim: true, maxlength: 120, default: '' },
      workingHours: { type: String, trim: true, maxlength: 120, default: '' },
      experienceNote: { type: String, trim: true, maxlength: 500, default: '' },
    },

    // ── Media ────────────────────────────────────────────────────────────────
    images: [
      {
        url: { type: String, required: true },
        publicId: { type: String, default: null },
      },
    ],

    // ── Geospatial Location (GeoJSON Point) ──────────────────────────────────
    // Coordinates format: [longitude, latitude]
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        required: true,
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
    neighbourhood: {
      type: String,
      default: '',
    },

    // ── Status & Owner ───────────────────────────────────────────────────────
    owner: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Listing must belong to a user'],
    },
    status: {
      type: String,
      enum: ['active', 'reserved', 'completed', 'inactive'],
      default: 'active',
    },

    // ── Engagement Metrics ───────────────────────────────────────────────────
    viewCount: {
      type: Number,
      default: 0,
    },
    requestCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// ── Indexes for Performance & Search ─────────────────────────────────────────
listingSchema.index({ location: '2dsphere' });
listingSchema.index(
  {
    title: 'text',
    description: 'text',
    tags: 'text',
  },
  {
    weights: {
      title: 10,
      tags: 5,
      description: 1,
    },
    name: 'listing_text_search',
  }
);
listingSchema.index({ status: 1, listingType: 1 });
listingSchema.index({ category: 1, status: 1 });
listingSchema.index({ exchangeMode: 1, status: 1 });
listingSchema.index({ owner: 1, status: 1 });
listingSchema.index({ community: 1, status: 1 });
listingSchema.index({ createdAt: -1 });

const Listing = mongoose.model('Listing', listingSchema);
export default Listing;
