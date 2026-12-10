/**
 * modules/exchanges/exchanges.controller.js
 *
 * HTTP handlers for Exchange Lifecycles.
 */

import { ExchangesService } from './exchanges.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

function getCounterpartyId(exchange, actorId) {
  const providerId = exchange?.provider?._id?.toString?.() || exchange?.provider?.toString?.();
  const requesterId = exchange?.requester?._id?.toString?.() || exchange?.requester?.toString?.();
  return providerId === String(actorId) ? requesterId : providerId;
}

export class ExchangesController {
  static getMyExchanges = asyncHandler(async (req, res) => {
    const { role, status } = req.query;
    const exchanges = await ExchangesService.getMyExchanges(req.user.userId, role, status);
    return sendSuccess(res, 200, 'Exchanges retrieved', exchanges);
  });

  static getById = asyncHandler(async (req, res) => {
    const exchange = await ExchangesService.getExchangeById(req.params.id, req.user.userId);
    return sendSuccess(res, 200, 'Exchange details retrieved', exchange);
  });

  static updateMeetupPlan = asyncHandler(async (req, res) => {
    const exchange = await ExchangesService.updateMeetupPlan(
      req.params.id,
      req.user.userId,
      req.body || {}
    );
    return sendSuccess(res, 200, 'Meetup plan saved', exchange);
  });

  static confirmHandover = asyncHandler(async (req, res) => {
    const exchange = await ExchangesService.confirmHandover(
      req.params.id,
      req.user.userId,
      req.body || {}
    );
    const msg =
      exchange.status === 'completed'
        ? 'Both parties confirmed — exchange completed!'
        : ['sell', 'give', 'service'].includes(exchange.exchangeMode)
        ? 'Handover confirmed! Waiting for the other party to confirm receipt.'
        : 'Handover confirmed';
    await NotificationsService.createAndEmit(req.app?.locals?.io, {
      recipient: getCounterpartyId(exchange, req.user.userId),
      sender: req.user.userId,
      type: exchange.status === 'completed' ? 'exchange_completed' : 'exchange_updated',
      title: exchange.status === 'completed' ? 'Exchange Completed!' : 'Handover Confirmed',
      message: `${msg} (${exchange.listing?.title || 'Listing'})`,
      link: '/requests?tab=deals',
      metadata: { exchangeId: exchange._id },
    });
    return sendSuccess(res, 200, msg, exchange);
  });

  static initiateReturn = asyncHandler(async (req, res) => {
    const exchange = await ExchangesService.initiateReturn(
      req.params.id,
      req.user.userId,
      req.body?.note
    );
    await NotificationsService.createAndEmit(req.app?.locals?.io, {
      recipient: getCounterpartyId(exchange, req.user.userId),
      sender: req.user.userId,
      type: 'exchange_updated',
      title: 'Return Ready for Inspection',
      message: `Borrower initiated return for "${exchange.listing?.title || 'your item'}".`,
      link: '/requests?tab=deals',
      metadata: { exchangeId: exchange._id },
    });
    return sendSuccess(res, 200, 'Return initiated — awaiting owner inspection', exchange);
  });

  static confirmReturn = asyncHandler(async (req, res) => {
    const exchange = await ExchangesService.confirmReturn(
      req.params.id,
      req.user.userId,
      req.body || {}
    );
    await NotificationsService.createAndEmit(req.app?.locals?.io, {
      recipient: getCounterpartyId(exchange, req.user.userId),
      sender: req.user.userId,
      type: 'exchange_completed',
      title: 'Return Verified — Exchange Complete!',
      message: `Return verified for "${exchange.listing?.title || 'your exchange'}". Leave a review!`,
      link: '/requests?tab=deals',
      metadata: { exchangeId: exchange._id },
    });
    return sendSuccess(res, 200, 'Return verified and exchange completed', exchange);
  });

  static complete = asyncHandler(async (req, res) => {
    const exchange = await ExchangesService.completeExchange(
      req.params.id,
      req.user.userId,
      req.body || {}
    );
    const msg =
      exchange.status === 'completed'
        ? 'Both parties confirmed — exchange completed!'
        : 'Your confirmation is recorded! Waiting for the other party to confirm.';
    await NotificationsService.createAndEmit(req.app?.locals?.io, {
      recipient: getCounterpartyId(exchange, req.user.userId),
      sender: req.user.userId,
      type: exchange.status === 'completed' ? 'exchange_completed' : 'exchange_updated',
      title: exchange.status === 'completed' ? 'Exchange Completed!' : 'Counterparty Confirmed Receipt',
      message: `${msg} (${exchange.listing?.title || 'Listing'})`,
      link: '/requests?tab=deals',
      metadata: { exchangeId: exchange._id },
    });
    return sendSuccess(res, 200, msg, exchange);
  });

  static cancel = asyncHandler(async (req, res) => {
    const exchange = await ExchangesService.cancelExchange(
      req.params.id,
      req.user.userId,
      req.body?.reason
    );
    await NotificationsService.createAndEmit(req.app?.locals?.io, {
      recipient: getCounterpartyId(exchange, req.user.userId),
      sender: req.user.userId,
      type: 'exchange_updated',
      title: 'Exchange Cancelled',
      message: `Exchange for "${exchange.listing?.title || 'listing'}" was cancelled.`,
      link: '/requests?tab=deals',
      metadata: { exchangeId: exchange._id },
    });
    return sendSuccess(res, 200, 'Exchange cancelled and listing restored', exchange);
  });

  static dispute = asyncHandler(async (req, res) => {
    const exchange = await ExchangesService.raiseDispute(
      req.params.id,
      req.user.userId,
      req.body?.reason
    );
    await NotificationsService.createAndEmit(req.app?.locals?.io, {
      recipient: getCounterpartyId(exchange, req.user.userId),
      sender: req.user.userId,
      type: 'exchange_updated',
      title: 'Issue Flagged on Exchange',
      message: `An issue was flagged on "${exchange.listing?.title || 'exchange'}". Check details.`,
      link: '/requests?tab=deals',
      metadata: { exchangeId: exchange._id },
    });
    return sendSuccess(res, 200, 'Issue flagged on this exchange', exchange);
  });
}
