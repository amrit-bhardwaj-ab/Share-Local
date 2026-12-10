/**
 * modules/exchanges/exchanges.model.js
 *
 * Mongoose schema and model for Confirmed Exchanges.
 * Tracks the complete lifecycle: Handover -> In-Use -> Return -> Completed.
 */

import mongoose from 'mongoose';

const { Schema } = mongoose;

const exchangeSchema = new Schema(
  {
    request: {
      type: Schema.Types.ObjectId,
      ref: 'Request',
      required: true,
      unique: true,
    },
    listing: {
      type: Schema.Types.ObjectId,
      ref: 'Listing',
      required: true,
    },
    provider: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    requester: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    exchangeMode: {
      type: String,
      enum: ['give', 'lend', 'rent', 'sell', 'service'],
      required: true,
    },
    status: {
      type: String,
      enum: [
        'confirmed',      // Request accepted, handover not yet done
        'in_progress',    // Item handed over / service active
        'return_pending', // Return initiated (for lend/rent)
        'completed',      // Fully completed & closed
        'cancelled',
        'disputed',
      ],
      default: 'confirmed',
    },

    // Timeline timestamps
    agreedDate: { type: Date, default: Date.now },
    handoverDate: { type: Date, default: null },
    returnDueDate: { type: Date, default: null },
    returnedDate: { type: Date, default: null },
    completedDate: { type: Date, default: null },

    // Financial
    amountPaid: { type: Number, default: 0 },
    currency: { type: String, default: 'INR' },

    // Confirmations & In-Person Handshake PINs
    providerConfirmed: { type: Boolean, default: false },
    requesterConfirmed: { type: Boolean, default: false },
    conditionVerifiedByRequester: { type: Boolean, default: false },
    handoverPin: { type: String, default: null },
    returnPin: { type: String, default: null },
    meetupLocation: { type: String, trim: true, maxlength: 200, default: '' },
    meetupTime: { type: String, trim: true, maxlength: 100, default: '' },
    disputeReason: { type: String, trim: true, maxlength: 500, default: '' },
    conditionOnReturn: {
      type: String,
      enum: ['as_expected', 'good', 'minor_wear', 'damaged', 'not_applicable'],
      default: 'not_applicable',
    },
    notes: { type: String, default: '' },

    // Audit Event Timeline
    timeline: [
      {
        event: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        actor: { type: Schema.Types.ObjectId, ref: 'User' },
        note: { type: String, default: '' },
      },
    ],
  },
  { timestamps: true }
);

exchangeSchema.index({ provider: 1, status: 1 });
exchangeSchema.index({ requester: 1, status: 1 });
exchangeSchema.index({ listing: 1 });
exchangeSchema.index({ returnDueDate: 1 });

const Exchange = mongoose.model('Exchange', exchangeSchema);
export default Exchange;

