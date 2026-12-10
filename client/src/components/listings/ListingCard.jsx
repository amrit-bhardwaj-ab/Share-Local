/**
 * components/listings/ListingCard.jsx
 *
 * Reusable listing card for items and services.
 * Displays mode badges, pricing, category, location, approximate distance, and owner trust score.
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, ShieldCheck, Package, Wrench } from 'lucide-react';
import { getAssetUrl } from '../../services/api.js';

export default function ListingCard({ listing }) {
  const {
    _id,
    id,
    title,
    category,
    listingType,
    exchangeMode,
    pricing,
    images,
    neighbourhood,
    city,
    distanceKm,
    owner,
  } = listing;

  const listingId = _id || id;
  const rawImg =
    images && images.length > 0 && images[0]?.url
      ? images[0].url
      : typeof images?.[0] === 'string'
      ? images[0]
      : '';
  const imageUrl = rawImg ? getAssetUrl(rawImg) : '';

  const getPriceLabel = () => {
    if (exchangeMode === 'give' || exchangeMode === 'lend' || pricing?.isFree) {
      return 'Free';
    }
    const amount = pricing?.amount !== undefined ? `₹${pricing.amount}` : '';
    const unit = pricing?.unit;
    if (unit === 'per_day') return `${amount} / day`;
    if (unit === 'per_hour') return `${amount} / hr`;
    if (unit === 'per_week') return `${amount} / wk`;
    if (unit === 'per_session') return `${amount} / session`;
    if (unit === 'negotiable') return amount ? `${amount} (Negotiable)` : 'Negotiable';
    return amount || 'Free';
  };

  const getModeBadge = () => {
    switch (exchangeMode) {
      case 'give':
        return <span className="badge-give">🎁 Give Away</span>;
      case 'lend':
        return <span className="badge-lend">🤝 Lend (Free)</span>;
      case 'rent':
        return <span className="badge-rent">⏱️ Rent</span>;
      case 'sell':
        return <span className="badge-sell">🏷️ For Sale</span>;
      case 'service':
        return (
          <span className="badge-service">
            {pricing?.isFree ? '🛠️ Free Service' : '🛠️ Service'}
          </span>
        );
      default:
        return <span className="badge-give">{exchangeMode}</span>;
    }
  };

  return (
    <Link
      to={`/listings/${listingId}`}
      className="card group overflow-hidden hover:shadow-card-hover transition-all duration-200 flex flex-col justify-between"
    >
      <div>
        {/* Image Preview Container */}
        <div className="relative h-48 w-full overflow-hidden bg-gray-100 flex items-center justify-center">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-primary-50 to-gray-100 flex flex-col items-center justify-center text-gray-400 space-y-1">
              {listingType === 'service' ? (
                <Wrench className="w-10 h-10 text-primary-300" />
              ) : (
                <Package className="w-10 h-10 text-primary-300" />
              )}
              <span className="text-[11px] font-medium text-gray-400">No photo added</span>
            </div>
          )}

          {/* Mode Badge (Top Left) */}
          <div className="absolute top-3 left-3">{getModeBadge()}</div>

          {/* Price Pill (Bottom Right) */}
          <div className="absolute bottom-3 right-3 bg-white/95 backdrop-blur-md px-2.5 py-1 rounded-lg text-xs font-bold text-gray-900 shadow-sm border border-gray-100">
            {getPriceLabel()}
          </div>
        </div>

        {/* Content Body */}
        <div className="p-4 space-y-2">
          <span className="text-[11px] font-semibold text-primary-600 uppercase tracking-wider block">
            {category?.name || 'Community Listing'}
          </span>

          <h3 className="text-base font-semibold text-gray-900 group-hover:text-primary-600 transition-colors line-clamp-1">
            {title}
          </h3>

          {/* Location & Distance */}
          <div className="flex items-center justify-between text-xs text-gray-500 pt-1 gap-2">
            <div className="flex items-center space-x-1.5 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
              <span className="truncate">
                {neighbourhood ? `${neighbourhood}, ` : ''}
                {city || 'Local'}
              </span>
            </div>
            {distanceKm !== null && distanceKm !== undefined && (
              <span className="text-[11px] font-semibold text-primary-700 bg-primary-50 px-2 py-0.5 rounded-full whitespace-nowrap">
                {distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m` : `${distanceKm} km`}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Footer Info */}
      <div className="px-4 py-3 bg-gray-50/70 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
        <div className="flex items-center space-x-2">
          <div className="w-5 h-5 rounded-full bg-primary-100 text-primary-700 font-bold flex items-center justify-center text-[10px]">
            {owner?.name ? owner.name.charAt(0).toUpperCase() : 'U'}
          </div>
          <span className="font-medium text-gray-700 truncate max-w-[110px]">
            {owner?.name || 'Member'}
          </span>
        </div>

        <div className="flex items-center space-x-1 text-green-700 font-medium">
          <ShieldCheck className="w-3.5 h-3.5 text-green-600" />
          <span>
            {owner?.totalExchanges > 0 || (owner?.trustScore ?? 0) > 0
              ? `${owner?.trustScore ?? 0}% Trust`
              : 'New Member'}
          </span>
        </div>
      </div>
    </Link>
  );
}
