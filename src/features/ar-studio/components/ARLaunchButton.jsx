import { useNavigate } from 'react-router-dom';
import { Box } from 'lucide-react';
import { useAppSelector } from '../../../app/hooks';
import { serializeTreeForAR } from '../services/arTreeSerializer';

export default function ARLaunchButton({
  sharedTree = null,
  className = '',
  label = 'View in My Room',
}) {
  const navigate = useNavigate();
  const state = useAppSelector((s) => s);

  const handleLaunch = () => {
    const sharedId = sharedTree?.shareId || sharedTree?.id || null;
    try {
      // Validate & serialize current Redux tree state without modifying or resetting creator state
      const serialized = serializeTreeForAR(state, { sharedTreeId: sharedId });
      const targetPath = serialized.shareId ? `/ar/${serialized.shareId}` : '/ar';
      navigate(targetPath);
    } catch {
      navigate(sharedId ? `/ar/${sharedId}` : '/ar');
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
