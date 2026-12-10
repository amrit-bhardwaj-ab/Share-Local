/**
 * modules/messaging/conversation.model.js
 *
 * Mongoose schema and model for Conversations.
 * Supports 1-on-1 dialogue between two community members, optionally linked to a listing or exchange.
 */

import mongoose from 'mongoose';

const { Schema } = mongoose;

const conversationSchema = new Schema(
  {
    participants: [
      {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
      },
    ],
    listing: {
      type: Schema.Types.ObjectId,
      ref: 'Listing',
      default: null,
    },
    exchange: {
      type: Schema.Types.ObjectId,
      ref: 'Exchange',
      default: null,
    },
    lastMessage: {
      text: { type: String, default: '' },
      sender: { type: Schema.Types.ObjectId, ref: 'User' },
      createdAt: { type: Date, default: Date.now },
    },
    lastActivityAt: {
      type: Date,
      default: Date.now,
    },
    // Map of userId -> unread message count
    unreadCounts: {
      type: Map,
      of: Number,
      default: {},
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

conversationSchema.index({ participants: 1 });
conversationSchema.index({ lastActivityAt: -1 });
conversationSchema.index({ listing: 1 });

const Conversation = mongoose.model('Conversation', conversationSchema);
export default Conversation;

