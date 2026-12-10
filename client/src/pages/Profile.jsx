/**
 * pages/Profile.jsx
 *
 * User profile view and management.
 * Shows trust score, reputation, active exchanges, and allows updating location and bio.
 */

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import { captureLiveGpsAndAddress } from '../contexts/LocationContext.jsx';
import { reviewsService } from '../services/reviewsService.js';
import { listingsService } from '../services/listingsService.js';
import { getAssetUrl } from '../services/api.js';
import {
  MapPin,
  ShieldCheck,
  Star,
  Repeat,
  Mail,
  Save,
  Crosshair,
  Building2,
  AlertTriangle,
  Package,
  Trash2,
  Camera,
  Pencil,
  Lock,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function Profile() {
  const {
    user,
    updateProfile,
    uploadAvatar,
    updateLocation,
    changePassword,
    deactivateAccount,
    deleteAccount,
  } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  const [formData, setFormData] = useState({
    name: user?.name || '',
    bio: user?.bio || '',
    phoneNumber: user?.phoneNumber || '',
    city: user?.city || '',
    state: user?.state || '',
    country: user?.country || '',
    neighbourhood: user?.neighbourhood || '',
    institutionName: user?.institutionName || '',
    notifyByEmail: user?.notifyByEmail ?? true,
  });

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        bio: user.bio || '',
        phoneNumber: user.phoneNumber || '',
        city: user.city || '',
        state: user.state || '',
        country: user.country || '',
        neighbourhood: user.neighbourhood || '',
        institutionName: user.institutionName || '',
        notifyByEmail: user.notifyByEmail ?? true,
      });
    }
  }, [user]);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [accountActionPassword, setAccountActionPassword] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [isLocating, setIsLocating] = useState(false);

  // Fetch reviews received by user
  const { data: userReviews = [] } = useQuery({
    queryKey: ['userReviews', user?.id || user?._id],
    queryFn: () => reviewsService.getUserReviews(user?.id || user?._id),
    enabled: !!(user?.id || user?._id),
  });

  // Fetch user's own posted listings
  const { data: myListings = [] } = useQuery({
    queryKey: ['myListings'],
    queryFn: () => listingsService.getMyListings(),
    enabled: !!(user?.id || user?._id),
  });

  const deleteListingMutation = useMutation({
    mutationFn: (id) => listingsService.deleteListing(id),
    onSuccess: () => {
      toast.success('Listing removed');
      queryClient.invalidateQueries({ queryKey: ['myListings'] });
    },
    onError: () => toast.error('Could not delete listing'),
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setIsUpdating(true);
    try {
      await updateProfile({
        name: formData.name,
        bio: formData.bio,
        phoneNumber: formData.phoneNumber,
        city: formData.city,
        state: formData.state,
        country: formData.country,
        neighbourhood: formData.neighbourhood,
        institutionName: formData.institutionName,
        notifyByEmail: formData.notifyByEmail,
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleUpdateGPS = async () => {
    setIsLocating(true);
    try {
      const gpsLoc = await captureLiveGpsAndAddress();
      await updateLocation({
        longitude: gpsLoc.coordinates[0],
        latitude: gpsLoc.coordinates[1],
        city: gpsLoc.city || formData.city,
        state: gpsLoc.state || formData.state,
        country: gpsLoc.country || formData.country,
        neighbourhood: gpsLoc.neighbourhood || formData.neighbourhood,
        locationLabel: gpsLoc.locationLabel,
      });
      setFormData((prev) => ({
        ...prev,
        city: gpsLoc.city || prev.city,
        state: gpsLoc.state || prev.state,
        country: gpsLoc.country || prev.country,
        neighbourhood: gpsLoc.neighbourhood || prev.neighbourhood,
      }));
      toast.success(`Location synced: ${gpsLoc.locationLabel}`);
    } catch (err) {
      toast.error(
        err.message === 'PERMISSION_DENIED'
          ? 'Location permission denied. Please allow location access or enter your city below.'
          : 'Could not detect GPS location. Enter your city & neighbourhood manually below.'
      );
    } finally {
      setIsLocating(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
      {/* ── Profile Header Card ────────────────────────────────────────── */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-card border border-gray-100 flex flex-col sm:flex-row items-center sm:items-start space-y-4 sm:space-y-0 sm:space-x-6">
        <div className="relative group">
          <div className="w-24 h-24 rounded-2xl overflow-hidden bg-gradient-to-tr from-primary-600 to-primary-400 text-white text-3xl font-bold flex items-center justify-center shadow-lg shadow-primary-500/20">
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
          <label
            title="Upload profile photo"
            className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-white border border-gray-200 shadow-md flex items-center justify-center cursor-pointer hover:bg-gray-50 text-gray-700"
          >
            <Camera className="w-4 h-4" />
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              disabled={isUploadingAvatar}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setIsUploadingAvatar(true);
                try {
                  await uploadAvatar(file);
                } finally {
                  setIsUploadingAvatar(false);
                }
              }}
            />
          </label>
        </div>

        <div className="flex-1 text-center sm:text-left space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <h1 className="text-2xl font-bold text-gray-900">{user?.name}</h1>
            <div className="flex flex-wrap items-center gap-2">
              {user?.isVerified ? (
                <span className="inline-flex items-center space-x-1 px-3 py-1 bg-green-50 text-green-700 border border-green-200 rounded-full text-xs font-semibold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Email Verified</span>
                </span>
              ) : (
                <Link
                  to="/verify-email"
                  className="inline-flex items-center space-x-1 px-3 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-full text-xs font-semibold hover:bg-amber-100"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  <span>Email Unverified — Verify Now</span>
                </Link>
              )}

              {user?.institutionName && (
                <span
                  className={`inline-flex items-center space-x-1 px-3 py-1 rounded-full text-xs font-semibold border ${
                    user?.institutionVerified
                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                      : 'bg-gray-50 text-gray-600 border-gray-200'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>
                    {user.institutionName} ({user.institutionVerified ? 'Verified' : 'Unverified'})
                  </span>
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-xs text-gray-500">
            <span className="flex items-center space-x-1">
              <Mail className="w-3.5 h-3.5" />
              <span>{user?.email}</span>
            </span>
            <span className="flex items-center space-x-1">
              <MapPin className="w-3.5 h-3.5 text-primary-600" />
              <span>
                {[user?.neighbourhood, user?.city].filter(Boolean).join(', ') || 'Location not set'}
              </span>
            </span>
          </div>

          <p className="text-sm text-gray-600 pt-1 max-w-xl">
            {user?.bio || 'No bio added yet. Add a short bio to build community trust!'}
          </p>
        </div>
      </div>

      {/* ── Reputation & Trust Score Overview ──────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-card flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium">Earned Trust Score</p>
            <p className="text-2xl font-bold text-gray-900">{user?.trustScore ?? 0}%</p>
            <p className="text-[11px] text-gray-400">
              Grows via verification, exchanges & reviews
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-card flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Star className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium">Community Rating</p>
            <p className="text-2xl font-bold text-gray-900">
              {user?.totalReviews > 0 ? `${user.averageRating.toFixed(1)} / 5.0` : 'No ratings yet'}
            </p>
            <p className="text-[11px] text-gray-400">
              {user?.totalReviews > 0 ? `From ${user.totalReviews} review(s)` : 'Complete deals to earn ratings'}
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-card flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Repeat className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium">Total Exchanges</p>
            <p className="text-2xl font-bold text-gray-900">{user?.totalExchanges || 0}</p>
          </div>
        </div>
      </div>

      {/* ── Edit Profile & Location Form ───────────────────────────────── */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-card border border-gray-100">
        <div className="flex items-center justify-between pb-6 border-b border-gray-100 mb-6">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Profile & Location Settings</h2>
            <p className="text-xs text-gray-500">
              Update your contact info and neighbourhood for accurate local matching
            </p>
          </div>
          <button
            type="button"
            onClick={handleUpdateGPS}
            disabled={isLocating}
            className="btn-secondary text-xs flex items-center space-x-1"
          >
            <Crosshair className="w-3.5 h-3.5 text-primary-600" />
            <span>{isLocating ? 'Updating GPS...' : 'Sync GPS'}</span>
          </button>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Display Name</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className="input"
              />
            </div>

            <div>
              <label className="label">Phone Number (Optional)</label>
              <input
                type="text"
                name="phoneNumber"
                value={formData.phoneNumber}
                onChange={handleChange}
                placeholder="+91 98765 43210"
                className="input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">City</label>
              <input
                type="text"
                name="city"
                value={formData.city}
                onChange={handleChange}
                className="input"
              />
            </div>

            <div>
              <label className="label">Neighbourhood / Colony</label>
              <input
                type="text"
                name="neighbourhood"
                value={formData.neighbourhood}
                onChange={handleChange}
                placeholder="e.g. Vaishali Nagar, Mansarovar, Malviya Nagar"
                className="input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="label">State</label>
              <input
                type="text"
                name="state"
                value={formData.state}
                onChange={handleChange}
                className="input"
              />
            </div>
            <div>
              <label className="label">Country</label>
              <input
                type="text"
                name="country"
                value={formData.country}
                onChange={handleChange}
                className="input"
              />
            </div>
            <div>
              <label className="label">Institution / Workplace (Optional)</label>
              <input
                type="text"
                name="institutionName"
                value={formData.institutionName}
                onChange={handleChange}
                placeholder="e.g. College or Company name"
                className="input"
              />
            </div>
          </div>

          <div>
            <label className="label">About / Bio</label>
            <textarea
              name="bio"
              rows={3}
              value={formData.bio}
              onChange={handleChange}
              placeholder="Tell your local community a little about yourself, what you can share, or skills you have..."
              className="input"
            />
          </div>

          <label className="flex items-center space-x-2 text-xs font-medium text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              name="notifyByEmail"
              checked={formData.notifyByEmail}
              onChange={handleChange}
              className="rounded text-primary-600"
            />
            <span>Receive email alerts for incoming requests, accepted offers, and returns</span>
          </label>

          <div className="pt-4 flex justify-end">
            <button
              type="submit"
              disabled={isUpdating}
              className="btn-primary flex items-center space-x-2 text-sm shadow-md shadow-primary-500/20"
            >
              <Save className="w-4 h-4" />
              <span>{isUpdating ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* ── My Posted Listings ─────────────────────────────────────────── */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-card border border-gray-100 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900 flex items-center space-x-2">
              <Package className="w-5 h-5 text-primary-600" />
              <span>My Posted Listings ({myListings.length})</span>
            </h2>
            <p className="text-xs text-gray-500">
              Manage items and services you have shared with your community
            </p>
          </div>
          <Link to="/create" className="btn-primary text-xs">
            + New Listing
          </Link>
        </div>

        {myListings.length > 0 ? (
          <div className="divide-y divide-gray-100">
            {myListings.map((item) => (
              <div
                key={item._id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <Link
                    to={`/listings/${item._id}`}
                    className="font-semibold text-sm text-gray-900 hover:text-primary-600"
                  >
                    {item.title}
                  </Link>
                  <div className="flex items-center space-x-2 text-xs text-gray-500 capitalize">
                    <span>Mode: {item.exchangeMode}</span>
                    <span>·</span>
                    <span
                      className={`font-semibold ${
                        item.status === 'active'
                          ? 'text-green-600'
                          : item.status === 'reserved'
                          ? 'text-amber-600'
                          : 'text-gray-600'
                      }`}
                    >
                      Status: {item.status}
                    </span>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <Link to={`/listings/${item._id}`} className="btn-secondary text-xs px-3 py-1.5">
                    View
                  </Link>
                  <Link
                    to={`/edit/${item._id}`}
                    className="btn-secondary text-xs px-3 py-1.5 flex items-center space-x-1"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Edit</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Remove this listing?')) {
                        deleteListingMutation.mutate(item._id);
                      }
                    }}
                    className="btn-secondary text-xs px-3 py-1.5 text-red-600 hover:bg-red-50 flex items-center space-x-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-gray-400">
            You haven't posted any listings yet.
          </div>
        )}
      </div>

      {/* ── Verified Community Reviews & Feedback ──────────────────────── */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-card border border-gray-100 space-y-5">
        <div>
          <h2 className="text-lg font-bold text-gray-900 flex items-center space-x-2">
            <Star className="w-5 h-5 text-amber-500 fill-current" />
            <span>Community Reviews & Testimonials ({userReviews.length})</span>
          </h2>
          <p className="text-xs text-gray-500">
            Ratings earned from completed exchanges with neighbours and campus peers
          </p>
        </div>

        {userReviews.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {userReviews.map((rev) => (
              <div
                key={rev._id}
                className="p-4 bg-gray-50 rounded-2xl border border-gray-100 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="w-8 h-8 rounded-full bg-primary-100 text-primary-700 font-bold flex items-center justify-center text-xs">
                      {rev.reviewer?.name ? rev.reviewer.name.charAt(0).toUpperCase() : 'U'}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-gray-900">{rev.reviewer?.name}</p>
                      <p className="text-[10px] text-gray-400">
                        {new Date(rev.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center text-amber-500 text-xs font-bold">
                    <Star className="w-3.5 h-3.5 fill-current mr-1" />
                    <span>{rev.rating}.0</span>
                  </div>
                </div>

                {rev.comment && (
                  <p className="text-xs text-gray-700 italic">"{rev.comment}"</p>
                )}

                {rev.tags?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {rev.tags.map((t) => (
                      <span
                        key={t}
                        className="text-[10px] bg-white border border-gray-200 px-2 py-0.5 rounded-md text-gray-600 font-medium"
                      >
                        {t.replace('_', ' ')}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-gray-400">
            No reviews yet. Complete your first community exchange to start earning feedback!
          </div>
        )}
      </div>

      {/* ── Security & Account Management ──────────────────────────────── */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-card border border-gray-100 space-y-6">
        <h2 className="text-lg font-bold text-gray-900 flex items-center space-x-2">
          <Lock className="w-5 h-5 text-primary-600" />
          <span>Security & Account Management</span>
        </h2>

        {/* Change Password */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (passwordForm.newPassword !== passwordForm.confirmNewPassword) {
              toast.error('New passwords do not match');
              return;
            }
            setIsChangingPassword(true);
            try {
              await changePassword(passwordForm.currentPassword, passwordForm.newPassword);
              setPasswordForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
            } finally {
              setIsChangingPassword(false);
            }
          }}
          className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end pb-6 border-b border-gray-100"
        >
          <div>
            <label className="label">Current Password</label>
            <input
              type="password"
              required
              value={passwordForm.currentPassword}
              onChange={(e) =>
                setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))
              }
              className="input text-sm"
            />
          </div>
          <div>
            <label className="label">New Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={passwordForm.newPassword}
              onChange={(e) => setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))}
              className="input text-sm"
            />
          </div>
          <div>
            <label className="label">Confirm New Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={passwordForm.confirmNewPassword}
              onChange={(e) =>
                setPasswordForm((p) => ({ ...p, confirmNewPassword: e.target.value }))
              }
              className="input text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={isChangingPassword}
            className="btn-secondary text-xs py-2.5"
          >
            {isChangingPassword ? 'Updating...' : 'Change Password'}
          </button>
        </form>

        {/* Deactivate or Permanently Delete Account */}
        <div className="p-4 bg-red-50/70 rounded-2xl border border-red-200 space-y-3">
          <h3 className="text-xs font-bold text-red-900 uppercase">Danger Zone</h3>
          <p className="text-xs text-red-800">
            Enter your password to deactivate your profile (hides your listings) or permanently
            delete your account (requires no active open deals).
          </p>
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
            <input
              type="password"
              placeholder="Confirm current password"
              value={accountActionPassword}
              onChange={(e) => setAccountActionPassword(e.target.value)}
              className="input text-xs sm:w-64"
            />
            <button
              type="button"
              onClick={async () => {
                if (!accountActionPassword) {
                  toast.error('Enter your current password first');
                  return;
                }
                if (!window.confirm('Deactivate your account and hide active listings?')) return;
                await deactivateAccount(accountActionPassword);
                navigate('/');
              }}
              className="btn-secondary text-xs text-amber-800 border-amber-300 hover:bg-amber-50"
            >
              Deactivate Account
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!accountActionPassword) {
                  toast.error('Enter your current password first');
                  return;
                }
                if (
                  !window.confirm(
                    'Permanently delete your account? This action cannot be undone.'
                  )
                )
                  return;
                await deleteAccount(accountActionPassword);
                navigate('/');
              }}
              className="btn-primary text-xs bg-red-600 hover:bg-red-700"
            >
              Delete Account Permanently
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

