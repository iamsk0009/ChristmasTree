import { useEffect, useState } from 'react';
import { getNextChristmasRevealAt, getRevealTimestamp } from '../utils/christmasReveal';

const MAX_TIMEOUT_MS = 2_000_000_000;

/** Re-render wish views at the shared annual UTC reveal boundary. */
export function useWishRevealClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const remaining = getRevealTimestamp(getNextChristmasRevealAt(now)) - now.getTime();
    const timer = window.setTimeout(
      () => setNow(new Date()),
      Math.max(1, Math.min(remaining, MAX_TIMEOUT_MS))
    );
    return () => window.clearTimeout(timer);
  }, [now]);

  return now;
}
