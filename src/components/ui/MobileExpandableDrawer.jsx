import { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';

export default function MobileExpandableDrawer({
  isExpanded = false,
  onExpandedChange,
  onClose,
  title = 'Tree Studio',
  children,
}) {
  const dragStartYRef = useRef(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);

  const handleTouchStart = (e) => {
    e.stopPropagation();
    if (e.touches?.length === 1) {
      dragStartYRef.current = e.touches[0].clientY;
      setDragOffsetY(0);
    }
  };

  const handleTouchMove = (e) => {
    e.stopPropagation();
    if (dragStartYRef.current === null || !e.touches?.length) return;
    const deltaY = e.touches[0].clientY - dragStartYRef.current;
    setDragOffsetY(Math.max(-90, Math.min(90, deltaY)));
  };

  const handleTouchEnd = (e) => {
    e.stopPropagation();
    if (dragStartYRef.current === null) return;
    const delta = dragOffsetY;
    dragStartYRef.current = null;
    setDragOffsetY(0);

    if (delta < -32) {
      onExpandedChange?.(true);
    } else if (delta > 36) {
      if (isExpanded) {
        onExpandedChange?.(false);
      } else {
        onClose?.();
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-label={`${title} drawer`}
      onTouchStart={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      style={
        dragOffsetY !== 0
          ? { transform: `translateY(${Math.max(0, dragOffsetY * 0.35)}px)` }
          : undefined
      }
      className={`lg:hidden relative z-30 flex shrink-0 flex-col rounded-t-3xl border-t border-[#D6AD43]/30 bg-[#071C16]/96 pb-[env(safe-area-inset-bottom)] shadow-[0_-18px_48px_rgba(0,0,0,0.65)] backdrop-blur-2xl transition-[height] duration-300 ease-out ${
        isExpanded ? 'h-[80dvh] md:h-[68dvh]' : 'h-[41dvh] md:h-[38dvh]'
      }`}
    >
      {/* Drag Handle + Expand/Close Bar */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="flex shrink-0 touch-none select-none flex-col border-b border-[#F7F3E9]/8 px-4 pt-2 pb-2"
      >
        <button
          type="button"
          onClick={() => onExpandedChange?.(!isExpanded)}
          aria-label={isExpanded ? 'Collapse drawer to compact view' : 'Expand drawer'}
          className="mx-auto mb-1.5 flex h-4 w-20 items-center justify-center rounded-full"
        >
          <span className="h-1 w-10 rounded-full bg-[#D6AD43]/55" />
        </button>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onExpandedChange?.(!isExpanded)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#D6AD43]/30 bg-[#0B291F]/90 px-3 py-1 text-[11px] font-medium text-[#F5D78E] transition-colors hover:border-[#D6AD43]"
          >
            {isExpanded ? (
              <>
                <ChevronDown className="h-3.5 w-3.5 text-[#D6AD43]" />
                <span>Compact View</span>
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5 text-[#D6AD43]" />
                <span>Expand All Controls</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close customization drawer"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#F7F3E9]/15 bg-[#0B291F]/80 text-[#8BA399] transition-colors hover:border-[#D6AD43]/40 hover:text-[#F7F3E9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Independently Scrollable Content */}
      <div className="ct-scroll min-h-0 flex-1 overflow-y-auto overscroll-y-contain touch-pan-y">
        {children}
      </div>
    </div>
  );
}
