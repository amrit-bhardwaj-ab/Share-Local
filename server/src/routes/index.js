/**
 * routes/index.js
 *
 * Central router — registers all module routes under /api/v1.
 */

import { Router } from 'express';
import authRoutes from '../modules/auth/auth.routes.js';
import categoryRoutes from '../modules/categories/category.routes.js';
import listingRoutes from '../modules/listings/listing.routes.js';
import requestRoutes from '../modules/requests/requests.routes.js';
import exchangeRoutes from '../modules/exchanges/exchanges.routes.js';
import messagingRoutes from '../modules/messaging/messaging.routes.js';
import reviewRoutes from '../modules/reviews/reviews.routes.js';
import locationRoutes from '../modules/location/location.routes.js';
import reportRoutes from '../modules/reports/reports.routes.js';
import adminRoutes from '../modules/admin/admin.routes.js';
import communitiesRoutes from '../modules/communities/communities.routes.js';
import notificationsRoutes from '../modules/notifications/notifications.routes.js';
import needsRoutes from '../modules/needs/needs.routes.js';

export const router = Router();

// ── Health / Status ───────────────────────────────────────────────────────
router.get('/status', (req, res) => {
  res.json({
    success: true,
    message: 'ShareLocal API v1',
    version: '1.0.0',
    modules: {
      auth: 'ready',
      users: 'ready',
      categories: 'ready',
      listings: 'ready',
      requests: 'ready',
      exchanges: 'ready',
      messaging: 'ready',
      reviews: 'ready',
      institutions: 'ready',
      communities: 'ready',
      notifications: 'ready',
      needs: 'ready',
      ai: 'pending',
      admin: 'ready',
    },
  });
});

// ── Register Module Routes ────────────────────────────────────────────────
router.use('/auth', authRoutes);
router.use('/users', authRoutes);
router.use('/categories', categoryRoutes);
router.use('/listings', listingRoutes);
router.use('/requests', requestRoutes);
router.use('/exchanges', exchangeRoutes);
router.use('/conversations', messagingRoutes);
router.use('/messages', messagingRoutes);
router.use('/reviews', reviewRoutes);
router.use('/location', locationRoutes);
router.use('/reports', reportRoutes);
router.use('/admin', adminRoutes);
router.use('/communities', communitiesRoutes);
router.use('/institutions', communitiesRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/needs', needsRoutes);
