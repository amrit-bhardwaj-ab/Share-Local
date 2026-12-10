/**
 * pages/Exchanges/MyRequests.jsx
 *
 * Role-specific Requests & Exchange Hub:
 * - Shows each user ONLY their own simple, actionable next steps
 * - Displays scheduled pickup/meetup dates clearly across all tabs
 * - Enforces 4-digit Handover PIN & Return PIN + condition verification
 * - Includes Public Meetup Planner, Safety Reminders, Cancel Deal, and Flag Issue
 */

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { requestsService } from '../../services/requestsService.js';
import { exchangesService } from '../../services/exchangesService.js';
import { messagingService } from '../../services/messagingService.js';
import ReviewModal from '../../components/reviews/ReviewModal.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import {
  Inbox,
  Send,
  Repeat,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  MessageCircle,
  XCircle,
  Info,
  KeyRound,
  MapPin,
  AlertTriangle,
} from 'lucide-react';
import toast from 'react-hot-toast';

function getIncomingIntentLabel(mode) {
  switch (mode) {
    case 'sell':
      return 'Offer to buy';
    case 'lend':
      return 'Request to borrow';
    case 'rent':
      return 'Request to rent';
    case 'give':
      return 'Request for free giveaway';
    case 'service':
      return 'Service booking';
    default:
      return `Request (${mode})`;
  }
}

function getOutgoingIntentLabel(mode) {
  switch (mode) {
    case 'sell':
      return 'Purchase Offer';
    case 'lend':
      return 'Borrow Request';
    case 'rent':
      return 'Rental Request';
    case 'give':
      return 'Giveaway Request';
    case 'service':
      return 'Service Booking';
    default:
      return mode;
  }
}

/**
 * Plain-language next steps strictly from the current viewer's own perspective.
 */
function getMyNextSteps(ex, isProvider) {
  const mode = ex.exchangeMode;

  if (ex.status === 'completed') {
    return {
      title: 'Deal completed!',
      steps: ['Everything is verified and closed. Rate your experience below.'],
    };
  }
  if (ex.status === 'cancelled') {
    return {
      title: 'Deal cancelled',
      steps: ['This exchange was cancelled and is now closed.'],
    };
  }
  if (ex.status === 'disputed') {
    return {
      title: 'Issue flagged for review',
      steps: [`Reported issue: ${ex.disputeReason || 'Under review by our safety team.'}`],
    };
  }

  if (mode === 'sell') {
    if (isProvider) {
      return {
        title: 'Your Next Steps (Seller)',
        steps: [
          '1. Chat with the buyer to pick a safe public meetup spot and time.',
          '2. Meet in person, let the buyer inspect the item, and collect your payment.',
          '3. Ask the buyer for their 4-digit Handover PIN and enter it below to confirm handover.',
        ],
      };
    }
    return {
      title: 'Your Next Steps (Buyer)',
      steps: [
        '1. Chat with the seller to agree on a safe public meetup spot and time.',
        '2. Meet in person and inspect the item thoroughly before paying.',
        '3. Share your 4-digit Handover PIN below with the seller, then check the condition box and confirm receipt.',
      ],
    };
  }

  if (mode === 'give') {
    if (isProvider) {
      return {
        title: 'Your Next Steps (Owner)',
        steps: [
          '1. Chat with the recipient to confirm a public pickup spot and time.',
          '2. Hand over the item and enter the 4-digit Handover PIN they share with you.',
        ],
      };
    }
    return {
      title: 'Your Next Steps (Recipient)',
      steps: [
        '1. Chat with the owner to confirm your pickup time and public spot.',
        '2. Inspect the item, share your 4-digit Handover PIN with the owner, and confirm receipt below.',
      ],
    };
  }

  if (mode === 'service') {
    if (isProvider) {
      return {
        title: 'Your Next Steps (Service Provider)',
        steps: [
          '1. Chat to confirm timing, location, or online meeting link.',
          '2. Deliver the service and confirm completion below (enter PIN if in-person).',
        ],
      };
    }
    return {
      title: 'Your Next Steps (Client)',
      steps: [
        '1. Chat with the provider to confirm timing, location, or online link.',
        '2. Share your Handover PIN (for in-person visits) and confirm completion once done.',
      ],
    };
  }

  // lend / rent
  if (isProvider) {
    if (ex.status === 'confirmed') {
      return {
        title: 'Your Next Steps (Owner — Pickup)',
        steps: [
          '1. Chat to arrange a safe public pickup spot and deposit/ID check.',
          '2. Inspect condition together and enter the borrower’s 4-digit Handover PIN below.',
        ],
      };
    }
    return {
      title: 'Your Next Steps (Owner — Return)',
      steps: [
        '1. Meet when the item is due back and inspect its condition.',
        '2. Enter the borrower’s 4-digit Return PIN below and select the return condition to close.',
      ],
    };
  }

  if (ex.status === 'confirmed') {
    return {
      title: 'Your Next Steps (Borrower/Renter — Pickup)',
      steps: [
        '1. Chat with the owner to confirm pickup spot, timing, and condition check.',
        '2. Share your 4-digit Handover PIN below when collecting the item.',
      ],
    };
  }

  return {
    title: 'Your Next Steps (Borrower/Renter — Return)',
    steps: [
      '1. Care for the item and chat to schedule your return meetup.',
      '2. Click "Mark Ready for Return" and share your 4-digit Return PIN when handing it back.',
    ],
  };
}

export default function MyRequests() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState('incoming');
  const [reviewingExchange, setReviewingExchange] = useState(null);

  // Per-exchange input states
  const [pinInputs, setPinInputs] = useState({});
  const [returnConditionInputs, setReturnConditionInputs] = useState({});
  const [conditionChecked, setConditionChecked] = useState({});
  const [meetupDrafts, setMeetupDrafts] = useState({});

  const { data: requests = [] } = useQuery({
    queryKey: ['myRequests'],
    queryFn: () => requestsService.getMyRequests(),
    refetchInterval: 15000,
  });

  const { data: exchanges = [] } = useQuery({
    queryKey: ['myExchanges'],
    queryFn: () => exchangesService.getMyExchanges(),
    refetchInterval: 15000,
  });

  const incomingRequests = requests.filter(
    (r) => r.provider?._id === user?.id || r.provider?._id === user?._id
  );
  const outgoingRequests = requests.filter(
    (r) => r.requester?._id === user?.id || r.requester?._id === user?._id
  );

  const openChatWith = async ({ recipientId, listingId, exchangeId, listingTitle }) => {
    try {
      const result = await messagingService.startConversation({
        recipientId,
        listingId,
        exchangeId,
        initialMessage: `Hi! Let's decide on a safe public meetup spot and time for "${listingTitle || 'this listing'}".`,
      });
      const conversationId = result?.conversation?._id || result?._id;
      if (!conversationId) {
        throw new Error('Missing conversation ID');
      }
      navigate(`/messages?id=${conversationId}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not open chat');
    }
  };

  const acceptMutation = useMutation({
    mutationFn: (id) => requestsService.acceptRequest(id),
    onSuccess: () => {
      toast.success('Accepted! Coordinate meetup in Chat and confirm in Active Exchanges.');
      queryClient.invalidateQueries({ queryKey: ['myRequests'] });
      queryClient.invalidateQueries({ queryKey: ['myExchanges'] });
      setActiveTab('exchanges');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not accept request'),
  });

  const rejectMutation = useMutation({
    mutationFn: (id) => requestsService.rejectRequest(id),
    onSuccess: () => {
      toast.success('Request declined');
      queryClient.invalidateQueries({ queryKey: ['myRequests'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not reject request'),
  });

  const cancelRequestMutation = useMutation({
    mutationFn: (id) => requestsService.cancelRequest(id),
    onSuccess: () => {
      toast.success('Request cancelled');
      queryClient.invalidateQueries({ queryKey: ['myRequests'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not cancel request'),
  });

  const meetupMutation = useMutation({
    mutationFn: ({ id, meetupLocation, meetupTime }) =>
      exchangesService.updateMeetupPlan(id, { meetupLocation, meetupTime }),
    onSuccess: () => {
      toast.success('Meetup plan saved for safety audit trail');
      queryClient.invalidateQueries({ queryKey: ['myExchanges'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not save meetup plan'),
  });

  const handoverMutation = useMutation({
    mutationFn: ({ id, handoverPin }) => exchangesService.confirmHandover(id, { handoverPin }),
    onSuccess: (updated) => {
      toast.success(
        updated?.status === 'completed'
          ? 'Both parties confirmed — deal completed!'
          : 'Handover PIN verified! Waiting for the other person to confirm receipt.'
      );
      queryClient.invalidateQueries({ queryKey: ['myExchanges'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not verify handover'),
  });

  const initiateReturnMutation = useMutation({
    mutationFn: (id) => exchangesService.initiateReturn(id),
    onSuccess: () => {
      toast.success('Return marked! Share your Return PIN with the owner at meetup.');
      queryClient.invalidateQueries({ queryKey: ['myExchanges'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not initiate return'),
  });

  const returnMutation = useMutation({
    mutationFn: ({ id, condition, returnPin }) =>
      exchangesService.confirmReturn(id, { condition, returnPin }),
    onSuccess: () => {
      toast.success('Return PIN verified and exchange completed! Listing is active again.');
      queryClient.invalidateQueries({ queryKey: ['myExchanges'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not confirm return'),
  });

  const completeMutation = useMutation({
    mutationFn: ({ id, conditionVerified }) =>
      exchangesService.completeExchange(id, { conditionVerified }),
    onSuccess: (updated) => {
      toast.success(
        updated?.status === 'completed'
          ? 'Both parties confirmed — deal completed!'
          : 'Your receipt confirmation is saved! Ask the owner to enter your Handover PIN if not yet entered.'
      );
      queryClient.invalidateQueries({ queryKey: ['myExchanges'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not record confirmation'),
  });

  const cancelExchangeMutation = useMutation({
    mutationFn: (id) =>
      exchangesService.cancelExchange(id, 'Cancelled prior to completion'),
    onSuccess: () => {
      toast.success('Deal cancelled and listing restored.');
      queryClient.invalidateQueries({ queryKey: ['myExchanges'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not cancel exchange'),
  });

  const disputeMutation = useMutation({
    mutationFn: ({ id, reason }) => exchangesService.raiseDispute(id, reason),
    onSuccess: () => {
      toast.success('Safety issue flagged on this deal.');
      queryClient.invalidateQueries({ queryKey: ['myExchanges'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not flag issue'),
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'pending':
        return (
          <span className="bg-amber-50 text-amber-700 border border-amber-200 text-xs px-2.5 py-1 rounded-full font-semibold">
            ⏳ Pending
          </span>
        );
      case 'accepted':
      case 'confirmed':
        return (
          <span className="bg-blue-50 text-blue-700 border border-blue-200 text-xs px-2.5 py-1 rounded-full font-semibold">
            🤝 Confirmed · Arrange Meetup
          </span>
        );
      case 'in_progress':
        return (
          <span className="bg-purple-50 text-purple-700 border border-purple-200 text-xs px-2.5 py-1 rounded-full font-semibold">
            🔄 In Progress
          </span>
        );
      case 'return_pending':
        return (
          <span className="bg-orange-50 text-orange-700 border border-orange-200 text-xs px-2.5 py-1 rounded-full font-semibold">
            📦 Return Pending Inspection
          </span>
        );
      case 'completed':
        return (
          <span className="bg-green-50 text-green-700 border border-green-200 text-xs px-2.5 py-1 rounded-full font-semibold">
            ✅ Completed
          </span>
        );
      case 'disputed':
        return (
          <span className="bg-red-50 text-red-700 border border-red-200 text-xs px-2.5 py-1 rounded-full font-semibold">
            ⚠️ Issue Flagged
          </span>
        );
      case 'rejected':
      case 'cancelled':
        return (
          <span className="bg-gray-100 text-gray-600 border border-gray-200 text-xs px-2.5 py-1 rounded-full font-semibold capitalize">
            {status}
          </span>
        );
      default:
        return <span className="badge-give">{status}</span>;
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2">
          <Repeat className="w-7 h-7 text-primary-500" />
          <span>Requests & Exchange Hub</span>
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Follow your next steps, coordinate safe public meetups in Chat, and verify exchanges with
          4-digit PINs.
        </p>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-gray-200 space-x-6 text-sm font-semibold overflow-x-auto">
        <button
          onClick={() => setActiveTab('incoming')}
          className={`pb-3 flex items-center space-x-2 border-b-2 whitespace-nowrap transition-colors ${
            activeTab === 'incoming'
              ? 'border-primary-600 text-primary-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <Inbox className="w-4 h-4" />
          <span>Incoming Requests</span>
          {incomingRequests.filter((r) => r.status === 'pending').length > 0 && (
            <span className="w-5 h-5 rounded-full bg-primary-500 text-white text-[10px] flex items-center justify-center">
              {incomingRequests.filter((r) => r.status === 'pending').length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('outgoing')}
          className={`pb-3 flex items-center space-x-2 border-b-2 whitespace-nowrap transition-colors ${
            activeTab === 'outgoing'
              ? 'border-primary-600 text-primary-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <Send className="w-4 h-4" />
          <span>Sent Requests ({outgoingRequests.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('exchanges')}
          className={`pb-3 flex items-center space-x-2 border-b-2 whitespace-nowrap transition-colors ${
            activeTab === 'exchanges'
              ? 'border-primary-600 text-primary-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <Repeat className="w-4 h-4" />
          <span>Active & Past Deals ({exchanges.length})</span>
        </button>
      </div>

      {/* 1. Incoming Requests Tab */}
      {activeTab === 'incoming' && (
        <div className="space-y-4">
          {incomingRequests.length > 0 ? (
            incomingRequests.map((req) => (
              <div
                key={req._id}
                className="bg-white p-6 rounded-3xl shadow-card border border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-6"
              >
                <div className="space-y-3 flex-1">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-2xl bg-primary-100 text-primary-700 font-bold flex items-center justify-center text-sm">
                      {req.requester?.name ? req.requester.name.charAt(0).toUpperCase() : 'U'}
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-gray-900">
                        {req.requester?.name || 'Community Member'}
                      </h4>
                      <div className="flex items-center space-x-2 text-xs text-gray-500">
                        <span className="flex items-center space-x-0.5 text-green-700 font-medium">
                          <ShieldCheck className="w-3.5 h-3.5 text-green-600" />
                          <span>{req.requester?.trustScore ?? 0}% Trust</span>
                        </span>
                        <span>·</span>
                        <span>{req.requester?.neighbourhood || req.requester?.city || 'Local'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 bg-gray-50 rounded-2xl border border-gray-100 text-xs text-gray-700 space-y-1">
                    <p className="font-semibold text-gray-900">
                      {getIncomingIntentLabel(req.exchangeMode)}:{' '}
                      <Link to={`/listings/${req.listing?._id}`} className="text-primary-600 underline">
                        {req.listing?.title}
                      </Link>
                    </p>
                    <div className="flex flex-wrap gap-3 text-[11px] text-gray-600">
                      {req.totalEstimatedAmount > 0 && (
                        <span>
                          <strong>Amount:</strong> ₹{req.totalEstimatedAmount}
                        </span>
                      )}
                      {req.durationUnit && req.durationUnit !== 'not_applicable' && (
                        <span>
                          <strong>Duration:</strong> {req.proposedDuration} {req.durationUnit}
                        </span>
                      )}
                      {req.proposedDate && (
                        <span>
                          <strong>Preferred Pickup Date:</strong>{' '}
                          {new Date(req.proposedDate).toLocaleDateString()}
                        </span>
                      )}
                      {req.preferredPaymentMethod &&
                        !['not_applicable', 'free'].includes(req.preferredPaymentMethod) && (
                          <span>
                            <strong>Payment:</strong> {req.preferredPaymentMethod.toUpperCase()}
                          </span>
                        )}
                    </div>
                    {req.message && <p className="italic pt-1">"{req.message}"</p>}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2.5">
                  {getStatusBadge(req.status)}

                  <button
                    type="button"
                    onClick={() =>
                      openChatWith({
                        recipientId: req.requester?._id,
                        listingId: req.listing?._id,
                        listingTitle: req.listing?.title,
                      })
                    }
                    className="btn-secondary text-xs px-3 py-2 flex items-center space-x-1"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-primary-600" />
                    <span>Chat</span>
                  </button>

                  {req.status === 'pending' && (
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => acceptMutation.mutate(req._id)}
                        disabled={acceptMutation.isPending}
                        className="btn-primary text-xs px-4 py-2"
                      >
                        {req.exchangeMode === 'sell'
                          ? 'Accept Offer'
                          : req.exchangeMode === 'service'
                          ? 'Accept Booking'
                          : 'Accept Request'}
                      </button>
                      <button
                        onClick={() => rejectMutation.mutate(req._id)}
                        disabled={rejectMutation.isPending}
                        className="btn-secondary text-xs px-3 py-2 text-red-600 hover:bg-red-50"
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="bg-white rounded-3xl p-12 text-center space-y-3 border border-gray-100">
              <Inbox className="w-10 h-10 text-gray-400 mx-auto" />
              <h3 className="text-base font-bold text-gray-900">No incoming requests yet</h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                When neighbours send an offer or booking request for your listings, they appear here.
              </p>
            </div>
          )}
        </div>
      )}

      {/* 2. Outgoing Requests Tab */}
      {activeTab === 'outgoing' && (
        <div className="space-y-4">
          {outgoingRequests.length > 0 ? (
            outgoingRequests.map((req) => (
              <div
                key={req._id}
                className="bg-white p-6 rounded-3xl shadow-card border border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-6"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex items-center justify-between md:justify-start md:space-x-4">
                    <span className="text-xs font-bold text-primary-600 uppercase">
                      {getOutgoingIntentLabel(req.exchangeMode)}
                    </span>
                    {getStatusBadge(req.status)}
                  </div>

                  <h4 className="text-base font-bold text-gray-900">
                    <Link
                      to={`/listings/${req.listing?._id}`}
                      className="hover:text-primary-600 transition-colors"
                    >
                      {req.listing?.title}
                    </Link>
                  </h4>

                  <div className="flex flex-wrap gap-3 text-xs text-gray-500">
                    <span>
                      Provider: <strong>{req.provider?.name}</strong> (
                      {req.provider?.neighbourhood || req.provider?.city || 'Local'})
                    </span>
                    {req.totalEstimatedAmount > 0 && <span>· Total: ₹{req.totalEstimatedAmount}</span>}
                    {req.proposedDate && (
                      <span>
                        · Preferred Date: {new Date(req.proposedDate).toLocaleDateString()}
                      </span>
                    )}
                  </div>

                  {req.status === 'pending' && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-100">
                      Next step: Wait for {req.provider?.name} to respond, or chat to ask about condition or pickup timings.
                    </p>
                  )}

                  {req.status === 'accepted' && (
                    <p className="text-[11px] text-blue-800 bg-blue-50 px-3 py-1.5 rounded-xl border border-blue-100">
                      Next step: Open <strong>Active & Past Deals</strong> or <strong>Chat</strong> to pick a safe meetup spot and verify your handover.
                    </p>
                  )}

                  {req.message && (
                    <p className="text-xs text-gray-600 italic bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                      Your note: "{req.message}"
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 self-start md:self-center">
                  <button
                    type="button"
                    onClick={() =>
                      openChatWith({
                        recipientId: req.provider?._id,
                        listingId: req.listing?._id,
                        listingTitle: req.listing?.title,
                      })
                    }
                    className="btn-secondary text-xs px-3 py-2 flex items-center space-x-1"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-primary-600" />
                    <span>Chat</span>
                  </button>

                  {req.status === 'pending' && (
                    <button
                      onClick={() => cancelRequestMutation.mutate(req._id)}
                      disabled={cancelRequestMutation.isPending}
                      className="btn-secondary text-xs text-red-600 hover:bg-red-50"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="bg-white rounded-3xl p-12 text-center space-y-3 border border-gray-100">
              <Send className="w-10 h-10 text-gray-400 mx-auto" />
              <h3 className="text-base font-bold text-gray-900">No sent requests yet</h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                Explore listings near you to buy, rent, borrow, claim, or book local services.
              </p>
              <Link to="/explore" className="btn-primary text-xs inline-flex items-center space-x-1">
                <span>Browse Listings</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>
      )}

      {/* 3. Active & Past Deals Tab */}
      {activeTab === 'exchanges' && (
        <div className="space-y-4">
          {exchanges.length > 0 ? (
            exchanges.map((ex) => {
              const isProvider =
                ex.provider?._id === user?.id || ex.provider?._id === user?._id;
              const isRequester =
                ex.requester?._id === user?.id || ex.requester?._id === user?._id;
              const counterparty = isProvider ? ex.requester : ex.provider;
              const guide = getMyNextSteps(ex, isProvider);
              const isDualMode = ['sell', 'give', 'service'].includes(ex.exchangeMode);
              const isOnlineService =
                ex.exchangeMode === 'service' &&
                ex.listing?.serviceDetails?.deliveryMode === 'online';

              const meetupDraft = meetupDrafts[ex._id] || {
                meetupLocation: ex.meetupLocation || '',
                meetupTime: ex.meetupTime || '',
              };

              return (
                <div
                  key={ex._id}
                  className="bg-white p-6 sm:p-8 rounded-3xl shadow-card border border-gray-100 space-y-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        {getStatusBadge(ex.status)}
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                          {getOutgoingIntentLabel(ex.exchangeMode)}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-gray-900 mt-1">
                        {ex.listing?.title}
                      </h3>
                    </div>

                    <div className="text-xs text-gray-500 sm:text-right space-y-0.5">
                      {ex.amountPaid > 0 && (
                        <p className="font-bold text-gray-900">Agreed Amount: ₹{ex.amountPaid}</p>
                      )}
                      {ex.agreedDate && (
                        <p>
                          Scheduled Date: <strong>{new Date(ex.agreedDate).toLocaleDateString()}</strong>
                        </p>
                      )}
                      {ex.returnDueDate && (
                        <p className="font-semibold text-amber-700">
                          Return Due: {new Date(ex.returnDueDate).toLocaleDateString()}
                        </p>
                      )}
                      <p>
                        With: <strong>{counterparty?.name}</strong>
                      </p>
                    </div>
                  </div>

                  {/* Role-specific Next Steps + PIN Box */}
                  <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-3">
                    <div className="flex items-center space-x-2 text-xs font-bold text-gray-900">
                      <Info className="w-4 h-4 text-primary-600 flex-shrink-0" />
                      <span>{guide.title}</span>
                    </div>
                    <ul className="space-y-1 text-xs text-gray-600 pl-1">
                      {guide.steps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>

                    {/* Private 4-Digit Handover / Return PIN display for Requester */}
                    {isRequester &&
                      !isOnlineService &&
                      ['confirmed', 'in_progress', 'return_pending'].includes(ex.status) && (
                        <div className="flex flex-wrap gap-3 pt-2 border-t border-gray-200/80">
                          {ex.handoverPin && !ex.providerConfirmed && (
                            <div className="bg-primary-50 border border-primary-200 rounded-xl px-3.5 py-2 flex items-center space-x-2.5 text-xs">
                              <KeyRound className="w-4 h-4 text-primary-600" />
                              <span>
                                Your Handover PIN:{' '}
                                <strong className="text-base tracking-widest text-primary-800">
                                  {ex.handoverPin}
                                </strong>{' '}
                                <span className="text-[11px] text-primary-700">
                                  (Share ONLY after inspecting the item)
                                </span>
                              </span>
                            </div>
                          )}

                          {['lend', 'rent'].includes(ex.exchangeMode) &&
                            ex.returnPin &&
                            ['in_progress', 'return_pending'].includes(ex.status) && (
                              <div className="bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2 flex items-center space-x-2.5 text-xs">
                                <KeyRound className="w-4 h-4 text-amber-600" />
                                <span>
                                  Your Return PIN:{' '}
                                  <strong className="text-base tracking-widest text-amber-900">
                                    {ex.returnPin}
                                  </strong>{' '}
                                  <span className="text-[11px] text-amber-800">
                                    (Share with owner when returning item)
                                  </span>
                                </span>
                              </div>
                            )}
                        </div>
                      )}

                    {/* Dual Confirmation Status Badges */}
                    {isDualMode && !['cancelled', 'disputed'].includes(ex.status) && (
                      <div className="flex flex-wrap gap-3 pt-2 border-t border-gray-200/80 text-[11px] font-semibold">
                        <span
                          className={`px-2.5 py-1 rounded-lg border ${
                            ex.providerConfirmed
                              ? 'bg-green-50 text-green-700 border-green-200'
                              : 'bg-white text-gray-500 border-gray-200'
                          }`}
                        >
                          {ex.providerConfirmed ? '✅' : '⏳'} Owner/Seller Confirmed Handover
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-lg border ${
                            ex.requesterConfirmed
                              ? 'bg-green-50 text-green-700 border-green-200'
                              : 'bg-white text-gray-500 border-gray-200'
                          }`}
                        >
                          {ex.requesterConfirmed ? '✅' : '⏳'} Buyer/Recipient Verified & Confirmed
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Public Meetup Spot & Safety Bar (while active) */}
                  {['confirmed', 'in_progress', 'return_pending'].includes(ex.status) &&
                    !isOnlineService && (
                      <div className="p-3.5 bg-blue-50/50 rounded-2xl border border-blue-100 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-blue-900 flex items-center space-x-1.5">
                            <MapPin className="w-3.5 h-3.5" />
                            <span>Public Meetup Spot & Time (Safety Record)</span>
                          </span>
                          <Link
                            to="/safety"
                            className="text-[11px] text-blue-700 underline font-medium"
                          >
                            Safety Tips
                          </Link>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            placeholder="Public spot (e.g. Campus Main Gate, Metro)"
                            value={meetupDraft.meetupLocation}
                            onChange={(e) =>
                              setMeetupDrafts((prev) => ({
                                ...prev,
                                [ex._id]: { ...meetupDraft, meetupLocation: e.target.value },
                              }))
                            }
                            className="input text-xs py-1.5"
                          />
                          <input
                            type="text"
                            placeholder="Time (e.g. Tomorrow 5:00 PM)"
                            value={meetupDraft.meetupTime}
                            onChange={(e) =>
                              setMeetupDrafts((prev) => ({
                                ...prev,
                                [ex._id]: { ...meetupDraft, meetupTime: e.target.value },
                              }))
                            }
                            className="input text-xs py-1.5"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              meetupMutation.mutate({
                                id: ex._id,
                                meetupLocation: meetupDraft.meetupLocation,
                                meetupTime: meetupDraft.meetupTime,
                              })
                            }
                            className="btn-secondary text-xs py-1.5"
                          >
                            Save Meetup Plan
                          </button>
                        </div>
                      </div>
                    )}

                  {/* Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {counterparty?._id && (
                        <button
                          type="button"
                          onClick={() =>
                            openChatWith({
                              recipientId: counterparty._id,
                              listingId: ex.listing?._id,
                              exchangeId: ex._id,
                              listingTitle: ex.listing?.title,
                            })
                          }
                          className="btn-secondary text-xs px-3.5 py-2 flex items-center space-x-1.5"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-primary-600" />
                          <span>Chat with {counterparty?.name}</span>
                        </button>
                      )}

                      {['confirmed', 'in_progress'].includes(ex.status) && (
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                'Cancel this deal? The listing will become available again.'
                              )
                            ) {
                              cancelExchangeMutation.mutate(ex._id);
                            }
                          }}
                          className="btn-secondary text-xs px-3 py-2 text-red-600 hover:bg-red-50 flex items-center space-x-1"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Cancel Deal</span>
                        </button>
                      )}

                      {!['cancelled', 'disputed'].includes(ex.status) && (
                        <button
                          type="button"
                          onClick={() => {
                            const reason = window.prompt(
                              'Describe the safety issue, no-show, or item mismatch:'
                            );
                            if (reason && reason.trim()) {
                              disputeMutation.mutate({ id: ex._id, reason: reason.trim() });
                            }
                          }}
                          className="text-xs text-gray-500 hover:text-red-600 px-2 py-2 flex items-center space-x-1"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Flag Issue</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* PROVIDER HANDOVER WITH PIN (sell, give, service, lend, rent) */}
                      {isProvider &&
                        ((isDualMode &&
                          ['confirmed', 'in_progress'].includes(ex.status) &&
                          !ex.providerConfirmed) ||
                          (['lend', 'rent'].includes(ex.exchangeMode) &&
                            ex.status === 'confirmed')) && (
                          <div className="flex flex-wrap items-center gap-2">
                            {!isOnlineService && (
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={4}
                                placeholder="4-digit PIN"
                                value={pinInputs[ex._id] || ''}
                                onChange={(e) =>
                                  setPinInputs((p) => ({
                                    ...p,
                                    [ex._id]: e.target.value.replace(/\D/g, '').slice(0, 4),
                                  }))
                                }
                                className="input w-28 text-center text-xs font-bold tracking-widest py-2"
                              />
                            )}
                            <button
                              onClick={() =>
                                handoverMutation.mutate({
                                  id: ex._id,
                                  handoverPin: pinInputs[ex._id] || '',
                                })
                              }
                              disabled={
                                handoverMutation.isPending ||
                                (!isOnlineService && (pinInputs[ex._id] || '').length !== 4)
                              }
                              className="btn-primary text-xs px-4 py-2 flex items-center space-x-1 disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {ex.exchangeMode === 'sell'
                                  ? 'Confirm Handover & Payment'
                                  : ex.exchangeMode === 'service'
                                  ? 'Confirm Service Delivered'
                                  : 'Confirm Handover'}
                              </span>
                            </button>
                          </div>
                        )}

                      {isDualMode &&
                        ['confirmed', 'in_progress'].includes(ex.status) &&
                        isProvider &&
                        ex.providerConfirmed && (
                          <span className="text-xs font-semibold text-green-700 bg-green-50 px-3 py-2 rounded-xl border border-green-200">
                            ✓ Handover confirmed — awaiting {ex.requester?.name}
                          </span>
                        )}

                      {/* REQUESTER CONDITION CHECK & RECEIPT CONFIRMATION (sell, give, service) */}
                      {isDualMode &&
                        ['confirmed', 'in_progress'].includes(ex.status) &&
                        isRequester &&
                        (!ex.requesterConfirmed ? (
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <label className="flex items-center space-x-1.5 text-[11px] text-gray-700 bg-gray-50 px-2.5 py-1.5 rounded-xl border border-gray-200 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={!!conditionChecked[ex._id]}
                                onChange={(e) =>
                                  setConditionChecked((p) => ({
                                    ...p,
                                    [ex._id]: e.target.checked,
                                  }))
                                }
                                className="rounded text-primary-600"
                              />
                              <span>
                                {ex.exchangeMode === 'service'
                                  ? 'Service completed satisfactorily'
                                  : 'Inspected item & condition matches listing'}
                              </span>
                            </label>
                            <button
                              onClick={() =>
                                completeMutation.mutate({
                                  id: ex._id,
                                  conditionVerified: !!conditionChecked[ex._id],
                                })
                              }
                              disabled={
                                completeMutation.isPending || !conditionChecked[ex._id]
                              }
                              className="btn-primary text-xs px-4 py-2 flex items-center space-x-1 disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {ex.exchangeMode === 'sell'
                                  ? 'Confirm Item Received'
                                  : ex.exchangeMode === 'give'
                                  ? 'Confirm Free Item Received'
                                  : 'Confirm Service Done'}
                              </span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs font-semibold text-green-700 bg-green-50 px-3 py-2 rounded-xl border border-green-200">
                            ✓ Receipt confirmed — awaiting {ex.provider?.name}
                          </span>
                        ))}

                      {/* LEND / RENT RETURN FLOW WITH RETURN PIN */}
                      {['lend', 'rent'].includes(ex.exchangeMode) &&
                        isRequester &&
                        ex.status === 'in_progress' && (
                          <button
                            onClick={() => initiateReturnMutation.mutate(ex._id)}
                            disabled={initiateReturnMutation.isPending}
                            className="btn-secondary text-xs px-4 py-2"
                          >
                            Mark Ready for Return
                          </button>
                        )}
                      {['lend', 'rent'].includes(ex.exchangeMode) &&
                        isProvider &&
                        ['in_progress', 'return_pending'].includes(ex.status) && (
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={returnConditionInputs[ex._id] || 'as_expected'}
                              onChange={(e) =>
                                setReturnConditionInputs((p) => ({
                                  ...p,
                                  [ex._id]: e.target.value,
                                }))
                              }
                              className="px-2.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs"
                            >
                              <option value="as_expected">Returned: As Expected</option>
                              <option value="good">Returned: Good</option>
                              <option value="minor_wear">Returned: Minor Wear</option>
                              <option value="damaged">Returned: Damaged</option>
                            </select>
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={4}
                              placeholder="Return PIN"
                              value={pinInputs[`ret_${ex._id}`] || ''}
                              onChange={(e) =>
                                setPinInputs((p) => ({
                                  ...p,
                                  [`ret_${ex._id}`]: e.target.value
                                    .replace(/\D/g, '')
                                    .slice(0, 4),
                                }))
                              }
                              className="input w-28 text-center text-xs font-bold tracking-widest py-2"
                            />
                            <button
                              onClick={() =>
                                returnMutation.mutate({
                                  id: ex._id,
                                  condition: returnConditionInputs[ex._id] || 'as_expected',
                                  returnPin: pinInputs[`ret_${ex._id}`] || '',
                                })
                              }
                              disabled={
                                returnMutation.isPending ||
                                (pinInputs[`ret_${ex._id}`] || '').length !== 4
                              }
                              className="btn-primary text-xs px-4 py-2 disabled:opacity-60"
                            >
                              Confirm Return & Close
                            </button>
                          </div>
                        )}

                      {/* COMPLETED REVIEW */}
                      {ex.status === 'completed' && (
                        <button
                          onClick={() => setReviewingExchange(ex)}
                          className="btn-primary text-xs px-4 py-2 bg-amber-500 hover:bg-amber-600 shadow-md shadow-amber-500/20"
                        >
                          ⭐ Rate & Review {counterparty?.name}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="bg-white rounded-3xl p-12 text-center space-y-3 border border-gray-100">
              <Repeat className="w-10 h-10 text-gray-400 mx-auto" />
              <h3 className="text-base font-bold text-gray-900">No active deals yet</h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                Once a request or offer is accepted, you can plan the meetup, verify PINs, and track
                completion here.
              </p>
            </div>
          )}
        </div>
      )}

      <ReviewModal
        exchange={reviewingExchange}
        isOpen={!!reviewingExchange}
        onClose={() => setReviewingExchange(null)}
      />
    </div>
  );
}
