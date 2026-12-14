import { uploadPresigned } from '@vercel/blob/client';
import { AR_ERROR_CODES } from '../constants/arConstants.js';
import { createARError, normalizeARError } from '../utils/arErrors.js';
import {
  buildRandomUsdzPathname,
  USDZ_MIME_TYPE,
  validateUsdzBlobForUpload,
} from '../utils/hostedUsdzValidation.js';

export const DEFAULT_HOSTED_USDZ_UPLOAD_URL = '/api/ar-usdz-upload';

/**
 * Uploads a validated client-exported USDZ Blob directly to Vercel Blob
 * so iOS Chrome (WKWebView) can launch Apple AR Quick Look via HTTPS.
 */
export async function uploadHostedUsdzBlob(
  blob,
  {
    uploadFn = uploadPresigned,
    handleUploadUrl = DEFAULT_HOSTED_USDZ_UPLOAD_URL,
  } = {}
) {
  const check = validateUsdzBlobForUpload(blob);
  if (!check.ok) {
    throw createARError(
      check.reason.includes('limit')
        ? AR_ERROR_CODES.MEMORY_LIMIT
        : AR_ERROR_CODES.EXPORT_FAILED,
      check.reason
    );
  }

  const pathname = buildRandomUsdzPathname();
  try {
    const result = await uploadFn(pathname, blob, {
      access: 'public',
      contentType: USDZ_MIME_TYPE,
      handleUploadUrl,
    });

    if (!result?.url || typeof result.url !== 'string') {
      throw createARError(
        AR_ERROR_CODES.NETWORK_FAILURE,
        'Hosted USDZ upload completed without returning a public URL.'
      );
    }

    return {
      url: result.url,
      pathname: result.pathname || pathname,
    };
  } catch (err) {
    throw normalizeARError(err, AR_ERROR_CODES.NETWORK_FAILURE);
  }
}
