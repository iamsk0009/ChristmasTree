import { Share2 } from 'lucide-react';

export default function PreviewSharePanel() {
  return (
    <div className="flex flex-col items-center justify-center p-8 text-center min-h-[200px]">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#C9A227]/20 bg-[#C9A227]/8">
        <Share2 className="h-6 w-6 text-[#C9A227]/60" />
      </div>

      <h3 className="text-[13px] font-semibold tracking-[0.06em] text-[#FAF7F0]/80">
        Preview & Share
      </h3>
      <p className="mt-2 text-[10px] leading-relaxed text-[#FAF7F0]/30">
        Preview your finished tree, save a snapshot
        <br />and share it with friends.
      </p>

      <div className="mt-5 rounded-xl border border-[#C9A227]/10 bg-[#C9A227]/5 px-4 py-2">
        <span className="text-[9px] font-semibold tracking-[0.14em] uppercase text-[#C9A227]/50">
          Phase 02
        </span>
      </div>
    </div>
  );
}
