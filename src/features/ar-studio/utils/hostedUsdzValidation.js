import { AR_EXPORT_MAX_BYTES } from '../constants/arConstants.js';

export const USDZ_MIME_TYPE = 'model/vnd.usdz+zip';
export const HOSTED_USDZ_PREFIX = 'ar-usdz-tmp/';
export const HOSTED_USDZ_RETENTION_MS = 60 * 60 * 1000; // 1 hour

/**
 * Generates a randomized, non-guessable temporary USDZ pathname.
 */
export function buildRandomUsdzPathname(randomHex = null) {
  let token = randomHex;
  if (!token) {
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.randomUUID) {
      token = globalThis.crypto.randomUUID().replace(/-/g, '');
    } else {
      token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
    }
  }
  return `${HOSTED_USDZ_PREFIX}tree-${token}.usdz`;
}

/**
 * Validates that a client upload pathname stays strictly inside the temporary USDZ prefix.
 */
export function isValidHostedUsdzPathname(pathname) {
  if (typeof pathname !== 'string') return false;
  if (!pathname.startsWith(HOSTED_USDZ_PREFIX)) return false;
  if (!pathname.endsWith('.usdz')) return false;
  if (pathname.includes('..') || pathname.includes('//')) return false;
  const filePart = pathname.slice(HOSTED_USDZ_PREFIX.length);
  return /^[a-zA-Z0-9_-]+\.usdz$/.test(filePart);
}

/**
 * Validates an exported USDZ Blob before requesting a hosted upload token.
 */
export function validateUsdzBlobForUpload(blob) {
  if (!blob || typeof blob.size !== 'number' || blob.size < 32) {
    return {
      ok: false,
      reason: 'Exported USDZ asset is empty or invalid.',
    };
  }
  if (blob.size > AR_EXPORT_MAX_BYTES) {
    return {
      ok: false,
      reason: `Exported USDZ (${(blob.size / 1048576).toFixed(1)} MB) exceeds the ${(AR_EXPORT_MAX_BYTES / 1048576).toFixed(0)} MB upload limit.`,
    };
  }
  if (blob.type && blob.type !== USDZ_MIME_TYPE) {
    return {
      ok: false,
      reason: `Unexpected USDZ MIME type: ${blob.type}`,
    };
  }
  return { ok: true, reason: '' };
}

/**
 * Filters Vercel Blob records to only expired temporary USDZ assets safe to delete.
 */
export function selectExpiredHostedUsdzUrls(
  blobs = [],
  nowMs = Date.now(),
  retentionMs = HOSTED_USDZ_RETENTION_MS
) {
  if (!Array.isArray(blobs)) return [];
  return blobs
    .filter((b) => {
      if (!b?.url || !b?.pathname) return false;
      if (!b.pathname.startsWith(HOSTED_USDZ_PREFIX)) return false;
      const uploadedAtMs = new Date(b.uploadedAt).getTime();
      if (!Number.isFinite(uploadedAtMs)) return false;
      return nowMs - uploadedAtMs >= retentionMs;
    })
    .map((b) => b.url);
}
