/**
 * modules/admin/admin.routes.js
 *
 * Protected moderation & administration endpoints.
 */

import { Router } from 'express';
import { AdminController } from './admin.controller.js';
import { protect, restrictTo } from '../../middleware/auth.js';

const router = Router();

// Every admin route requires a valid JWT AND admin or moderator role in MongoDB
router.use(protect, restrictTo('admin', 'moderator'));

router.get('/stats', AdminController.getStats);
router.get('/reports', AdminController.getReports);
router.patch('/reports/:id', AdminController.updateReport);
router.get('/disputes', AdminController.getDisputes);
router.put('/disputes/:id/resolve', AdminController.resolveDispute);
router.get('/users', AdminController.getUsers);
router.put('/users/:id/ban', AdminController.toggleBan);
router.put('/users/:id/verify-institution', AdminController.verifyInstitution);
router.patch('/users/:id/role', restrictTo('admin'), AdminController.updateUserRole);
router.get('/listings', AdminController.getListings);
router.delete('/listings/:id', AdminController.takeDownListing);

export default router;

