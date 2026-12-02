"use client";
import React, { useMemo, useState } from "react";
import { Check, X, ArrowUpRight, ChevronDown } from "lucide-react";
import { motion } from "motion/react";
import SpotlightCard from "@/components/SpotlightCard";
import StarBorder from "@/components/StarBorder";
import type { Note, RunData, Verdict } from "@/lib/run";

const VERDICT: Record<string, { label: string; fg: string; bg: string }> = {
  supported: { label: "Verified", fg: "var(--ok)", bg: "var(--ok-soft)" },
  partial: { label: "Partly supported", fg: "var(--warn)", bg: "var(--warn-soft)" },
  unsupported: { label: "Unsupported", fg: "var(--bad)", bg: "var(--bad-soft)" },
  unverified: { label: "Unverified", fg: "var(--ink-3)", bg: "var(--raised)" },
};
const RANK = ["unsupported", "unverified", "partial", "supported"];

export function VerdictBadge({ v, delay = 0 }: { v: string; delay?: number }) {
  const s = VERDICT[v] ?? VERDICT.unverified;
  const Icon = v === "supported" ? Check : v === "unsupported" ? X : null;
  return (
    <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 420, damping: 22, delay }}
      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-medium" style={{ color: s.fg, background: s.bg }}>
      {Icon && <Icon size={12} strokeWidth={1.75} />}
      {s.label}
    </motion.span>
  );
}

function CiteChip({ note, verdict }: { note?: Note; verdict?: string }) {
  if (!note) return <span className="font-mono text-[12px] text-ink3">[missing]</span>;
  return (
    <span className="group relative inline-block align-baseline">
      <button className="ml-1 rounded px-1.5 py-px font-mono text-[12px] text-ink2 hairline bg-card hover:bg-raised">{note.id}</button>
      <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 w-80 -translate-x-1/2 rounded-xl bg-card p-3 text-left text-[13px] leading-5 opacity-0 shadow-[0_8px_24px_rgba(0,0,0,0.08)] hairline transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
        <span className="mark">“{note.quote}”</span>
        <span className="mt-2 flex items-center justify-between gap-2 text-[12px] text-ink3">
          <span className="truncate">{note.source_title}</span>
          {verdict && <VerdictBadge v={verdict} />}
        </span>
      </span>
    </span>
  );
}

function inline(text: string, notes: Record<string, Note>, worst: Record<string, string>, key: string) {
  const out: React.ReactNode[] = [];
  const re = /\[(note-\d+)\]|⚠️ _\((partially supported|unverified)\)_|\*\*([^*]+)\*\*/g;
  let last = 0, m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<CiteChip key={`${key}${i++}`} note={notes[m[1]]} verdict={worst[m[1]]} />);
    else if (m[2]) out.push(<span key={`${key}${i++}`} className="ml-1"><VerdictBadge v={m[2] === "unverified" ? "unverified" : "partial"} /></span>);
    else out.push(<strong key={`${key}${i++}`} className="font-medium">{m[3]}</strong>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Report({ data, notes, markdown }: { data: RunData; notes: Note[]; markdown: string | null }) {
  const byId = useMemo(() => Object.fromEntries(notes.map((n) => [n.id, n])), [notes]);
  const worst = useMemo(() => {
    const w: Record<string, string> = {};
    for (const v of data.verdicts ?? []) for (const id of v.cited)
      if (!w[id] || RANK.indexOf(v.verdict) < RANK.indexOf(w[id])) w[id] = v.verdict;
    return w;
  }, [data.verdicts]);
  const text = data.final ?? markdown ?? data.draft;
  if (!text) return <Empty>The report appears here once Refero has written and checked it</Empty>;
  const lines = text.split("\n").filter((l) => l.trim() && !l.startsWith("## Run notes") );
  return (
    <article className="mx-auto max-w-[680px] space-y-4 pb-16 text-[15px] leading-7">
      {lines.map((l, i) => {
        if (l.startsWith("# ")) return <h1 key={i} className="font-display text-[32px] font-normal leading-tight">{l.slice(2)}</h1>;
        if (l.startsWith("## ")) return <h2 key={i} className="pt-4 text-[18px] font-medium">{l.slice(3)}</h2>;
        if (l.startsWith("### ")) return <h3 key={i} className="pt-2 text-[15px] font-medium">{l.slice(4)}</h3>;
        if (l.startsWith("> ")) return <p key={i} className="rounded-lg bg-raised px-3 py-2 text-[13px] leading-5 text-ink2">{inline(l.slice(2), byId, worst, `q${i}`)}</p>;
        if (/^\s*[-*] /.test(l)) return <p key={i} className="pl-4 -indent-4">• {inline(l.replace(/^\s*[-*] /, ""), byId, worst, `b${i}`)}</p>;
        return <p key={i}>{inline(l, byId, worst, `p${i}`)}</p>;
      })}
    </article>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="flex h-full min-h-[240px] items-center justify-center px-8 text-center text-[14px] text-ink3">{children}</div>;
}

export function Evidence({ notes, data }: { notes: Note[]; data: RunData }) {
  const [sort, setSort] = useState<"order" | "confidence" | "source">("order");
  const rank = (c: string) => ({ high: 0, medium: 1, low: 2 } as Record<string, number>)[c] ?? 3;
  const rows = [...notes].sort((a, b) => sort === "confidence" ? rank(a.confidence) - rank(b.confidence)
    : sort === "source" ? a.source_title.localeCompare(b.source_title) : 0);
  if (!notes.length) return <Empty>Findings appear here as Refero saves them</Empty>;
  const stance = (id: string) => data.meter?.stances?.[id]?.stance;
  return (
    <div>
      <div className="mb-3 flex items-center gap-3 text-[13px] text-ink2">
        <span className="tnum">{notes.length} findings</span>
        {data.meter && <span>Overall: {data.meter.overall}</span>}
        <label className="ml-auto flex items-center gap-2">Sort
          <select value={sort} onChange={(e) => setSort(e.target.value as any)} className="rounded-md bg-card px-2 py-1 hairline">
            <option value="order">Saved order</option><option value="confidence">Confidence</option><option value="source">Source</option>
          </select>
        </label>
      </div>
      <SpotlightCard theme="dark" className="overflow-x-auto rounded-xl! p-0! hairline">
        <table className="w-full min-w-[720px] border-collapse text-left text-[13px] leading-5">
          <thead className="text-ink3">
            <tr className="border-b border-[var(--line)]">
              {["Finding", "Exact quote", "Source", "Confidence", "Stance"].map((h) => <th key={h} className="px-3 py-2.5 font-medium">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((n) => (
              <tr key={n.id} className="border-b border-[var(--line)] align-top last:border-0">
                <td className="max-w-[220px] px-3 py-3"><span className="mb-1 block font-mono text-[12px] text-ink3">{n.id}</span>{n.claim}</td>
                <td className="max-w-[280px] px-3 py-3 text-ink2"><span className="mark">“{n.quote}”</span></td>
                <td className="px-3 py-3"><a href={n.source_url} target="_blank" rel="noreferrer" className="inline-flex items-start gap-1 hover:underline">{n.source_title}<ArrowUpRight size={14} strokeWidth={1.5} className="mt-0.5 shrink-0" /></a></td>
                <td className="px-3 py-3 capitalize">{n.confidence}</td>
                <td className="px-3 py-3 capitalize text-ink2">{stance(n.id) ?? "Pending"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </SpotlightCard>
    </div>
  );
}

export function Checks({ data, notes }: { data: RunData; notes: Note[] }) {
  const byId = Object.fromEntries(notes.map((n) => [n.id, n]));
  const vs = data.verdicts;
  if (!vs) return <Empty>Each sentence is checked against its quote after the report is written</Empty>;
  const order = ["unsupported", "unverified", "partial", "supported"];
  const sorted = [...vs].sort((a, b) => order.indexOf(a.verdict) - order.indexOf(b.verdict));
  const t = data.trust;
  return (
    <div className="mx-auto max-w-[720px] space-y-3 pb-16">
      {t && (
        <div className="mb-4 flex flex-wrap items-baseline gap-x-6 gap-y-1 rounded-xl bg-card px-4 py-3 hairline">
          <p className="font-display text-[26px] tnum">{t.supported}/{t.total}</p>
          <p className="text-[13px] text-ink2">cited sentences fully verified. {t.partial} partly supported, {t.unsupported} removed, {t.unverified} unverified.</p>
        </div>
      )}
      {sorted.map((v: Verdict, i) => (
        <SpotlightCard key={i} theme="dark" className="rounded-xl! p-4! hairline">
          <div className="mb-2 flex items-center justify-between gap-3">
            <VerdictBadge v={v.verdict} delay={Math.min(i, 8) * 0.06} />
            <span className="flex gap-1">{v.cited.map((id) => <span key={id} className="font-mono text-[12px] text-ink3">{id}</span>)}</span>
          </div>
          <p className={`text-[15px] leading-6 ${v.verdict === "unsupported" ? "text-ink3 line-through" : ""}`}>{v.sentence}</p>
          <p className="mt-2 text-[13px] leading-5 text-ink2">{v.reason}</p>
          {v.cited.map((id) => byId[id] && (
            <p key={id} className="mt-2 text-[13px] leading-5 text-ink3"><span className="mark">“{byId[id].quote}”</span></p>
          ))}
        </SpotlightCard>
      ))}
    </div>
  );
}

export function Review({ data }: { data: RunData }) {
  const { directions, critiques, totals, recommendation: rec } = data;
  const [open, setOpen] = useState<string | null>(null);
  if (!directions?.length) return <Empty>Reviewer scores and the recommendation appear after the checks</Empty>;
  const max = Math.max(1, ...Object.values(totals ?? {}).map(Number));
  return (
    <div className="mx-auto max-w-[720px] space-y-6 pb-16">
      {rec?.status === "ok" && rec.direction && (
        <StarBorder as="div" theme="dark" color="#5eead4" className="block! w-full p-5! text-left!">
          <p className="text-[13px] text-ink3">Recommended next step</p>
          <h3 className="mt-1 font-display text-[24px] leading-tight"><span className="mark">{rec.direction.title}</span></h3>
          <p className="mt-1 text-[13px] text-ink2 tnum">Reviewer score {rec.total}/{rec.max_total}</p>
          {([["Why", rec.reasons], ["Objections addressed", rec.objections_overcome], ["What to do", rec.next_steps], ["Caveats", rec.caveats]] as const).map(([h, items]) =>
            items?.length ? (
              <div key={h} className="mt-4"><p className="mb-1 text-[13px] font-medium">{h}</p>
                <ul className="space-y-1 text-[14px] leading-6 text-ink2">{items.map((x, i) => <li key={i} className="pl-4 -indent-4">• {x}</li>)}</ul></div>
            ) : null)}
        </StarBorder>
      )}
      {rec && rec.status !== "ok" && <p className="rounded-xl bg-raised px-4 py-3 text-[14px] text-ink2">{rec.message ?? "No recommendation was made."}</p>}
      <section>
        <p className="mb-2 text-[13px] text-ink3">Options and reviewer scores</p>
        <div className="space-y-2">
          {directions.map((d) => {
            const total = Number((totals ?? {})[String(d.id)] ?? 0);
            const win = rec?.direction?.id === d.id;
            return (
              <SpotlightCard key={d.id} theme="dark" className="rounded-xl! p-4! hairline">
                <div className="flex items-start justify-between gap-4">
                  <div><p className="text-[15px] font-medium">{d.title}</p><p className="text-[13px] leading-5 text-ink2">{d.rationale}</p></div>
                  <p className="tnum text-[15px] font-medium">{total}</p>
                </div>
                <div className="mt-3 h-1.5 rounded-full bg-raised"><div className="h-full rounded-full" style={{ width: `${(total / max) * 100}%`, background: win ? "var(--mark)" : "var(--ink-3)" }} /></div>
              </SpotlightCard>
            );
          })}
        </div>
      </section>
      <section>
        <p className="mb-2 text-[13px] text-ink3">Reviewer notes</p>
        {critiques?.map((c) => (
          <SpotlightCard key={c.persona} theme="dark" className="mb-2 rounded-xl! p-0! hairline">
            <button onClick={() => setOpen(open === c.persona ? null : c.persona)} className="flex w-full items-center justify-between px-4 py-3 text-left text-[14px] font-medium">
              {c.persona}<ChevronDown size={16} strokeWidth={1.5} className={open === c.persona ? "rotate-180" : ""} />
            </button>
            {open === c.persona && (
              <div className="space-y-3 border-t border-[var(--line)] px-4 py-3 text-[13px] leading-5">
                {c.reviews.map((r) => (
                  <div key={r.direction}><p className="font-medium">{directions.find((d) => d.id === r.direction)?.title} <span className="tnum text-ink3">({r.score}/5)</span></p>
                    <p className="text-ink2">Objection: {r.objection}</p><p className="text-ink2">Strength: {r.strength}</p></div>
                ))}
              </div>
            )}
          </SpotlightCard>
        ))}
      </section>
    </div>
  );
}
