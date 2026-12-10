/**
 * modules/listings/listing.routes.js
 *
 * Route definitions for marketplace listings.
 */

import { Router } from 'express';
import { ListingController } from './listing.controller.js';
import { protect, optionalAuth, requireVerifiedEmail } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { uploadListingImages } from '../../middleware/upload.js';
import { createListingSchema, updateListingSchema } from './listing.validator.js';

const router = Router();

// ── Public Routes (Discovery & Browsing) ───────────────────────────────────
router.get('/', optionalAuth, ListingController.getAll);

// ── Protected User Listings ────────────────────────────────────────────────
router.get('/my', protect, ListingController.getMyListings);
router.get('/:id', optionalAuth, ListingController.getById);

router.post(
  '/upload-images',
  protect,
  requireVerifiedEmail,
  uploadListingImages.array('images', 6),
  ListingController.uploadImages
);
router.post(
  '/',
  protect,
  requireVerifiedEmail,
  validate(createListingSchema),
  ListingController.create
);
router.patch('/:id', protect, validate(updateListingSchema), ListingController.update);
router.delete('/:id', protect, ListingController.delete);

export default router;
