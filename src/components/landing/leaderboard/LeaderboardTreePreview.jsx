import TreePreviewImage from '../../shared/TreePreviewImage';
import { getSharedPreviewKey } from '../../../services/sharePreviewService';

/**
 * Lightweight WebP leaderboard card preview backed by sharePreviewService,
 * avoiding multiple WebGL Canvas contexts on the landing page.
 * Clicking opens LeaderboardTreeModal for interactive 3D inspection.
 */
export default function LeaderboardTreePreview({
  groupConfig,
  isWinner = false,
  onInspectTree,
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Inspect ${groupConfig?.groupName || 'group'} 3D tree`}
      onClick={() => onInspectTree?.(groupConfig)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onInspectTree?.(groupConfig);
        }
      }}
      className="group/preview relative w-full cursor-pointer overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-[#D6AD43]"
    >
      <TreePreviewImage
        previewKey={getSharedPreviewKey(groupConfig)}
        cloudTreeId={
          !groupConfig?.isDemo
            ? groupConfig?.id || groupConfig?.sharedTreeId || null
            : null
        }
        expectedVersion={groupConfig?.previewVersion || 0}
        isAuthorized={
          groupConfig?.visibility === 'public' || Boolean(groupConfig?.isDemo)
        }
        alt={`${groupConfig?.groupName || 'Group'} Christmas tree preview`}
        heightClassName={isWinner ? 'h-68 sm:h-76' : 'h-56 sm:h-64'}
        fallbackMessage="Click to inspect in 3D"
      />
    </div>
  );
}
