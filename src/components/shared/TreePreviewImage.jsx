import { useEffect, useState } from 'react';
import { TreePine } from 'lucide-react';
import {
  deleteShareTreePreview,
  loadShareTreePreview,
  saveShareTreePreview,
  subscribeToSharePreview,
} from '../../services/sharePreviewService';
import { getCloudTreePreview } from '../../services/firebase/treePreviewService';
import cleanVillageBg from '../../assets/backgrounds/christmas-village-card.webp';

/**
 * Lightweight, WebGL-free tree preview card image backed by IndexedDB L1 cache
 * and Firestore treePreviews/{treeId} (raw WebP Bytes) for authorized cross-device
 * loading, with authorization checks and a static placeholder fallback.
 */
export default function TreePreviewImage({
  previewKey,
  cloudTreeId = null,
  expectedVersion = 0,
  isAuthorized = true,
  alt = 'Christmas tree preview',
  heightClassName = 'h-56',
  fallbackMessage = 'Open tree to generate preview',
  showVillageBackdrop = true,
  className = '',
}) {
  const [entry, setEntry] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(previewKey && isAuthorized));
  const [hasImgError, setHasImgError] = useState(false);

  useEffect(() => {
    setHasImgError(false);

    if (!previewKey || !isAuthorized) {
      if (previewKey && !isAuthorized) {
        deleteShareTreePreview(previewKey).catch(() => {});
      }
      setEntry(null);
      setIsLoading(false);
      return undefined;
    }

    let active = true;
    setIsLoading(true);

    const resolvePreview = async () => {
      try {
        const local = await loadShareTreePreview(previewKey);
        if (!active) return;

        const hasFreshLocal =
          local &&
          (!expectedVersion || local.previewVersion === expectedVersion);

        if (local && hasFreshLocal) {
          setEntry(local);
          setIsLoading(false);
          return;
        }

        if (local && expectedVersion && local.previewVersion !== expectedVersion) {
          setEntry(local);
        }

        if (cloudTreeId) {
          const cloud = await getCloudTreePreview(cloudTreeId);
          if (!active) return;
          if (cloud?.denied) {
            await deleteShareTreePreview(previewKey);
            if (!active) return;
            setEntry(null);
            setIsLoading(false);
            return;
          }
          if (cloud?.blob) {
            const saved = await saveShareTreePreview(previewKey, cloud, {
              previewVersion: cloud.previewVersion,
              ownerId: cloud.ownerId,
            });
            if (!active) return;
            setEntry(saved);
            setIsLoading(false);
            return;
          }
        }

        setEntry(local || null);
        setIsLoading(false);
      } catch {
        if (!active) return;
        setEntry(null);
        setIsLoading(false);
      }
    };

    resolvePreview();

    const unsub = subscribeToSharePreview(previewKey, (nextEntry) => {
      if (!active) return;
      setHasImgError(false);
      setEntry(nextEntry);
      setIsLoading(false);
    });

    return () => {
      active = false;
      unsub();
    };
  }, [previewKey, cloudTreeId, expectedVersion, isAuthorized]);

  return (
    <div
      className={`relative flex ${heightClassName} w-full items-center justify-center overflow-hidden bg-[#04120E] ${className}`}
    >
      {showVillageBackdrop && (
        <img
          src={cleanVillageBg}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-bottom opacity-25"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(23,107,56,0.22),#04120E_78%)]"
      />

      {isLoading ? (
        <div
          aria-hidden="true"
          className="relative z-10 h-40 w-32 animate-pulse rounded-2xl border border-[#FAF7F0]/10 bg-[#0A251D]/55"
        />
      ) : entry?.url && !hasImgError ? (
        <img
          src={entry.url}
          alt={alt}
          width={entry.width || 360}
          height={entry.height || 420}
          loading="lazy"
          decoding="async"
          onError={() => setHasImgError(true)}
          className="relative z-10 h-full w-full object-contain p-1"
        />
      ) : (
        <div className="relative z-10 flex flex-col items-center gap-2 px-4 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D6AD43]/35 bg-[#0B2D23]/90">
            <TreePine className="h-6 w-6 text-[#D6AD43]" aria-hidden="true" />
          </div>
          {fallbackMessage && (
            <p className="max-w-[180px] text-[11px] leading-snug text-[#9EB5AC]">
              {fallbackMessage}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
