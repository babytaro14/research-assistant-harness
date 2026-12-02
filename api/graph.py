"""Constellation graph: concepts, sources and verified notes of one run.

Deterministic, no LLM. Everything in the output comes from the run's own files:
notes.jsonl + state.json, or (for runs that only kept events.jsonl, e.g. mock runs)
the `note` and `state` events in events.jsonl.
"""
import json
import os
import re
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path

RUN_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
MAX_CONCEPTS = 25
VERDICT_RANK = {"unsupported": 0, "partial": 1, "supported": 2}

STOPWORDS = set("""
a about above after again against all also although am an and any are as at be because been before
being below between both but by can could did do does doing done down during each either else even
ever every few for from further had has have having he her here hers him his how however i if in
into is it its itself just less like many may might more most much must my no nor not now of off on
once one only or other our ours out over own per placeholder rather same she should since so some
such than that the their theirs them then there these they this those through thus to too under
until up upon us use used using very via was we were what when where whether which while who whom
why will with within without would yet you your yours et al study studies paper result results show
shows shown found find finding findings example method methods approach based new two three first
second also well among across both often given use however observed report reported compared
""".split())


def runs_dir() -> Path:
    return Path(os.getenv("REFERO_RUNS_DIR", "runs"))


def _read_jsonl(p: Path):
    out = []
    for line in p.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line:
            try:
                out.append(json.loads(line))
            except json.JSONDecodeError:
                continue
    return out


def _load(run_dir: Path):
    notes, state, question = [], {}, ""
    events = _read_jsonl(run_dir / "events.jsonl") if (run_dir / "events.jsonl").exists() else []
    for e in events:
        if e.get("type") == "start":
            question = e.get("question", "") or question
    if (run_dir / "notes.jsonl").exists():
        notes = _read_jsonl(run_dir / "notes.jsonl")
    else:
        notes = [e["note"] for e in events if e.get("type") == "note" and isinstance(e.get("note"), dict)]
    if (run_dir / "state.json").exists():
        try:
            state = json.loads((run_dir / "state.json").read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            state = {}
    else:
        for e in events:
            if e.get("type") == "state" and isinstance(e.get("data"), dict):
                state.update(e["data"])
    question = state.get("question") or question
    return notes, state, question


def _tokens(text: str):
    words = [w for w in re.findall(r"[a-z][a-z0-9\-]+", (text or "").lower())]
    words = [w.strip("-") for w in words]
    uni = [w for w in words if len(w) > 3 and w not in STOPWORDS]
    bi = [f"{a} {b}" for a, b in zip(words, words[1:])
          if a not in STOPWORDS and b not in STOPWORDS and len(a) > 2 and len(b) > 2]
    return set(uni) | set(bi)


def _slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:60] or "x"


def empty_graph(question=""):
    return {"question": question, "stats": {"notes": 0, "concepts": 0, "sources": 0},
            "nodes": [], "links": []}


def build_graph(run_dir) -> dict:
    run_dir = Path(run_dir)
    if not run_dir.is_dir():
        return empty_graph()
    try:
        notes, state, question = _load(run_dir)
    except OSError:
        return empty_graph()
    notes = [n for n in notes if n.get("id")]
    if not notes:
        return empty_graph(question)

    # sources = unique (title, url)
    src_ids, src_meta, src_notes = {}, {}, defaultdict(list)
    for n in notes:
        key = ((n.get("source_title") or "").strip(), (n.get("source_url") or "").strip())
        if key not in src_ids:
            src_ids[key] = f"s:{len(src_ids) + 1}"
            src_meta[src_ids[key]] = key
        src_notes[src_ids[key]].append(n)
    note_src = {n["id"]: sid for sid, ns in src_notes.items() for n in ns}

    # verdicts: worst verdict among sentences citing the note
    worst = {}
    for v in state.get("verdicts") or []:
        verdict = v.get("verdict")
        if verdict not in VERDICT_RANK:
            continue
        for nid in v.get("cited") or []:
            if nid not in worst or VERDICT_RANK[verdict] < VERDICT_RANK[worst[nid]]:
                worst[nid] = verdict

    stances = ((state.get("meter") or {}).get("stances")) or {}

    def source_stance(sid):
        c = Counter((stances.get(n["id"]) or {}).get("stance") for n in src_notes[sid])
        c.pop(None, None)
        c = Counter({k: v for k, v in c.items() if k in ("supports", "contradicts", "mixed")})
        if not c:
            return "mixed"
        top = c.most_common()
        if len(top) > 1 and top[0][1] == top[1][1]:
            return "mixed"
        return top[0][0]

    # concepts
    note_terms = {n["id"]: _tokens(" ".join([n.get("claim", ""), n.get("quote", ""),
                                             n.get("source_title", "")])) for n in notes}
    term_sources, term_notes = defaultdict(set), Counter()
    for nid, terms in note_terms.items():
        for t in terms:
            term_sources[t].add(note_src[nid])
            term_notes[t] += 1
    picked = [t for t in term_sources if len(term_sources[t]) >= 2]
    if len(picked) < 5:
        picked = [t for t in term_notes if term_notes[t] >= 2]
    picked.sort(key=lambda t: (-len(term_sources[t]), -term_notes[t], -len(t.split()), t))
    # drop unigrams fully covered by an already chosen bigram with the same source set
    chosen = []
    for t in picked:
        if " " not in t and any(t in c.split() and term_sources[c] == term_sources[t] for c in chosen):
            continue
        chosen.append(t)
        if len(chosen) >= MAX_CONCEPTS:
            break

    nodes, links = [], []
    cid = {t: f"c:{_slug(t)}" for t in chosen}
    for t in chosen:
        nodes.append({"id": cid[t], "type": "concept", "label": t.capitalize(),
                      "weight": len(term_sources[t])})
    for sid, (title, url) in src_meta.items():
        nodes.append({"id": sid, "type": "source", "label": title or url or "Untitled source",
                      "kind": "paper", "url": url, "stance": source_stance(sid)})
    for n in notes:
        nodes.append({"id": f"n:{n['id']}", "type": "note", "label": n.get("claim", ""),
                      "quote": n.get("quote", ""), "source": note_src[n["id"]],
                      "url": n.get("source_url", ""),
                      "verdict": worst.get(n["id"], "unverified")})
        links.append({"source": f"n:{n['id']}", "target": note_src[n["id"]], "weight": 1})

    src_concepts = defaultdict(set)
    for t in chosen:
        for sid in term_sources[t]:
            cnt = sum(1 for n in src_notes[sid] if t in note_terms[n["id"]])
            links.append({"source": sid, "target": cid[t], "weight": cnt})
            src_concepts[sid].add(t)
    co = Counter()
    for ts in src_concepts.values():
        for a, b in combinations(sorted(ts), 2):
            co[(a, b)] += 1
    for (a, b), w in sorted(co.items()):
        links.append({"source": cid[a], "target": cid[b], "weight": w})

    return {"question": question,
            "stats": {"notes": len(notes), "concepts": len(chosen), "sources": len(src_meta)},
            "nodes": nodes, "links": links}


def graph_for_run(run_id: str) -> dict | None:
    """None when run_id is invalid; empty graph when the run has no data."""
    if not RUN_ID_RE.match(run_id or ""):
        return None
    return build_graph(runs_dir() / run_id)
