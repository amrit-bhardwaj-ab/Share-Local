/**
 * modules/reviews/reviews.routes.js
 */

import { Router } from 'express';
import { ReviewsController } from './reviews.controller.js';
import { protect } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createReviewSchema } from './reviews.validator.js';

const router = Router();

// Public routes for reading reviews
router.get('/user/:userId', ReviewsController.getUserReviews);
router.get('/listing/:listingId', ReviewsController.getListingReviews);

// Protected routes for posting reviews
router.post('/', protect, validate(createReviewSchema), ReviewsController.create);

export default router;

