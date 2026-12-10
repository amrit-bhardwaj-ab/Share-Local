/**
 * pages/Safety.jsx
 *
 * Community Meetup Safety Guidelines, PIN Verification Explainer, and Trust Score Policy.
 */

import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  MapPin,
  KeyRound,
  AlertTriangle,
  Eye,
  MessageCircle,
  Award,
} from 'lucide-react';

export default function Safety() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="text-center space-y-3">
        <div className="inline-flex w-14 h-14 rounded-2xl bg-primary-50 text-primary-600 items-center justify-center">
          <ShieldCheck className="w-8 h-8" />
        </div>
        <h1 className="text-3xl font-extrabold text-gray-900">
          Meetup Safety & Verification Guide
        </h1>
        <p className="text-sm text-gray-600 max-w-2xl mx-auto">
          ShareLocal is built around verified profiles, in-person inspection, and 4-digit Handover
          PIN verification so every local exchange stays safe and transparent.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-3xl shadow-card border border-gray-100 space-y-3">
          <div className="flex items-center space-x-2 text-primary-700 font-bold text-sm">
            <MapPin className="w-5 h-5" />
            <span>1. Meet Only in Busy Public Places</span>
          </div>
          <p className="text-xs text-gray-600 leading-relaxed">
            Always choose well-lit public spots during daytime — such as a college campus gate,
            metro station, coffee shop, library, or shopping complex. Never share your exact home
            address publicly or invite strangers into private spaces.
          </p>
        </div>

        <div className="bg-white p-6 rounded-3xl shadow-card border border-gray-100 space-y-3">
          <div className="flex items-center space-x-2 text-blue-700 font-bold text-sm">
            <Eye className="w-5 h-5" />
            <span>2. Inspect Before Paying or Accepting</span>
          </div>
          <p className="text-xs text-gray-600 leading-relaxed">
            Test electronics, check book pages, verify tool parts, and confirm item condition in
            person before paying via UPI or Cash. Never send advance money online before seeing the
            item.
          </p>
        </div>

        <div className="bg-white p-6 rounded-3xl shadow-card border border-gray-100 space-y-3">
          <div className="flex items-center space-x-2 text-purple-700 font-bold text-sm">
            <KeyRound className="w-5 h-5" />
            <span>3. Use Your 4-Digit Handover & Return PIN</span>
          </div>
          <p className="text-xs text-gray-600 leading-relaxed">
            When an exchange is accepted, the requester receives a private 4-digit Handover PIN.
            Share this PIN only after you have met and inspected the item — the owner enters it to
            verify the physical handover. Borrowers/renters also receive a Return PIN to verify
            item return.
          </p>
        </div>

        <div className="bg-white p-6 rounded-3xl shadow-card border border-gray-100 space-y-3">
          <div className="flex items-center space-x-2 text-amber-700 font-bold text-sm">
            <MessageCircle className="w-5 h-5" />
            <span>4. Keep Communication & Plan Inside Chat</span>
          </div>
          <p className="text-xs text-gray-600 leading-relaxed">
            Coordinate meetup location and time inside ShareLocal Chat and save your planned meetup
            spot on the exchange card. Tell a friend or family member where and when you are meeting,
            and bring someone along for high-value items.
          </p>
        </div>
      </div>

      <div className="bg-white p-6 sm:p-8 rounded-3xl shadow-card border border-gray-100 space-y-3">
        <div className="flex items-center space-x-2 text-gray-900 font-bold text-base">
          <Award className="w-5 h-5 text-primary-600" />
          <span>How Trust Score Is Earned</span>
        </div>
        <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
          New accounts do <strong>not</strong> start at 100%. Members earn Trust Score points
          gradually through email verification (+15), completed profile & contact info (+10),
          optional institution verification (+5), completed community exchanges (+8 each, up to 40),
          and verified peer ratings (up to 30, weighted across multiple reviews). Cancellations after
          handover or damaged returns reduce the score.
        </p>
      </div>

      <div className="bg-red-50 border border-red-200 p-6 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start space-x-3">
          <AlertTriangle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-red-900">Report Suspicious or Unsafe Behavior</h3>
            <p className="text-xs text-red-800">
              If anyone pressures you to pay in advance, asks to meet in an unsafe area, or acts
              abusively, walk away immediately and click <strong>Report</strong> on the listing or{' '}
              <strong>Flag Issue</strong> inside your exchange.
            </p>
          </div>
        </div>
        <Link to="/explore" className="btn-primary text-xs whitespace-nowrap">
          Browse Safe Listings
        </Link>
      </div>
    </div>
  );
}

