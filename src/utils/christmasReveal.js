/**
 * Centralized Christmas reveal date calculation.
 * NOTE: Frontend-only reveal checks are for UI demonstration;
 * production privacy enforcement will live on the backend.
 */

export const DEFAULT_CHRISTMAS_REVEAL_AT = '2026-12-25T00:00:00';

export function getRevealTimestamp(revealAt = DEFAULT_CHRISTMAS_REVEAL_AT) {
  const parsed = Date.parse(revealAt || DEFAULT_CHRISTMAS_REVEAL_AT);
  return Number.isNaN(parsed) ? Date.parse(DEFAULT_CHRISTMAS_REVEAL_AT) : parsed;
}

export function isWishRevealed(wish, now = new Date()) {
  const revealTs = getRevealTimestamp(wish?.revealAt);
  const nowTs = now instanceof Date ? now.getTime() : Number(now);
  return nowTs >= revealTs;
}

export function getWishDisplayStatus(wish, now = new Date()) {
  return isWishRevealed(wish, now) ? 'revealed' : 'locked';
}

export function formatRevealDateLabel(revealAt = DEFAULT_CHRISTMAS_REVEAL_AT) {
  const ts = getRevealTimestamp(revealAt);
  const date = new Date(ts);
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
  });
}

export function formatRevealCountdown(revealAt = DEFAULT_CHRISTMAS_REVEAL_AT, now = new Date()) {
  const revealTs = getRevealTimestamp(revealAt);
  const nowTs = now instanceof Date ? now.getTime() : Number(now);
  const diffMs = revealTs - nowTs;

  if (diffMs <= 0) {
    return 'Unlocked for Christmas';
  }

  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (days === 1) return 'Opens tomorrow (Dec 25)';
  return `Opens December 25 (${days} days)`;
}
