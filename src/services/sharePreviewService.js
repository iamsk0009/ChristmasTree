import * as THREE from 'three';

/**
 * Share-modal-only WebP tree preview capture & IndexedDB storage service.
 *
 * Captures only the rendered Three.js tree (excluding SnowContactGround) using a temporary
 * off-state PerspectiveCamera on the existing WebGLRenderer (no second WebGL context),
 * and stores binary WebP Blobs in IndexedDB keyed by treeId/shareId.
 *
 * NOTE: IndexedDB is browser-local storage. Cross-device preview sharing
 * requires a backend / object-storage upload & URL persistence layer.
 */

const DB_NAME = 'christmastree_share_previews_db';
const DB_VERSION = 1;
const STORE_NAME = 'share_previews';

const DEFAULT_WIDTH = 360;
const DEFAULT_HEIGHT = 420;
const DEFAULT_QUALITY = 0.8;
const CAPTURE_VERSION = 4;

export function getPersonalPreviewKey(personalTreeId, userId = null) {
  if (personalTreeId) return `personal:${personalTreeId}`;
  return userId ? `personal-workspace:${userId}` : 'personal-workspace:guest';
}

export function getSharedPreviewKey(tree) {
  const id = tree?.id || tree?.sharedTreeId || null;
  return id ? `shared:${id}` : null;
}

const urlCache = new Map(); // key -> { key, url, width, height, bytes, generationMs, updatedAt }
const listeners = new Map(); // key -> Set<Function>

let dbPromise = null;

function openSharePreviewDB() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'previewKey' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

function notify(previewKey, entry) {
  const subs = listeners.get(previewKey);
  if (!subs) return;
  subs.forEach((cb) => {
    try {
      cb(entry);
    } catch {
      // Ignore subscriber errors
    }
  });
}

function isDescendantOf(obj, ancestor) {
  let curr = obj;
  while (curr) {
    if (curr === ancestor) return true;
    curr = curr.parent;
  }
  return false;
}

function computeTreeAssemblyBox(scene, excludedRoot) {
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();

  scene.updateMatrixWorld(true);
  scene.traverse((obj) => {
    if (!obj.visible || !obj.isMesh) return;
    if (excludedRoot && isDescendantOf(obj, excludedRoot)) return;
    meshBox.setFromObject(obj);
    if (!meshBox.isEmpty()) {
      box.union(meshBox);
    }
  });

  return box;
}

/**
 * Captures a tightly framed, transparent WebP of only the customized tree assembly
 * (excluding SnowContactGround) into an offscreen render target without disturbing
 * the live canvas or camera.
 */
export async function captureShareTreeWebP(
  rendererCtx,
  {
    width = DEFAULT_WIDTH,
    height = DEFAULT_HEIGHT,
    quality = DEFAULT_QUALITY,
  } = {}
) {
  const { gl, scene, camera } = rendererCtx || {};
  if (!gl?.domElement || !scene || !camera) return null;

  const t0 = performance.now();
  const canvas = gl.domElement;
  const srcW = canvas.width || canvas.clientWidth;
  const srcH = canvas.height || canvas.clientHeight;
  if (!srcW || !srcH) return null;

  const snowGround = scene.getObjectByName('snow-contact-ground');
  const prevSnowVisible = snowGround ? snowGround.visible : true;

  const hiddenSparkles = [];

    const box = computeTreeAssemblyBox(scene, snowGround);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    if (!box.isEmpty()) {
      box.getSize(size);
      box.getCenter(center);
    } else {
      center.set(0, 2.1, 0);
      size.set(2.4, 4.4, 2.4);
    }

    const srcAspect = srcW / srcH;
    const targetAspect = width / height;
    const vFovDeg = 34;
    const vFovRad = THREE.MathUtils.degToRad(vFovDeg);
    const halfVFovTan = Math.tan(vFovRad * 0.5);

    const effectiveVFovTan =
      srcAspect >= targetAspect
        ? halfVFovTan
        : (halfVFovTan * srcAspect) / targetAspect;
    const effectiveHFovTan = effectiveVFovTan * targetAspect;

    const halfH = Math.max(size.y * 0.5, 0.5);
    const halfW = Math.max(Math.max(size.x, size.z) * 0.5, 0.4);

    // Frame safely with small margin, then pixel-crop to exact visible tree bounds
    const distV = (halfH * 1.15) / effectiveVFovTan;
    const distH = (halfW * 1.15) / effectiveHFovTan;
    const dist = Math.max(distV, distH);

    const captureCamera = new THREE.PerspectiveCamera(
      vFovDeg,
      srcAspect,
      0.1,
      Math.max(60, dist * 4)
    );
    captureCamera.position.set(
      center.x,
      center.y + size.y * 0.02,
      center.z + dist
    );
    captureCamera.lookAt(center.x, center.y, center.z);
    captureCamera.updateMatrixWorld(true);

    // Keep capture rendering and temporary visibility changes off the live canvas.
    const captureTarget = new THREE.WebGLRenderTarget(srcW, srcH, {
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });
    captureTarget.texture.colorSpace = gl.outputColorSpace;
    const previousRenderTarget = gl.getRenderTarget();
    const capturePixels = new Uint8Array(srcW * srcH * 4);
    try {
      if (snowGround) snowGround.visible = false;
      scene.traverse((obj) => {
        if (obj.isPoints && obj.visible) {
          hiddenSparkles.push([obj, obj.visible]);
          obj.visible = false;
        }
      });

      gl.setRenderTarget(captureTarget);
      gl.clear(true, true, true);
      gl.render(scene, captureCamera);
      gl.readRenderTargetPixels(
        captureTarget,
        0,
        0,
        srcW,
        srcH,
        capturePixels
      );
    } finally {
      gl.setRenderTarget(previousRenderTarget);
      captureTarget.dispose();
      if (snowGround) snowGround.visible = prevSnowVisible;
      for (const [pts, wasVisible] of hiddenSparkles) {
        pts.visible = wasVisible;
      }
    }

    const captureCanvas = document.createElement('canvas');
    captureCanvas.width = srcW;
    captureCanvas.height = srcH;
    const captureContext = captureCanvas.getContext('2d');
    if (!captureContext) return null;
    const captureImage = captureContext.createImageData(srcW, srcH);
    const rowBytes = srcW * 4;
    for (let y = 0; y < srcH; y += 1) {
      const sourceStart = (srcH - 1 - y) * rowBytes;
      captureImage.data.set(
        capturePixels.subarray(sourceStart, sourceStart + rowBytes),
        y * rowBytes
      );
    }
    captureContext.putImageData(captureImage, 0, 0);

    // Downsample to a fast scan buffer to find exact non-transparent tree pixel bounds
    const scanH = Math.min(480, srcH);
    const scanW = Math.max(1, Math.round(scanH * srcAspect));
    const scanCanvas = document.createElement('canvas');
    scanCanvas.width = scanW;
    scanCanvas.height = scanH;
    const scanCtx = scanCanvas.getContext('2d', { willReadFrequently: true });

    let cropX = 0;
    let cropY = 0;
    let cropW = srcW;
    let cropH = srcH;

    if (scanCtx) {
      scanCtx.drawImage(captureCanvas, 0, 0, scanW, scanH);
      const { data } = scanCtx.getImageData(0, 0, scanW, scanH);
      let minX = scanW;
      let minY = scanH;
      let maxX = -1;
      let maxY = -1;

      for (let y = 0; y < scanH; y += 1) {
        const rowOffset = y * scanW * 4;
        for (let x = 0; x < scanW; x += 1) {
          if (data[rowOffset + x * 4 + 3] > 8) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (maxX >= minX && maxY >= minY) {
        const scaleX = srcW / scanW;
        const scaleY = srcH / scanH;
        const rawW = (maxX - minX + 1) * scaleX;
        const rawH = (maxY - minY + 1) * scaleY;
        const padX = rawW * 0.04;
        const padY = rawH * 0.03;

        cropX = Math.max(0, minX * scaleX - padX);
        cropY = Math.max(0, minY * scaleY - padY);
        cropW = Math.min(srcW - cropX, rawW + padX * 2);
        cropH = Math.min(srcH - cropY, rawH + padY * 2);
      }
    }

    const outCanvas = document.createElement('canvas');
    outCanvas.width = width;
    outCanvas.height = height;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, width, height);

    // Draw tightly cropped tree centered and filling the 480x560 output box
    const fitScale = Math.min(width / cropW, height / cropH);
    const drawW = cropW * fitScale;
    const drawH = cropH * fitScale;
    const drawX = (width - drawW) * 0.5;
    const drawY = (height - drawH) * 0.5;

    ctx.drawImage(
      captureCanvas,
      cropX,
      cropY,
      cropW,
      cropH,
      drawX,
      drawY,
      drawW,
      drawH
    );

    const encodeBlob = (canvas, mimeType, q) =>
      new Promise((resolve) => {
        try {
          if (typeof canvas.toBlob !== 'function') {
            resolve(null);
            return;
          }
          canvas.toBlob((b) => resolve(b || null), mimeType, q);
        } catch {
          resolve(null);
        }
      });

    const scaleCanvas = (canvas, scale) => {
      const nextW = Math.max(120, Math.round(canvas.width * scale));
      const nextH = Math.max(140, Math.round(canvas.height * scale));
      const resized = document.createElement('canvas');
      resized.width = nextW;
      resized.height = nextH;
      const rCtx = resized.getContext('2d');
      if (!rCtx) return null;
      rCtx.clearRect(0, 0, nextW, nextH);
      rCtx.drawImage(canvas, 0, 0, nextW, nextH);
      return resized;
    };

    const MAX_PREVIEW_BYTES = 153600;
    let finalWidth = width;
    let finalHeight = height;
    let blob = await encodeBlob(outCanvas, 'image/webp', quality);

    if (blob && blob.type === 'image/webp') {
      if (blob.size > MAX_PREVIEW_BYTES) {
        for (const q of [0.7, 0.55, 0.42]) {
          const candidate = await encodeBlob(outCanvas, 'image/webp', q);
          if (candidate && candidate.type === 'image/webp') {
            blob = candidate;
            if (blob.size <= MAX_PREVIEW_BYTES) break;
          }
        }
      }
      if (blob.size > MAX_PREVIEW_BYTES) {
        for (const scale of [0.75, 0.6]) {
          const scaled = scaleCanvas(outCanvas, scale);
          if (!scaled) continue;
          const candidate = await encodeBlob(scaled, 'image/webp', 0.65);
          if (candidate && candidate.type === 'image/webp') {
            blob = candidate;
            finalWidth = scaled.width;
            finalHeight = scaled.height;
            if (blob.size <= MAX_PREVIEW_BYTES) break;
          }
        }
      }
    } else {
      // iOS WebKit fallback when canvas.toBlob('image/webp') returns image/png or null
      if (!blob || !blob.type) {
        blob = await encodeBlob(outCanvas, 'image/png');
      }
      if (blob && blob.size > MAX_PREVIEW_BYTES) {
        for (const scale of [0.75, 0.6, 0.45]) {
          const scaled = scaleCanvas(outCanvas, scale);
          if (!scaled) continue;
          const candidate = await encodeBlob(scaled, 'image/png');
          if (candidate) {
            blob = candidate;
            finalWidth = scaled.width;
            finalHeight = scaled.height;
            if (blob.size <= MAX_PREVIEW_BYTES) break;
          }
        }
      }
    }

    if (!blob) return null;

    return {
      blob,
      mimeType: blob.type || 'image/png',
      width: finalWidth,
      height: finalHeight,
      bytes: blob.size,
      generationMs: Math.round(performance.now() - t0),
    };
}

export async function saveShareTreePreview(previewKey, captureResult, meta = {}) {
  if (!previewKey || !captureResult?.blob) return null;

  const prev = urlCache.get(previewKey);
  if (prev?.url) {
    URL.revokeObjectURL(prev.url);
  }

  const previewVersion = Number(meta?.previewVersion || captureResult.previewVersion || 1);
  const ownerId = meta?.ownerId || captureResult.ownerId || null;
  const url = URL.createObjectURL(captureResult.blob);
  const entry = {
    previewKey,
    url,
    captureVersion: CAPTURE_VERSION,
    previewVersion,
    ownerId,
    width: captureResult.width || DEFAULT_WIDTH,
    height: captureResult.height || DEFAULT_HEIGHT,
    bytes: captureResult.bytes || captureResult.blob.size,
    generationMs: captureResult.generationMs || 0,
    updatedAt: Date.now(),
  };
  urlCache.set(previewKey, entry);

  const db = await openSharePreviewDB();
  if (db) {
    await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put({
          previewKey,
          captureVersion: CAPTURE_VERSION,
          previewVersion,
          ownerId,
          blob: captureResult.blob,
          mimeType: captureResult.mimeType || 'image/webp',
          width: entry.width,
          height: entry.height,
          bytes: entry.bytes,
          generationMs: entry.generationMs,
          updatedAt: entry.updatedAt,
        });
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  notify(previewKey, entry);
  return entry;
}

export function clearInMemoryPreviewCache() {
  for (const entry of urlCache.values()) {
    if (entry?.url) {
      URL.revokeObjectURL(entry.url);
    }
  }
  urlCache.clear();
}

export async function loadShareTreePreview(previewKey) {
  if (!previewKey) return null;
  if (urlCache.has(previewKey)) {
    return urlCache.get(previewKey);
  }

  const db = await openSharePreviewDB();
  if (!db) return null;

  const record = await new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(previewKey);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  if (!record?.blob || record.captureVersion !== CAPTURE_VERSION) {
    if (record && record.captureVersion !== CAPTURE_VERSION) {
      deleteShareTreePreview(previewKey).catch(() => {});
    }
    return null;
  }

  const url = URL.createObjectURL(record.blob);
  const entry = {
    previewKey,
    url,
    captureVersion: record.captureVersion,
    previewVersion: Number(record.previewVersion || 1),
    ownerId: record.ownerId || null,
    width: record.width || DEFAULT_WIDTH,
    height: record.height || DEFAULT_HEIGHT,
    bytes: record.bytes || record.blob.size,
    generationMs: record.generationMs || 0,
    updatedAt: record.updatedAt || Date.now(),
  };
  urlCache.set(previewKey, entry);
  return entry;
}

export async function deleteShareTreePreview(previewKey) {
  if (!previewKey) return;
  const prev = urlCache.get(previewKey);
  if (prev?.url) {
    URL.revokeObjectURL(prev.url);
  }
  urlCache.delete(previewKey);

  const db = await openSharePreviewDB();
  if (db) {
    await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(previewKey);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }
  notify(previewKey, null);
}

export function subscribeToSharePreview(previewKey, callback) {
  if (!previewKey || typeof callback !== 'function') return () => {};
  if (!listeners.has(previewKey)) {
    listeners.set(previewKey, new Set());
  }
  const set = listeners.get(previewKey);
  set.add(callback);
  return () => {
    set.delete(callback);
    if (set.size === 0) listeners.delete(previewKey);
  };
}
