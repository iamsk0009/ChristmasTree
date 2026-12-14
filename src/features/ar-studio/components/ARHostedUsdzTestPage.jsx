import { useEffect, useState } from 'react';
import { AR_PREVIEW_IMAGE_PATH } from '../constants/arConstants';

const HOSTED_USDZ_URL =
  'https://christmastree.equanimoustech.com/models/christmas-tree/christmas-tree-ar.usdz';

/**
 * Temporary isolated test page to verify whether a publicly hosted HTTPS USDZ
 * launches Apple AR Quick Look from iOS Chrome (WKWebView) vs iOS Safari.
 */
export default function ARHostedUsdzTestPage() {
  const [diag, setDiag] = useState({
    userAgent: '',
    supportsRelAR: false,
  });

  useEffect(() => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    let supportsRelAR = false;
    try {
      const a = document.createElement('a');
      supportsRelAR = Boolean(a.relList?.supports?.('ar'));
    } catch {
      supportsRelAR = false;
    }
    setDiag({ userAgent: ua, supportsRelAR });
  }, []);

  return (
    <main className="min-h-dvh bg-[#041418] px-4 py-8 text-[#F7F3E9]">
      <div className="mx-auto max-w-md space-y-5 rounded-3xl border border-[#D6AD43]/30 bg-[#061812] p-6 shadow-2xl">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6AD43]">
            Isolated AR Quick Look Test
          </p>
          <h1 className="font-editorial text-xl font-semibold text-[#F7F3E9]">
            Hosted HTTPS USDZ Test
          </h1>
          <p className="text-xs text-[#9EB5AC]">
            Tap the card below in iOS Chrome and iOS Safari to compare whether
            Apple AR Quick Look launches from a public HTTPS USDZ link.
          </p>
        </div>

        {/* Genuine user-tapped <a rel="ar"> with nested <img> and NO download attribute */}
        <a
          rel="ar"
          href={HOSTED_USDZ_URL}
          className="flex flex-col items-center gap-3 rounded-2xl border border-[#D6AD43]/55 bg-[#0B291F] p-4 text-center transition-colors hover:border-[#D6AD43]"
        >
          <img
            src={AR_PREVIEW_IMAGE_PATH}
            alt="Christmas Tree AR Preview"
            className="h-36 w-36 rounded-xl object-contain"
          />
          <span className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#E6C35C] via-[#D6AD43] to-[#C2982E] px-4 py-2 text-sm font-semibold text-[#061812]">
            Tap to Launch Hosted USDZ in AR
          </span>
        </a>

        <div className="space-y-2 rounded-2xl border border-white/10 bg-[#04120F] p-3.5 text-[11px] text-[#B8CCC3]">
          <div>
            <span className="font-semibold text-[#F5D78E]">USDZ URL: </span>
            <span className="break-all font-mono text-[10px]">
              {HOSTED_USDZ_URL}
            </span>
          </div>
          <div>
            <span className="font-semibold text-[#F5D78E]">
              relList.supports(&apos;ar&apos;):{' '}
            </span>
            <span className="font-mono">
              {String(diag.supportsRelAR)}
            </span>
          </div>
          <div>
            <span className="font-semibold text-[#F5D78E]">User Agent: </span>
            <span className="break-all font-mono text-[10px]">
              {diag.userAgent || 'Detecting...'}
            </span>
          </div>
        </div>
      </div>
    </main>
  );
}
