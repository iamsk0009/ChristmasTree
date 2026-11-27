import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Lock, Sparkles, X } from 'lucide-react';
import {
  DEFAULT_CHRISTMAS_REVEAL_AT,
  formatRevealDateLabel,
  getRevealTimestamp,
  isWishRevealed,
} from '../../utils/christmasReveal';
import { ORNAMENT_ITEMS } from '../../data/decorationCatalog';
import OrnamentVisual from './OrnamentVisual';

function formatShortRevealDate(revealAt = DEFAULT_CHRISTMAS_REVEAL_AT) {
  const ts = getRevealTimestamp(revealAt);
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function formatRemainingTime(revealAt, now) {
  const diffMs = Math.max(0, getRevealTimestamp(revealAt) - now.getTime());
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
}

export default function WishDetailModal({ wish, onClose }) {
  const [now, setNow] = useState(() => new Date());

  const revealed = Boolean(
    wish && wish.isRevealed && isWishRevealed(wish, now) && wish.message
  );

  useEffect(() => {
    setNow(new Date());
  }, [wish?.id]);

  useEffect(() => {
    if (!wish || revealed) return undefined;
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [wish, revealed]);

  useEffect(() => {
    if (!wish) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [wish, onClose]);

  if (!wish) return null;

  const ornament = wish.ornamentId
    ? ORNAMENT_ITEMS.find((o) => o.id === wish.ornamentId) || null
    : null;
  const senderLabel = wish.isAnonymous ? 'Anonymous' : wish.publicSenderName || 'Anonymous';
  const shortDate = formatShortRevealDate(wish.revealAt);
  const openDateFull = formatRevealDateLabel(wish.revealAt);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Christmas Wish Details"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#020B0D]/65 p-4 backdrop-blur-md sm:p-6"
    >
      <div className="wish-popup-enter relative w-full max-w-[380px] overflow-hidden rounded-[28px] border border-[#5EEAD4]/28 bg-gradient-to-b from-[#177872]/85 via-[#115F5B]/88 to-[#0B4744]/92 px-6 pb-6 pt-8 text-center text-[#F7F3E9] shadow-[0_28px_72px_rgba(0,0,0,0.6),0_0_40px_rgba(45,212,191,0.12),inset_0_1px_0_rgba(204,251,241,0.3)] backdrop-blur-xl sm:px-7 sm:pb-7 sm:pt-9">
        {/* Subtle cyan/teal top edge highlight & soft ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-[#99F6E4]/65 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-4 h-32 w-32 -translate-x-1/2 rounded-full bg-[#2DD4BF]/16 blur-2xl"
        />

        {/* 1. Close icon in top-right corner */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close wish details"
          className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full text-[#CCFBF1]/75 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        {/* 2. Large bare selected ornament centered near the top */}
        <div className="wish-ornament-float relative mx-auto mb-2.5 flex items-center justify-center">
          <OrnamentVisual
            ornamentId={ornament?.id || 'classic-bauble'}
            size={88}
            className="drop-shadow-[0_12px_20px_rgba(0,0,0,0.38)]"
          />
        </div>

        {/* 3. Sender name below the ornament */}
        <p className="text-sm font-medium tracking-wide text-[#F0FDFA]/90">
          From {senderLabel}
        </p>

        {revealed ? (
          <div className="mt-5 space-y-3.5 text-left">
            <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#99F6E4]">
              <Sparkles className="h-3.5 w-3.5 text-[#F5D78E]" />
              <span>Unlocked for Christmas</span>
            </div>

            <div
              style={{
                backgroundImage:
                  'repeating-linear-gradient(to bottom, transparent 0px, transparent 31px, rgba(180, 155, 108, 0.2) 31px, rgba(180, 155, 108, 0.2) 32px)',
                backgroundPosition: '0 16px',
              }}
              className="rounded-2xl border border-[#D6AD43]/40 bg-[#FBF6EC] px-5 py-4 text-[#1A2421] shadow-lg"
            >
              <p className="whitespace-pre-wrap break-words font-editorial text-base leading-[32px]">
                “{wish.message}”
              </p>
              <div className="mt-3 flex items-center justify-between border-t border-[#1A2421]/10 pt-2.5 text-[11px] text-[#5B5347]">
                <span className="font-semibold text-[#14532D]">
                  — {senderLabel}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-[#8B1E24]" />
                  {openDateFull}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-6 flex flex-col items-center">
            {/* 4. Gold lock icon */}
            <Lock
              aria-hidden="true"
              className="h-5 w-5 text-[#F2C94C] drop-shadow-[0_2px_8px_rgba(242,201,76,0.35)]"
            />

            {/* 5. Heading: "Opens Dec 25" */}
            <h3 className="mt-2.5 text-2xl font-bold tracking-tight text-white sm:text-[26px]">
              Opens {shortDate}
            </h3>

            {/* 6. Description */}
            <p className="mt-2 max-w-[270px] text-[13px] leading-relaxed text-[#D5F5F0]/85">
              A little note from a friend, saved for opening day.
            </p>

            {/* 6. "Christmas countdown" label & 7. Live countdown timer directly underneath */}
            <div className="mt-4 flex flex-col items-center gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#99F6E4]/85">
                Christmas countdown
              </span>
              <p className="font-mono text-sm font-semibold tracking-wider text-white">
                {formatRemainingTime(wish.revealAt, now)}
              </p>
            </div>
          </div>
        )}

        {/* 8. Large coral-red Back button at the bottom */}
        <button
          type="button"
          onClick={onClose}
          className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-gradient-to-r from-[#FF4F64] to-[#F43F5E] px-6 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(244,63,94,0.35)] transition-all hover:brightness-105 active:scale-[0.99]"
        >
          Back
        </button>
      </div>
    </div>,
    document.body
  );
}
