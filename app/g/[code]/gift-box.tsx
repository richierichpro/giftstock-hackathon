import { Sparkle } from "lucide-react";

import { stagger } from "@/app/_components/ui";

const SPARKLES = [
  { top: 6, left: -18, size: 18 },
  { top: 64, left: 232, size: 14 },
  { top: 150, left: -30, size: 12 },
  { top: -14, left: 196, size: 20 },
  { top: 182, left: 226, size: 16 },
];

/**
 * The marigold gift box from the Claim design. It wiggles now and then, with sparkles around it.
 * While "Open my gift" is working, the lid flies off and the asset badge rises out (see
 * .gs-claim in globals.css). With "reduce motion" on, it's the still box from the design.
 */
export function GiftBox({ ticker }: { ticker: string }) {
  return (
    <div aria-hidden="true" className="gs-pop relative h-[210px] w-[220px]">
      {SPARKLES.map((s, i) => (
        <Sparkle
          key={i}
          size={s.size}
          fill="currentColor"
          strokeWidth={0}
          className="gs-twinkle absolute text-marigold"
          style={{ top: s.top, left: s.left, ...stagger(i) }}
        />
      ))}
      <div className="gs-wiggle absolute inset-0">
        {/* Hidden inside the box until the lid comes off; the box body is drawn over it. */}
        <div className="gs-reveal absolute top-[92px] left-[82px] h-14 w-14 items-center justify-center rounded-full bg-white text-[13px] font-semibold tracking-[0.02em] text-ink">
          {ticker}
        </div>
        <div className="absolute top-[92px] left-[14px] h-[118px] w-[192px] rounded-[14px] bg-marigold" />
        <div className="absolute top-[92px] left-[96px] h-[118px] w-[28px] bg-white" />
        <div className="gs-lid absolute top-0 left-0 h-24 w-[220px]">
          <div className="absolute top-[54px] left-0 h-10 w-[220px] rounded-xl bg-marigold-dark" />
          <div className="absolute top-[54px] left-[96px] h-10 w-[28px] bg-white" />
          <div className="absolute top-[14px] left-[60px] h-9 w-12 -rotate-[18deg] rounded-[24px_24px_6px_24px] border-8 border-white" />
          <div className="absolute top-[14px] left-[112px] h-9 w-12 rotate-[18deg] rounded-[24px_24px_24px_6px] border-8 border-white" />
          <div className="absolute top-9 left-[98px] h-[22px] w-6 rounded-md bg-white" />
        </div>
      </div>
    </div>
  );
}
