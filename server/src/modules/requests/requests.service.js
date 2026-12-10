/**
 * modules/requests/requests.service.js
 *
 * Core service for Exchange Requests.
 * Enforces mode-specific rules for Give, Lend, Rent, Sell (Buy/Offer), and Service bookings,
 * plus atomic listing reservation on acceptance.
 */

import crypto from 'crypto';
import Request from './requests.model.js';
import Exchange from '../exchanges/exchanges.model.js';
import Listing from '../listings/listing.model.js';
import User from '../users/users.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { sendActivityNotificationEmail } from '../../utils/mailer.js';

function generateFourDigitPin() {
  return String(crypto.randomInt(1000, 9999));
}

function getRentDurationUnit(pricingUnit) {
  if (pricingUnit === 'per_hour') return 'hours';
  if (pricingUnit === 'per_week') return 'weeks';
  return 'days';
}

function addDurationToDate(startDate, amount, unit) {
  const msMap = {
    hours: 60 * 60 * 1000,
    days: 24 * 60 * 60 * 1000,
    weeks: 7 * 24 * 60 * 60 * 1000,
  };
  const step = msMap[unit] || msMap.days;
  return new Date(startDate.getTime() + amount * step);
}

export class RequestsService {
  /**
   * Submit a new exchange request matched strictly to the listing's exchangeMode
   */
  static async createRequest(requesterId, data) {
    const {
      listingId,
      message,
      proposedDate,
      proposedDuration = 1,
      proposedPrice,
      preferredPaymentMethod = 'not_applicable',
      preferredServiceMode = 'not_applicable',
      depositAgreed = false,
    } = data;

    const listing = await Listing.findById(listingId);
    if (!listing) {
      throw ApiError.notFound('Listing');
    }

    if (listing.status !== 'active') {
      throw ApiError.badRequest('This listing is currently not available for requests');
    }

    if (listing.owner.toString() === requesterId) {
      throw ApiError.badRequest('You cannot request your own listing');
    }

    const existing = await Request.findOne({
      listing: listingId,
      requester: requesterId,
      status: 'pending',
    });
    if (existing) {
      throw ApiError.conflict('You already have an active pending request for this listing');
    }

    let parsedProposedDate = null;
    if (proposedDate) {
      parsedProposedDate = new Date(proposedDate);
      if (isNaN(parsedProposedDate.getTime())) {
        throw ApiError.badRequest('Please select a valid pickup or start date.');
      }
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      if (parsedProposedDate < startOfToday) {
        throw ApiError.badRequest('Pickup or start date cannot be in the past.');
      }
    }

    const mode = listing.exchangeMode;
    let finalDuration = 1;
    let finalDurationUnit = 'not_applicable';
    let finalProposedPrice = 0;
    let finalTotalAmount = 0;
    let finalPaymentMethod = 'not_applicable';
    let finalServiceMode = 'not_applicable';

    if (mode === 'give') {
      finalPaymentMethod = 'free';
    } else if (mode === 'lend') {
      finalDuration = Number(proposedDuration) || 1;
      finalDurationUnit = listing.lendingTerms?.durationUnit || 'days';
      const maxDur = listing.lendingTerms?.maxDuration;
      if (maxDur && finalDuration > maxDur) {
        throw ApiError.badRequest(
          `Requested borrow duration cannot exceed the owner's limit of ${maxDur} ${finalDurationUnit}.`
        );
      }
      if (listing.depositRequired && !depositAgreed) {
        throw ApiError.badRequest(
          `Please confirm agreement to the refundable deposit of ₹${listing.depositAmount}.`
        );
      }
      finalPaymentMethod = 'free';
    } else if (mode === 'rent') {
      finalDuration = Number(proposedDuration) || 1;
      finalDurationUnit = getRentDurationUnit(listing.pricing?.unit);
      const minDur = listing.lendingTerms?.minDuration || 1;
      const maxDur = listing.lendingTerms?.maxDuration;
      if (finalDuration < minDur) {
        throw ApiError.badRequest(`Minimum rental duration is ${minDur} ${finalDurationUnit}.`);
      }
      if (maxDur && finalDuration > maxDur) {
        throw ApiError.badRequest(`Maximum rental duration is ${maxDur} ${finalDurationUnit}.`);
      }
      if (listing.depositRequired && !depositAgreed) {
        throw ApiError.badRequest(
          `Please confirm agreement to the refundable security deposit of ₹${listing.depositAmount}.`
        );
      }
      finalProposedPrice = listing.pricing?.amount || 0;
      finalTotalAmount = finalProposedPrice * finalDuration;
      finalPaymentMethod = ['upi', 'cash'].includes(preferredPaymentMethod)
        ? preferredPaymentMethod
        : 'upi';
    } else if (mode === 'sell') {
      const isNegotiable =
        Boolean(listing.saleDetails?.isNegotiable) || listing.pricing?.unit === 'negotiable';
      finalProposedPrice = isNegotiable && proposedPrice > 0
        ? Number(proposedPrice)
        : Number(listing.pricing?.amount || 0);

      if (finalProposedPrice <= 0) {
        throw ApiError.badRequest('Offer price must be greater than 0.');
      }

      finalTotalAmount = finalProposedPrice;
      finalPaymentMethod = ['upi', 'cash'].includes(preferredPaymentMethod)
        ? preferredPaymentMethod
        : 'upi';
    } else if (mode === 'service') {
      finalDuration = Number(proposedDuration) || 1;
      finalDurationUnit =
        listing.pricing?.unit === 'per_session'
          ? 'sessions'
          : listing.pricing?.unit === 'per_hour'
          ? 'hours'
          : 'not_applicable';

      if (listing.pricing?.isFree) {
        finalProposedPrice = 0;
        finalTotalAmount = 0;
        finalPaymentMethod = 'free';
      } else {
        const isNegotiable = listing.pricing?.unit === 'negotiable';
        finalProposedPrice =
          isNegotiable && proposedPrice > 0
            ? Number(proposedPrice)
            : Number(listing.pricing?.amount || 0);
        finalTotalAmount = ['per_hour', 'per_session'].includes(listing.pricing?.unit)
          ? finalProposedPrice * finalDuration
          : finalProposedPrice;
        finalPaymentMethod = ['upi', 'cash'].includes(preferredPaymentMethod)
          ? preferredPaymentMethod
          : 'upi';
      }

      const allowedMode = listing.serviceDetails?.deliveryMode || 'in_person';
      finalServiceMode =
        allowedMode === 'both'
          ? ['in_person', 'online'].includes(preferredServiceMode)
            ? preferredServiceMode
            : 'in_person'
          : allowedMode;
    }

    await Listing.findByIdAndUpdate(listingId, { $inc: { requestCount: 1 } });

    const request = new Request({
      listing: listingId,
      requester: requesterId,
      provider: listing.owner,
      exchangeMode: mode,
      message,
      proposedDate: parsedProposedDate,
      proposedDuration: finalDuration,
      durationUnit: finalDurationUnit,
      proposedPrice: finalProposedPrice,
      totalEstimatedAmount: finalTotalAmount,
      preferredPaymentMethod: finalPaymentMethod,
      preferredServiceMode: finalServiceMode,
      depositAgreed: Boolean(depositAgreed),
      status: 'pending',
    });

    await request.save();

    // Non-blocking email alert to listing owner
    Promise.all([
      User.findById(listing.owner).select('name email notifyByEmail'),
      User.findById(requesterId).select('name'),
    ])
      .then(([providerUser, requesterUser]) => {
        if (providerUser?.email && providerUser.notifyByEmail !== false) {
          sendActivityNotificationEmail({
            to: providerUser.email,
            recipientName: providerUser.name,
            subject: `New request for "${listing.title}" on ShareLocal`,
            heading: 'You received a new request!',
            bodyText: `${requesterUser?.name || 'A community member'} sent a ${mode} request for "${listing.title}". Review their request and respond on ShareLocal.`,
            actionPath: '/requests',
            actionLabel: 'Review Request',
          });
        }
      })
      .catch(() => {});

    return Request.findById(request._id)
      .populate(
        'listing',
        'title images exchangeMode pricing condition depositRequired depositAmount city neighbourhood'
      )
      .populate('provider', 'name avatarUrl trustScore city neighbourhood')
      .populate('requester', 'name avatarUrl trustScore city neighbourhood');
  }

  /**
   * Get user's incoming and outgoing requests
   */
  static async getMyRequests(userId, type = 'all', status) {
    const query = {};

    if (type === 'sent') {
      query.requester = userId;
    } else if (type === 'received') {
      query.provider = userId;
    } else {
      query.$or = [{ requester: userId }, { provider: userId }];
    }

    if (status && status !== 'all') {
      query.status = status;
    }

    return Request.find(query)
      .sort({ createdAt: -1 })
      .populate(
        'listing',
        'title images exchangeMode pricing condition depositRequired depositAmount status city neighbourhood'
      )
      .populate('provider', 'name avatarUrl trustScore city neighbourhood')
      .populate('requester', 'name avatarUrl trustScore city neighbourhood');
  }

  /**
   * Accept a request: Performs atomic reservation on listing and creates Exchange
   */
  static async acceptRequest(requestId, providerId, acceptData = {}) {
    const request = await Request.findById(requestId);
    if (!request) {
      throw ApiError.notFound('Request');
    }

    if (request.provider.toString() !== providerId) {
      throw ApiError.forbidden('Only the listing owner can accept this request');
    }

    if (request.status !== 'pending') {
      throw ApiError.badRequest(`Cannot accept request with status: ${request.status}`);
    }

    // For physical items, reserve atomically; for services, keep active so multiple bookings can occur if needed, or reserve
    const listingFilter =
      request.exchangeMode === 'service'
        ? { _id: request.listing, status: 'active' }
        : { _id: request.listing, status: 'active' };

    const listingUpdate =
      request.exchangeMode === 'service'
        ? { $set: { status: 'active' } }
        : { $set: { status: 'reserved' } };

    const listing = await Listing.findOneAndUpdate(listingFilter, listingUpdate, { new: true });

    if (!listing) {
      throw ApiError.conflict(
        'Listing is no longer active or has already been reserved for another exchange'
      );
    }

    request.status = 'accepted';
    await request.save();

    // For single-unit physical items (give, lend, rent, sell), reject competing pending requests
    if (request.exchangeMode !== 'service') {
      await Request.updateMany(
        {
          listing: request.listing,
          _id: { $ne: requestId },
          status: 'pending',
        },
        {
          $set: {
            status: 'rejected',
            rejectionReason: 'The provider accepted another community request for this listing.',
          },
        }
      );
    }

    const startBase = request.proposedDate ? new Date(request.proposedDate) : new Date();
    const duration = acceptData.confirmedDuration || request.proposedDuration || 1;
    const durationUnit = request.durationUnit === 'not_applicable' ? 'days' : request.durationUnit;

    const returnDueDate = ['lend', 'rent'].includes(request.exchangeMode)
      ? addDurationToDate(startBase, duration, durationUnit)
      : null;

    const isOnlineService =
      request.exchangeMode === 'service' &&
      listing.serviceDetails?.deliveryMode === 'online';

    const exchange = new Exchange({
      request: request._id,
      listing: request.listing,
      provider: providerId,
      requester: request.requester,
      exchangeMode: request.exchangeMode,
      status: 'confirmed',
      agreedDate: request.proposedDate || new Date(),
      returnDueDate,
      amountPaid: request.totalEstimatedAmount || request.proposedPrice || 0,
      handoverPin: isOnlineService ? null : generateFourDigitPin(),
      returnPin: ['lend', 'rent'].includes(request.exchangeMode) ? generateFourDigitPin() : null,
      meetupLocation: listing.availability?.pickupInstructions || '',
      notes: acceptData.note || '',
      timeline: [
        {
          event: 'request_accepted',
          timestamp: new Date(),
          actor: providerId,
          note: acceptData.note || `Provider accepted ${request.exchangeMode} request`,
        },
      ],
    });

    await exchange.save();

    // Non-blocking email alert to requester with next steps
    User.findById(request.requester)
      .select('name email notifyByEmail')
      .then((requesterUser) => {
        if (requesterUser?.email && requesterUser.notifyByEmail !== false) {
          sendActivityNotificationEmail({
            to: requesterUser.email,
            recipientName: requesterUser.name,
            subject: `Your request for "${listing.title}" was accepted!`,
            heading: 'Request Accepted — Plan Your Meetup!',
            bodyText: `Good news! Your request for "${listing.title}" has been accepted. Open ShareLocal to chat, agree on a safe public meetup spot, and view your private 4-digit Handover PIN.`,
            actionPath: '/requests',
            actionLabel: 'View Active Deal',
          });
        }
      })
      .catch(() => {});

    return {
      request,
      exchange: await Exchange.findById(exchange._id)
        .populate('listing', 'title images exchangeMode pricing condition depositRequired depositAmount')
        .populate('requester', 'name avatarUrl trustScore')
        .populate('provider', 'name avatarUrl trustScore'),
    };
  }

  /**
   * Reject a request
   */
  static async rejectRequest(requestId, providerId, reason) {
    const request = await Request.findById(requestId);
    if (!request) {
      throw ApiError.notFound('Request');
    }

    if (request.provider.toString() !== providerId) {
      throw ApiError.forbidden('Only the provider can reject this request');
    }

    if (request.status !== 'pending') {
      throw ApiError.badRequest(`Cannot reject request with status: ${request.status}`);
    }

    request.status = 'rejected';
    request.rejectionReason = reason || 'Provider is unavailable at this time.';
    await request.save();

    Promise.all([
      User.findById(request.requester).select('name email notifyByEmail'),
      Listing.findById(request.listing).select('title'),
    ])
      .then(([requesterUser, listingDoc]) => {
        if (requesterUser?.email && requesterUser.notifyByEmail !== false) {
          sendActivityNotificationEmail({
            to: requesterUser.email,
            recipientName: requesterUser.name,
            subject: `Update on your request for "${listingDoc?.title || 'a listing'}"`,
            heading: 'Request Declined',
            bodyText: `Your request for "${listingDoc?.title || 'the listing'}" was declined (${request.rejectionReason}). Browse nearby listings to find another match!`,
            actionPath: '/explore',
            actionLabel: 'Explore Nearby Listings',
          });
        }
      })
      .catch(() => {});

    return request;
  }

  /**
   * Cancel an outgoing request by the requester
   */
  static async cancelRequest(requestId, requesterId) {
    const request = await Request.findById(requestId);
    if (!request) {
      throw ApiError.notFound('Request');
    }

    if (request.requester.toString() !== requesterId) {
      throw ApiError.forbidden('Only the requester can cancel this request');
    }

    if (request.status !== 'pending') {
      throw ApiError.badRequest('Cannot cancel a request that has already been processed');
    }

    request.status = 'cancelled';
    await request.save();

    return request;
  }
}
