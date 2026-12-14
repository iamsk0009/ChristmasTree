import { AR_ERROR_CODES, AR_PREVIEW_IMAGE_PATH } from '../constants/arConstants.js';
import { createARError } from '../utils/arErrors.js';

/**
 * Launches Apple AR Quick Look in iOS/iPadOS Safari using a <a rel="ar"> anchor
 * containing a preview <img> element (required by WebKit Quick Look interception).
 *
 * Note: Apple Quick Look runs natively outside the browser DOM; custom React UI
 * controls do not operate inside the Quick Look session.
 */
export function launchIOSQuickLook({
  usdzUrl,
  previewImageUrl = AR_PREVIEW_IMAGE_PATH,
  title = 'Christmas Tree',
  fileName = 'christmas-tree.usdz',
  includeDownloadAttribute = true,
  capabilities = null,
} = {}) {
  if (typeof document === 'undefined') {
    throw createARError(
      AR_ERROR_CODES.UNSUPPORTED_DEVICE,
      'Apple AR Quick Look requires a browser environment.'
    );
  }

  if (capabilities && !capabilities.isIOS) {
    throw createARError(
      AR_ERROR_CODES.UNSUPPORTED_DEVICE,
      'Apple AR Quick Look is only supported on iPhone and iPad.'
    );
  }

  if (!usdzUrl || typeof usdzUrl !== 'string') {
    throw createARError(
      AR_ERROR_CODES.MISSING_ASSET,
      'A valid USDZ asset URL is required to launch Apple AR Quick Look.'
    );
  }

  const anchor = document.createElement('a');
  anchor.setAttribute('rel', 'ar');
  anchor.setAttribute('href', usdzUrl);
  if (includeDownloadAttribute) {
    anchor.setAttribute('download', fileName);
  }
  anchor.style.position = 'fixed';
  anchor.style.left = '-9999px';
  anchor.style.opacity = '0';

  const img = document.createElement('img');
  img.src = previewImageUrl || AR_PREVIEW_IMAGE_PATH;
  img.alt = title;
  anchor.appendChild(img);

  document.body.appendChild(anchor);
  try {
    anchor.click();
  } finally {
    window.setTimeout(() => {
      anchor.remove();
    }, 1000);
  }

  return {
    launched: true,
    usdzUrl,
    instructions:
      'Tap "Allow" if prompted. Pinch to resize, drag to move, and use two fingers to rotate inside Apple Quick Look.',
  };
}
