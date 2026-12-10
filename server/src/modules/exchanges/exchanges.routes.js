/**
 * modules/exchanges/exchanges.routes.js
 */

import { Router } from 'express';
import { ExchangesController } from './exchanges.controller.js';
import { protect } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { handoverSchema, confirmReturnSchema } from '../requests/requests.validator.js';

const router = Router();

router.use(protect);

router.get('/', ExchangesController.getMyExchanges);
router.get('/:id', ExchangesController.getById);
router.put('/:id/meetup', ExchangesController.updateMeetupPlan);
router.put('/:id/handover', validate(handoverSchema), ExchangesController.confirmHandover);
router.put('/:id/return-initiate', ExchangesController.initiateReturn);
router.put('/:id/return-confirm', validate(confirmReturnSchema), ExchangesController.confirmReturn);
router.put('/:id/complete', ExchangesController.complete);
router.put('/:id/cancel', ExchangesController.cancel);
router.put('/:id/dispute', ExchangesController.dispute);

export default router;
