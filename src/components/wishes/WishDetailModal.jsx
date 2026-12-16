import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Calendar, Lock, Sparkles, Trash2, X } from 'lucide-react';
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

function formatMonthDayRevealDate(revealAt = DEFAULT_CHRISTMAS_REVEAL_AT) {
  const ts = getRevealTimestamp(revealAt);
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    timeZone: CHRISTMAS_REVEAL_TIME_ZONE,
  });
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
  onDelete = null,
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
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      if (onBack) onBack();
      else onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [wish, onBack, onClose]);

  if (!wish) return null;

  const ornament = wish.ornamentId
    ? ORNAMENT_ITEMS.find((o) => o.id === wish.ornamentId) || null
    : null;
  const senderLabel = wish.isAnonymous ? 'Anonymous' : wish.publicSenderName || 'Anonymous';
  const openMonthDay = formatMonthDayRevealDate(wish.revealAt);
  const openDateFull = formatRevealDateLabel(wish.revealAt);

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
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#020B09]/18 p-3 sm:p-6"
    >
      <section
        className="wish-popup-enter relative flex max-h-[calc(100dvh-24px)] w-full max-w-[420px] flex-col overflow-hidden rounded-[28px] border border-[#E5C158]/50 bg-gradient-to-br from-[#0F634C]/28 via-[#073D31]/24 to-[#042820]/34 text-[#F7F3E9] shadow-[0_28px_72px_rgba(0,0,0,0.48),0_0_32px_rgba(214,173,67,0.14),inset_0_1px_0_rgba(255,250,235,0.34),inset_0_-1px_0_rgba(229,193,88,0.18)] backdrop-blur-2xl sm:max-h-[calc(100dvh-48px)]"
      >
        {/* Top champagne-gold glass edge reflection & subtle corner sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-[#F7DF94]/90 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_8%,rgba(255,255,255,0.14),transparent_42%),radial-gradient(circle_at_84%_92%,rgba(214,173,67,0.12),transparent_44%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-3 h-28 w-28 -translate-x-1/2 rounded-full bg-[#D6AD43]/14 blur-2xl"
        />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close wish details"
          className="absolute right-3.5 top-3.5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[#E5C158]/30 bg-[#062920]/45 text-[#E5EFEA] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-md transition hover:border-[#E5C158]/65 hover:text-[#F5D78E]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="ct-scroll relative min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-6 text-center sm:px-7 sm:pt-7">
          {/* Glass Christmas ornament at top */}
          <div className="mb-2.5 flex justify-center">
            <span className="relative flex h-[78px] w-[78px] items-center justify-center rounded-full border border-[#E5C158]/45 bg-[#08382C]/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_10px_24px_rgba(0,0,0,0.25)] backdrop-blur-md">
              <OrnamentVisual
                ornamentId={ornament?.id || 'red-ball'}
                size={56}
                className="drop-shadow-[0_8px_16px_rgba(0,0,0,0.4)]"
              />
            </span>
          </div>

          <p className="mx-auto max-w-[280px] truncate text-sm font-medium tracking-wide text-[#F7F3E9] drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
            From {senderLabel}
          </p>

          {revealed ? (
            <div className="mt-5">
              <div className="mb-3 flex items-center justify-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E7C35B]">
                <Sparkles className="h-3.5 w-3.5" />
                Unlocked for Christmas
              </div>
              <div className="rounded-2xl border border-[#E5C158]/35 bg-[#062B21]/40 px-4 py-4 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-md sm:px-5">
                <p className="whitespace-pre-wrap break-words font-editorial text-base leading-7 text-[#F7F3E9]">
                  {displayMessage}
                </p>
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3 text-[11px] text-[#D1E0D9]">
                  <span className="truncate font-semibold text-[#F5D78E]">{senderLabel}</span>
                  <span className="inline-flex shrink-0 items-center gap-1.5">
                    <Calendar className="h-3 w-3 text-[#D6AD43]" />
                    {openDateFull}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-4">
              <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-full border border-[#E5C158]/40 bg-[#07362A]/40 text-[#F5D78E] shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-md">
                <Lock className="h-4 w-4" aria-hidden="true" />
              </span>

              <h2 className="mt-2.5 font-editorial text-xl font-semibold tracking-tight text-[#F7F3E9] drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] sm:text-2xl">
                Opens {openMonthDay}
              </h2>

              <p className="mx-auto mt-1.5 max-w-[280px] text-xs leading-relaxed text-[#E0ECE6] drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]">
                A little note from a friend, saved for opening day.
              </p>

              <p className="mt-4 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#D0E0D8]">
                Christmas Countdown
              </p>

              <div className="mt-2 grid grid-cols-4 gap-2">
                {countdownUnits.map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-[#E5C158]/32 bg-[#07362A]/35 px-1.5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_6px_16px_rgba(0,0,0,0.18)] backdrop-blur-md"
                  >
                    <div className="font-editorial text-lg font-semibold leading-none text-[#F5D78E] sm:text-xl">
                      {String(value).padStart(2, '0')}
                    </div>
                    <div className="mt-1 text-[8px] font-medium uppercase tracking-[0.1em] text-[#D0E0D8]">
                      {label}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <footer className="relative flex shrink-0 gap-2 border-t border-[#E5C158]/25 bg-[#052920]/30 px-4 py-3 backdrop-blur-md sm:px-5">
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(wish)}
              aria-label="Delete wish"
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 text-xs font-semibold text-rose-200 backdrop-blur-md transition hover:border-rose-400/60 hover:bg-rose-500/25"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          )}
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-[#E5C158]/35 bg-[#07362A]/40 px-3 text-xs font-semibold text-[#F0F7F4] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-md transition hover:border-[#E5C158]/60 hover:bg-white/[0.08]"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#D6AD43]" />
              Back to Wishes
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-gradient-to-r from-[#F3D77D] via-[#E2BA4E] to-[#C89B32] px-4 text-xs font-semibold text-[#061812] shadow-[0_8px_20px_rgba(214,173,67,0.24)] transition hover:brightness-105 active:scale-[0.99]"
          >
            Close
          </button>
        </footer>
      </section>
    </div>,
    document.body
  );
}
