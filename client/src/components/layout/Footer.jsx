/**
 * components/layout/Footer.jsx
 *
 * Production-ready footer with working navigation links across all exchange modes and safety pages.
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { HeartHandshake, MapPin, Heart } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-white border-t border-gray-100 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand & Mission */}
          <div className="md:col-span-2 space-y-4">
            <Link to="/" className="inline-flex items-center space-x-2">
              <div className="w-8 h-8 rounded-lg bg-primary-500 flex items-center justify-center text-white">
                <HeartHandshake className="w-5 h-5" />
              </div>
              <span className="font-bold text-xl text-gray-900 tracking-tight">
                Share<span className="text-primary-600">Local</span>
              </span>
            </Link>
            <p className="text-sm text-gray-500 max-w-sm leading-relaxed">
              Something that one person doesn't need could be exactly what another person is looking
              for. Give, lend, rent, buy, sell, and share skills safely within your local community.
            </p>
            <div className="flex items-center space-x-2 text-xs text-gray-500">
              <MapPin className="w-4 h-4 text-primary-600" />
              <span>Hyperlocal Community Sharing & Exchange Platform</span>
            </div>
          </div>

          {/* Exchange Modes (All clickable routes) */}
          <div>
            <h4 className="text-xs font-semibold text-gray-900 tracking-wider uppercase mb-4">
              Exchange Modes
            </h4>
            <ul className="space-y-2 text-sm text-gray-600">
              <li>
                <Link to="/explore?exchangeMode=give" className="hover:text-primary-600 transition-colors">
                  🎁 Give Away (Free)
                </Link>
              </li>
              <li>
                <Link to="/explore?exchangeMode=lend" className="hover:text-primary-600 transition-colors">
                  🤝 Lend & Borrow
                </Link>
              </li>
              <li>
                <Link to="/explore?exchangeMode=rent" className="hover:text-primary-600 transition-colors">
                  ⏱️ Rent Underutilized Items
                </Link>
              </li>
              <li>
                <Link to="/explore?exchangeMode=sell" className="hover:text-primary-600 transition-colors">
                  🏷️ Buy & Sell Second-Hand
                </Link>
              </li>
              <li>
                <Link to="/explore?exchangeMode=service" className="hover:text-primary-600 transition-colors">
                  🛠️ Local Services & Tutoring
                </Link>
              </li>
            </ul>
          </div>

          {/* Trust & Platform */}
          <div>
            <h4 className="text-xs font-semibold text-gray-900 tracking-wider uppercase mb-4">
              Trust & Platform
            </h4>
            <ul className="space-y-2 text-sm text-gray-600">
              <li>
                <Link to="/safety" className="hover:text-primary-600 transition-colors">
                  Meetup Safety Guidelines
                </Link>
              </li>
              <li>
                <Link to="/explore" className="hover:text-primary-600 transition-colors">
                  Browse Nearby Listings
                </Link>
              </li>
              <li>
                <Link to="/create" className="hover:text-primary-600 transition-colors">
                  Post an Item or Service
                </Link>
              </li>
              <li>
                <Link to="/communities" className="hover:text-primary-600 transition-colors">
                  Communities &amp; Circles
                </Link>
              </li>
              <li>
                <Link to="/needs" className="hover:text-primary-600 transition-colors">
                  Looking For (Need Board)
                </Link>
              </li>
              <li>
                <Link to="/requests" className="hover:text-primary-600 transition-colors">
                  Requests &amp; Exchanges
                </Link>
              </li>
              <li>
                <Link to="/profile" className="hover:text-primary-600 transition-colors">
                  Profile & Trust Score
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-gray-100 flex flex-col sm:flex-row justify-between items-center text-xs text-gray-500 space-y-4 sm:space-y-0">
          <p>© {new Date().getFullYear()} ShareLocal. All rights reserved.</p>
          <p className="flex items-center space-x-1">
            <span>Built with care for safer local communities</span>
            <Heart className="w-3.5 h-3.5 text-red-500 fill-current" />
          </p>
        </div>
      </div>
    </footer>
  );
}
