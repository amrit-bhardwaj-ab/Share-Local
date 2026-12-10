/**
 * modules/location/location.routes.js
 */

import { Router } from 'express';
import { LocationController } from './location.controller.js';

const router = Router();

router.get('/ip', LocationController.detectFromIp);
router.get('/reverse', LocationController.reverseGeocode);
router.get('/geocode', LocationController.forwardGeocode);

export default router;
