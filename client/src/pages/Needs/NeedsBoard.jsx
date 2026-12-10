import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Megaphone,
  Plus,
  Clock,
  MapPin,
  CheckCircle2,
  MessageSquarePlus,
  X,
  Search,
  Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { needsService } from '../../services/needsService';
import { listingsService } from '../../services/listingsService.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useUserLocation } from '../../contexts/LocationContext.jsx';
import { getAssetUrl } from '../../services/api.js';

const URGENCY_BADGE = {
  high: 'bg-red-50 text-red-700 border-red-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  low: 'bg-gray-100 text-gray-600 border-gray-200',
};

export default function NeedsBoard() {
  const { user, isAuthenticated, isVerified } = useAuth();
  const { activeLocation } = useUserLocation();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('open');
  const [modeFilter, setModeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [showPostModal, setShowPostModal] = useState(false);
  const [respondTarget, setRespondTarget] = useState(null);
  const [replyMessage, setReplyMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: '',
    exchangeMode: 'lend',
    urgency: 'medium',
    budgetMax: '',
    city: activeLocation?.city || user?.city || '',
    neighbourhood: activeLocation?.neighbourhood || user?.neighbourhood || '',
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: listingsService.getCategories,
  });

  const activeLng = activeLocation?.coordinates?.[0];
  const activeLat = activeLocation?.coordinates?.[1];

  const { data: needsData, isLoading } = useQuery({
    queryKey: ['needs', statusFilter, modeFilter, search, activeLat, activeLng],
    queryFn: () =>
      needsService.getAll({
        status: statusFilter,
        exchangeMode: modeFilter,
        search: search.trim() || undefined,
        lat: activeLat || undefined,
        lng: activeLng || undefined,
      }),
  });

  const needs = needsData?.data || [];

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['needs'] });
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    if (!isVerified) {
      toast.error('Please verify your email before posting a request.');
      return;
    }
    setSubmitting(true);
    try {
      await needsService.create({
        ...form,
        category: form.category || null,
        budgetMax: Number(form.budgetMax || 0),
        coordinates:
          activeLocation?.coordinates?.length === 2
            ? activeLocation.coordinates
            : undefined,
      });
      toast.success('Your request is live on the neighbourhood board!');
      setShowPostModal(false);
      setForm({
        title: '',
        description: '',
        category: '',
        exchangeMode: 'lend',
        urgency: 'medium',
        budgetMax: '',
        city: activeLocation?.city || user?.city || '',
        neighbourhood: activeLocation?.neighbourhood || user?.neighbourhood || '',
      });
      refresh();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not publish need request');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRespond = async (e) => {
    e.preventDefault();
    if (!respondTarget) return;
    setSubmitting(true);
    try {
      await needsService.respond(respondTarget._id, { message: replyMessage.trim() });
      toast.success('Offer sent and neighbour notified!');
      setRespondTarget(null);
      setReplyMessage('');
      refresh();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not send response');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (needId, status) => {
    try {
      await needsService.updateStatus(needId, status);
      toast.success(`Marked as ${status}`);
      refresh();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Status update failed');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full mb-2">
            <Megaphone className="w-3.5 h-3.5" /> Public Need Requests
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
            Looking For Board
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Didn&apos;t find an item or skill nearby? Post what you need and let neighbours offer to help.
          </p>
        </div>

        {isAuthenticated ? (
          <button
            type="button"
            onClick={() => setShowPostModal(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-sm"
          >
            <Plus className="w-4 h-4" /> Post a Need
          </button>
        ) : (
          <Link
            to="/login"
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
          >
            Sign in to Post Need
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {['open', 'fulfilled', 'all'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                statusFilter === st
                  ? 'bg-emerald-600 text-white'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search needs..."
              className="pl-9 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg w-48"
            />
          </div>
          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg bg-white text-gray-700"
          >
            <option value="all">All Modes</option>
            <option value="lend">Borrow (Free)</option>
            <option value="rent">Rent</option>
            <option value="give">Free / Giveaway</option>
            <option value="sell">Buy Used</option>
            <option value="service">Service / Help</option>
          </select>
        </div>
      </div>

      {/* Feed */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-36 bg-gray-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : needs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
          <Sparkles className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-gray-900">No need requests here yet</h3>
          <p className="text-sm text-gray-500 mt-1">
            Need a ladder, textbook, camera lens, or tutoring session? Post it so nearby neighbours see it.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {needs.map((need) => {
            const isOwner = user?._id && need.seeker?._id === user._id;
            return (
              <div
                key={need._id}
                className="bg-white rounded-2xl border border-gray-200 p-5 hover:border-gray-300 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${
                          URGENCY_BADGE[need.urgency] || URGENCY_BADGE.medium
                        }`}
                      >
                        {need.urgency} priority
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 capitalize">
                        Mode: {need.exchangeMode}
                      </span>
                      {need.status !== 'open' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 capitalize">
                          <CheckCircle2 className="w-3.5 h-3.5" /> {need.status}
                        </span>
                      )}
                      {need.budgetMax > 0 && (
                        <span className="text-xs font-semibold text-gray-700 bg-gray-100 px-2 py-0.5 rounded-full">
                          Budget up to ₹{need.budgetMax}
                        </span>
                      )}
                    </div>

                    <h3 className="text-lg font-bold text-gray-900">{need.title}</h3>
                    <p className="text-sm text-gray-600 mt-1.5 whitespace-pre-line">{need.description}</p>

                    <div className="flex flex-wrap items-center gap-3 mt-3 text-xs text-gray-500">
                      <div className="flex items-center gap-1.5">
                        <img
                          src={getAssetUrl(need.seeker?.avatarUrl)}
                          alt=""
                          className="w-5 h-5 rounded-full object-cover bg-gray-100"
                        />
                        <span className="font-medium text-gray-700">{need.seeker?.name}</span>
                      </div>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {[need.neighbourhood, need.city].filter(Boolean).join(', ') || 'Nearby'}
                        {typeof need.distanceKm === 'number' && ` (${need.distanceKm} km)`}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {new Date(need.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-end gap-2 shrink-0">
                    {!isOwner && need.status === 'open' && isAuthenticated && (
                      <button
                        type="button"
                        onClick={() => setRespondTarget(need)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                      >
                        <MessageSquarePlus className="w-4 h-4" /> I Can Help
                      </button>
                    )}

                    {isOwner && need.status === 'open' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(need._id, 'fulfilled')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Mark Fulfilled
                      </button>
                    )}
                  </div>
                </div>

                {/* Neighbour Responses */}
                {need.responses?.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-gray-100 space-y-2">
                    <p className="text-xs font-semibold text-gray-500">
                      Neighbour Offers ({need.responses.length})
                    </p>
                    {need.responses.map((resp) => (
                      <div
                        key={resp._id}
                        className="bg-gray-50 rounded-xl px-3.5 py-2.5 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div>
                          <span className="font-semibold text-gray-800 mr-1.5">
                            {resp.responder?.name || 'Neighbour'}:
                          </span>
                          <span className="text-gray-700">{resp.message}</span>
                        </div>
                        {resp.listing && (
                          <Link
                            to={`/listings/${resp.listing._id}`}
                            className="text-xs font-semibold text-emerald-700 hover:underline shrink-0"
                          >
                            View Linked Listing →
                          </Link>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Post Need Modal */}
      {showPostModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">Post What You Need</h2>
              <button
                type="button"
                onClick={() => setShowPostModal(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePublish} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">What are you looking for? *</label>
                <input
                  type="text"
                  required
                  minLength={4}
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g., Need a cordless drill for 2 hours this Sunday"
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Mode</label>
                  <select
                    value={form.exchangeMode}
                    onChange={(e) => setForm((p) => ({ ...p, exchangeMode: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white"
                  >
                    <option value="lend">Borrow Free</option>
                    <option value="rent">Rent</option>
                    <option value="give">Free / Giveaway</option>
                    <option value="sell">Buy Used</option>
                    <option value="service">Service Help</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Urgency</label>
                  <select
                    value={form.urgency}
                    onChange={(e) => setForm((p) => ({ ...p, urgency: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High (Urgent)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white"
                  >
                    <option value="">Any Category</option>
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {['rent', 'sell', 'service'].includes(form.exchangeMode) && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Max Budget (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.budgetMax}
                    onChange={(e) => setForm((p) => ({ ...p, budgetMax: e.target.value }))}
                    placeholder="e.g., 300"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">City</label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Neighbourhood</label>
                  <input
                    type="text"
                    value={form.neighbourhood}
                    onChange={(e) => setForm((p) => ({ ...p, neighbourhood: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Details *</label>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="When do you need it, how long, and preferred meetup area?"
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPostModal(false)}
                  className="px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl disabled:opacity-50"
                >
                  {submitting ? 'Publishing...' : 'Publish Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Respond Modal */}
      {respondTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-gray-900">Offer to Help</h2>
              <button
                type="button"
                onClick={() => setRespondTarget(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-gray-500 mb-3">Replying to: <strong>{respondTarget.title}</strong></p>
            <form onSubmit={handleRespond} className="space-y-4">
              <textarea
                rows={4}
                required
                minLength={4}
                value={replyMessage}
                onChange={(e) => setReplyMessage(e.target.value)}
                placeholder="Tell your neighbour how you can help, when you're free, and where to meet..."
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRespondTarget(null)}
                  className="px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl disabled:opacity-50"
                >
                  {submitting ? 'Sending...' : 'Send Offer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
