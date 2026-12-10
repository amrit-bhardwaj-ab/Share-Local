/**
 * pages/Home.jsx
 *
 * Live community discovery landing page powered by MongoDB geospatial search
 * using the user's profile coordinates, GPS, or IP-detected location.
 */

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useUserLocation } from '../contexts/LocationContext.jsx';
import { listingsService } from '../services/listingsService.js';
import ListingCard from '../components/listings/ListingCard.jsx';
import {
  Search,
  MapPin,
  Gift,
  Repeat,
  Clock,
  Tag,
  Wrench,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Compass,
  Crosshair,
  Globe,
  PlusCircle,
} from 'lucide-react';

const MODES = [
  { id: 'all', label: 'All Listings', icon: Compass },
  { id: 'give', label: '🎁 Give Away (Free)', icon: Gift },
  { id: 'lend', label: '🤝 Lend & Borrow', icon: Repeat },
  { id: 'rent', label: '⏱️ Rent Out', icon: Clock },
  { id: 'sell', label: '🏷️ Buy & Sell', icon: Tag },
  { id: 'service', label: '🛠️ Local Services', icon: Wrench },
];

export default function Home() {
  const { isAuthenticated } = useAuth();
  const { activeLocation, radiusKm, setRadiusKm, detectGPS, detectIP, isDetecting } =
    useUserLocation();
  const navigate = useNavigate();

  const [activeMode, setActiveMode] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const { data: listingsData, isLoading } = useQuery({
    queryKey: [
      'homeNearbyListings',
      activeMode,
      searchQuery,
      activeLocation?.coordinates,
      activeLocation?.city,
      radiusKm,
    ],
    queryFn: () =>
      listingsService.getListings({
        exchangeMode: activeMode !== 'all' ? activeMode : undefined,
        search: searchQuery.trim() || undefined,
        lat: activeLocation?.coordinates?.[1],
        lng: activeLocation?.coordinates?.[0],
        city: radiusKm === 'city' ? activeLocation?.city : undefined,
        radiusKm: radiusKm === 'all' || radiusKm === 'city' ? undefined : radiusKm,
        sortBy: 'nearest',
        limit: 9,
      }),
  });

  const listings = listingsData?.data || [];

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('search', searchQuery.trim());
    if (activeMode !== 'all') params.set('exchangeMode', activeMode);
    navigate(`/explore?${params.toString()}`);
  };

  return (
    <div className="space-y-14 pb-16">
      {/* ── Hero Section ──────────────────────────────────────────────── */}
      <section className="relative overflow-hidden pt-10 pb-14 bg-gradient-to-b from-primary-50/60 to-transparent">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          {/* Live Active Location Pill */}
          <div className="inline-flex flex-wrap items-center justify-center gap-2 px-4 py-1.5 bg-white border border-primary-200/60 rounded-full text-xs font-semibold text-primary-700 shadow-sm">
            <Sparkles className="w-4 h-4 text-primary-500" />
            <span>Community Sharing Nearby</span>
            <span className="w-1.5 h-1.5 rounded-full bg-primary-500"></span>
            <span className="text-gray-600 font-medium">
              {activeLocation?.label || 'Detecting location...'} (
              {activeLocation?.source === 'profile'
                ? 'Profile'
                : activeLocation?.source === 'gps'
                ? 'GPS'
                : activeLocation?.source === 'ip'
                ? 'IP'
                : 'Default'}
              )
            </span>
          </div>

          {/* Heading */}
          <h1 className="text-4xl sm:text-6xl font-extrabold text-gray-900 tracking-tight max-w-4xl mx-auto leading-tight">
            Something you don't need could be{' '}
            <span className="text-primary-600 underline decoration-primary-300 decoration-wavy decoration-2">
              exactly what someone nearby
            </span>{' '}
            is looking for.
          </h1>

          <p className="text-base sm:text-lg text-gray-600 max-w-2xl mx-auto leading-relaxed">
            Share resources, borrow items, buy or sell used goods, rent equipment, or offer local
            services in your neighbourhood, campus, or city.
          </p>

          {/* Search Bar */}
          <form onSubmit={handleSearchSubmit} className="max-w-2xl mx-auto pt-2">
            <div className="relative flex items-center bg-white p-2 rounded-2xl shadow-lg border border-gray-100">
              <Search className="w-5 h-5 text-gray-400 ml-3 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder='Search nearby: "textbook", "drill", "bicycle", "tutor"...'
                className="w-full px-3 py-2 text-sm text-gray-800 placeholder-gray-400 focus:outline-none bg-transparent"
              />
              <button
                type="submit"
                className="btn-primary text-xs sm:text-sm px-5 py-2.5 shadow-sm whitespace-nowrap"
              >
                Search Nearby
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* ── Location Controls & Mode Tabs ─────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <MapPin className="w-4 h-4 text-primary-600" />
            <span className="font-semibold text-gray-800">
              Showing listings near {activeLocation?.label}:
            </span>
            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(e.target.value)}
              className="px-2.5 py-1 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700"
            >
              <option value="2">Within 2 km</option>
              <option value="5">Within 5 km</option>
              <option value="10">Within 10 km</option>
              <option value="25">Within 25 km</option>
              <option value="city">Entire {activeLocation?.city || 'City'}</option>
              <option value="all">All Locations</option>
            </select>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={detectGPS}
              disabled={isDetecting}
              className="btn-secondary text-xs py-1.5 px-3 flex items-center space-x-1"
            >
              <Crosshair className="w-3.5 h-3.5 text-primary-600" />
              <span>Use GPS</span>
            </button>
            <button
              type="button"
              onClick={() => detectIP(true)}
              disabled={isDetecting}
              className="btn-secondary text-xs py-1.5 px-3 flex items-center space-x-1"
            >
              <Globe className="w-3.5 h-3.5 text-gray-600" />
              <span>Use IP Location</span>
            </button>
          </div>
        </div>

        <div className="flex items-center space-x-2 overflow-x-auto pb-2 scrollbar-none">
          {MODES.map((mode) => (
            <button
              key={mode.id}
              onClick={() => setActiveMode(mode.id)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition-all ${
                activeMode === mode.id
                  ? 'bg-gray-900 text-white shadow-sm'
                  : 'bg-white text-gray-600 border border-gray-200 hover:border-gray-300 hover:bg-gray-50'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </section>

      {/* ── Live Listings Grid ────────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex justify-between items-end">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
              Available Near You
            </h2>
            <p className="text-xs sm:text-sm text-gray-500">
              Real community listings sorted closest to your active location
            </p>
          </div>
          <Link
            to="/explore"
            className="text-xs sm:text-sm font-semibold text-primary-600 hover:text-primary-700 flex items-center space-x-1"
          >
            <span>Explore all filters</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="card h-72 animate-pulse bg-gray-100 rounded-2xl p-4 flex flex-col justify-between"
              >
                <div className="w-full h-40 bg-gray-200 rounded-xl" />
                <div className="space-y-2">
                  <div className="w-1/3 h-3 bg-gray-200 rounded" />
                  <div className="w-3/4 h-4 bg-gray-200 rounded" />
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
          <div className="bg-white rounded-3xl p-10 text-center space-y-4 border border-gray-100 shadow-card max-w-xl mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-primary-50 text-primary-600 flex items-center justify-center mx-auto">
              <MapPin className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-gray-900">
              No active listings found within{' '}
              {radiusKm === 'all'
                ? 'any area'
                : radiusKm === 'city'
                ? activeLocation?.city
                : `${radiusKm} km`}
            </h3>
            <p className="text-xs sm:text-sm text-gray-500 leading-relaxed">
              Try expanding your search radius to "All Locations", or be the first in your
              neighbourhood to share an item or service!
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {radiusKm !== 'all' && (
                <button
                  type="button"
                  onClick={() => setRadiusKm('all')}
                  className="btn-secondary text-xs"
                >
                  Show All Locations
                </button>
              )}
              <Link
                to={isAuthenticated ? '/create' : '/register'}
                className="btn-primary text-xs inline-flex items-center space-x-1.5"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Post a Listing</span>
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* ── 3 Core Pillars ────────────────────────────────────────────── */}
      <section className="bg-white border-y border-gray-100 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
              A New Kind of Community Exchange
            </h2>
            <p className="text-sm text-gray-500">
              Built around verified members, matched exchange modes, and hyperlocal trust.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-6 rounded-2xl bg-gray-50 border border-gray-100 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-primary-100 text-primary-600 flex items-center justify-center">
                <MapPin className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Hyperlocal Proximity</h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                Discover real listings within 2 km, 5 km, 10 km, or your city based on your profile,
                GPS, or IP location without exposing exact addresses.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-gray-50 border border-gray-100 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                <Repeat className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Mode-Matched Flows</h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                Buy items for sale, rent with return tracking, borrow for free, claim giveaways, or
                book skilled local services — each with its own dedicated workflow.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-gray-50 border border-gray-100 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Verified Community Trust</h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                OTP email verification, handover & return confirmation tracking, and exchange-linked
                reviews build real neighbourhood accountability.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
