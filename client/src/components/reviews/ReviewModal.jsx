/**
 * components/reviews/ReviewModal.jsx
 *
 * Interactive review dialog for completed community exchanges.
 * Features 5-star rating selection, feedback tags, and written testimony.
 */

import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { reviewsService } from '../../services/reviewsService.js';
import { Star, CheckCircle, X, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';

const AVAILABLE_TAGS = [
  { id: 'reliable', label: '🤝 Reliable' },
  { id: 'great_condition', label: '✨ Great Condition' },
  { id: 'punctual', label: '⏱️ Punctual' },
  { id: 'friendly', label: '😊 Friendly' },
  { id: 'as_described', label: '📦 Exactly as Described' },
  { id: 'fast_response', label: '⚡ Fast Response' },
  { id: 'recommended', label: '🌟 Highly Recommended' },
];

export default function ReviewModal({ exchange, isOpen, onClose }) {
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [selectedTags, setSelectedTags] = useState([]);
  const [comment, setComment] = useState('');
  const [wouldExchangeAgain, setWouldExchangeAgain] = useState(true);

  const reviewMutation = useMutation({
    mutationFn: (data) => reviewsService.createReview(data),
    onSuccess: () => {
      toast.success('Thank you! Your review has been added to their community profile.');
      queryClient.invalidateQueries({ queryKey: ['myExchanges'] });
      queryClient.invalidateQueries({ queryKey: ['userReviews'] });
      onClose();
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Could not submit review');
    },
  });

  if (!isOpen || !exchange) return null;

  const toggleTag = (tagId) => {
    setSelectedTags((prev) =>
      prev.includes(tagId) ? prev.filter((t) => t !== tagId) : [...prev, tagId]
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    reviewMutation.mutate({
      exchangeId: exchange._id,
      rating,
      comment: comment.trim(),
      tags: selectedTags,
      wouldExchangeAgain,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 shadow-2xl animate-slide-up relative">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-gray-400 hover:text-gray-600 p-1 rounded-lg"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center space-y-1">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center mx-auto">
            <Star className="w-6 h-6 fill-current" />
          </div>
          <h3 className="text-lg font-bold text-gray-900">
            Rate Your Community Exchange
          </h3>
          <p className="text-xs text-gray-500">
            Re: {exchange.listing?.title}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* ── 1. Star Rating Picker ─────────────────────────────────── */}
          <div className="flex flex-col items-center space-y-2">
            <div className="flex items-center space-x-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  className="p-1 focus:outline-none transition-transform hover:scale-110"
                >
                  <Star
                    className={`w-8 h-8 ${
                      (hoverRating || rating) >= star
                        ? 'text-amber-400 fill-current'
                        : 'text-gray-200'
                    }`}
                  />
                </button>
              ))}
            </div>
            <span className="text-xs font-semibold text-gray-700">
              {rating === 5
                ? '5.0 — Outstanding exchange!'
                : rating === 4
                ? '4.0 — Good experience'
                : rating === 3
                ? '3.0 — Average'
                : 'Needs improvement'}
            </span>
          </div>

          {/* ── 2. Tag Selection ──────────────────────────────────────── */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">
              What went well?
            </label>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_TAGS.map((tag) => {
                const isSelected = selectedTags.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleTag(tag.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                      isSelected
                        ? 'bg-primary-500 text-white shadow-sm'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {tag.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── 3. Written Comment ────────────────────────────────────── */}
          <div>
            <label className="label">Comments & Experience</label>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share a short note about communication, item condition, or prompt handover..."
              className="input text-xs"
            />
          </div>

          {/* Would exchange again checkbox */}
          <label className="flex items-center space-x-2 text-xs font-semibold text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={wouldExchangeAgain}
              onChange={(e) => setWouldExchangeAgain(e.target.checked)}
              className="rounded text-primary-600"
            />
            <span>I would happily exchange with this community member again</span>
          </label>

          <div className="flex justify-end space-x-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary text-xs">
              Cancel
            </button>
            <button
              type="submit"
              disabled={reviewMutation.isPending}
              className="btn-primary text-xs px-5 shadow-md shadow-primary-500/20"
            >
              {reviewMutation.isPending ? 'Submitting...' : 'Post Review'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

