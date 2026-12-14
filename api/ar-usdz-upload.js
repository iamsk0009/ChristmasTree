import { issueSignedToken } from '@vercel/blob';
import { handleUploadPresigned } from '@vercel/blob/client';
import { AR_EXPORT_MAX_BYTES } from '../src/features/ar-studio/constants/arConstants.js';
import {
  isValidHostedUsdzPathname,
  USDZ_MIME_TYPE,
} from '../src/features/ar-studio/utils/hostedUsdzValidation.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const hasBlobStoreConfig = Boolean(
    process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN
  );
  if (!hasBlobStoreConfig || !process.env.BLOB_WEBHOOK_PUBLIC_KEY) {
    return res.status(503).json({
      error:
        'Hosted USDZ storage is not configured (requires BLOB_STORE_ID + BLOB_WEBHOOK_PUBLIC_KEY or BLOB_READ_WRITE_TOKEN).',
    });
  }

  try {
    const body =
      typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};

    const jsonResponse = await handleUploadPresigned({
      body,
      request: req,
      getSignedToken: async (pathname) => {
        if (!isValidHostedUsdzPathname(pathname)) {
          throw new Error('Invalid temporary USDZ pathname.');
        }

        const token = await issueSignedToken({
          pathname,
          operations: ['put'],
          allowedContentTypes: [USDZ_MIME_TYPE],
          maximumSizeInBytes: AR_EXPORT_MAX_BYTES,
        });

        return {
          token,
          urlOptions: {
            allowedContentTypes: [USDZ_MIME_TYPE],
            maximumSizeInBytes: AR_EXPORT_MAX_BYTES,
            addRandomSuffix: true,
          },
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
