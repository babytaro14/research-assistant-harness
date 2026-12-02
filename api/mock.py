"""Scripted UI test run (REFERO_MOCK=1). NOT real research: every source below is a placeholder
and the UI labels the run "sample run". Used to develop and demo the interface without an API key."""
import time

NOTES = [
    ("Placeholder finding A: method X improved accuracy in the first example study.",
     "Method X improved accuracy over the baseline in all three example settings.",
     "Example Study A (placeholder)", "https://example.org/study-a", "high"),
    ("Placeholder finding B: gains shrink on larger datasets.",
     "The advantage of method X narrowed as the dataset grew.",
     "Example Study B (placeholder)", "https://example.org/study-b", "medium"),
    ("Placeholder finding C: one study found no gain.",
     "We observed no significant difference between method X and the baseline.",
     "Example Study C (placeholder)", "https://example.org/study-c", "medium"),
    ("Placeholder finding D: cost increases with method X.",
     "Training cost rose by a factor of two when method X was used.",
     "Example Study D (placeholder)", "https://example.org/study-d", "high"),
]

DRAFT = """# Sample report (placeholder content)
## Summary
Method X improved accuracy in several settings [note-1]. The advantage narrowed on larger datasets [note-2].
## Themes
Gains are not universal: one study found no significant difference [note-3]. Training cost doubled [note-4].
## Gaps
No example study covers long-term maintenance.
## Recommended research direction
Test method X on one mid-sized dataset and report cost and accuracy together."""


def run_mock(s, approve):
    def step(name, sec=1.2):
        s.emit("stage", name=name, status="start")
        time.sleep(sec)

    step("scope", 1.5)
    subs = approve("scope", "Sub-questions (what this run will research)",
                   ["Does method X improve accuracy over baselines?",
                    "How does the gain change with dataset size?",
                    "What does method X cost to run?"], f"Question: {s.question}")
    s.emit("state", stage="scope", data={"subquestions": subs}); s.emit("stage", name="scope", status="done")

    step("plan", 1.2)
    queries = approve("plan", "Search plan (queries the agent will run)",
                      ["method X accuracy baseline comparison", "method X dataset size scaling",
                       "method X training cost"], "Stop when 4 grounded notes are saved or after 6 searches.")
    s.emit("state", stage="plan", data={"queries": queries, "stop": {"target_notes": 4, "max_searches": 6}})
    s.emit("stage", name="plan", status="done")

    step("gather", 0.5)
    for q in queries:
        s.emit("activity", kind="search", detail=q); time.sleep(1.2)
    for i, (claim, quote, title, url, conf) in enumerate(NOTES, 1):
        s.emit("note", note={"id": f"note-{i}", "claim": claim, "quote": quote, "source_url": url,
                             "source_title": title, "confidence": conf}); time.sleep(0.8)
    s.emit("state", stage="gather", data={"n_notes": len(NOTES), "abstain": None, "quotes_rejected": 0})
    s.emit("stage", name="gather", status="done")

    step("synthesize", 2)
    s.emit("state", stage="synthesize", data={"draft": DRAFT}); s.emit("stage", name="synthesize", status="done")

    step("verify", 2)
    verdicts = [
        {"sentence": "Method X improved accuracy in several settings.", "cited": ["note-1"],
         "verdict": "supported", "reason": "The quote states improvement in all three settings."},
        {"sentence": "The advantage narrowed on larger datasets.", "cited": ["note-2"],
         "verdict": "supported", "reason": "The quote says the advantage narrowed as data grew."},
        {"sentence": "Gains are not universal: one study found no significant difference.", "cited": ["note-3"],
         "verdict": "supported", "reason": "The quote reports no significant difference."},
        {"sentence": "Training cost doubled.", "cited": ["note-4"], "verdict": "partial",
         "reason": "The quote says a factor of two, but only for training, not total cost."},
    ]
    final = DRAFT + "\n\n> Verification: 3/4 cited claims fully verified; 1 partial, 0 removed, 0 unverified."
    s.emit("state", stage="verify", data={
        "final": final, "verdicts": verdicts, "flagged": [v for v in verdicts if v["verdict"] != "supported"],
        "trust": {"total": 4, "supported": 3, "partial": 1, "unsupported": 0, "unverified": 0,
                  "uncited_claims": 0, "trust": "3/4 cited claims fully verified"},
        "meter": {"status": "ok", "counts": {"supports": 2, "contradicts": 1, "mixed": 1},
                  "overall": "mixed",
                  "stances": {"note-1": {"stance": "supports"}, "note-2": {"stance": "mixed"},
                              "note-3": {"stance": "contradicts"}, "note-4": {"stance": "supports"}}}})
    s.emit("stage", name="verify", status="done")

    step("panel", 2.5)
    dirs = [{"id": 1, "title": "Test on one mid-sized dataset", "rationale": "Isolates the scaling effect."},
            {"id": 2, "title": "Compare cost per accuracy point", "rationale": "Makes the trade-off explicit."},
            {"id": 3, "title": "Replicate the null result", "rationale": "Checks whether the no-gain study holds."}]
    def rev(d, sc, ob, st): return {"direction": d, "score": sc, "objection": ob, "strength": st}
    crit = [{"persona": "Skeptical methodologist", "reviews": [rev(1, 4, "One dataset limits generalisation.", "Controlled design."),
             rev(2, 5, "Needs a fixed cost definition.", "Directly addresses the trade-off."),
             rev(3, 3, "Replication alone adds little.", "Tests a surprising result.")]},
            {"persona": "Domain expert", "reviews": [rev(1, 4, "Pick a dataset size near the turning point.", "Clear scope."),
             rev(2, 4, "Cost varies by hardware.", "Useful metric."),
             rev(3, 2, "Low novelty.", "Rigor.")]},
            {"persona": "Industry practitioner", "reviews": [rev(1, 3, "Hard to apply directly.", "Quick to run."),
             rev(2, 5, "None significant.", "Matches budget decisions."),
             rev(3, 2, "Not actionable.", "Reduces risk.")]}]
    s.emit("state", stage="panel", data={"directions": dirs, "critiques": crit,
                                         "totals": {1: 11, 2: 14, 3: 7}, "failed_personas": []})
    s.emit("stage", name="panel", status="done")

    step("recommend", 1.5)
    rec = {"status": "ok", "direction": dirs[1], "total": 14, "max_total": 15,
           "reasons": ["Accuracy gains vary by setting [note-1] [note-3].", "Cost doubled in training [note-4]."],
           "objections_overcome": ["Cost definition: fix it to training cost per run before comparing."],
           "next_steps": ["Pick two datasets of different sizes.", "Log accuracy and training cost for each run."],
           "caveats": ["Placeholder data: this sample run does not reflect real studies."], "starred": []}
    s.emit("state", stage="recommend", data={"recommendation": rec}); s.emit("stage", name="recommend", status="done")

    s.emit("done", report=final, abstain=None)
