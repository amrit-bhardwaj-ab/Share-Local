/**
 * utils/reputationUtils.js
 *
 * Dynamic Trust Score calculation engine.
 * New users start at a modest base score earned through verification and
 * grow their reputation over time through completed exchanges, on-time returns,
 * item condition care, and verified community reviews.
 */

export function calculateTrustScore({
  isVerified = false,
  institutionVerified = false,
  bio = '',
  phoneNumber = '',
  totalExchanges = 0,
  averageRating = 0,
  totalReviews = 0,
  cancelledAfterAcceptCount = 0,
  damagedReturnCount = 0,
}) {
  let score = 0;

  // 1. Account & Profile Verification (up to 30 pts)
  if (isVerified) score += 15;
  if (phoneNumber && String(phoneNumber).trim().length >= 10) score += 5;
  if (bio && String(bio).trim().length >= 15) score += 5;
  if (institutionVerified) score += 5;

  // 2. Completed Exchange History (up to 40 pts: +8 per completed exchange, caps at 5 exchanges)
  score += Math.min(40, (totalExchanges || 0) * 8);

  // 3. Verified Peer Ratings (up to 30 pts, weighted by number of reviews so 1 review isn't max)
  if (totalReviews > 0 && averageRating > 0) {
    const confidenceWeight = Math.min(1, totalReviews / 3);
    const ratingPoints = (averageRating / 5) * 30 * confidenceWeight;
    score += Math.round(ratingPoints);
  }

  // 4. Reliability Penalties
  score -= (cancelledAfterAcceptCount || 0) * 10;
  score -= (damagedReturnCount || 0) * 15;

  return Math.max(0, Math.min(100, Math.round(score)));
}

