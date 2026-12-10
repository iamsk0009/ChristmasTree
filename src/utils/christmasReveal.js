/**
 * Wishes open at 00:00 UTC on December 25. Firestore has historically enforced
 * that UTC boundary with timestamp.date(), so the client uses that same instant.
 */
export const CHRISTMAS_REVEAL_TIME_ZONE = 'UTC';

function getUtcChristmasTimestamp(year) {
  return Date.UTC(year, 11, 25, 0, 0, 0, 0);
}

export function getNextChristmasRevealAt(now = new Date()) {
  const nowTimestamp = now instanceof Date ? now.getTime() : Number(now);
  const year = new Date(nowTimestamp).getUTCFullYear();
  const thisChristmas = getUtcChristmasTimestamp(year);
  const nextChristmas = nowTimestamp < thisChristmas
    ? thisChristmas
    : getUtcChristmasTimestamp(year + 1);
  return new Date(nextChristmas).toISOString();
}

// Module-level default is appropriate for display/seed records. Creation paths
// call getNextChristmasRevealAt() at submit time so a long-lived tab cannot use
// last year's campaign after the reveal boundary has passed.
export const DEFAULT_CHRISTMAS_REVEAL_AT = getNextChristmasRevealAt();

function normalizeLegacyDateString(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // Existing records use this timezone-less representation. Treat it as the
  // same UTC instant used by the historical Firestore rule.
  const legacyChristmas = trimmed.match(/^(\d{4}-12-25T00:00:00)(?:\.000)?$/);
  if (legacyChristmas) return `${legacyChristmas[1]}.000Z`;

  // Interpret any other timezone-less stored ISO value as UTC, never as the
  // viewer's local timezone.
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed) && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) {
    return `${trimmed}Z`;
  }
  return trimmed;
}

export function getRevealTimestamp(revealAt = DEFAULT_CHRISTMAS_REVEAL_AT) {
  let parsed = Number.NaN;
  if (typeof revealAt?.toMillis === 'function') {
    parsed = revealAt.toMillis();
  } else if (typeof revealAt?.toDate === 'function') {
    parsed = revealAt.toDate().getTime();
  } else if (revealAt instanceof Date) {
    parsed = revealAt.getTime();
  } else {
    const normalized = normalizeLegacyDateString(revealAt || DEFAULT_CHRISTMAS_REVEAL_AT);
    parsed = Date.parse(normalized);
  }
  return Number.isFinite(parsed) ? parsed : Date.parse(DEFAULT_CHRISTMAS_REVEAL_AT);
}

export function isWishRevealed(wish, now = new Date()) {
  const revealTs = getRevealTimestamp(wish?.revealAt ?? wish?.unlockAt);
  const nowTs = now instanceof Date ? now.getTime() : Number(now);
  return nowTs >= revealTs;
}

export function getWishDisplayStatus(wish, now = new Date()) {
  return isWishRevealed(wish, now) ? 'revealed' : 'locked';
}

export function formatRevealDateLabel(revealAt = DEFAULT_CHRISTMAS_REVEAL_AT) {
  const date = new Date(getRevealTimestamp(revealAt));
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    timeZone: CHRISTMAS_REVEAL_TIME_ZONE,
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
  if (days === 1) return 'Opens tomorrow (Dec 25 UTC)';
  return `Opens December 25 UTC (${days} days)`;
}
