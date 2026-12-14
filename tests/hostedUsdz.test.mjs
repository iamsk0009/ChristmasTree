import test from 'node:test';
import assert from 'node:assert/strict';

import { detectARCapabilities } from '../src/features/ar-studio/services/arCapabilityDetection.js';
import {
  AR_ERROR_CODES,
  AR_EXPORT_MAX_BYTES,
} from '../src/features/ar-studio/constants/arConstants.js';
import {
  HOSTED_USDZ_PREFIX,
  HOSTED_USDZ_RETENTION_MS,
  USDZ_MIME_TYPE,
  buildRandomUsdzPathname,
  isValidHostedUsdzPathname,
  selectExpiredHostedUsdzUrls,
  validateUsdzBlobForUpload,
} from '../src/features/ar-studio/utils/hostedUsdzValidation.js';
import { uploadHostedUsdzBlob } from '../src/features/ar-studio/services/arHostedUsdzService.js';

function createMockDocument({ supportsRelAR = false } = {}) {
  return {
    createElement(tag) {
      if (tag === 'a') {
        return {
          relList: {
            supports(rel) {
              return rel === 'ar' ? supportsRelAR : false;
            },
          },
        };
      }
      return {};
    },
  };
}

test('detectARCapabilities routes iOS Chrome (CriOS) to hosted USDZ Quick Look even when relList.supports("ar") is false', async () => {
  const iosChromeUA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.108 Mobile/15E148 Safari/604.1';

  for (const supportsRelAR of [false, true]) {
    const caps = await detectARCapabilities({
      navigatorObj: { userAgent: iosChromeUA, maxTouchPoints: 5, platform: 'iPhone' },
      documentObj: createMockDocument({ supportsRelAR }),
    });

    assert.equal(caps.platform, 'ios');
    assert.equal(caps.isIOS, true);
    assert.equal(caps.isNonSafariIOS, true);
    assert.equal(caps.isSafariIOS, false);
    assert.equal(caps.requiresHostedUsdz, true);
    assert.equal(caps.iosQuickLookSupported, true);
    assert.equal(caps.recommendedMode, 'quick_look');
  }
});

test('detectARCapabilities keeps iOS Safari on client-side Blob Quick Look (requiresHostedUsdz: false)', async () => {
  const iosSafariUA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

  const caps = await detectARCapabilities({
    navigatorObj: { userAgent: iosSafariUA, maxTouchPoints: 5, platform: 'iPhone' },
    documentObj: createMockDocument({ supportsRelAR: true }),
  });

  assert.equal(caps.platform, 'ios');
  assert.equal(caps.isIOS, true);
  assert.equal(caps.isSafariIOS, true);
  assert.equal(caps.isNonSafariIOS, false);
  assert.equal(caps.requiresHostedUsdz, false);
  assert.equal(caps.iosQuickLookSupported, true);
  assert.equal(caps.recommendedMode, 'quick_look');
});

test('detectARCapabilities keeps Android routing unchanged (webxr or scene_viewer)', async () => {
  const androidUA =
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';

  const webxrCaps = await detectARCapabilities({
    navigatorObj: {
      userAgent: androidUA,
      xr: {
        isSessionSupported: async (mode) => mode === 'immersive-ar',
      },
    },
    documentObj: createMockDocument({ supportsRelAR: false }),
  });

  assert.equal(webxrCaps.platform, 'android');
  assert.equal(webxrCaps.isAndroid, true);
  assert.equal(webxrCaps.requiresHostedUsdz, false);
  assert.equal(webxrCaps.recommendedMode, 'webxr');

  const sceneViewerCaps = await detectARCapabilities({
    navigatorObj: { userAgent: androidUA },
    documentObj: createMockDocument({ supportsRelAR: false }),
  });

  assert.equal(sceneViewerCaps.platform, 'android');
  assert.equal(sceneViewerCaps.isAndroid, true);
  assert.equal(sceneViewerCaps.requiresHostedUsdz, false);
  assert.equal(sceneViewerCaps.recommendedMode, 'scene_viewer');
});

test('buildRandomUsdzPathname and isValidHostedUsdzPathname enforce safe temporary prefix', () => {
  const deterministic = buildRandomUsdzPathname('deadbeef1234');
  assert.equal(deterministic, `${HOSTED_USDZ_PREFIX}tree-deadbeef1234.usdz`);
  assert.equal(isValidHostedUsdzPathname(deterministic), true);

  const generated = buildRandomUsdzPathname();
  assert.equal(generated.startsWith(HOSTED_USDZ_PREFIX), true);
  assert.equal(generated.endsWith('.usdz'), true);
  assert.equal(isValidHostedUsdzPathname(generated), true);

  const invalidCases = [
    null,
    undefined,
    '',
    'ar-usdz-tmp/../secret.usdz',
    'ar-usdz-tmp//tree.usdz',
    'ar-usdz-tmp/nested/tree.usdz',
    'other-prefix/tree.usdz',
    'ar-usdz-tmp/tree.glb',
    'ar-usdz-tmp/.usdz',
  ];

  for (const pathname of invalidCases) {
    assert.equal(
      isValidHostedUsdzPathname(pathname),
      false,
      `Expected invalid pathname: ${String(pathname)}`
    );
  }
});

test('validateUsdzBlobForUpload accepts valid USDZ blobs and rejects empty, oversized, or wrong-MIME blobs', () => {
  const valid = validateUsdzBlobForUpload({ size: 2048, type: USDZ_MIME_TYPE });
  assert.deepEqual(valid, { ok: true, reason: '' });

  const noTypeButValidSize = validateUsdzBlobForUpload({ size: 2048, type: '' });
  assert.equal(noTypeButValidSize.ok, true);

  assert.equal(validateUsdzBlobForUpload(null).ok, false);
  assert.equal(validateUsdzBlobForUpload({ size: 0, type: USDZ_MIME_TYPE }).ok, false);
  assert.equal(validateUsdzBlobForUpload({ size: 16, type: USDZ_MIME_TYPE }).ok, false);

  const oversized = validateUsdzBlobForUpload({
    size: AR_EXPORT_MAX_BYTES + 1,
    type: USDZ_MIME_TYPE,
  });
  assert.equal(oversized.ok, false);
  assert.match(oversized.reason, /limit/i);

  const wrongMime = validateUsdzBlobForUpload({
    size: 4096,
    type: 'model/gltf-binary',
  });
  assert.equal(wrongMime.ok, false);
  assert.match(wrongMime.reason, /MIME/i);
});

test('uploadHostedUsdzBlob validates blob, calls uploadFn with public/USDZ options, and handles failures', async () => {
  const calls = [];
  const validBlob = { size: 4096, type: USDZ_MIME_TYPE };

  const res = await uploadHostedUsdzBlob(validBlob, {
    handleUploadUrl: '/api/custom-upload',
    uploadFn: async (pathname, body, options) => {
      calls.push({ pathname, body, options });
      return {
        url: `https://blob.vercel-storage.test/${pathname}`,
        pathname,
      };
    },
  });

  assert.equal(calls.length, 1);
  assert.equal(isValidHostedUsdzPathname(calls[0].pathname), true);
  assert.equal(calls[0].body, validBlob);
  assert.deepEqual(calls[0].options, {
    access: 'public',
    contentType: USDZ_MIME_TYPE,
    handleUploadUrl: '/api/custom-upload',
  });
  assert.equal(res.url, `https://blob.vercel-storage.test/${calls[0].pathname}`);
  assert.equal(res.pathname, calls[0].pathname);

  let calledOnInvalid = false;
  await assert.rejects(
    () =>
      uploadHostedUsdzBlob(
        { size: 4, type: USDZ_MIME_TYPE },
        {
          uploadFn: async () => {
            calledOnInvalid = true;
            return {};
          },
        }
      ),
    (err) => err?.code === AR_ERROR_CODES.EXPORT_FAILED
  );
  assert.equal(calledOnInvalid, false);

  await assert.rejects(
    () =>
      uploadHostedUsdzBlob(
        { size: AR_EXPORT_MAX_BYTES + 10, type: USDZ_MIME_TYPE },
        { uploadFn: async () => ({}) }
      ),
    (err) => err?.code === AR_ERROR_CODES.MEMORY_LIMIT
  );

  await assert.rejects(
    () =>
      uploadHostedUsdzBlob(validBlob, {
        uploadFn: async () => ({ pathname: 'ar-usdz-tmp/tree-1.usdz' }),
      }),
    (err) => err?.code === AR_ERROR_CODES.NETWORK_FAILURE
  );

  await assert.rejects(
    () =>
      uploadHostedUsdzBlob(validBlob, {
        uploadFn: async () => {
          throw new Error('Network down');
        },
      }),
    (err) => err?.code === AR_ERROR_CODES.NETWORK_FAILURE
  );
});

test('selectExpiredHostedUsdzUrls only selects expired blobs under ar-usdz-tmp/', () => {
  const nowMs = Date.UTC(2026, 11, 20, 12, 0, 0);
  const expiredAt = new Date(nowMs - HOSTED_USDZ_RETENTION_MS - 1000).toISOString();
  const exactBoundaryAt = new Date(nowMs - HOSTED_USDZ_RETENTION_MS).toISOString();
  const freshAt = new Date(nowMs - HOSTED_USDZ_RETENTION_MS + 60_000).toISOString();

  const blobs = [
    {
      url: 'https://blob.test/ar-usdz-tmp/expired.usdz',
      pathname: 'ar-usdz-tmp/expired.usdz',
      uploadedAt: expiredAt,
    },
    {
      url: 'https://blob.test/ar-usdz-tmp/boundary.usdz',
      pathname: 'ar-usdz-tmp/boundary.usdz',
      uploadedAt: exactBoundaryAt,
    },
    {
      url: 'https://blob.test/ar-usdz-tmp/fresh.usdz',
      pathname: 'ar-usdz-tmp/fresh.usdz',
      uploadedAt: freshAt,
    },
    {
      url: 'https://blob.test/permanent/tree.usdz',
      pathname: 'permanent/tree.usdz',
      uploadedAt: expiredAt,
    },
    {
      url: 'https://blob.test/ar-usdz-tmp/bad-date.usdz',
      pathname: 'ar-usdz-tmp/bad-date.usdz',
      uploadedAt: 'not-a-date',
    },
    {
      pathname: 'ar-usdz-tmp/missing-url.usdz',
      uploadedAt: expiredAt,
    },
  ];

  const expiredUrls = selectExpiredHostedUsdzUrls(blobs, nowMs);
  assert.deepEqual(expiredUrls, [
    'https://blob.test/ar-usdz-tmp/expired.usdz',
    'https://blob.test/ar-usdz-tmp/boundary.usdz',
  ]);
  assert.deepEqual(selectExpiredHostedUsdzUrls(null, nowMs), []);
});

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('API handlers accept OIDC (BLOB_STORE_ID + BLOB_WEBHOOK_PUBLIC_KEY) without BLOB_READ_WRITE_TOKEN and reject invalid pathnames', async () => {
  const { default: uploadHandler } = await import('../api/ar-usdz-upload.js');
  const { default: cleanupHandler } = await import('../api/ar-usdz-cleanup.js');

  const prevStoreId = process.env.BLOB_STORE_ID;
  const prevWebhookKey = process.env.BLOB_WEBHOOK_PUBLIC_KEY;
  const prevToken = process.env.BLOB_READ_WRITE_TOKEN;

  try {
    delete process.env.BLOB_STORE_ID;
    delete process.env.BLOB_WEBHOOK_PUBLIC_KEY;
    delete process.env.BLOB_READ_WRITE_TOKEN;

    const missingUploadRes = createMockRes();
    await uploadHandler({ method: 'POST', body: {} }, missingUploadRes);
    assert.equal(missingUploadRes.statusCode, 503);

    const missingCleanupRes = createMockRes();
    await cleanupHandler({ method: 'GET', headers: {} }, missingCleanupRes);
    assert.equal(missingCleanupRes.statusCode, 503);

    // Simulate OIDC environment (BLOB_STORE_ID + BLOB_WEBHOOK_PUBLIC_KEY, no BLOB_READ_WRITE_TOKEN)
    process.env.BLOB_STORE_ID = 'store_test123';
    process.env.BLOB_WEBHOOK_PUBLIC_KEY = 'vercel_blob_wk_test';

    const badPathRes = createMockRes();
    await uploadHandler(
      {
        method: 'POST',
        headers: { host: 'localhost:3000' },
        body: {
          type: 'blob.generate-presigned-url',
          payload: {
            pathname: 'unauthorized/evil.usdz',
            clientPayload: null,
            multipart: false,
          },
        },
      },
      badPathRes
    );
    assert.equal(badPathRes.statusCode, 400);
    assert.match(badPathRes.body?.error || '', /pathname/i);
  } finally {
    if (prevStoreId === undefined) delete process.env.BLOB_STORE_ID;
    else process.env.BLOB_STORE_ID = prevStoreId;
    if (prevWebhookKey === undefined) delete process.env.BLOB_WEBHOOK_PUBLIC_KEY;
    else process.env.BLOB_WEBHOOK_PUBLIC_KEY = prevWebhookKey;
    if (prevToken === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
    else process.env.BLOB_READ_WRITE_TOKEN = prevToken;
  }
});
