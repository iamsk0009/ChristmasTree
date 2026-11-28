import { AR_ERROR_CODES } from '../constants/arConstants.js';

const DEFAULT_MESSAGES = {
  [AR_ERROR_CODES.MISSING_ASSET]:
    'The AR 3D tree asset could not be found. Please refresh and try again.',
  [AR_ERROR_CODES.INVALID_CONFIG]:
    'The tree configuration is invalid or incomplete for AR export.',
  [AR_ERROR_CODES.UNSUPPORTED_DEVICE]:
    'AR is not supported in this browser. Use Desktop 3D Preview or scan the QR code on a compatible phone.',
  [AR_ERROR_CODES.EXPORT_FAILED]:
    'Failed to package your customized Christmas tree for AR.',
  [AR_ERROR_CODES.MEMORY_LIMIT]:
    'Your device does not have enough free memory to export this customized AR tree.',
  [AR_ERROR_CODES.PERMISSION_DENIED]:
    'Camera or AR permission was denied. Enable camera access in browser settings and retry.',
  [AR_ERROR_CODES.NETWORK_FAILURE]:
    'A network error occurred while loading the AR tree assets.',
};

export class ARStudioError extends Error {
  constructor(code, message, details = null) {
    super(message || DEFAULT_MESSAGES[code] || 'An unexpected AR error occurred.');
    this.name = 'ARStudioError';
    this.code = code || AR_ERROR_CODES.EXPORT_FAILED;
    this.details = details;
  }
}

export function createARError(code, message, details = null) {
  return new ARStudioError(code, message, details);
}

export function normalizeARError(err, fallbackCode = AR_ERROR_CODES.EXPORT_FAILED) {
  if (err instanceof ARStudioError) return err;

  const rawMsg = String(err?.message || err || '');
  const lower = rawMsg.toLowerCase();

  if (err?.name === 'NotAllowedError' || lower.includes('permission')) {
    return createARError(AR_ERROR_CODES.PERMISSION_DENIED, undefined, rawMsg);
  }
  if (
    lower.includes('out of memory') ||
    lower.includes('allocation failed') ||
    err?.name === 'RangeError'
  ) {
    return createARError(AR_ERROR_CODES.MEMORY_LIMIT, undefined, rawMsg);
  }
  if (
    lower.includes('404') ||
    lower.includes('not found') ||
    lower.includes('missing')
  ) {
    return createARError(AR_ERROR_CODES.MISSING_ASSET, undefined, rawMsg);
  }
  if (
    lower.includes('network') ||
    lower.includes('failed to fetch') ||
    err?.name === 'TypeError'
  ) {
    return createARError(AR_ERROR_CODES.NETWORK_FAILURE, undefined, rawMsg);
  }

  return createARError(fallbackCode, rawMsg || undefined, err || null);
}
