import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Calendar, Lock, Sparkles, X } from 'lucide-react';
import {
  DEFAULT_CHRISTMAS_REVEAL_AT,
  CHRISTMAS_REVEAL_TIME_ZONE,
  formatRevealDateLabel,
  getRevealTimestamp,
  isWishRevealed,
} from '../../utils/christmasReveal';
import { ORNAMENT_ITEMS } from '../../data/decorationCatalog';
import { getWishById } from '../../services/firebase/wishService';
import OrnamentVisual from './OrnamentVisual';

function formatShortRevealDate(revealAt = DEFAULT_CHRISTMAS_REVEAL_AT) {
  const ts = getRevealTimestamp(revealAt);
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: CHRISTMAS_REVEAL_TIME_ZONE,
  });
}

function formatRemainingTime(revealAt, now) {
  const { days, hours, minutes, seconds } = getRemainingTimeParts(revealAt, now);
  const pad = (n) => String(n).padStart(2, '0');
  return `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
}

function getRemainingTimeParts(revealAt, now) {
  const diffMs = Math.max(0, getRevealTimestamp(revealAt) - now.getTime());
  const totalSeconds = Math.floor(diffMs / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

export default function WishDetailModal({
  wish,
  onClose,
  onBack,
  presentation = 'default',
}) {
  const [now, setNow] = useState(() => new Date());
  const [loadedMessage, setLoadedMessage] = useState(null);
  const revealHasPassed = Boolean(wish && isWishRevealed(wish, now));
  const displayMessage = wish?.message || loadedMessage;

  const revealed = Boolean(wish && revealHasPassed && displayMessage);

  useEffect(() => {
    setNow(new Date());
    setLoadedMessage(null);
  }, [wish?.id]);

  useEffect(() => {
    if (!wish?.id || !wish?.treeId || !revealHasPassed || wish.message) return undefined;
    let active = true;
    getWishById(wish.treeId, wish.id)
      .then((latestWish) => {
        if (active) setLoadedMessage(latestWish?.message || null);
      })
      .catch(() => {
        // Firestore remains the access authority; failed refreshes keep text hidden.
      });
    return () => {
      active = false;
    };
  }, [wish?.id, wish?.treeId, wish?.message, revealHasPassed]);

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

  if (presentation === 'creator') {
    const countdownParts = getRemainingTimeParts(wish.revealAt, now);
    const countdownUnits = [
      ['Days', countdownParts.days],
      ['Hours', countdownParts.hours],
      ['Minutes', countdownParts.minutes],
      ['Seconds', countdownParts.seconds],
    ];

    return createPortal(
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Wish details from ${senderLabel}`}
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose?.();
        }}
        className="fixed inset-0 z-[120] flex items-center justify-center bg-[#020D0A]/35 p-3 backdrop-blur-md sm:p-6"
      >
        <section className="ct-wishes-glass relative flex max-h-[calc(100dvh-24px)] w-full max-w-[440px] flex-col overflow-hidden rounded-[28px] text-[#F7F3E9] sm:max-h-[calc(100dvh-48px)]">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wish details and return to Creator"
            className="ct-wishes-glass-control absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full text-[#D9E5DF] transition hover:border-[#D6AD43]/40 hover:text-[#F5D78E]"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="ct-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-6 text-center sm:px-7 sm:pt-7">
            <div className="mb-2 flex justify-center">
              <span className="ct-wishes-glass-control flex h-[76px] w-[76px] items-center justify-center rounded-full border-[#D6AD43]/25">
                <OrnamentVisual
                  ornamentId={ornament?.id || 'classic-bauble'}
                  size={58}
                  className="drop-shadow-[0_8px_16px_rgba(0,0,0,0.35)]"
                />
              </span>
            </div>
            <p className="text-sm font-medium tracking-wide text-[#E5EFEA]">From {senderLabel}</p>

            {revealed ? (
              <div className="mt-5">
                <div className="mb-3 flex items-center justify-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E7C35B]">
                  <Sparkles className="h-3.5 w-3.5" />Unlocked for Christmas
                </div>
                <div className="ct-wishes-glass-card rounded-2xl border-[#D6AD43]/25 px-4 py-4 text-left sm:px-5">
                  <p className="whitespace-pre-wrap break-words font-editorial text-base leading-7 text-[#F7F3E9]">{displayMessage}</p>
                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3 text-[11px] text-[#B8C9C1]">
                    <span className="truncate font-semibold text-[#F5D78E]">{senderLabel}</span>
                    <span className="inline-flex shrink-0 items-center gap-1.5"><Calendar className="h-3 w-3 text-[#D6AD43]" />{openDateFull}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4">
                <span className="ct-wishes-glass-control mx-auto flex h-9 w-9 items-center justify-center rounded-full border-[#D6AD43]/25 text-[#F5D78E]">
                  <Lock className="h-4 w-4" />
                </span>
                <h2 className="mt-2.5 font-editorial text-xl font-semibold tracking-tight text-[#F7F3E9] sm:text-2xl">
                  Opens {shortDate}
                </h2>
                <p className="mx-auto mt-1.5 max-w-[290px] text-xs leading-relaxed text-[#BDCEC6]">
                  A little note from a friend, saved for opening day.
                </p>
                <p className="mt-4 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#AFC2B9]">Christmas Countdown</p>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {countdownUnits.map(([label, value]) => (
                    <div key={label} className="ct-wishes-glass-card rounded-xl border-[#D6AD43]/20 px-1.5 py-2">
                      <div className="font-editorial text-lg font-semibold leading-none text-[#F5D78E]">{String(value).padStart(2, '0')}</div>
                      <div className="mt-1 text-[8px] font-medium uppercase tracking-[0.1em] text-[#AFC2B9]">{label}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <footer className="ct-wishes-glass-control flex shrink-0 gap-2 border-x-0 border-b-0 border-t-[#D6AD43]/15 px-4 py-3 sm:px-5">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="ct-wishes-glass-control inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border-[#D6AD43]/25 px-3 text-xs font-semibold text-[#E5EFEA] transition hover:border-[#D6AD43]/45 hover:bg-white/[0.08]"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#D6AD43]" />Back to Wishes
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-gradient-to-r from-[#E7C35B] to-[#C9A64B] px-4 text-xs font-semibold text-[#061812] shadow-[0_6px_18px_rgba(214,173,67,0.18)] transition hover:brightness-110"
            >
              Close
            </button>
          </footer>
        </section>
      </div>,
      document.body
    );
  }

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
                “{displayMessage}”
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
