/**
 * modules/exchanges/exchanges.service.js
 *
 * Core service for Managing Exchange Lifecycles with:
 * - In-person 4-digit Handover PIN & Return PIN verification
 * - Dual confirmation & condition verification for sell, give, and service deals
 * - Meetup spot/time coordination & dispute flagging
 * - Earned Trust Score recalculation upon completion/cancellation/damage
 */

import Exchange from './exchanges.model.js';
import Listing from '../listings/listing.model.js';
import User from '../users/users.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { calculateTrustScore } from '../../utils/reputationUtils.js';
import { sendActivityNotificationEmail } from '../../utils/mailer.js';

function sanitizeExchangeForViewer(doc, viewerUserId) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  const providerId = obj.provider?._id?.toString?.() || obj.provider?.toString?.();
  const isProvider = providerId === viewerUserId.toString();

  // Security: Only the requester (buyer/borrower) sees the pickup handoverPin
  // until the provider has successfully verified it.
  if (isProvider && !obj.providerConfirmed) {
    obj.handoverPin = null;
  }

  // Security: Only the requester (borrower/renter) sees the returnPin
  // until the owner verifies it on item return.
  if (isProvider && obj.status !== 'completed') {
    obj.returnPin = null;
  }

  return obj;
}

async function recalculateUserReputation(userId) {
  const user = await User.findById(userId);
  if (!user) return;
  user.trustScore = calculateTrustScore(user);
  await user.save();
}

async function finalizeCompletion(exchange) {
  exchange.status = 'completed';
  exchange.completedDate = new Date();

  if (['sell', 'give'].includes(exchange.exchangeMode)) {
    await Listing.findByIdAndUpdate(exchange.listing, { status: 'completed' });
  } else {
    await Listing.findByIdAndUpdate(exchange.listing, { status: 'active' });
  }

  await Promise.all([
    User.findByIdAndUpdate(exchange.provider, { $inc: { totalExchanges: 1 } }),
    User.findByIdAndUpdate(exchange.requester, { $inc: { totalExchanges: 1 } }),
  ]);

  await Promise.all([
    recalculateUserReputation(exchange.provider),
    recalculateUserReputation(exchange.requester),
  ]);
}

export class ExchangesService {
  /**
   * Get user's active and completed exchanges (with PIN privacy applied per role)
   */
  static async getMyExchanges(userId, role = 'all', status) {
    const query = {};

    if (role === 'provider') {
      query.provider = userId;
    } else if (role === 'requester') {
      query.requester = userId;
    } else {
      query.$or = [{ provider: userId }, { requester: userId }];
    }

    if (status && status !== 'all') {
      query.status = status;
    }

    const docs = await Exchange.find(query)
      .sort({ updatedAt: -1 })
      .populate(
        'listing',
        'title images exchangeMode pricing condition depositRequired depositAmount city neighbourhood serviceDetails'
      )
      .populate('provider', 'name avatarUrl trustScore city neighbourhood')
      .populate('requester', 'name avatarUrl trustScore city neighbourhood');

    return docs.map((d) => sanitizeExchangeForViewer(d, userId));
  }

  /**
   * Get exchange details by ID
   */
  static async getExchangeById(exchangeId, userId) {
    const exchange = await Exchange.findById(exchangeId)
      .populate(
        'listing',
        'title description images exchangeMode pricing condition depositRequired depositAmount city neighbourhood serviceDetails'
      )
      .populate('provider', 'name avatarUrl trustScore city neighbourhood bio')
      .populate('requester', 'name avatarUrl trustScore city neighbourhood bio')
      .populate('timeline.actor', 'name avatarUrl');

    if (!exchange) {
      throw ApiError.notFound('Exchange');
    }

    const isParticipant =
      exchange.provider._id.toString() === userId ||
      exchange.requester._id.toString() === userId;

    if (!isParticipant) {
      throw ApiError.forbidden('You are not authorized to view this exchange');
    }

    return sanitizeExchangeForViewer(exchange, userId);
  }

  /**
   * Save agreed public meetup spot and time for safety audit trail
   */
  static async updateMeetupPlan(exchangeId, userId, { meetupLocation, meetupTime }) {
    const exchange = await Exchange.findById(exchangeId);
    if (!exchange) {
      throw ApiError.notFound('Exchange');
    }

    const isParticipant =
      exchange.provider.toString() === userId ||
      exchange.requester.toString() === userId;
    if (!isParticipant) {
      throw ApiError.forbidden('Not authorized');
    }

    if (meetupLocation !== undefined) exchange.meetupLocation = String(meetupLocation).trim();
    if (meetupTime !== undefined) exchange.meetupTime = String(meetupTime).trim();

    exchange.timeline.push({
      event: 'meetup_planned',
      timestamp: new Date(),
      actor: userId,
      note: `Meetup plan updated: ${exchange.meetupLocation || 'TBD'} (${exchange.meetupTime || 'TBD'})`,
    });

    await exchange.save();
    return this.getExchangeById(exchangeId, userId);
  }

  /**
   * Provider confirms handover / delivery / payment received (requires 4-digit PIN when set)
   */
  static async confirmHandover(exchangeId, userId, { note = '', handoverPin = '' } = {}) {
    const exchange = await Exchange.findById(exchangeId).populate('listing', 'serviceDetails');
    if (!exchange) {
      throw ApiError.notFound('Exchange');
    }

    if (exchange.provider.toString() !== userId) {
      throw ApiError.forbidden('Only the provider/seller can confirm handover');
    }

    if (!['confirmed', 'in_progress'].includes(exchange.status)) {
      throw ApiError.badRequest(`Cannot confirm handover for exchange in status: ${exchange.status}`);
    }

    if (exchange.providerConfirmed) {
      throw ApiError.badRequest('You have already confirmed handover/delivery.');
    }

    // Verify in-person 4-digit Handover PIN (unless online-only service)
    const isOnlineService =
      exchange.exchangeMode === 'service' &&
      exchange.listing?.serviceDetails?.deliveryMode === 'online';

    if (exchange.handoverPin && !isOnlineService) {
      if (!handoverPin || String(handoverPin).trim() !== exchange.handoverPin) {
        throw ApiError.badRequest(
          'Invalid 4-digit Handover PIN. Ask the buyer/recipient for the PIN shown on their screen during the meetup.'
        );
      }
    }

    exchange.providerConfirmed = true;
    if (!exchange.handoverDate) {
      exchange.handoverDate = new Date();
    }

    if (['give', 'sell', 'service'].includes(exchange.exchangeMode)) {
      exchange.timeline.push({
        event: 'provider_confirmed',
        timestamp: new Date(),
        actor: userId,
        note:
          note ||
          (exchange.exchangeMode === 'sell'
            ? 'Seller verified Handover PIN and confirmed payment received.'
            : exchange.exchangeMode === 'give'
            ? 'Owner verified Handover PIN and handed over item.'
            : 'Provider confirmed service delivery.'),
      });

      if (exchange.requesterConfirmed) {
        exchange.timeline.push({
          event: 'dual_confirmation_completed',
          timestamp: new Date(),
          actor: userId,
          note: 'Both parties confirmed — exchange completed!',
        });
        await finalizeCompletion(exchange);
      } else {
        exchange.status = 'in_progress';
      }
    } else {
      exchange.status = 'in_progress';
      exchange.timeline.push({
        event: 'handover_confirmed',
        timestamp: new Date(),
        actor: userId,
        note: note || 'Owner verified Handover PIN and handed item to borrower/renter.',
      });
    }

    await exchange.save();
    return this.getExchangeById(exchangeId, userId);
  }

  /**
   * Requester (buyer / recipient / service client) confirms item inspected & received,
   * or Provider confirms when already in_progress.
   * For sell, give, and service: BOTH must confirm before status becomes 'completed'.
   */
  static async completeExchange(
    exchangeId,
    userId,
    { note = '', conditionVerified = true, handoverPin = '' } = {}
  ) {
    const exchange = await Exchange.findById(exchangeId).populate('listing', 'serviceDetails');
    if (!exchange) {
      throw ApiError.notFound('Exchange');
    }

    const isProvider = exchange.provider.toString() === userId;
    const isRequester = exchange.requester.toString() === userId;

    if (!isProvider && !isRequester) {
      throw ApiError.forbidden('Not authorized to confirm this exchange');
    }

    if (!['sell', 'give', 'service'].includes(exchange.exchangeMode)) {
      throw ApiError.badRequest('Use return confirmation to complete lent or rented items.');
    }

    if (!['confirmed', 'in_progress'].includes(exchange.status)) {
      throw ApiError.badRequest(`Cannot confirm exchange in status: ${exchange.status}`);
    }

    if (isProvider) {
      return this.confirmHandover(exchangeId, userId, { note, handoverPin });
    }

    if (isRequester) {
      if (exchange.requesterConfirmed) {
        throw ApiError.badRequest('You have already confirmed receipt. Waiting for the provider.');
      }
      if (!conditionVerified) {
        throw ApiError.badRequest(
          'Please verify that you inspected the item and are satisfied with its condition before confirming.'
        );
      }
      exchange.requesterConfirmed = true;
      exchange.conditionVerifiedByRequester = true;
      exchange.timeline.push({
        event: 'requester_confirmed',
        timestamp: new Date(),
        actor: userId,
        note:
          note ||
          (exchange.exchangeMode === 'sell'
            ? 'Buyer inspected condition and confirmed item receipt.'
            : exchange.exchangeMode === 'give'
            ? 'Recipient inspected and confirmed free item receipt.'
            : 'Requester confirmed service was completed satisfactorily.'),
      });
    }

    if (exchange.providerConfirmed && exchange.requesterConfirmed) {
      exchange.timeline.push({
        event: 'dual_confirmation_completed',
        timestamp: new Date(),
        actor: userId,
        note: 'Both parties confirmed delivery and acceptance — deal completed!',
      });
      await finalizeCompletion(exchange);
    } else {
      exchange.status = 'in_progress';
    }

    await exchange.save();
    return this.getExchangeById(exchangeId, userId);
  }

  /**
   * Borrower/renter notifies provider that item is being returned
   */
  static async initiateReturn(exchangeId, userId, note = '') {
    const exchange = await Exchange.findById(exchangeId);
    if (!exchange) {
      throw ApiError.notFound('Exchange');
    }

    if (exchange.requester.toString() !== userId) {
      throw ApiError.forbidden('Only the borrower/renter can initiate return');
    }

    if (!['lend', 'rent'].includes(exchange.exchangeMode)) {
      throw ApiError.badRequest('Return initiation only applies to lent or rented items');
    }

    if (exchange.status !== 'in_progress') {
      throw ApiError.badRequest(`Cannot initiate return for exchange in status: ${exchange.status}`);
    }

    exchange.status = 'return_pending';
    exchange.requesterConfirmed = true;
    exchange.timeline.push({
      event: 'return_initiated',
      timestamp: new Date(),
      actor: userId,
      note: note || 'Borrower/renter marked item ready for return inspection.',
    });

    await exchange.save();

    Promise.all([
      User.findById(exchange.provider).select('name email notifyByEmail'),
      Listing.findById(exchange.listing).select('title'),
    ])
      .then(([providerUser, listingDoc]) => {
        if (providerUser?.email && providerUser.notifyByEmail !== false) {
          sendActivityNotificationEmail({
            to: providerUser.email,
            recipientName: providerUser.name,
            subject: `Return ready for "${listingDoc?.title || 'your item'}"`,
            heading: 'Item Ready for Return Inspection',
            bodyText: `The borrower marked "${listingDoc?.title || 'your item'}" as ready to return. Meet to inspect the item and enter their 4-digit Return PIN to close the exchange.`,
            actionPath: '/requests',
            actionLabel: 'Confirm Return',
          });
        }
      })
      .catch(() => {});

    return this.getExchangeById(exchangeId, userId);
  }

  /**
   * Provider confirms lent or rented item has been returned & inspected (requires 4-digit Return PIN)
   */
  static async confirmReturn(
    exchangeId,
    userId,
    { condition = 'as_expected', note = '', returnPin = '' }
  ) {
    const exchange = await Exchange.findById(exchangeId);
    if (!exchange) {
      throw ApiError.notFound('Exchange');
    }

    if (exchange.provider.toString() !== userId) {
      throw ApiError.forbidden('Only the owner can confirm item return');
    }

    if (!['in_progress', 'return_pending'].includes(exchange.status)) {
      throw ApiError.badRequest(`Cannot confirm return for exchange in status: ${exchange.status}`);
    }

    if (exchange.returnPin) {
      if (!returnPin || String(returnPin).trim() !== exchange.returnPin) {
        throw ApiError.badRequest(
          'Invalid 4-digit Return PIN. Ask the borrower/renter for the Return PIN shown on their screen.'
        );
      }
    }

    exchange.returnedDate = new Date();
    exchange.conditionOnReturn = condition;

    if (condition === 'damaged') {
      await User.findByIdAndUpdate(exchange.requester, { $inc: { damagedReturnCount: 1 } });
    }

    exchange.timeline.push({
      event: 'return_confirmed',
      timestamp: new Date(),
      actor: userId,
      note: note || `Item returned in ${condition.replace('_', ' ')} condition. Exchange closed.`,
    });

    await finalizeCompletion(exchange);
    await exchange.save();

    return this.getExchangeById(exchangeId, userId);
  }

  /**
   * Cancel an uncompleted exchange and restore listing to active
   */
  static async cancelExchange(exchangeId, userId, reason = '') {
    const exchange = await Exchange.findById(exchangeId);
    if (!exchange) {
      throw ApiError.notFound('Exchange');
    }

    const isParticipant =
      exchange.provider.toString() === userId ||
      exchange.requester.toString() === userId;
    if (!isParticipant) {
      throw ApiError.forbidden('You are not authorized to cancel this exchange');
    }

    if (['completed', 'cancelled'].includes(exchange.status)) {
      throw ApiError.badRequest(`Cannot cancel an exchange that is already ${exchange.status}.`);
    }

    exchange.status = 'cancelled';
    exchange.timeline.push({
      event: 'exchange_cancelled',
      timestamp: new Date(),
      actor: userId,
      note: reason || 'Exchange cancelled prior to completion. Listing restored to active.',
    });

    await exchange.save();
    await Listing.findByIdAndUpdate(exchange.listing, { status: 'active' });

    // Light reliability impact if cancelled after handover already occurred
    if (exchange.handoverDate) {
      await User.findByIdAndUpdate(userId, { $inc: { cancelledAfterAcceptCount: 1 } });
      await recalculateUserReputation(userId);
    }

    return this.getExchangeById(exchangeId, userId);
  }

  /**
   * Flag an exchange dispute or safety concern
   */
  static async raiseDispute(exchangeId, userId, reason = '') {
    const exchange = await Exchange.findById(exchangeId);
    if (!exchange) {
      throw ApiError.notFound('Exchange');
    }

    const isParticipant =
      exchange.provider.toString() === userId ||
      exchange.requester.toString() === userId;
    if (!isParticipant) {
      throw ApiError.forbidden('Not authorized');
    }

    exchange.status = 'disputed';
    exchange.disputeReason = reason || 'Participant reported an issue during this exchange.';
    exchange.timeline.push({
      event: 'dispute_raised',
      timestamp: new Date(),
      actor: userId,
      note: exchange.disputeReason,
    });

    await exchange.save();
    return this.getExchangeById(exchangeId, userId);
  }
}
