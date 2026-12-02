"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export type Note = { id: string; claim: string; quote: string; source_url: string; source_title: string; confidence: string };
export type Verdict = { sentence: string; cited: string[]; verdict: "supported" | "partial" | "unsupported" | "unverified"; reason: string };
export type Approval = { stage: string; title: string; items: string[]; summary: string; can_regenerate: boolean };
export type Direction = { id: number; title: string; rationale: string };
export type Review = { direction: number; score: number; objection: string; strength: string };
export type Critique = { persona: string; reviews: Review[] };
export type Rec = {
  status: string; message?: string; direction?: Direction; total?: number; max_total?: number;
  reasons?: string[]; objections_overcome?: string[]; next_steps?: string[]; caveats?: string[];
};
export type RunData = {
  subquestions?: string[]; queries?: string[]; draft?: string; final?: string; verdicts?: Verdict[];
  trust?: { total: number; supported: number; partial: number; unsupported: number; unverified: number; trust: string };
  meter?: { counts: Record<string, number>; overall: string; stances?: Record<string, { stance: string }> };
  directions?: Direction[]; critiques?: Critique[]; totals?: Record<string, number>; recommendation?: Rec;
  abstain?: { reason: string } | null; quotes_rejected?: number;
};
export type RunState = {
  id: string | null; question: string; mock: boolean; stage: string | null; activity: string;
  notes: Note[]; approval: Approval | null; data: RunData; done: boolean; error: string | null;
  report: string | null; started: boolean;
};

const empty: RunState = { id: null, question: "", mock: false, stage: null, activity: "", notes: [], approval: null,
  data: {}, done: false, error: null, report: null, started: false };

const STAGE_COPY: Record<string, string> = {
  scope: "Breaking your question into sub-questions",
  plan: "Planning the searches",
  gather: "Reading papers and saving findings",
  synthesize: "Writing the report from saved quotes only",
  verify: "Checking every sentence against its quote",
  panel: "Asking three reviewers to weigh the options",
  recommend: "Choosing a next step",
};
export const STAGES = ["scope", "plan", "gather", "synthesize", "verify", "panel", "recommend"];
export const STAGE_LABEL: Record<string, string> = {
  scope: "Scope", plan: "Plan", gather: "Gather", synthesize: "Write", verify: "Verify", panel: "Review", recommend: "Recommend",
};

function reduce(s: RunState, ev: any): RunState {
  switch (ev.type) {
    case "start": return { ...s, question: ev.question, mock: !!ev.mock, started: true };
    case "stage":
      return ev.status === "start" ? { ...s, stage: ev.name, activity: STAGE_COPY[ev.name] ?? ev.name } : s;
    case "activity":
      return { ...s, activity: ev.kind === "search" ? `Searching for papers on “${ev.detail}”`
        : ev.kind === "regenerate" ? "Rewriting the proposal with your feedback" : s.activity };
    case "note": {
      if (s.notes.some((n) => n.id === ev.note.id)) return s;
      const notes = [...s.notes, ev.note];
      return { ...s, notes, activity: `Saved finding ${notes.length} from ${ev.note.source_title}` };
    }
    case "approval_request":
      return { ...s, approval: { stage: ev.stage, title: ev.title, items: ev.items, summary: ev.summary, can_regenerate: ev.can_regenerate },
        activity: "Waiting for your approval" };
    case "state": return { ...s, data: { ...s.data, ...ev.data }, approval: ev.stage === s.approval?.stage ? null : s.approval };
    case "done": return { ...s, done: true, report: ev.report ?? null, activity: "", stage: null, approval: null };
    case "error": return { ...s, error: ev.message, activity: "", approval: null };
    default: return s;
  }
}

export function useRun() {
  const [state, setState] = useState<RunState>(empty);
  const es = useRef<EventSource | null>(null);
  const seen = useRef(-1);

  const attach = useCallback((id: string) => {
    es.current?.close();
    seen.current = -1;
    setState({ ...empty, id });
    // Polling (not EventSource): works through tunnels and proxies that buffer or drop server-sent events.
    let stopped = false;
    es.current = { close: () => { stopped = true; } } as unknown as EventSource;
    const tick = async () => {
      if (stopped) return;
      try {
        const r = await fetch(`${API}/runs/${id}/poll?after=${seen.current}`);
        if (r.ok) {
          const { events, finished } = await r.json();
          for (const ev of events) {
            if (ev.i <= seen.current) continue;
            seen.current = ev.i;
            setState((s) => reduce(s, ev));
            if (ev.type === "done" || ev.type === "error") stopped = true;
          }
          if (finished) stopped = true;
        }
      } catch { /* retry on the next tick */ }
      if (!stopped) setTimeout(tick, 1000);
    };
    tick();
  }, []);

  const start = useCallback(async (question: string) => {
    setState({ ...empty, question, started: true, activity: "Starting" });
    try {
      const r = await fetch(`${API}/runs`, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, mode: "papers" }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || `Server returned ${r.status}`);
      const { run_id } = await r.json();
      rememberRun(run_id);
      attach(run_id);
      return run_id as string;
    } catch (e: any) {
      setState((s) => ({ ...s, error: e.message?.includes("fetch") ? "Can't reach the Refero server" : e.message, activity: "" }));
    }
  }, [attach]);

  const decide = useCallback(async (body: { decision: string; items?: string[]; feedback?: string }) => {
    if (!state.id) return;
    setState((s) => ({ ...s, approval: null, activity: body.decision === "regenerate" ? "Rewriting the proposal with your feedback" : "Continuing" }));
    await fetch(`${API}/runs/${state.id}/approval`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  }, [state.id]);

  const reset = useCallback(() => { es.current?.close(); setState(empty); }, []);
  useEffect(() => () => es.current?.close(), []);
  return { state, start, attach, decide, reset };
}

export type RecentRun = { run_id: string; question: string; t: number; mock: boolean };
const KEY = "refero.runs";
export function rememberRun(id: string) {
  try { const ids: string[] = JSON.parse(localStorage.getItem(KEY) || "[]"); localStorage.setItem(KEY, JSON.stringify([id, ...ids.filter((x) => x !== id)].slice(0, 50))); } catch { /* storage unavailable */ }
}
/** Only this browser's own runs are listed; the server list is filtered by ids kept locally. */
export async function fetchRecents(): Promise<RecentRun[]> {
  let mine: string[] = [];
  try { mine = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
  if (!mine.length) return [];
  try { const r = await fetch(`${API}/runs`); const all: RecentRun[] = r.ok ? await r.json() : []; return all.filter((x) => mine.includes(x.run_id)); } catch { return []; }
}
