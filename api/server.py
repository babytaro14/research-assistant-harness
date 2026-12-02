"""Refero API: runs the research harness and streams its progress to the web UI (SSE).

Run:  uvicorn api.server:app --port 8000
Env:  OPENROUTER_API_KEY (real runs) | REFERO_MOCK=1 (scripted demo run, no key, labelled as sample)
      REFERO_CORS (comma-separated origins, default *)

Nothing in harness/ is modified: the API hooks Run.checkpoint / Run.add_note /
search_papers / request_approval at import time so the pipeline code stays as-is.
"""
import json, os, threading, time, uuid
from pathlib import Path

import yaml
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from harness.state import Run
from harness.stages import pipeline
from harness import tools as tools_mod
from harness.report import build_report

RUNS_DIR = Path(os.getenv("REFERO_RUNS_DIR", "runs"))
MOCK = os.getenv("REFERO_MOCK") == "1"
RUN_STAGES = [s for s in pipeline.STAGES if s.__name__ != "skim"]
_local = threading.local()          # current Session for the running thread
SESSIONS: dict[str, "Session"] = {}


class Stopped(Exception):
    pass


class Session:
    def __init__(self, run_id, question, mode, mock=False):
        self.id, self.question, self.mode, self.mock = run_id, question, mode, mock
        self.dir = RUNS_DIR / run_id
        self.dir.mkdir(parents=True, exist_ok=True)
        self.events, self.cond = [], threading.Condition()
        self.decision, self.decided = None, threading.Event()
        self.finished = False

    def emit(self, type_, **data):
        with self.cond:
            ev = {"i": len(self.events), "type": type_, "t": time.time(), **data}
            self.events.append(ev)
            with (self.dir / "events.jsonl").open("a", encoding="utf-8") as f:
                f.write(json.dumps(ev) + "\n")
            if type_ in ("done", "error"):
                self.finished = True
            self.cond.notify_all()

    def wait_decision(self):
        self.decided.clear()
        while not self.decided.wait(timeout=1):
            pass
        d, self.decision = self.decision, None
        return d


# ---- hooks: pipeline code stays untouched ---------------------------------------------
_orig_checkpoint, _orig_add_note, _orig_search = Run.checkpoint, Run.add_note, tools_mod.search_papers


def _checkpoint(self, stage, **artifacts):
    _orig_checkpoint(self, stage, **artifacts)
    s = getattr(_local, "session", None)
    if s:
        s.emit("state", stage=stage, data=artifacts)
        s.emit("stage", name=stage, status="done")


def _add_note(self, *a, **kw):
    note = _orig_add_note(self, *a, **kw)
    s = getattr(_local, "session", None)
    if s:
        s.emit("note", note=note)
    return note


def _search(query, *a, **kw):
    s = getattr(_local, "session", None)
    if s:
        s.emit("activity", kind="search", detail=query)
    return _orig_search(query, *a, **kw)


def _approval(run, stage, title, items, summary="", regenerate=None):
    """Replaces harness.approval.request_approval: pauses the run until the browser answers."""
    s = _local.session
    log = run.data.setdefault("approvals", [])
    while True:
        s.emit("approval_request", stage=stage, title=title, items=items, summary=summary,
               can_regenerate=regenerate is not None)
        d = s.wait_decision()
        kind = d.get("decision")
        if kind == "approve":
            log.append({"stage": stage, "decision": "approved", "items": items, "at": time.time()})
            return items
        if kind == "edit" and d.get("items"):
            new = [str(x).strip() for x in d["items"] if str(x).strip()]
            log.append({"stage": stage, "decision": "edited", "before": items, "items": new,
                        "at": time.time()})
            return new
        if kind == "regenerate" and regenerate:
            log.append({"stage": stage, "decision": "regenerate", "feedback": d.get("feedback", ""),
                        "rejected": items, "at": time.time()})
            s.emit("activity", kind="regenerate", detail=stage)
            items, summary = regenerate(d.get("feedback", ""))
            continue
        if kind == "stop":
            raise Stopped(stage)


Run.checkpoint, Run.add_note, tools_mod.search_papers = _checkpoint, _add_note, _search
pipeline.request_approval = _approval


# ---- running ---------------------------------------------------------------------------
def _run_real(s: Session):
    with open(f"modes/{s.mode}.yaml", encoding="utf-8") as f:
        mode = yaml.safe_load(f)
    run = Run(s.question, s.mode, s.dir)
    for stage in RUN_STAGES:
        if run.data.get("abstain"):
            break
        s.emit("stage", name=stage.__name__, status="start")
        stage(run, mode)
    report = build_report(run)
    (run.dir / "report.md").write_text(report, encoding="utf-8")
    s.emit("done", report=report, abstain=run.data.get("abstain"))


def _thread(s: Session):
    _local.session = s
    try:
        if s.mock:
            from api.mock import run_mock
            run_mock(s, _approval_for_mock)
        else:
            _run_real(s)
    except Stopped as e:
        s.emit("error", message=f"Stopped at {e}. Nothing further was run.")
    except Exception as e:  # surfaced to the user, never silent
        s.emit("error", message=f"{type(e).__name__}: {e}")


def _approval_for_mock(stage, title, items, summary):
    s = _local.session
    while True:
        s.emit("approval_request", stage=stage, title=title, items=items, summary=summary,
               can_regenerate=False)
        d = s.wait_decision()
        if d.get("decision") == "approve":
            return items
        if d.get("decision") == "edit" and d.get("items"):
            return [str(x) for x in d["items"] if str(x).strip()]
        if d.get("decision") == "stop":
            raise Stopped(stage)


# ---- HTTP ------------------------------------------------------------------------------
app = FastAPI(title="Refero API")
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("REFERO_CORS", "*").split(","),
                   allow_methods=["*"], allow_headers=["*"])


class NewRun(BaseModel):
    question: str
    mode: str = "papers"


class Decision(BaseModel):
    decision: str            # approve | edit | regenerate | stop
    items: list[str] | None = None
    feedback: str | None = None


@app.get("/health")
def health():
    return {"ok": True, "mock": MOCK, "has_key": bool(os.getenv("OPENROUTER_API_KEY"))}


@app.post("/runs")
def create_run(body: NewRun):
    q = body.question.strip()
    if not q:
        raise HTTPException(400, "Question is empty")
    if body.mode != "papers":
        raise HTTPException(400, "Only the papers mode is available")
    if not MOCK and not os.getenv("OPENROUTER_API_KEY"):
        raise HTTPException(503, "Server has no OPENROUTER_API_KEY configured")
    run_id = uuid.uuid4().hex[:10]
    s = Session(run_id, q, body.mode, mock=MOCK)
    SESSIONS[run_id] = s
    s.emit("start", question=q, mode=body.mode, mock=MOCK)
    threading.Thread(target=_thread, args=(s,), daemon=True).start()
    return {"run_id": run_id, "mock": MOCK}


def _load(run_id) -> Session:
    if run_id in SESSIONS:
        return SESSIONS[run_id]
    p = RUNS_DIR / run_id / "events.jsonl"
    if not p.exists() or not run_id.isalnum():
        raise HTTPException(404, "Run not found")
    s = Session.__new__(Session)
    s.id, s.dir, s.cond, s.finished = run_id, p.parent, threading.Condition(), True
    s.events = [json.loads(l) for l in p.read_text(encoding="utf-8").splitlines() if l]
    s.decision, s.decided = None, threading.Event()
    return s


@app.get("/runs/{run_id}/events")
def events(run_id: str, after: int = -1):
    s = _load(run_id)

    def gen():
        i = after + 1
        while True:
            with s.cond:
                while i >= len(s.events) and not s.finished:
                    if not s.cond.wait(timeout=15):
                        yield ": ping\n\n"
                chunk, i = s.events[i:], len(s.events)
                done = s.finished and not chunk
            for ev in chunk:
                yield f"data: {json.dumps(ev)}\n\n"
            if done or (s.finished and i >= len(s.events)):
                return

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.get("/runs/{run_id}/poll")
def poll(run_id: str, after: int = -1):
    """Plain JSON polling for hosts/tunnels that buffer or drop server-sent events."""
    s = _load(run_id)
    with s.cond:
        evs = s.events[after + 1:]
        done = s.finished
    return {"events": evs, "finished": done and not evs}


@app.post("/runs/{run_id}/approval")
def approval(run_id: str, body: Decision):
    s = SESSIONS.get(run_id)
    if not s or s.finished:
        raise HTTPException(404, "Run is not waiting for approval")
    s.decision = body.model_dump()
    s.decided.set()
    return {"ok": True}


@app.get("/runs")
def list_runs():
    out = []
    for p in RUNS_DIR.glob("*/events.jsonl") if RUNS_DIR.exists() else []:
        try:
            first = json.loads(p.read_text(encoding="utf-8").splitlines()[0])
            out.append({"run_id": p.parent.name, "question": first.get("question", ""),
                        "t": first.get("t", 0), "mock": first.get("mock", False)})
        except Exception:
            continue
    return sorted(out, key=lambda r: -r["t"])[:50]


@app.get("/runs/{run_id}/graph")
def run_graph(run_id: str):
    from api.graph import graph_for_run
    g = graph_for_run(run_id)
    if g is None:
        raise HTTPException(400, "Invalid run id")
    return g
