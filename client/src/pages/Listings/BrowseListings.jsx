/**
 * pages/Listings/BrowseListings.jsx
 *
 * Comprehensive marketplace exploration & discovery page.
 * Supports filtering by category, exchange mode, free/paid, proximity radius (GPS/IP/Profile),
 * manual city, and nearest-first sorting.
 */

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { listingsService } from '../../services/listingsService.js';
import { useUserLocation } from '../../contexts/LocationContext.jsx';
import ListingCard from '../../components/listings/ListingCard.jsx';
import {
  Search,
  PlusCircle,
  MapPin,
  Compass,
  Gift,
  Crosshair,
  Globe,
} from 'lucide-react';

const MODES = [
  { id: 'all', label: 'All Modes' },
  { id: 'give', label: '🎁 Give Away' },
  { id: 'lend', label: '🤝 Lend (Free)' },
  { id: 'rent', label: '⏱️ Rent' },
  { id: 'sell', label: '🏷️ Buy & Sell' },
  { id: 'service', label: '🛠️ Services' },
];

export default function BrowseListings() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    activeLocation,
    radiusKm,
    setRadiusKm,
    detectGPS,
    detectIP,
    setManualCity,
    isDetecting,
  } = useUserLocation();

  const search = searchParams.get('search') || '';
  const category = searchParams.get('category') || '';
  const exchangeMode = searchParams.get('exchangeMode') || 'all';
  const listingType = searchParams.get('listingType') || '';
  const condition = searchParams.get('condition') || 'all';
  const isFree = searchParams.get('isFree') === 'true';
  const sortBy = searchParams.get('sortBy') || 'nearest';

  const [searchInput, setSearchInput] = useState(search);
  const [cityInput, setCityInput] = useState(activeLocation?.city || '');

  React.useEffect(() => {
    if (activeLocation?.city && !cityInput) {
      setCityInput(activeLocation.city);
    }
  }, [activeLocation?.city]);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => listingsService.getCategories(),
  });

  const { data: listingsData, isLoading } = useQuery({
    queryKey: [
      'listings',
      {
        search,
        category,
        exchangeMode,
        listingType,
        condition,
        isFree,
        sortBy,
        coords: activeLocation?.coordinates,
        city: activeLocation?.city,
        radiusKm,
      },
    ],
    queryFn: () =>
      listingsService.getListings({
        search: search || undefined,
        category: category || undefined,
        exchangeMode: exchangeMode !== 'all' ? exchangeMode : undefined,
        listingType: listingType || undefined,
        condition: condition !== 'all' ? condition : undefined,
        isFree: isFree ? true : undefined,
        lat: activeLocation?.coordinates?.[1],
        lng: activeLocation?.coordinates?.[0],
        city:
          radiusKm === 'city' || activeLocation?.source === 'manual'
            ? activeLocation?.city
            : undefined,
        radiusKm: radiusKm === 'all' || radiusKm === 'city' ? undefined : radiusKm,
        sortBy,
      }),
  });

  const listings = listingsData?.data || [];

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value && value !== 'all') {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    setSearchParams(next);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    updateParam('search', searchInput.trim());
  };

  const handleApplyCity = (e) => {
    e.preventDefault();
    if (!cityInput.trim()) return;
    setManualCity(cityInput.trim());
    setRadiusKm('city');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* ── Page Header & Quick Post CTA ───────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-gray-100">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2">
            <Compass className="w-7 h-7 text-primary-500" />
            <span>Explore Nearby Listings</span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Showing items & services near <strong>{activeLocation?.label}</strong>
          </p>
        </div>

        <Link
          to="/create"
          className="btn-primary self-start md:self-auto flex items-center space-x-2 shadow-md shadow-primary-500/20 text-sm whitespace-nowrap"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Post a Listing</span>
        </Link>
      </div>

      {/* ── Search, Location & Filter Controls Bar ─────────────────────── */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-card border border-gray-100 space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-gray-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder='Search by keyword, item name, skill (e.g. "drill", "calculus", "bicycle")...'
              className="input pl-10 text-sm"
            />
          </div>
          <button type="submit" className="btn-primary text-sm px-5">
            Search
          </button>
        </form>

        {/* Location & Radius Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-gray-50 rounded-xl border border-gray-200 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <MapPin className="w-4 h-4 text-primary-600" />
            <span className="font-semibold text-gray-700">Radius:</span>
            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(e.target.value)}
              className="px-2.5 py-1 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-700"
            >
              <option value="2">2 km</option>
              <option value="5">5 km</option>
              <option value="10">10 km</option>
              <option value="25">25 km</option>
              <option value="city">Entire City</option>
              <option value="all">All Locations</option>
            </select>

            <form onSubmit={handleApplyCity} className="flex items-center space-x-1">
              <input
                type="text"
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                placeholder="Enter city name"
                className="px-2.5 py-1 bg-white border border-gray-200 rounded-lg text-xs w-32"
              />
              <button type="submit" className="px-2.5 py-1 bg-gray-800 text-white rounded-lg text-xs">
                Set City
              </button>
            </form>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={detectGPS}
              disabled={isDetecting}
              className="px-2.5 py-1 bg-white border border-gray-200 hover:border-primary-300 rounded-lg text-xs font-medium flex items-center space-x-1"
            >
              <Crosshair className="w-3.5 h-3.5 text-primary-600" />
              <span>GPS</span>
            </button>
            <button
              type="button"
              onClick={() => detectIP(true)}
              disabled={isDetecting}
              className="px-2.5 py-1 bg-white border border-gray-200 hover:border-primary-300 rounded-lg text-xs font-medium flex items-center space-x-1"
            >
              <Globe className="w-3.5 h-3.5 text-gray-600" />
              <span>IP Location</span>
            </button>
          </div>
        </div>

        {/* Filter Selectors Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 scrollbar-none">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => updateParam('exchangeMode', m.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  exchangeMode === m.id
                    ? 'bg-gray-900 text-white shadow-sm'
                    : 'bg-gray-50 text-gray-600 hover:bg-gray-100 border border-gray-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={category}
              onChange={(e) => updateParam('category', e.target.value)}
              className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-primary-500 font-medium"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={condition}
              onChange={(e) => updateParam('condition', e.target.value)}
              className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-primary-500 font-medium"
            >
              <option value="all">Any Condition</option>
              <option value="new">Brand New</option>
              <option value="like_new">Like New</option>
              <option value="good">Good</option>
              <option value="fair">Fair</option>
              <option value="poor">Heavily Used</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => updateParam('sortBy', e.target.value)}
              className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-primary-500 font-medium"
            >
              <option value="nearest">Nearest First</option>
              <option value="newest">Newest First</option>
              <option value="popular">Most Popular</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>

            <label className="flex items-center space-x-2 text-xs font-semibold text-gray-700 cursor-pointer bg-gray-50 hover:bg-gray-100 px-3 py-1.5 rounded-xl border border-gray-200 transition-colors">
              <input
                type="checkbox"
                checked={isFree}
                onChange={(e) => updateParam('isFree', e.target.checked ? 'true' : '')}
                className="w-3.5 h-3.5 text-primary-600 rounded focus:ring-primary-500"
              />
              <span>🎁 Free Only</span>
            </label>
          </div>
        </div>
      </div>

      {/* ── Active Filters Count & Status ──────────────────────────────── */}
      <div className="flex items-center justify-between text-xs text-gray-500 px-1">
        <span>
          Showing <strong>{listings.length}</strong> {listings.length === 1 ? 'listing' : 'listings'}
          {search && ` for "${search}"`} near {activeLocation?.label}
        </span>
        {(search || category || exchangeMode !== 'all' || condition !== 'all' || isFree || radiusKm !== '25') && (
          <button
            type="button"
            onClick={() => {
              setSearchParams(new URLSearchParams());
              setSearchInput('');
              setRadiusKm('all');
            }}
            className="text-primary-600 hover:text-primary-700 font-medium"
          >
            Reset filters & expand area
          </button>
        )}
      </div>

      {/* ── Listings Grid ─────────────────────────────────────────────── */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="card h-72 animate-pulse bg-gray-100 rounded-2xl flex flex-col justify-between p-4"
            >
              <div className="w-full h-40 bg-gray-200 rounded-xl"></div>
              <div className="space-y-2">
                <div className="w-1/3 h-3 bg-gray-200 rounded"></div>
                <div className="w-3/4 h-4 bg-gray-200 rounded"></div>
              </div>
            </div>
          ))}
        </div>
      ) : listings.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {listings.map((item) => (
            <ListingCard key={item._id} listing={item} />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-3xl p-12 text-center space-y-4 border border-gray-100 shadow-card max-w-lg mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-primary-50 text-primary-600 flex items-center justify-center mx-auto">
            <Gift className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-gray-900">No matching listings nearby</h3>
          <p className="text-xs sm:text-sm text-gray-500 leading-relaxed">
            Try expanding your search radius to "All Locations" or post the first listing in this
            category!
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            {radiusKm !== 'all' && (
              <button
                type="button"
                onClick={() => setRadiusKm('all')}
                className="btn-secondary text-sm"
              >
                Show All Locations
              </button>
            )}
            <Link to="/create" className="btn-primary text-sm inline-flex items-center space-x-2">
              <PlusCircle className="w-4 h-4" />
              <span>Post Listing</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
