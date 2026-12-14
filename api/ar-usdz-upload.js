import { handleUpload } from '@vercel/blob/client';
import { AR_EXPORT_MAX_BYTES } from '../src/features/ar-studio/constants/arConstants.js';
import {
  isValidHostedUsdzPathname,
  USDZ_MIME_TYPE,
} from '../src/features/ar-studio/utils/hostedUsdzValidation.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(503).json({
      error:
        'Hosted USDZ storage is not configured (missing BLOB_READ_WRITE_TOKEN).',
    });
  }

  try {
    const body =
      typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};

    const jsonResponse = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        if (!isValidHostedUsdzPathname(pathname)) {
          throw new Error('Invalid temporary USDZ pathname.');
        }

        return {
          allowedContentTypes: [USDZ_MIME_TYPE],
          maximumSizeInBytes: AR_EXPORT_MAX_BYTES,
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async () => {
        // Temporary hosted USDZ files are cleaned up after retention via /api/ar-usdz-cleanup.
      },
    });

    return res.status(200).json(jsonResponse);
  } catch (err) {
    return res.status(400).json({
      error: err?.message || 'Could not authorize USDZ upload.',
    });
  }
}
