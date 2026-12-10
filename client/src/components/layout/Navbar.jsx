/**
 * components/layout/Navbar.jsx
 *
 * Primary navigation header for ShareLocal with click-outside dropdown closing,
 * real active location badge, and mobile navigation links.
 */

import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useUserLocation } from '../../contexts/LocationContext.jsx';
import { getAssetUrl } from '../../services/api.js';
import NotificationBell from './NotificationBell.jsx';
import {
  MapPin,
  PlusCircle,
  User,
  LogOut,
  Menu,
  X,
  Compass,
  HeartHandshake,
  Repeat,
  MessageSquare,
  ShieldCheck,
  ShieldAlert,
  Users,
  Megaphone,
} from 'lucide-react';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { activeLocation } = useUserLocation();
  const navigate = useNavigate();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);

  // Close profile dropdown when clicking outside or pressing Escape
  useEffect(() => {
    if (!isUserMenuOpen) return;

    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setIsUserMenuOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsUserMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isUserMenuOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <nav className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-gray-100 transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Brand Logo & Live Location */}
          <div className="flex items-center space-x-4">
            <Link to="/" className="flex items-center space-x-2 group">
              <div className="w-10 h-10 rounded-xl bg-primary-500 flex items-center justify-center text-white shadow-md shadow-primary-500/20 group-hover:scale-105 transition-transform">
                <HeartHandshake className="w-6 h-6" />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-xl text-gray-900 tracking-tight flex items-center gap-1">
                  Share<span className="text-primary-600">Local</span>
                </span>
                <span className="text-[10px] text-gray-500 -mt-1 hidden sm:inline">
                  Hyperlocal Community Exchange
                </span>
              </div>
            </Link>

            <Link
              to="/explore"
              title="Change discovery location"
              className="hidden md:flex items-center space-x-1.5 px-3 py-1 bg-gray-50 border border-gray-200 rounded-full text-xs font-medium text-gray-600 hover:border-primary-300 transition-colors"
            >
              <MapPin className="w-3.5 h-3.5 text-primary-600" />
              <span>{activeLocation?.city || user?.city || activeLocation?.label || 'All Locations'}</span>
              {(activeLocation?.neighbourhood || user?.neighbourhood) && (
                <span className="text-gray-400">
                  · {activeLocation?.neighbourhood || user?.neighbourhood}
                </span>
              )}
            </Link>
          </div>

          {/* Desktop Navigation Links */}
          <div className="hidden md:flex items-center space-x-6">
            <Link
              to="/explore"
              className="flex items-center space-x-1 text-sm font-medium text-gray-600 hover:text-primary-600 transition-colors"
            >
              <Compass className="w-4 h-4" />
              <span>Explore</span>
            </Link>

            {isAuthenticated && (
              <>
                <Link
                  to="/requests"
                  className="flex items-center space-x-1 text-sm font-medium text-gray-600 hover:text-primary-600 transition-colors"
                >
                  <Repeat className="w-4 h-4" />
                  <span>Requests</span>
                </Link>

                <Link
                  to="/messages"
                  className="flex items-center space-x-1 text-sm font-medium text-gray-600 hover:text-primary-600 transition-colors"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Messages</span>
                </Link>
              </>
            )}

            <Link
              to="/communities"
              className="flex items-center space-x-1 text-sm font-medium text-gray-600 hover:text-primary-600 transition-colors"
            >
              <Users className="w-4 h-4" />
              <span>Circles</span>
            </Link>

            <Link
              to="/needs"
              className="flex items-center space-x-1 text-sm font-medium text-gray-600 hover:text-primary-600 transition-colors"
            >
              <Megaphone className="w-4 h-4" />
              <span>Needs</span>
            </Link>

            <Link
              to="/safety"
              className="flex items-center space-x-1 text-sm font-medium text-gray-600 hover:text-primary-600 transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Safety</span>
            </Link>

            <Link
              to="/create"
              className="flex items-center space-x-1 text-sm font-medium text-primary-600 hover:text-primary-700 bg-primary-50 hover:bg-primary-100 px-3 py-1.5 rounded-lg transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Post Listing</span>
            </Link>

            <NotificationBell />

            {isAuthenticated ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen((prev) => !prev)}
                  className="flex items-center space-x-2 p-1.5 rounded-xl hover:bg-gray-100 transition-colors focus:outline-none"
                >
                  <div className="w-8 h-8 rounded-full overflow-hidden bg-primary-100 text-primary-700 font-semibold flex items-center justify-center text-sm border border-primary-200">
                    {user?.avatarUrl ? (
                      <img
                        src={getAssetUrl(user.avatarUrl)}
                        alt={user.name}
                        className="w-full h-full object-cover"
                      />
                    ) : user?.name ? (
                      user.name.charAt(0).toUpperCase()
                    ) : (
                      'U'
                    )}
                  </div>
                  <span className="text-sm font-medium text-gray-700 max-w-[120px] truncate">
                    {user?.name}
                  </span>
                </button>

                {isUserMenuOpen && (
                  <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-lg border border-gray-100 py-1.5 z-50">
                    <div className="px-4 py-2 border-b border-gray-100">
                      <p className="text-xs text-gray-500">Signed in as</p>
                      <p className="text-sm font-semibold text-gray-900 truncate">
                        {user?.email}
                      </p>
                    </div>

                    <Link
                      to="/requests"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center space-x-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                    >
                      <Repeat className="w-4 h-4 text-gray-400" />
                      <span>Requests & Exchanges</span>
                    </Link>

                    <Link
                      to="/messages"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center space-x-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                    >
                      <MessageSquare className="w-4 h-4 text-gray-400" />
                      <span>Messages</span>
                    </Link>

                    <Link
                      to="/profile"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center space-x-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                    >
                      <User className="w-4 h-4 text-gray-400" />
                      <span>My Profile & Listings</span>
                    </Link>

                    {['admin', 'moderator'].includes(user?.role) && (
                      <Link
                        to="/admin"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="flex items-center space-x-2 px-4 py-2 text-sm font-semibold text-primary-700 bg-primary-50/70 hover:bg-primary-100"
                      >
                        <ShieldAlert className="w-4 h-4 text-primary-600" />
                        <span>Admin Dashboard</span>
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        handleLogout();
                      }}
                      className="w-full flex items-center space-x-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 text-left"
                    >
                      <LogOut className="w-4 h-4 text-red-500" />
                      <span>Log Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center space-x-3">
                <Link
                  to="/login"
                  className="text-sm font-medium text-gray-700 hover:text-primary-600 px-3 py-1.5 transition-colors"
                >
                  Sign In
                </Link>
                <Link to="/register" className="btn-primary text-sm shadow-sm">
                  Join Community
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Hamburger */}
          <div className="md:hidden flex items-center">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 focus:outline-none"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {isMobileMenuOpen && (
        <div className="md:hidden border-t border-gray-100 bg-white px-4 pt-3 pb-6 space-y-2">
          <div className="flex items-center space-x-1.5 px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium text-gray-600">
            <MapPin className="w-3.5 h-3.5 text-primary-600" />
            <span>Location: {activeLocation?.label || user?.city || 'Not set'}</span>
          </div>

          <Link
            to="/explore"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-base font-medium text-gray-700 hover:bg-gray-50"
          >
            Explore Listings
          </Link>

          <Link
            to="/create"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-base font-medium text-primary-600 bg-primary-50"
          >
            + Post a Listing / Service
          </Link>

          <Link
            to="/communities"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-base font-medium text-gray-700 hover:bg-gray-50"
          >
            Communities & Circles
          </Link>

          <Link
            to="/needs"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-base font-medium text-gray-700 hover:bg-gray-50"
          >
            Looking For Board (Needs)
          </Link>

          <Link
            to="/safety"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-base font-medium text-gray-700 hover:bg-gray-50"
          >
            Safety Guidelines
          </Link>

          {isAuthenticated ? (
            <>
              <Link
                to="/requests"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-base font-medium text-gray-700 hover:bg-gray-50"
              >
                Requests & Exchanges
              </Link>
              <Link
                to="/messages"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-base font-medium text-gray-700 hover:bg-gray-50"
              >
                Messages
              </Link>
              <Link
                to="/profile"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-base font-medium text-gray-700 hover:bg-gray-50"
              >
                My Profile ({user?.name})
              </Link>
              {['admin', 'moderator'].includes(user?.role) && (
                <Link
                  to="/admin"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-base font-semibold text-primary-700 bg-primary-50"
                >
                  Admin Dashboard
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  handleLogout();
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-base font-medium text-red-600 hover:bg-red-50"
              >
                Log Out
              </button>
            </>
          ) : (
            <div className="pt-2 flex flex-col space-y-2">
              <Link
                to="/login"
                onClick={() => setIsMobileMenuOpen(false)}
                className="btn-secondary text-center"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                onClick={() => setIsMobileMenuOpen(false)}
                className="btn-primary text-center"
              >
                Join Community
              </Link>
            </div>
          )}
        </div>
      )}
    </nav>
  );
}
