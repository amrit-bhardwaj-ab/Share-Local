/**
 * modules/messaging/messaging.validator.js
 *
 * Zod validation schemas for conversations and messages.
 */

import { z } from 'zod';

export const startConversationSchema = z.object({
  recipientId: z.string({ required_error: 'Recipient ID is required' }),
  listingId: z.string().optional().nullable(),
  exchangeId: z.string().optional().nullable(),
  initialMessage: z
    .string({ required_error: 'Initial message is required' })
    .min(1, 'Message cannot be empty')
    .max(2000, 'Message cannot exceed 2000 characters')
    .trim(),
});

export const sendMessageSchema = z.object({
  text: z
    .string({ required_error: 'Message text is required' })
    .min(1, 'Message cannot be empty')
    .max(2000, 'Message cannot exceed 2000 characters')
    .trim(),
});

