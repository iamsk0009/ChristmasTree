import { useNavigate, useSearchParams } from 'react-router-dom';
import { Box } from 'lucide-react';
import { useAppSelector } from '../../../app/hooks';
import { selectSavedTrees } from '../../savedTrees/savedTreesSlice';
import { selectActivePersonalTreeId } from '../../personalTrees/personalTreesSlice';
import { serializeTreeForAR } from '../services/arTreeSerializer';

export default function ARLaunchButton({
  sharedTree = null,
  className = '',
  label = 'View in My Room',
}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tree = useAppSelector((s) => s.tree);
  const ornaments = useAppSelector((s) => s.ornaments);
  const topper = useAppSelector((s) => s.topper);
  const environment = useAppSelector((s) => s.environment);
  const savedTrees = useAppSelector(selectSavedTrees);
  const activePersonalTreeId = useAppSelector(selectActivePersonalTreeId);

  const handleLaunch = () => {
    const sharedId =
      sharedTree?.shareId || sharedTree?.sharedTreeId || sharedTree?.id || null;
    const personalTreeId = !sharedId
      ? searchParams.get('treeId') || activePersonalTreeId || null
      : null;
    const fallbackPath = sharedId
      ? `/ar/${sharedId}`
      : personalTreeId
        ? `/ar?treeId=${encodeURIComponent(personalTreeId)}`
        : '/ar';
    try {
      // Validate & serialize current Redux tree state without modifying or resetting creator state
      const serialized = serializeTreeForAR(
        {
          tree,
          ornaments,
          topper,
          environment,
          savedTrees: { trees: savedTrees },
        },
        { sharedTreeId: sharedId }
      );
      const serializedSharedId = serialized.shareId || sharedId;
      const targetPath = serialized.source === 'shared' && serializedSharedId
        ? `/ar/${encodeURIComponent(serializedSharedId)}`
        : personalTreeId
          ? `/ar?treeId=${encodeURIComponent(personalTreeId)}`
          : '/ar';
      navigate(targetPath);
    } catch {
      navigate(fallbackPath);
    }
  };

  return (
    <button
      type="button"
      onClick={handleLaunch}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full border border-[#D6AD43]/55 bg-gradient-to-r from-[#0B2D23]/95 via-[#0F3C2F]/95 to-[#0B2D23]/95 px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-[#F5D78E] shadow-[0_6px_18px_rgba(0,0,0,0.4)] backdrop-blur-md transition-all hover:border-[#D6AD43] hover:text-white ${className}`}
    >
      <Box className="h-3.5 w-3.5 text-[#D6AD43]" />
      <span>{label}</span>
    </button>
  );
}
