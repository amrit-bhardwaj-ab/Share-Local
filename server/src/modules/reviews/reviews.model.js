/**
 * modules/reviews/reviews.model.js
 *
 * Mongoose schema and model for Exchange Reviews & Community Ratings.
 * Reputation is earned strictly from verified, completed exchanges.
 */

import mongoose from 'mongoose';

const { Schema } = mongoose;

const reviewSchema = new Schema(
  {
    exchange: {
      type: Schema.Types.ObjectId,
      ref: 'Exchange',
      required: [true, 'Exchange reference is required'],
    },
    reviewer: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reviewer is required'],
    },
    reviewee: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reviewee is required'],
    },
    listing: {
      type: Schema.Types.ObjectId,
      ref: 'Listing',
      required: [true, 'Listing reference is required'],
    },
    rating: {
      type: Number,
      required: [true, 'Rating is required'],
      min: [1, 'Rating must be at least 1 star'],
      max: [5, 'Rating cannot exceed 5 stars'],
    },
    comment: {
      type: String,
      trim: true,
      maxlength: [1000, 'Comment cannot exceed 1000 characters'],
      default: '',
    },
    tags: [
      {
        type: String,
        enum: [
          'reliable',
          'great_condition',
          'punctual',
          'friendly',
          'as_described',
          'fast_response',
          'recommended',
        ],
      },
    ],
    wouldExchangeAgain: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Strictly one review per reviewer per exchange
reviewSchema.index({ exchange: 1, reviewer: 1 }, { unique: true });
reviewSchema.index({ reviewee: 1, createdAt: -1 });
reviewSchema.index({ listing: 1 });

const Review = mongoose.model('Review', reviewSchema);
export default Review;

