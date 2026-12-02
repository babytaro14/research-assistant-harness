"use client";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import type { Approval } from "@/lib/run";

export function ApprovalCard({ a, step, onDecide }: {
  a: Approval; step: string;
  onDecide: (b: { decision: string; items?: string[]; feedback?: string }) => void;
}) {
  const [items, setItems] = useState(a.items);
  const [fb, setFb] = useState("");
  const [askFb, setAskFb] = useState(false);
  const edited = JSON.stringify(items) !== JSON.stringify(a.items);
  const clean = items.map((s) => s.trim()).filter(Boolean);

  return (
    <section className="rise overflow-hidden rounded-lg bg-card hairline" aria-label="Approval needed">
      <header className="flex items-center justify-between border-b border-[var(--line)] bg-app px-5 py-3 text-[14px] text-ink2">
        <span>{step}</span>
        <button onClick={() => onDecide({ decision: "stop" })} className="text-ink3 hover:text-ink">Stop run</button>
      </header>
      <div className="px-5 py-4">
        <p className="text-[16px] font-medium">{a.title}</p>
        {a.summary && <p className="mt-1 text-[14px] text-ink2">{a.summary}</p>}
        <p className="mb-3 mt-1 text-[14px] text-ink3">Edit anything before Refero continues. Nothing is searched until you approve.</p>
        <ol className="space-y-2">
          {items.map((it, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="mt-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-raised text-[13px] text-ink2 tnum">{i + 1}</span>
              <textarea
                value={it} rows={Math.max(1, Math.ceil(it.length / 70))}
                onChange={(e) => setItems(items.map((x, j) => (j === i ? e.target.value : x)))}
                className="min-h-10 flex-1 resize-none rounded-lg bg-app px-3 py-2 text-[15px] leading-5 hairline"
                aria-label={`Item ${i + 1}`}
              />
              <button onClick={() => setItems(items.filter((_, j) => j !== i))} aria-label={`Remove item ${i + 1}`} className="mt-2 rounded-md p-1.5 text-ink3 hover:bg-raised">
                <X size={16} strokeWidth={1.5} />
              </button>
            </li>
          ))}
        </ol>
        <button onClick={() => setItems([...items, ""])} className="mt-2 inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-[14px] text-ink2 hover:bg-raised">
          <Plus size={16} strokeWidth={1.5} />Add item
        </button>
        {askFb && (
          <input value={fb} onChange={(e) => setFb(e.target.value)} autoFocus placeholder="What should change"
            className="mt-3 h-10 w-full rounded-lg bg-app px-3 text-[15px] hairline"
            onKeyDown={(e) => e.key === "Enter" && fb.trim() && onDecide({ decision: "regenerate", feedback: fb.trim() })} />
        )}
      </div>
      <footer className="flex items-center justify-between gap-2 border-t border-[var(--line)] px-5 py-3">
        {a.can_regenerate ? (
          askFb ? (
            <button disabled={!fb.trim()} onClick={() => onDecide({ decision: "regenerate", feedback: fb.trim() })}
              className="h-9 rounded-lg px-3 text-[15px] text-ink2 hover:bg-raised disabled:opacity-40">Send feedback</button>
          ) : (
            <button onClick={() => setAskFb(true)} className="h-9 rounded-lg px-3 text-[15px] text-ink2 hover:bg-raised">Regenerate with feedback</button>
          )
        ) : <span />}
        <button autoFocus disabled={!clean.length}
          onClick={() => onDecide(edited ? { decision: "edit", items: clean } : { decision: "approve" })}
          className="h-9 rounded-full bg-mark px-5 text-[15px] font-semibold text-[var(--on-mark)] disabled:opacity-40">
          {edited ? "Approve edits" : "Approve"}
        </button>
      </footer>
    </section>
  );
}
