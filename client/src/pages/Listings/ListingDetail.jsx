/**
 * pages/Listings/ListingDetail.jsx
 *
 * Full listing view with mode-matched action & request flows:
 * - sell: Buy Now / Make Offer (with UPI/Cash meetup preference)
 * - rent: Request to Rent (dates, duration, live total + deposit agreement)
 * - lend: Request to Borrow (dates, duration, deposit agreement)
 * - give: Request Free Item (pickup note & date)
 * - service: Book Local Service (online/in-person mode, hours/sessions, fee)
 */

import React, { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { listingsService } from '../../services/listingsService.js';
import { requestsService } from '../../services/requestsService.js';
import { messagingService } from '../../services/messagingService.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useUserLocation } from '../../contexts/LocationContext.jsx';
import { getAssetUrl, api } from '../../services/api.js';
import {
  MapPin,
  ShieldCheck,
  Star,
  ArrowLeft,
  Clock,
  Trash2,
  MessageCircle,
  Sparkles,
  CheckCircle2,
  Package,
  Wrench,
  Flag,
  Pencil,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function ListingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, isVerified } = useAuth();
  const { activeLocation } = useUserLocation();

  const todayIso = new Date().toISOString().split('T')[0];

  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('suspected_scam');
  const [reportDetails, setReportDetails] = useState('');
  const [requestMessage, setRequestMessage] = useState('');
  const [proposedDate, setProposedDate] = useState(todayIso);
  const [proposedDuration, setProposedDuration] = useState(1);
  const [proposedPrice, setProposedPrice] = useState('');
  const [preferredPaymentMethod, setPreferredPaymentMethod] = useState('upi');
  const [preferredServiceMode, setPreferredServiceMode] = useState('in_person');
  const [depositAgreed, setDepositAgreed] = useState(false);
  const [isRequestSent, setIsRequestSent] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  const {
    data: listing,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['listing', id, activeLocation?.coordinates],
    queryFn: () =>
      listingsService.getListingById(id, {
        lat: activeLocation?.coordinates?.[1],
        lng: activeLocation?.coordinates?.[0],
      }),
  });

  React.useEffect(() => {
    if (listing) {
      setProposedPrice(String(listing.pricing?.amount || ''));
      setProposedDuration(listing.lendingTerms?.minDuration || 1);
      if (listing.serviceDetails?.deliveryMode === 'online') {
        setPreferredServiceMode('online');
      }
      if (listing.saleDetails?.paymentMethods?.length) {
        setPreferredPaymentMethod(listing.saleDetails.paymentMethods[0]);
      }
    }
  }, [listing]);

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 flex flex-col items-center justify-center space-y-4">
        <div className="w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin"></div>
        <p className="text-sm text-gray-500">Loading listing details...</p>
      </div>
    );
  }

  if (isError || !listing) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-xl font-bold text-gray-900">Listing Not Found</h2>
        <p className="text-sm text-gray-500">
          This listing may have been completed, reserved, or removed by its owner.
        </p>
        <Link to="/explore" className="btn-primary inline-flex items-center space-x-2">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Explore</span>
        </Link>
      </div>
    );
  }

  const isOwner = user && (user.id === listing.owner?._id || user._id === listing.owner?._id);

  const normalizedImages = (listing.images || [])
    .map((img) => getAssetUrl(typeof img === 'string' ? img : img?.url))
    .filter(Boolean);
  const imageUrl = normalizedImages[activePhotoIndex] || normalizedImages[0] || '';

  const getPriceLabel = () => {
    if (listing.exchangeMode === 'give' || listing.exchangeMode === 'lend' || listing.pricing?.isFree) {
      return 'Free';
    }
    const amount = listing.pricing?.amount !== undefined ? `₹${listing.pricing.amount}` : '';
    const unit = listing.pricing?.unit;
    if (unit === 'per_day') return `${amount} / day`;
    if (unit === 'per_hour') return `${amount} / hr`;
    if (unit === 'per_week') return `${amount} / week`;
    if (unit === 'per_session') return `${amount} / session`;
    if (unit === 'negotiable') return amount ? `${amount} (Negotiable)` : 'Negotiable';
    return amount || 'Free';
  };

  const getModeBadge = () => {
    switch (listing.exchangeMode) {
      case 'give':
        return <span className="badge-give text-sm px-3 py-1">🎁 Give Away (Free)</span>;
      case 'lend':
        return <span className="badge-lend text-sm px-3 py-1">🤝 Lend (Free Loan)</span>;
      case 'rent':
        return <span className="badge-rent text-sm px-3 py-1">⏱️ Available for Rent</span>;
      case 'sell':
        return <span className="badge-sell text-sm px-3 py-1">🏷️ For Sale</span>;
      case 'service':
        return (
          <span className="badge-service text-sm px-3 py-1">
            {listing.pricing?.isFree ? '🛠️ Free Local Service' : '🛠️ Local Service'}
          </span>
        );
      default:
        return <span className="badge-give">{listing.exchangeMode}</span>;
    }
  };

  const getCtaLabel = () => {
    switch (listing.exchangeMode) {
      case 'give':
        return 'Claim Free Item';
      case 'lend':
        return 'Request to Borrow (Free)';
      case 'rent':
        return 'Request to Rent';
      case 'sell':
        return listing.saleDetails?.isNegotiable || listing.pricing?.unit === 'negotiable'
          ? 'Buy / Make an Offer'
          : `Buy Now (₹${listing.pricing?.amount})`;
      case 'service':
        return listing.pricing?.isFree ? 'Request Free Service' : 'Book This Service';
      default:
        return 'Send Request';
    }
  };

  const getDurationUnitLabel = () => {
    if (listing.exchangeMode === 'rent') {
      if (listing.pricing?.unit === 'per_hour') return 'hours';
      if (listing.pricing?.unit === 'per_week') return 'weeks';
      return 'days';
    }
    if (listing.exchangeMode === 'lend') {
      return listing.lendingTerms?.durationUnit || 'days';
    }
    if (listing.exchangeMode === 'service') {
      return listing.pricing?.unit === 'per_session' ? 'sessions' : 'hours';
    }
    return 'days';
  };

  const computeEstimatedTotal = () => {
    if (listing.exchangeMode === 'give' || listing.exchangeMode === 'lend' || listing.pricing?.isFree) {
      return 0;
    }
    if (listing.exchangeMode === 'sell') {
      return Number(proposedPrice) || listing.pricing?.amount || 0;
    }
    if (listing.exchangeMode === 'rent') {
      return (listing.pricing?.amount || 0) * (Number(proposedDuration) || 1);
    }
    if (listing.exchangeMode === 'service') {
      if (['per_hour', 'per_session'].includes(listing.pricing?.unit)) {
        return (listing.pricing?.amount || 0) * (Number(proposedDuration) || 1);
      }
      return Number(proposedPrice) || listing.pricing?.amount || 0;
    }
    return 0;
  };

  const handleOpenRequestModal = () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    if (!isVerified) {
      toast.error('Please verify your email address first before sending requests.');
      navigate('/verify-email');
      return;
    }
    setIsRequestModalOpen(true);
  };

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to remove this listing?')) return;
    try {
      await listingsService.deleteListing(listing._id);
      toast.success('Listing removed');
      navigate('/explore');
    } catch {
      toast.error('Could not delete listing');
    }
  };

  const handleSendRequest = async (e) => {
    e.preventDefault();
    if (listing.depositRequired && !depositAgreed) {
      toast.error(
        `Please accept the refundable deposit requirement of ₹${listing.depositAmount}.`
      );
      return;
    }

    setIsSending(true);
    try {
      await requestsService.createRequest({
        listingId: listing._id,
        message: requestMessage.trim(),
        proposedDate: proposedDate || null,
        proposedDuration: Number(proposedDuration) || 1,
        durationUnit:
          listing.exchangeMode === 'give' || listing.exchangeMode === 'sell'
            ? 'not_applicable'
            : getDurationUnitLabel(),
        proposedPrice:
          listing.exchangeMode === 'sell'
            ? Number(proposedPrice) || listing.pricing?.amount || 0
            : listing.pricing?.amount || 0,
        preferredPaymentMethod:
          listing.exchangeMode === 'give' ||
          listing.exchangeMode === 'lend' ||
          listing.pricing?.isFree
            ? 'free'
            : preferredPaymentMethod,
        preferredServiceMode:
          listing.exchangeMode === 'service' ? preferredServiceMode : 'not_applicable',
        depositAgreed,
      });
      setIsRequestSent(true);
      toast.success('Request sent! Follow your next steps below.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not send request');
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    try {
      await api.post('/reports', {
        targetType: 'listing',
        targetId: listing._id,
        reason: reportReason,
        details: reportDetails.trim(),
      });
      toast.success('Report submitted. Thank you for keeping the community safe.');
      setIsReportModalOpen(false);
      setReportDetails('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not submit report');
    }
  };

  const handleContactProvider = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    try {
      const result = await messagingService.startConversation({
        recipientId: listing.owner?._id || listing.owner,
        listingId: listing._id,
        initialMessage: `Hi ${listing.owner?.name || ''}, I'm interested in "${listing.title}".`,
      });
      const conversationId = result?.conversation?._id || result?._id;
      if (!conversationId) {
        throw new Error('Missing conversation ID');
      }
      navigate(`/messages?id=${conversationId}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not open conversation');
    }
  };

  const isNegotiableSale =
    listing.exchangeMode === 'sell' &&
    (listing.saleDetails?.isNegotiable || listing.pricing?.unit === 'negotiable');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex items-center justify-between">
        <Link
          to="/explore"
          className="text-xs sm:text-sm font-semibold text-gray-600 hover:text-primary-600 flex items-center space-x-1"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Explore</span>
        </Link>

        {isOwner && (
          <div className="flex items-center space-x-2">
            <Link
              to={`/edit/${listing._id}`}
              className="text-xs text-primary-700 hover:text-primary-800 font-semibold flex items-center space-x-1 px-3 py-2 rounded-xl bg-primary-50 hover:bg-primary-100 transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit Listing</span>
            </Link>
            <button
              onClick={handleDelete}
              className="text-xs text-red-600 hover:text-red-700 font-semibold flex items-center space-x-1 p-2 rounded-xl hover:bg-red-50 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete</span>
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-6">
          <div className="space-y-3">
            <div className="relative rounded-3xl overflow-hidden bg-gray-100 shadow-card border border-gray-100 h-80 sm:h-96 flex items-center justify-center">
              {imageUrl ? (
                <img src={imageUrl} alt={listing.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-primary-50 to-gray-100 flex flex-col items-center justify-center text-gray-400 space-y-2">
                  {listing.listingType === 'service' ? (
                    <Wrench className="w-12 h-12 text-primary-300" />
                  ) : (
                    <Package className="w-12 h-12 text-primary-300" />
                  )}
                  <span className="text-xs">No photos uploaded by owner</span>
                </div>
              )}
              <div className="absolute top-4 left-4">{getModeBadge()}</div>
              <div className="absolute bottom-4 right-4 bg-white/95 backdrop-blur-md px-4 py-2 rounded-2xl text-base font-extrabold text-gray-900 shadow-md border border-gray-100">
                {getPriceLabel()}
              </div>
            </div>

            {normalizedImages.length > 1 && (
              <div className="flex items-center space-x-2 overflow-x-auto pb-1">
                {normalizedImages.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    className={`w-16 h-16 rounded-xl overflow-hidden border-2 flex-shrink-0 transition-all ${
                      idx === activePhotoIndex
                        ? 'border-primary-500 ring-2 ring-primary-500/20'
                        : 'border-gray-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={src} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Description & Mode-Specific Details */}
          <div className="bg-white p-6 sm:p-8 rounded-3xl shadow-card border border-gray-100 space-y-6">
            <div>
              <span className="text-xs font-bold text-primary-600 uppercase tracking-wider block">
                {listing.category?.name || 'Community Exchange'}
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mt-1">
                {listing.title}
              </h1>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <div className="flex items-center space-x-1.5 px-3 py-1.5 bg-gray-50 rounded-xl text-xs font-medium text-gray-700 border border-gray-200">
                <MapPin className="w-3.5 h-3.5 text-primary-600" />
                <span>
                  {listing.neighbourhood ? `${listing.neighbourhood}, ` : ''}
                  {listing.city || 'Local'}
                  {listing.distanceKm !== null && listing.distanceKm !== undefined
                    ? ` · ${listing.distanceKm} km away`
                    : ''}
                </span>
              </div>

              {listing.condition && listing.condition !== 'not_applicable' && (
                <div className="px-3 py-1.5 bg-gray-50 rounded-xl text-xs font-medium text-gray-700 border border-gray-200 capitalize">
                  Condition: <strong>{listing.condition.replace('_', ' ')}</strong>
                </div>
              )}

              <div className="flex items-center space-x-1.5 px-3 py-1.5 bg-gray-50 rounded-xl text-xs font-medium text-gray-700 border border-gray-200">
                <Clock className="w-3.5 h-3.5 text-gray-400" />
                <span>Posted {new Date(listing.createdAt).toLocaleDateString()}</span>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-gray-100">
              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                Description
              </h3>
              <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                {listing.description}
              </p>
            </div>

            {/* Mode-Specific Terms Breakdown */}
            {listing.exchangeMode === 'sell' && (
              <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100 space-y-2 text-xs text-gray-700">
                <h4 className="font-bold text-blue-900 uppercase">Sale Specifications</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <p>
                    <strong>Price Type:</strong> {isNegotiableSale ? 'Negotiable (Open to offers)' : 'Fixed Price'}
                  </p>
                  {listing.saleDetails?.itemAge && (
                    <p>
                      <strong>Usage / Age:</strong> {listing.saleDetails.itemAge}
                    </p>
                  )}
                  <p>
                    <strong>Bill / Warranty:</strong>{' '}
                    {listing.saleDetails?.hasBillOrWarranty ? 'Available' : 'Not mentioned'}
                  </p>
                  <p>
                    <strong>Meetup Payment:</strong>{' '}
                    {(listing.saleDetails?.paymentMethods || ['upi', 'cash'])
                      .map((m) => m.toUpperCase())
                      .join(' / ')}
                  </p>
                </div>
              </div>
            )}

            {['lend', 'rent'].includes(listing.exchangeMode) && (
              <div className="p-4 bg-amber-50/50 rounded-2xl border border-amber-100 space-y-2 text-xs text-gray-700">
                <h4 className="font-bold text-amber-900 uppercase">
                  {listing.exchangeMode === 'rent' ? 'Rental Terms' : 'Lending Terms'}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <p>
                    <strong>Allowed Duration:</strong>{' '}
                    {listing.lendingTerms?.minDuration || 1} to{' '}
                    {listing.lendingTerms?.maxDuration || 14}{' '}
                    {getDurationUnitLabel()}
                  </p>
                  <p>
                    <strong>Security Deposit:</strong>{' '}
                    {listing.depositRequired
                      ? `₹${listing.depositAmount} (Refundable on return)`
                      : 'No deposit required'}
                  </p>
                  {listing.lendingTerms?.terms && (
                    <p className="sm:col-span-2">
                      <strong>Owner Rules:</strong> {listing.lendingTerms.terms}
                    </p>
                  )}
                </div>
              </div>
            )}

            {listing.exchangeMode === 'service' && listing.serviceDetails && (
              <div className="p-4 bg-purple-50/50 rounded-2xl border border-purple-100 space-y-2 text-xs text-gray-700">
                <h4 className="font-bold text-purple-900 uppercase">Service Schedule & Mode</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <p>
                    <strong>Delivery Mode:</strong>{' '}
                    {listing.serviceDetails.deliveryMode?.replace('_', '-')}
                  </p>
                  <p>
                    <strong>Service Area:</strong> Within {listing.serviceDetails.serviceAreaKm || 10} km
                  </p>
                  {listing.serviceDetails.workingDays && (
                    <p>
                      <strong>Days:</strong> {listing.serviceDetails.workingDays}
                    </p>
                  )}
                  {listing.serviceDetails.workingHours && (
                    <p>
                      <strong>Hours:</strong> {listing.serviceDetails.workingHours}
                    </p>
                  )}
                  {listing.serviceDetails.experienceNote && (
                    <p className="sm:col-span-2">
                      <strong>Experience:</strong> {listing.serviceDetails.experienceNote}
                    </p>
                  )}
                </div>
              </div>
            )}

            {listing.availability?.pickupInstructions && (
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 text-xs text-gray-700">
                <strong>Pickup / Meetup Note:</strong> {listing.availability.pickupInstructions}
              </div>
            )}
          </div>
        </div>

        {/* Right 1 Column */}
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl shadow-card border border-gray-100 space-y-5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-gray-500 font-medium capitalize">
                Mode: {listing.exchangeMode}
              </span>
              <span className="text-lg font-extrabold text-gray-900">{getPriceLabel()}</span>
            </div>

            {listing.status !== 'active' ? (
              <div className="p-3 bg-gray-100 rounded-xl text-xs font-semibold text-gray-700 text-center capitalize">
                Status: {listing.status} (Unavailable for new requests)
              </div>
            ) : !isOwner ? (
              <div className="space-y-3">
                <button
                  onClick={handleOpenRequestModal}
                  className="w-full btn-primary py-3 shadow-md shadow-primary-500/20 text-sm font-bold flex items-center justify-center space-x-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{getCtaLabel()}</span>
                </button>

                <button
                  onClick={handleContactProvider}
                  className="w-full btn-secondary py-2.5 text-xs font-semibold flex items-center justify-center space-x-2"
                >
                  <MessageCircle className="w-4 h-4 text-primary-600" />
                  <span>Chat with Provider</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!isAuthenticated) {
                      navigate('/login');
                      return;
                    }
                    setIsReportModalOpen(true);
                  }}
                  className="w-full text-[11px] text-gray-400 hover:text-red-600 flex items-center justify-center space-x-1 pt-1"
                >
                  <Flag className="w-3 h-3" />
                  <span>Report suspicious listing</span>
                </button>
              </div>
            ) : (
              <div className="p-3 bg-primary-50 rounded-xl border border-primary-200 text-xs text-primary-800 text-center font-medium">
                You are the provider of this listing
              </div>
            )}
          </div>

          {/* Owner Trust Profile Card */}
          <div className="bg-white p-6 rounded-3xl shadow-card border border-gray-100 space-y-4">
            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
              Provided by Community Member
            </h3>

            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-primary-500 to-primary-600 text-white font-bold flex items-center justify-center text-lg shadow-sm">
                {listing.owner?.name ? listing.owner.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="flex-1 truncate">
                <div className="flex items-center space-x-1.5">
                  <span className="font-bold text-base text-gray-900 truncate">
                    {listing.owner?.name || 'Community Member'}
                  </span>
                  {listing.owner?.isVerified && (
                    <ShieldCheck className="w-4 h-4 text-green-600 flex-shrink-0" title="Email Verified" />
                  )}
                </div>
                <span className="text-xs text-gray-500 flex items-center space-x-1">
                  <MapPin className="w-3 h-3 text-primary-600 flex-shrink-0" />
                  <span className="truncate">
                    {listing.owner?.neighbourhood || listing.owner?.city || 'Local Member'}
                  </span>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100 text-center">
              <div className="p-2.5 bg-gray-50 rounded-xl border border-gray-100">
                <span className="text-[10px] text-gray-500 font-semibold block uppercase">
                  Trust Score
                </span>
                <span className="text-sm font-bold text-green-700 flex items-center justify-center space-x-1">
                  <ShieldCheck className="w-4 h-4 text-green-600" />
                  <span>{listing.owner?.trustScore ?? 0}%</span>
                </span>
              </div>

              <div className="p-2.5 bg-gray-50 rounded-xl border border-gray-100">
                <span className="text-[10px] text-gray-500 font-semibold block uppercase">
                  Rating
                </span>
                <span className="text-sm font-bold text-gray-900 flex items-center justify-center space-x-1">
                  <Star className="w-4 h-4 text-amber-500 fill-current" />
                  <span>
                    {listing.owner?.totalReviews > 0
                      ? listing.owner.averageRating.toFixed(1)
                      : 'New'}
                  </span>
                </span>
              </div>
            </div>

            {listing.owner?.bio && (
              <p className="text-xs text-gray-600 italic pt-1">"{listing.owner.bio}"</p>
            )}
          </div>
        </div>
      </div>

      {/* ── Mode-Matched Request / Action Modal ───────────────────────── */}
      {isRequestModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-5 shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-gray-900">
              {getCtaLabel()} — {listing.title}
            </h3>

            {isRequestSent ? (
              <div className="py-2 space-y-5">
                <div className="text-center space-y-2">
                  <CheckCircle2 className="w-12 h-12 text-primary-500 mx-auto" />
                  <h4 className="text-base font-bold text-gray-900">
                    {listing.exchangeMode === 'sell'
                      ? 'Purchase Offer Sent!'
                      : 'Request Delivered!'}
                  </h4>
                  <p className="text-xs text-gray-500">
                    Here are your exact next steps with {listing.owner?.name}:
                  </p>
                </div>

                <ol className="bg-gray-50 border border-gray-200 rounded-2xl p-4 space-y-2 text-xs text-gray-700 list-decimal list-inside">
                  <li>
                    <strong>Wait for confirmation:</strong> We will notify you once {listing.owner?.name} accepts your request.
                  </li>
                  <li>
                    <strong>Chat to choose a safe public meetup spot:</strong> Agree on a time and well-lit public place.
                  </li>
                  {listing.exchangeMode === 'sell' ? (
                    <>
                      <li>
                        <strong>Inspect before paying:</strong> Check the item in person before paying via UPI or Cash.
                      </li>
                      <li>
                        <strong>Verify & complete:</strong> Share your 4-digit Handover PIN with the seller and confirm receipt on your Requests page.
                      </li>
                    </>
                  ) : ['rent', 'lend'].includes(listing.exchangeMode) ? (
                    <>
                      <li>
                        <strong>Inspect at pickup:</strong> Check condition together and share your 4-digit Handover PIN.
                      </li>
                      <li>
                        <strong>Return on time:</strong> Share your 4-digit Return PIN when returning the item.
                      </li>
                    </>
                  ) : listing.exchangeMode === 'service' ? (
                    <li>
                      <strong>Confirm completion:</strong> After the session finishes, confirm completion on your Requests page.
                    </li>
                  ) : (
                    <li>
                      <strong>Collect & confirm:</strong> Check the item at pickup, share your 4-digit Handover PIN, and confirm receipt on your Requests page.
                    </li>
                  )}
                </ol>

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsRequestModalOpen(false);
                      setIsRequestSent(false);
                      handleContactProvider();
                    }}
                    className="btn-primary text-xs flex-1 flex items-center justify-center space-x-1.5"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Open Chat Now</span>
                  </button>
                  <Link
                    to="/requests"
                    className="btn-secondary text-xs flex-1 text-center"
                  >
                    Go to Requests Hub
                  </Link>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsRequestModalOpen(false);
                    setIsRequestSent(false);
                  }}
                  className="w-full text-center text-xs text-gray-500 hover:text-gray-700 pt-1"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleSendRequest} className="space-y-4">
                {/* 1. SELL FLOW */}
                {listing.exchangeMode === 'sell' && (
                  <div className="space-y-3 p-3.5 bg-blue-50 rounded-2xl border border-blue-100 text-xs">
                    <div>
                      <label className="label">
                        {isNegotiableSale ? 'Your Offer Price (₹)' : 'Fixed Purchase Price (₹)'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        readOnly={!isNegotiableSale}
                        value={proposedPrice}
                        onChange={(e) => setProposedPrice(e.target.value)}
                        className="input text-sm read-only:bg-gray-100"
                      />
                    </div>
                    <div>
                      <label className="label">Payment Method at Meetup</label>
                      <select
                        value={preferredPaymentMethod}
                        onChange={(e) => setPreferredPaymentMethod(e.target.value)}
                        className="input text-xs"
                      >
                        {(listing.saleDetails?.paymentMethods || ['upi', 'cash']).map((m) => (
                          <option key={m} value={m}>
                            {m === 'upi' ? 'UPI on Meetup' : 'Cash on Meetup'}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label">Preferred Meetup Date</label>
                      <input
                        type="date"
                        min={todayIso}
                        value={proposedDate}
                        onChange={(e) => setProposedDate(e.target.value)}
                        className="input text-xs"
                      />
                    </div>
                  </div>
                )}

                {/* 2. RENT / LEND FLOW */}
                {['rent', 'lend'].includes(listing.exchangeMode) && (
                  <div className="space-y-3 p-3.5 bg-amber-50 rounded-2xl border border-amber-100 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="label">Start Date *</label>
                        <input
                          type="date"
                          required
                          min={todayIso}
                          value={proposedDate}
                          onChange={(e) => setProposedDate(e.target.value)}
                          className="input text-xs"
                        />
                      </div>
                      <div>
                        <label className="label">Duration ({getDurationUnitLabel()})</label>
                        <input
                          type="number"
                          required
                          min={listing.lendingTerms?.minDuration || 1}
                          max={listing.lendingTerms?.maxDuration || 365}
                          value={proposedDuration}
                          onChange={(e) => setProposedDuration(e.target.value)}
                          className="input text-xs"
                        />
                      </div>
                    </div>

                    {listing.exchangeMode === 'rent' && (
                      <div className="flex justify-between font-bold text-gray-900 pt-1 border-t border-amber-200">
                        <span>Estimated Rental Total:</span>
                        <span>₹{computeEstimatedTotal()}</span>
                      </div>
                    )}

                    {listing.depositRequired && (
                      <label className="flex items-start space-x-2 text-xs text-amber-900 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={depositAgreed}
                          onChange={(e) => setDepositAgreed(e.target.checked)}
                          className="mt-0.5 rounded text-primary-600"
                        />
                        <span>
                          I agree to provide a refundable security deposit of{' '}
                          <strong>₹{listing.depositAmount}</strong> at handover.
                        </span>
                      </label>
                    )}
                  </div>
                )}

                {/* 3. SERVICE BOOKING FLOW */}
                {listing.exchangeMode === 'service' && (
                  <div className="space-y-3 p-3.5 bg-purple-50 rounded-2xl border border-purple-100 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="label">Preferred Date *</label>
                        <input
                          type="date"
                          required
                          min={todayIso}
                          value={proposedDate}
                          onChange={(e) => setProposedDate(e.target.value)}
                          className="input text-xs"
                        />
                      </div>
                      <div>
                        <label className="label">Service Mode</label>
                        <select
                          value={preferredServiceMode}
                          onChange={(e) => setPreferredServiceMode(e.target.value)}
                          className="input text-xs"
                        >
                          {(listing.serviceDetails?.deliveryMode === 'in_person' ||
                            listing.serviceDetails?.deliveryMode === 'both') && (
                            <option value="in_person">In-Person</option>
                          )}
                          {(listing.serviceDetails?.deliveryMode === 'online' ||
                            listing.serviceDetails?.deliveryMode === 'both') && (
                            <option value="online">Online / Remote</option>
                          )}
                        </select>
                      </div>
                    </div>

                    {!listing.pricing?.isFree &&
                      ['per_hour', 'per_session'].includes(listing.pricing?.unit) && (
                        <div>
                          <label className="label">
                            Estimated {getDurationUnitLabel()} (₹{listing.pricing.amount} each)
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={proposedDuration}
                            onChange={(e) => setProposedDuration(e.target.value)}
                            className="input text-xs"
                          />
                        </div>
                      )}

                    <div className="flex justify-between font-bold text-gray-900 pt-1 border-t border-purple-200">
                      <span>Estimated Total:</span>
                      <span>
                        {listing.pricing?.isFree ? 'Free' : `₹${computeEstimatedTotal()}`}
                      </span>
                    </div>
                  </div>
                )}

                {/* 4. GIVEAWAY PICKUP DATE */}
                {listing.exchangeMode === 'give' && (
                  <div>
                    <label className="label">Preferred Pickup Date *</label>
                    <input
                      type="date"
                      required
                      min={todayIso}
                      value={proposedDate}
                      onChange={(e) => setProposedDate(e.target.value)}
                      className="input text-xs"
                    />
                  </div>
                )}

                <div>
                  <label className="label">Note to {listing.owner?.name} *</label>
                  <textarea
                    rows={3}
                    required
                    value={requestMessage}
                    onChange={(e) => setRequestMessage(e.target.value)}
                    placeholder={
                      listing.exchangeMode === 'sell'
                        ? 'Hi! I would like to buy this item. When and where can we meet?'
                        : listing.exchangeMode === 'rent'
                        ? 'Hi! I would like to rent this for the selected dates. Please let me know pickup timing.'
                        : listing.exchangeMode === 'lend'
                        ? 'Hi! I would like to borrow this item and will return it on time in the same condition.'
                        : listing.exchangeMode === 'service'
                        ? 'Hi! I would like to book your service. Here is what I need help with...'
                        : 'Hi! I would really appreciate receiving this item. When can I pick it up?'
                    }
                    className="input text-xs"
                  />
                </div>

                <div className="flex justify-end space-x-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsRequestModalOpen(false)}
                    className="btn-secondary text-xs"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={isSending} className="btn-primary text-xs">
                    {isSending ? 'Sending...' : getCtaLabel()}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      {/* ── Safety Report Modal ───────────────────────────────────────── */}
      {isReportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold text-gray-900">Report Listing</h3>
            <form onSubmit={handleSubmitReport} className="space-y-4 text-xs">
              <div>
                <label className="label">Reason</label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="input text-xs"
                >
                  <option value="suspected_scam">Suspected scam / advance payment request</option>
                  <option value="safety_concern">Unsafe meetup request</option>
                  <option value="item_misrepresented">Fake or misleading item description</option>
                  <option value="spam">Spam or prohibited item</option>
                  <option value="other">Other concern</option>
                </select>
              </div>
              <div>
                <label className="label">Details *</label>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Describe what happened..."
                  className="input text-xs"
                />
              </div>
              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsReportModalOpen(false)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary text-xs bg-red-600 hover:bg-red-700">
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
