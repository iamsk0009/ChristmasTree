import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Ruler, Smartphone, Sparkles } from 'lucide-react';
import ChristmasScene from '../../../components/canvas/ChristmasScene';

export default function DesktopPreview({
  sharedTree = null,
  serializedConfig,
  cameraAction,
  arShareUrl,
  heightMeters,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!arShareUrl) return;
    try {
      await navigator.clipboard.writeText(arShareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback handled by readonly input selection
    }
  };

  return (
    <div className="grid h-full grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Live 3D R3F Preview */}
      <div className="relative min-h-[360px] overflow-hidden rounded-3xl border border-[#D6AD43]/30 bg-[#041418] shadow-[0_24px_64px_rgba(0,0,0,0.55)] lg:col-span-8 lg:min-h-[540px]">
        <ChristmasScene
          cameraAction={cameraAction}
          sharedTree={sharedTree}
          readOnly
        />

        {/* Real-world scale badge */}
        <div className="pointer-events-none absolute bottom-4 left-4 z-20 flex items-center gap-2 rounded-full border border-[#D6AD43]/35 bg-[#041512]/85 px-3.5 py-1.5 text-[11px] font-medium text-[#FAF7F0] shadow-lg backdrop-blur-md">
          <Ruler className="h-3.5 w-3.5 text-[#D6AD43]" />
          <span>
            Target AR Height:{' '}
            <strong className="text-[#F5D78E]">
              {heightMeters.toFixed(2)} m
            </strong>{' '}
            ({(heightMeters * 3.28084).toFixed(1)} ft)
          </span>
        </div>
      </div>

      {/* Right: Mobile QR Handoff Card */}
      <div className="flex flex-col justify-between rounded-3xl border border-[#D6AD43]/30 bg-gradient-to-b from-[#08241C]/92 to-[#041512]/95 p-6 text-[#FAF7F0] shadow-[0_20px_50px_rgba(0,0,0,0.5)] backdrop-blur-xl lg:col-span-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/35 bg-[#D6AD43]/12 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F5D78E]">
            <Smartphone className="h-3.5 w-3.5 text-[#D6AD43]" />
            Continue on Phone
          </div>

          <h2 className="mt-3 font-editorial text-2xl font-semibold tracking-wide text-[#FAF7F0]">
            Scan to View in Your Room
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#9EB5AC]">
            Point your iPhone, iPad, or Android camera at this QR code to open{' '}
            <strong className="text-[#FAF7F0]">
              {serializedConfig?.groupName || 'your Christmas tree'}
            </strong>{' '}
            in AR.
          </p>

          {/* QR Code */}
          <div className="my-5 flex flex-col items-center rounded-2xl border border-[#D6AD43]/30 bg-[#FAF7F0] p-4 shadow-inner">
            <QRCodeSVG
              value={arShareUrl}
              size={164}
              level="M"
              bgColor="#FAF7F0"
              fgColor="#041815"
            />
          </div>

          <ol className="space-y-1.5 text-[11.5px] text-[#B7CBC3]">
            <li className="flex items-start gap-2">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D6AD43]" />
              <span>Open your phone camera and scan the QR code above.</span>
            </li>
            <li className="flex items-start gap-2">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D6AD43]" />
              <span>
                Tap <strong>View in AR</strong> to place the{' '}
                {heightMeters.toFixed(2)}m tree on your floor.
              </span>
            </li>
          </ol>
        </div>

        {/* Copyable AR Link */}
        <div className="mt-5 border-t border-[#FAF7F0]/10 pt-4">
          <label
            htmlFor="desktop-ar-url"
            className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#D6AD43]"
          >
            Direct AR Link
          </label>
          <div className="flex items-center gap-2">
            <input
              id="desktop-ar-url"
              type="text"
              readOnly
              value={arShareUrl}
              onFocus={(e) => e.target.select()}
              className="min-w-0 flex-1 rounded-xl border border-[#D6AD43]/25 bg-[#031214] px-3 py-2 font-mono text-[10.5px] text-[#FAF7F0]/85 outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#D6AD43] px-3 py-2 text-[11px] font-semibold text-[#061812] transition-all hover:brightness-105"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
