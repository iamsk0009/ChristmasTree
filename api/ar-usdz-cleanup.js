import { del, list } from '@vercel/blob';
import {
  HOSTED_USDZ_PREFIX,
  HOSTED_USDZ_RETENTION_MS,
  selectExpiredHostedUsdzUrls,
} from '../src/features/ar-studio/utils/hostedUsdzValidation.js';

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  if (process.env.CRON_SECRET) {
    const authHeader = req.headers?.authorization || '';
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }
  }

  if (!process.env.BLOB_STORE_ID && !process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(503).json({
      error:
        'Hosted USDZ storage is not configured (missing BLOB_STORE_ID or BLOB_READ_WRITE_TOKEN).',
    });
  }

  try {
    const expiredUrls = [];
    let cursor;
    do {
      const page = await list({
        prefix: HOSTED_USDZ_PREFIX,
        limit: 1000,
        cursor,
      });
      expiredUrls.push(
        ...selectExpiredHostedUsdzUrls(
          page.blobs,
          Date.now(),
          HOSTED_USDZ_RETENTION_MS
        )
      );
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);

    if (expiredUrls.length > 0) {
      await del(expiredUrls);
    }

    return res.status(200).json({
      ok: true,
      deletedCount: expiredUrls.length,
    });
  } catch (err) {
    return res.status(500).json({
      error: err?.message || 'Could not clean up temporary USDZ files.',
    });
  }
}
