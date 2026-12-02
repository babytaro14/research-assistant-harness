"use client";
import { Check, X } from "lucide-react";

const STEPS = ["Scope", "Plan", "Gather", "Write", "Verify", "Review"];

function Chip({ n, quote, source }: { n: number; quote: string; source: string }) {
  return (
    <span className="group relative inline-block align-baseline">
      <button className="mx-0.5 rounded px-1.5 py-px font-mono text-[12px] text-ink2 hairline bg-card transition-colors hover:bg-raised">
        note-{n}
      </button>
      <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 w-72 -translate-x-1/2 rounded-xl bg-card p-3 text-left text-[13px] leading-5 text-ink opacity-0 shadow-[0_8px_24px_rgba(0,0,0,0.08)] hairline transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
        <span className="mark">“{quote}”</span>
        <span className="mt-2 block text-[12px] text-ink3">{source}</span>
      </span>
    </span>
  );
}

export function LandingVisual() {
  return (
    <div className="mx-auto w-full max-w-[1040px]">
      <ol className="mb-5 flex flex-wrap items-center justify-center gap-2" aria-label="How a Refero run proceeds">
        {STEPS.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <span className="lit rounded-lg px-3 py-1.5 text-[13px] font-medium" style={{ animationDelay: `${600 + i * 450}ms` }}>
              {s}
            </span>
            {i < STEPS.length - 1 && <span className="h-px w-5 bg-[var(--line)]" aria-hidden />}
          </li>
        ))}
      </ol>

      <div className="grid overflow-hidden rounded-2xl bg-card hairline md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="border-b border-[var(--line)] p-6 md:border-b-0 md:border-r">
          <p className="mb-3 text-[13px] text-ink3">Your question</p>
          <p className="font-display text-[22px] leading-snug text-ink">Does method X beat the baseline, and at what cost?</p>
          <div className="mt-8 space-y-2 text-[13px] text-ink2">
            <p className="text-ink3">Refero found</p>
            <p className="tnum">4 findings, each saved with its exact quote</p>
            <p className="tnum">3 sentences written from those quotes</p>
            <p className="tnum">1 sentence removed</p>
          </div>
        </div>

        <div className="p-6">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[13px] text-ink3">Report</p>
            <p className="text-[12px] text-ink3">Illustration with placeholder sources</p>
          </div>
          <div className="space-y-4 text-[15px] leading-7 text-ink">
            <p className="rise" style={{ animationDelay: "1200ms" }}>
              Method X improved accuracy in all three example settings
              <Chip n={1} quote="Method X improved accuracy over the baseline in all three example settings." source="Example Study A (placeholder)" />
              <span className="ml-1 inline-flex items-center gap-1 align-middle text-[12px] text-ok"><Check size={14} strokeWidth={1.5} />Verified</span>
            </p>
            <p className="rise" style={{ animationDelay: "2000ms" }}>
              The advantage narrowed as the dataset grew
              <Chip n={2} quote="The advantage of method X narrowed as the dataset grew." source="Example Study B (placeholder)" />
              <span className="ml-1 inline-flex items-center gap-1 align-middle text-[12px] text-ok"><Check size={14} strokeWidth={1.5} />Verified</span>
            </p>
            <p className="rise" style={{ animationDelay: "2800ms" }}>
              <span className="struck text-ink3" style={{ animationDelay: "3600ms" }}>Method X is cheaper to run at any scale.</span>
              <span className="ml-2 inline-flex items-center gap-1 align-middle text-[12px] text-bad"><X size={14} strokeWidth={1.5} />Removed, no supporting quote</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
