"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, ChevronDown, Network, Plus, TriangleAlert } from "lucide-react";
import { motion } from "motion/react";
import CountUp from "@/components/CountUp";
import { fetchRecents, STAGES, STAGE_LABEL, useRun, type RecentRun } from "@/lib/run";
import { ApprovalCard } from "@/components/approval-card";
import { Checks, Evidence, Report, Review } from "@/components/results";

const STARTERS = [
  "What does the evidence say about retrieval-augmented generation reducing hallucinations?",
  "Compare machine learning methods for credit card fraud detection",
  "Do spaced repetition apps improve long-term retention?",
];
const TABS = ["Report", "Evidence", "Checks", "Review"] as const;

export default function AppPage() {
  const { state: s, start, attach, decide, reset } = useRun();
  const [q, setQ] = useState("");
  const [mode, setMode] = useState(false);
  const [recents, setRecents] = useState<RecentRun[]>([]);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Evidence");
  const [calm, setCalm] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "end" }); }, [s.approval, s.activity, s.done, s.error, s.notes.length, calm]);
  useEffect(() => { setCalm(window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);

  useEffect(() => { fetchRecents().then(setRecents); }, [s.id, s.done]);
  useEffect(() => { if (s.data.final) setTab("Report"); }, [s.data.final]);

  const submit = (text: string) => { const t = text.trim(); if (!t) return; setQ(""); setTab("Evidence"); start(t); };
  const panelOpen = s.notes.length > 0 || !!s.data.final;
  const running = s.started && !s.done && !s.error;
  const stageIdx = s.stage ? STAGES.indexOf(s.stage) : -1;
  const step = s.approval?.stage === "plan" ? "Step 2 of 2" : "Step 1 of 2";

  const composer = (
    <form onSubmit={(e) => { e.preventDefault(); submit(q); }} className="w-full overflow-hidden rounded-xl bg-card hairline">
      <div className="relative border-b border-[var(--line)] px-3 py-2">
        <button type="button" onClick={() => setMode(!mode)} className="inline-flex h-8 items-center gap-2 rounded-lg px-2 text-[14px] font-medium text-ink2 hover:bg-raised">
          Papers<ChevronDown size={14} strokeWidth={1.5} />
        </button>
        {mode && (
          <div className="absolute left-3 top-11 z-10 w-56 rounded-xl bg-card p-1 shadow-[0_8px_24px_rgba(0,0,0,0.08)] hairline">
            <button type="button" onClick={() => setMode(false)} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[15px] hover:bg-raised">Papers<span className="text-[13px] text-ink3">Active</span></button>
            <div className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-[15px] text-ink3">Products<span className="text-[13px]">Coming soon</span></div>
          </div>
        )}
      </div>
      <textarea value={q} onChange={(e) => setQ(e.target.value)} rows={s.started ? 2 : 4}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(q); } }}
        placeholder={s.started ? "Ask a new question" : "Ask a research question"} aria-label="Research question"
        className="block w-full resize-none bg-transparent px-4 py-3 text-[16px] leading-6 outline-none placeholder:text-ink3" />
      <div className="flex justify-end px-3 pb-3">
        <button type="submit" disabled={!q.trim() || running} aria-label="Send" className="flex h-9 w-9 items-center justify-center rounded-full bg-mark text-[var(--on-mark)] disabled:opacity-30">
          <ArrowUp size={18} strokeWidth={1.5} />
        </button>
      </div>
    </form>
  );

  return (
    <div className="relative flex h-screen">
      <aside className="relative z-10 hidden w-[260px] shrink-0 flex-col border-r border-[var(--line)] bg-bg p-3 md:flex">
        <Link href="/" className="mb-4 px-3 pt-1 text-[18px] font-semibold tracking-tight">refero</Link>
        <button onClick={reset} className="flex h-9 items-center gap-2 rounded-lg bg-raised px-3 text-[15px] font-medium">
          <Plus size={16} strokeWidth={1.5} />New
        </button>
        <p className="label mb-2 mt-6 px-3">Recents</p>
        <nav className="flex-1 space-y-0.5 overflow-y-auto" aria-label="Recent runs">
          {recents.length === 0 && <p className="px-3 text-[14px] text-ink3">No runs yet</p>}
          {recents.map((r) => (
            <button key={r.run_id} onClick={() => attach(r.run_id)} title={r.question}
              className={`block h-9 w-full truncate rounded-lg px-3 text-left text-[15px] hover:bg-raised ${s.id === r.run_id ? "bg-raised" : ""}`}>
              {r.question}
            </button>
          ))}
        </nav>
      </aside>

      <main className="relative z-10 flex min-w-0 flex-1">
        <section className={`flex min-w-0 flex-col ${panelOpen ? "w-full md:w-[42%]" : "w-full"}`}>
          {!s.started ? (
            <div className="mx-auto flex w-full max-w-[720px] flex-1 flex-col justify-center px-6 pb-24">
              <h1 className="mb-6 font-display text-[40px] leading-[1.05]">What do you want to research</h1>
              {composer}
              <div className="mt-4 space-y-1">
                {STARTERS.map((t) => (
                  <button key={t} onClick={() => submit(t)} className="block w-full rounded-lg px-3 py-2 text-left text-[15px] text-ink2 hover:bg-raised">{t}</button>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto">
                <div className="mx-auto w-full max-w-[720px] space-y-5 px-6 py-6">
                  {s.mock && (
                    <p className="flex items-center gap-2 rounded-lg bg-[var(--warn-soft)] px-3 py-2 text-[14px] text-[var(--warn)]">
                      <TriangleAlert size={16} strokeWidth={1.5} />Sample run with placeholder sources, not real research
                    </p>
                  )}
                  <p className="ml-auto w-fit max-w-[85%] rounded-2xl bg-raised px-4 py-2.5 text-[16px] leading-6">{s.question}</p>

                  <ol className="flex flex-wrap gap-1.5" aria-label="Progress">
                    {STAGES.map((st, i) => {
                      const done = s.done || i < stageIdx; const now = i === stageIdx && !s.done;
                      return (
                        <motion.li key={`${st}-${done}`} initial={false}
                          animate={done && !calm ? { boxShadow: ["0 0 0 0 rgba(94,234,212,0)", "0 0 18px 3px rgba(94,234,212,0.55)", "0 0 0 0 rgba(94,234,212,0)"] } : {}}
                          transition={{ duration: 0.9, ease: "easeOut" }}
                          className={`label rounded-full px-2.5 py-1 ${now ? "bg-mark font-medium !text-[var(--on-mark)]" : done ? "bg-[var(--ok-soft)] !text-ok" : "hairline"}`}>
                          {STAGE_LABEL[st]}
                        </motion.li>
                      );
                    })}
                  </ol>

                  {s.notes.length > 0 && (
                    <dl className="grid grid-cols-3 gap-2" aria-label="Run totals">
                      {[
                        { k: "Findings saved", v: s.notes.length, suf: "" },
                        ...(s.data.quotes_rejected !== undefined ? [{ k: "Quotes rejected", v: s.data.quotes_rejected, suf: "" }] : []),
                        ...(s.data.trust && s.data.trust.total ? [{ k: "Trust score", v: Math.round((s.data.trust.supported / s.data.trust.total) * 100), suf: "%" }] : []),
                      ].map((c) => (
                        <div key={c.k} className="rounded-lg bg-card px-3 py-3 hairline">
                          <dd className="font-mono text-[26px] leading-none text-ink tnum"><CountUp to={c.v} duration={1.2} trigger="load" suffix={c.suf} /></dd>
                          <dt className="label mt-2">{c.k}</dt>
                        </div>
                      ))}
                    </dl>
                  )}

                  {s.approval && <ApprovalCard key={s.approval.stage + s.approval.items.join("|")} a={s.approval} step={step} onDecide={decide} />}

                  {running && s.activity && !s.approval && (
                    <p key={s.activity} className="rise text-[15px] text-ink2 opacity-80" role="status">{s.activity}</p>
                  )}
                  {s.error && <p className="rounded-xl bg-[var(--bad-soft)] px-4 py-3 text-[15px] text-bad" role="alert">{s.error}</p>}
                  {s.done && s.data.abstain && (
                    <p className="rounded-xl bg-raised px-4 py-3 text-[15px] text-ink2">Refero stopped because the evidence was too thin: {s.data.abstain.reason}</p>
                  )}
                  {s.done && !s.data.abstain && (
                    <div className="space-y-3">
                      <p className="text-[15px] text-ink2">Done{s.data.trust ? `: ${s.data.trust.trust}` : ""}. The Checks tab shows every sentence next to its quote.</p>
                      {s.id && (
                        <Link href={`/constellation?run=${s.id}`} className="pill inline-flex h-10 items-center gap-2 px-5 text-[15px] transition-transform hover:scale-[0.98]">
                          <Network size={18} strokeWidth={1.5} />Open Constellation
                        </Link>
                      )}
                    </div>
                  )}
                  <div ref={endRef} />
                </div>
              </div>
              <div className="mx-auto w-full max-w-[720px] px-6 pb-5">{composer}</div>
            </>
          )}
        </section>

        {panelOpen && (
          <section className="hidden min-w-0 flex-1 flex-col border-l border-[var(--line)] bg-bg md:flex" aria-label="Results">
            <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--line)] px-4 pt-3" role="tablist">
              {TABS.map((t) => {
                const count = t === "Evidence" ? s.notes.length : t === "Checks" ? s.data.verdicts?.length : undefined;
                return (
                  <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                    className={`-mb-px h-10 shrink-0 border-b-2 px-3 text-[15px] ${tab === t ? "border-ink font-medium" : "border-transparent text-ink3 hover:text-ink"}`}>
                    {t}{count ? <span className="ml-1.5 text-[13px] text-ink3 tnum">{count}</span> : null}
                  </button>
                );
              })}
              {s.id && <Link href={`/constellation?run=${s.id}`} className="ml-auto mb-1 inline-flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-[14px] font-medium hairline hover:bg-raised"><Network size={16} strokeWidth={1.5} />Constellation</Link>}
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-6" role="tabpanel">
              {tab === "Report" && <Report data={s.data} notes={s.notes} markdown={s.report} />}
              {tab === "Evidence" && <Evidence notes={s.notes} data={s.data} />}
              {tab === "Checks" && <Checks data={s.data} notes={s.notes} />}
              {tab === "Review" && <Review data={s.data} />}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
