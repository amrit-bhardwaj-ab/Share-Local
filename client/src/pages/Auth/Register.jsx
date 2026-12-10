/**
 * pages/Auth/Register.jsx
 *
 * Complete registration onboarding collecting identity, contact, profile bio,
 * verified location (GPS / IP / manual neighbourhood), and optional institution affiliation.
 * Redirects immediately to 6-digit email OTP verification upon account creation.
 */

import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useUserLocation, captureLiveGpsAndAddress } from '../../contexts/LocationContext.jsx';
import { api } from '../../services/api.js';
import {
  HeartHandshake,
  User,
  Mail,
  Lock,
  Phone,
  Building2,
  ArrowRight,
  Crosshair,
  Globe,
  Eye,
  EyeOff,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function Register() {
  const { register } = useAuth();
  const { ipLocation, detectIP } = useUserLocation();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phoneNumber: '',
    password: '',
    confirmPassword: '',
    bio: '',
    city: '',
    state: '',
    country: '',
    neighbourhood: '',
    institutionName: '',
    locationLabel: '',
    coordinates: null,
    agreedToGuidelines: false,
  });

  const [showPassword, setShowPassword] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [capturedSource, setCapturedSource] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Auto-prefill from real IP location as soon as IP lookup arrives (without overwriting user edits)
  useEffect(() => {
    if (ipLocation?.source === 'ip') {
      setFormData((prev) => ({
        ...prev,
        city: prev.city || ipLocation.city || '',
        state: prev.state || ipLocation.state || '',
        country: prev.country || ipLocation.country || '',
        coordinates: prev.coordinates || ipLocation.coordinates || null,
      }));
      if (!capturedSource && ipLocation.city) {
        setCapturedSource(`Detected via IP: ${ipLocation.label}`);
      }
    }
  }, [ipLocation]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => {
      const next = {
        ...prev,
        [name]: type === 'checkbox' ? checked : value,
      };
      if (name === 'city' || name === 'neighbourhood') {
        next.locationLabel = [next.neighbourhood, next.city].filter(Boolean).join(', ');
      }
      return next;
    });
  };

  const handleDetectGPS = async () => {
    setIsLocating(true);
    try {
      const gpsLoc = await captureLiveGpsAndAddress();
      setFormData((prev) => ({
        ...prev,
        coordinates: gpsLoc.coordinates,
        city: gpsLoc.city || prev.city,
        neighbourhood: gpsLoc.neighbourhood || prev.neighbourhood,
        state: gpsLoc.state || prev.state,
        country: gpsLoc.country || prev.country,
        locationLabel: gpsLoc.locationLabel,
      }));
      setCapturedSource(`GPS captured: ${gpsLoc.locationLabel}`);
      toast.success(`GPS location captured: ${gpsLoc.locationLabel}`);
    } catch (err) {
      if (err.message === 'PERMISSION_DENIED') {
        toast.error('Location permission denied. Trying IP detection or enter manually.');
      } else {
        toast('Device GPS unavailable — using IP location instead.');
      }
      await handleDetectIP();
    } finally {
      setIsLocating(false);
    }
  };

  const handleDetectIP = async () => {
    setIsLocating(true);
    const detected = await detectIP(false);
    if (detected) {
      setFormData((prev) => ({
        ...prev,
        city: detected.city || prev.city,
        state: detected.state || prev.state,
        country: detected.country || prev.country,
        coordinates: detected.coordinates || prev.coordinates,
      }));
      setCapturedSource(`IP location: ${detected.label}`);
      toast.success(`Auto-filled from IP: ${detected.label}`);
    } else {
      toast.error('Could not auto-detect IP location. Please enter your city manually.');
    }
    setIsLocating(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (formData.password !== formData.confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    if (!formData.city.trim() || !formData.neighbourhood.trim()) {
      setErrorMessage('Please enter both your city and your neighbourhood/area.');
      return;
    }

    if (!formData.agreedToGuidelines) {
      setErrorMessage('Please accept the community trust and safety guidelines to continue.');
      return;
    }

    setIsSubmitting(true);
    try {
      // If user typed manual city/area and no GPS coords captured, geocode their entered area
      let finalCoords = formData.coordinates;
      if (!finalCoords) {
        try {
          const { data } = await api.get('/location/geocode', {
            params: { q: `${formData.neighbourhood.trim()}, ${formData.city.trim()}` },
          });
          if (data?.data?.found && Array.isArray(data.data.coordinates)) {
            finalCoords = data.data.coordinates;
          }
        } catch {
          // Optional geocode fallback
        }
      }

      await register({
        name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password,
        phoneNumber: formData.phoneNumber.trim(),
        bio: formData.bio.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        country: formData.country.trim(),
        neighbourhood: formData.neighbourhood.trim(),
        institutionName: formData.institutionName.trim(),
        locationLabel:
          formData.locationLabel || `${formData.neighbourhood.trim()}, ${formData.city.trim()}`,
        coordinates: Array.isArray(finalCoords) ? finalCoords : undefined,
      });
      navigate('/verify-email');
    } catch (err) {
      setErrorMessage(
        err.response?.data?.message || 'Registration failed. Please check all fields and try again.'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-2xl space-y-6 bg-white p-6 sm:p-10 rounded-3xl shadow-card border border-gray-100">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex w-12 h-12 rounded-2xl bg-primary-500 items-center justify-center text-white shadow-md shadow-primary-500/20">
            <HeartHandshake className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
            Join the ShareLocal Community
          </h2>
          <p className="text-sm text-gray-500">
            Create your verified local profile to share, lend, rent, buy, or offer skills nearby
          </p>
        </div>

        {errorMessage && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* 1. Identity & Contact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Full Name *</label>
              <div className="relative">
                <User className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
                <input
                  type="text"
                  required
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="e.g. Rahul Sharma"
                  className="input pl-9 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="label">Phone Number (for handover coordination)</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
                <input
                  type="tel"
                  name="phoneNumber"
                  value={formData.phoneNumber}
                  onChange={handleChange}
                  placeholder="+91 98765 43210"
                  className="input pl-9 text-sm"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="label">Real Email Address * (6-digit OTP verification required)</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
              <input
                type="email"
                required
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="you@gmail.com or college email"
                className="input pl-9 text-sm"
              />
            </div>
          </div>

          {/* 2. Password */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Password * (min. 6 characters)</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="input pl-9 pr-9 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="label">Confirm Password *</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="input pl-9 text-sm"
                />
              </div>
            </div>
          </div>

          {/* 3. Location Details */}
          <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="label mb-0">Your Location * (for nearby discovery)</label>
              <div className="flex items-center space-x-3">
                <button
                  type="button"
                  onClick={handleDetectIP}
                  disabled={isLocating}
                  className="text-xs text-gray-600 hover:text-primary-600 font-medium flex items-center space-x-1"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Auto-fill IP</span>
                </button>
                <button
                  type="button"
                  onClick={handleDetectGPS}
                  disabled={isLocating}
                  className="text-xs text-primary-600 hover:text-primary-700 font-semibold flex items-center space-x-1"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>{isLocating ? 'Detecting...' : 'Detect GPS'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <input
                  type="text"
                  required
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  placeholder="City * (e.g. Bengaluru, Jaipur, Delhi)"
                  className="input text-sm"
                />
              </div>
              <div>
                <input
                  type="text"
                  required
                  name="neighbourhood"
                  value={formData.neighbourhood}
                  onChange={handleChange}
                  placeholder="Neighbourhood / Area * (e.g. Indiranagar)"
                  className="input text-sm"
                />
              </div>
              <div>
                <input
                  type="text"
                  name="state"
                  value={formData.state}
                  onChange={handleChange}
                  placeholder="State / Region"
                  className="input text-sm"
                />
              </div>
              <div>
                <input
                  type="text"
                  name="country"
                  value={formData.country}
                  onChange={handleChange}
                  placeholder="Country"
                  className="input text-sm"
                />
              </div>
            </div>
            {capturedSource && (
              <p className="text-[11px] font-medium text-primary-700 bg-primary-50 px-2.5 py-1 rounded-lg inline-block">
                📍 {capturedSource}
              </p>
            )}
            <p className="text-[11px] text-gray-500">
              Exact residential coordinates are never displayed publicly — neighbours only see your
              area name and approximate distance.
            </p>
          </div>

          {/* 4. Optional Institution / Workplace & Bio */}
          <div className="space-y-4">
            <div>
              <label className="label">
                College, University, or Workplace (Optional)
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
                <input
                  type="text"
                  name="institutionName"
                  value={formData.institutionName}
                  onChange={handleChange}
                  placeholder="e.g. Your College, University, or Company (starts unverified)"
                  className="input pl-9 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="label">Short Profile Bio (Helps neighbours trust you)</label>
              <textarea
                name="bio"
                rows={2}
                value={formData.bio}
                onChange={handleChange}
                placeholder="e.g. Final year engineering student in Malviya Nagar. Happy to lend textbooks, camera gear, or help with coding."
                className="input text-sm"
              />
            </div>
          </div>

          {/* Guidelines checkbox */}
          <label className="flex items-start space-x-2.5 text-xs text-gray-600 cursor-pointer pt-1">
            <input
              type="checkbox"
              name="agreedToGuidelines"
              checked={formData.agreedToGuidelines}
              onChange={handleChange}
              className="mt-0.5 rounded text-primary-600"
            />
            <span>
              I agree to treat community items with care, provide accurate listing details, and honor
              agreed pickup/return timelines.
            </span>
          </label>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full btn-primary flex items-center justify-center space-x-2 py-3 shadow-md shadow-primary-500/20"
          >
            <span>{isSubmitting ? 'Creating Account...' : 'Create Account & Verify Email'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="text-center pt-2">
          <p className="text-xs text-gray-500">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-semibold text-primary-600 hover:text-primary-700 underline underline-offset-2"
            >
              Sign In here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
