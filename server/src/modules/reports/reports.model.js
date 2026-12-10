/**
 * modules/reports/reports.model.js
 *
 * Safety & moderation report model for flagging unsafe meetups,
 * suspicious listings, or user misconduct.
 */

import mongoose from 'mongoose';

const { Schema } = mongoose;

const reportSchema = new Schema(
  {
    reporter: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    targetType: {
      type: String,
      enum: ['listing', 'user', 'exchange'],
      required: true,
    },
    targetId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    reason: {
      type: String,
      enum: [
        'safety_concern',
        'suspected_scam',
        'inappropriate_behavior',
        'item_misrepresented',
        'no_show',
        'spam',
        'other',
      ],
      required: true,
    },
    details: {
      type: String,
      trim: true,
      maxlength: 1000,
      required: [true, 'Please describe the issue'],
    },
    status: {
      type: String,
      enum: ['open', 'under_review', 'resolved', 'dismissed'],
      default: 'open',
    },
  },
  { timestamps: true }
);

reportSchema.index({ reporter: 1, createdAt: -1 });
reportSchema.index({ targetType: 1, targetId: 1 });

const Report = mongoose.model('Report', reportSchema);
export default Report;

