"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./constellation.css";

/* ---------- data contract ---------- */
type Stance = "supports" | "contradicts" | "mixed";
type Verdict = "supported" | "partial" | "unsupported" | "unverified";
type GNode = {
  id: string;
  type: "concept" | "source" | "note";
  label: string;
  weight?: number;
  kind?: string;
  url?: string;
  stance?: Stance;
  year?: number;
  quote?: string;
  source?: string;
  verdict?: Verdict;
  // runtime (force engine)
  x?: number;
  y?: number;
  z?: number;
};
type GLink = { source: string | GNode; target: string | GNode; weight: number };
type Graph = {
  question: string;
  stats: { notes: number; concepts: number; sources: number };
  nodes: GNode[];
  links: GLink[];
};

const COLORS = {
  concept: "#5EEAD4",
  source: "#A78BFA",
  contradicts: "#FBBF24",
  note: "#F0ABFC",
};
const VERDICT_TEXT: Record<Verdict, string> = {
  supported: "Verified",
  partial: "Partly supported",
  unsupported: "Unsupported",
  unverified: "Unverified",
};
const VERDICT_COLOR: Record<Verdict, string> = {
  supported: "#5EEAD4",
  partial: "#A78BFA",
  unsupported: "#FBBF24",
  unverified: "rgba(230,232,240,.6)",
};
const STANCE_COLOR: Record<Stance, string> = {
  supports: COLORS.source,
  mixed: COLORS.source,
  contradicts: COLORS.contradicts,
};

const idOf = (v: string | GNode) => (typeof v === "string" ? v : v.id);
const nodeColor = (n: GNode) =>
  n.type === "concept" ? COLORS.concept : n.type === "source" ? STANCE_COLOR[n.stance ?? "mixed"] : COLORS.note;

type Filters = { concept: boolean; paper: boolean; contradicts: boolean };

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function Constellation() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<any>(null);
  const matsRef = useRef<Map<string, any>>(new Map());
  const conceptMeshes = useRef<any[]>([]);
  const highlightRef = useRef<Set<string> | null>(null);
  const hoverRef = useRef<GNode | null>(null);
  const motionRef = useRef(true);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const homeRef = useRef(420);

  const [data, setData] = useState<Graph | null>(null);
  const [sample, setSample] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<GNode | null>(null);
  const [hover, setHover] = useState<{ n: GNode; x: number; y: number } | null>(null);
  const [filters, setFilters] = useState<Filters>({ concept: true, paper: true, contradicts: true });
  const [motion, setMotion] = useState(true);
  const [query, setQuery] = useState("");

  /* ---------- load data ---------- */
  useEffect(() => {
    const run = new URLSearchParams(window.location.search).get("run");
    const api = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
    const mock = () =>
      fetch("/mock/graph.json")
        .then((r) => r.json())
        .then((g: Graph) => {
          setSample(true);
          setData(g);
        });
    (async () => {
      if (run && /^[A-Za-z0-9_-]+$/.test(run)) {
        try {
          const r = await fetch(`${api}/runs/${run}/graph`);
          if (!r.ok) throw new Error(String(r.status));
          const g: Graph = await r.json();
          if (g.nodes?.length) {
            setData(g);
            return;
          }
          setNote(`Run ${run} has no saved notes yet.`);
        } catch {
          setNote(`Could not load run ${run}.`);
        }
      }
      await mock().catch(() => setErr("Could not load graph data."));
    })();
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) setMotion(false);
  }, []);

  const byId = useMemo(() => new Map((data?.nodes ?? []).map((n) => [n.id, n])), [data]);
  const neighbours = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const l of data?.links ?? []) {
      const a = idOf(l.source), b = idOf(l.target);
      if (!m.has(a)) m.set(a, new Set());
      if (!m.has(b)) m.set(b, new Set());
      m.get(a)!.add(b);
      m.get(b)!.add(a);
    }
    return m;
  }, [data]);

  /* ---------- highlight ---------- */
  const applyHighlight = useCallback(() => {
    const fg = fgRef.current;
    if (!fg) return;
    const hl = highlightRef.current;
    const h = hoverRef.current;
    for (const [id, mat] of matsRef.current) {
      const n = byId.get(id);
      const base = n?.type === "note" ? 0.55 : 0.95;
      mat.opacity = !hl || hl.has(id) ? base : 0.1;
    }
    for (const l of fg.graphData().links as any[]) {
      const obj = l.__lineObj;
      if (!obj?.material) continue;
      // three-forcegraph shares one material per colour; give each link its own
      if (!obj.userData.ownMat) {
        obj.material = obj.material.clone();
        obj.userData.ownMat = true;
      }
      const a = idOf(l.source), b = idOf(l.target);
      const lit = hl ? hl.has(a) && hl.has(b) : h ? a === h.id || b === h.id : false;
      obj.material.opacity = lit ? 0.6 : hl ? 0.03 : 0.15;
    }
  }, [byId]);

  const setHighlight = useCallback(
    (s: Set<string> | null) => {
      highlightRef.current = s;
      applyHighlight();
    },
    [applyHighlight]
  );

  const focusSet = useCallback(
    (n: GNode) => {
      const s = new Set<string>([n.id]);
      const nb = neighbours.get(n.id) ?? new Set();
      if (n.type === "concept") {
        for (const id of nb) {
          const x = byId.get(id);
          if (x?.type === "source") {
            s.add(id);
            for (const k of neighbours.get(id) ?? []) if (byId.get(k)?.type === "note") s.add(k);
          }
        }
      } else if (n.type === "source") {
        for (const id of nb) s.add(id);
      } else {
        if (n.source) {
          s.add(n.source);
          for (const id of neighbours.get(n.source) ?? []) if (byId.get(id)?.type === "concept") s.add(id);
        }
      }
      return s;
    },
    [byId, neighbours]
  );

  /* ---------- camera ---------- */
  const flyTo = useCallback((n: GNode, dist = 120) => {
    const fg = fgRef.current;
    if (!fg || n.x === undefined) return;
    // approach from the side the camera is already on, so we never fly through the cluster
    const c = fg.cameraPosition();
    const dx = c.x - n.x!, dy = c.y - n.y!, dz = c.z - n.z!;
    const len = Math.hypot(dx, dy, dz) || 1;
    fg.cameraPosition(
      { x: n.x! + (dx / len) * dist, y: n.y! + (dy / len) * dist, z: n.z! + (dz / len) * dist },
      { x: n.x, y: n.y, z: n.z },
      1100
    );
  }, []);
  const resetCamera = useCallback(() => {
    fgRef.current?.cameraPosition({ x: 0, y: 0, z: homeRef.current }, { x: 0, y: 0, z: 0 }, 1100);
  }, []);

  const select = useCallback(
    (n: GNode | null) => {
      setSelected(n);
      if (!n) {
        setHighlight(null);
        return;
      }
      setHighlight(focusSet(n));
      flyTo(n, n.type === "note" ? 90 : n.type === "source" ? 170 : 240);
    },
    [focusSet, flyTo, setHighlight]
  );
  const selectRef = useRef(select);
  useEffect(() => {
    selectRef.current = select;
  }, [select]);

  /* ---------- auto-rotate ---------- */
  const pauseRotate = useCallback(() => {
    const c = fgRef.current?.controls();
    if (c) c.autoRotate = false;
    if (idleTimer.current) clearTimeout(idleTimer.current);
  }, []);
  const scheduleResume = useCallback(() => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => {
      const c = fgRef.current?.controls();
      if (c && motionRef.current && !hoverRef.current) c.autoRotate = true;
    }, 3000);
  }, []);
  useEffect(() => {
    motionRef.current = motion;
    const c = fgRef.current?.controls();
    if (c) c.autoRotate = motion;
  }, [motion, ready]);

  /* ---------- build the 3D graph ---------- */
  useEffect(() => {
    if (!data || !wrapRef.current) return;
    const el = wrapRef.current;
    let disposed = false;
    let raf = 0;
    let composer: any = null;
    const starLayers: { g: any; m: any; pts: any }[] = [];
    let buildSphere: (cx: number, cy: number, cz: number, R: number) => void = () => {};

    // WebGL check
    try {
      const c = document.createElement("canvas");
      if (!(c.getContext("webgl2") || c.getContext("webgl"))) throw new Error("no webgl");
    } catch {
      setErr("This view needs WebGL, which is not available in this browser.");
      return;
    }

    (async () => {
      const [{ default: ForceGraph3D }, THREE, { UnrealBloomPass }] = await Promise.all([
        import("3d-force-graph"),
        import("three"),
        import("three/examples/jsm/postprocessing/UnrealBloomPass.js"),
      ]);
      if (disposed) return;

      const geo = {
        concept: new THREE.SphereGeometry(1, 24, 16),
        source: new THREE.SphereGeometry(1, 20, 14),
        note: new THREE.SphereGeometry(1, 8, 6),
      };
      matsRef.current = new Map();
      conceptMeshes.current = [];

      const graphData = {
        nodes: data.nodes.map((n) => ({ ...n })),
        links: data.links.map((l) => ({ ...l })),
      };

      const fg = new ForceGraph3D(el, { controlType: "orbit" })
        .width(el.clientWidth)
        .height(el.clientHeight)
        .backgroundColor("#080B16")
        .showNavInfo(false)
        .nodeLabel(() => "")
        .nodeThreeObject((n: any) => {
          const mat = new THREE.MeshBasicMaterial({
            color: nodeColor(n),
            transparent: true,
            opacity: n.type === "note" ? 0.55 : 0.95,
          });
          matsRef.current.set(n.id, mat);
          const r =
            n.type === "concept" ? 3 + 1.4 * Math.sqrt(n.weight ?? 1) : n.type === "source" ? 3.2 : 0.7;
          const mesh = new THREE.Mesh(geo[n.type as keyof typeof geo], mat);
          mesh.scale.setScalar(r);
          if (n.type === "concept") {
            mesh.userData.r = r;
            mesh.userData.phase = Math.random() * Math.PI * 2;
            conceptMeshes.current.push(mesh);
          }
          return mesh;
        })
        .linkColor((l: any) => (idOf(l.source).startsWith("n:") ? COLORS.note : idOf(l.source).startsWith("c:") ? COLORS.concept : "#C4B5FD"))
        .linkOpacity(0.15)
        .linkWidth((l: any) => (idOf(l.source).startsWith("c:") && idOf(l.target).startsWith("c:") ? 0.25 + 0.35 * l.weight : 0))
        .enableNodeDrag(false)
        .onNodeHover((n: any) => {
          hoverRef.current = n;
          el.style.cursor = n ? "pointer" : "grab";
          if (n) pauseRotate();
          else scheduleResume();
          if (!n) setHover(null);
          applyHighlightRef.current();
        })
        .onNodeClick((n: any) => selectRef.current(n))
        .onBackgroundClick(() => selectRef.current(null))
        .cooldownTime(6000)
        .onEngineStop(() => {
          if (fitted) return;
          fitted = true;
          // clamped fit: distance from the graph's own extent, never closer than 260 or farther than 900
          try {
            const b = fg.getGraphBbox?.();
            if (b) {
              const cx = (b.x[0] + b.x[1]) / 2, cy = (b.y[0] + b.y[1]) / 2, cz = (b.z[0] + b.z[1]) / 2;
              const radius = Math.max(b.x[1] - b.x[0], b.y[1] - b.y[0], b.z[1] - b.z[0]) / 2;
              const R = Math.max(150, radius * 1.7);
              buildSphere(cx, cy, cz, R);
              const dist = Math.min(1200, Math.max(420, R * 3.0));
              fg.cameraPosition({ x: cx, y: cy, z: cz + dist }, { x: cx, y: cy, z: cz }, 1200);
            } else fg.cameraPosition({ x: 0, y: 0, z: 420 }, { x: 0, y: 0, z: 0 }, 1200);
          } catch { fg.cameraPosition({ x: 0, y: 0, z: 420 }, { x: 0, y: 0, z: 0 }, 1200); }
          setTimeout(() => {
            const p = fg.cameraPosition();
            homeRef.current = Math.hypot(p.x, p.y, p.z);
          }, 1300);
        })
        .graphData(graphData);
      let fitted = false;

      fgRef.current = fg;

      // forces: concepts are heavy anchors, notes hug their source
      fg.d3Force("charge")?.strength((n: any) => (n.type === "concept" ? -220 : n.type === "source" ? -90 : -6));
      fg.d3Force("link")
        ?.distance((l: any) => {
          const s = idOf(l.source);
          return s.startsWith("n:") ? 7 : s.startsWith("c:") ? 70 : 45;
        })
        .strength((l: any) => {
          const s = idOf(l.source);
          return s.startsWith("n:") ? 1 : s.startsWith("c:") ? 0.05 * Math.min(l.weight, 5) : 0.25;
        });

      // bloom
      const bloom = new UnrealBloomPass(new THREE.Vector2(el.clientWidth, el.clientHeight), 0.45, 0.4, 0.3);
      composer = fg.postProcessingComposer();
      composer.addPass(bloom);

      // Decorative sphere (NOT data): pseudo points on and inside a ball, joined by faint proximity lines.
      // They cannot be hovered or clicked. Real nodes are the bright ones; the caption says so.
      buildSphere = (cx: number, cy: number, cz: number, R: number) => {
        for (const l of starLayers) { l.pts.removeFromParent?.(); l.g.dispose(); l.m.dispose(); }
        starLayers.length = 0;
        let seed = 11;
        const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
        const N = 700, pts: number[][] = [];
        for (let i = 0; i < N; i++) {
          const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, k = Math.sqrt(1 - u * u);
          const r = i % 5 < 2 ? R : R * Math.cbrt(rnd()); // ~40% on the surface so the outline reads, the rest fill the volume
          pts.push([cx + r * k * Math.cos(th), cy + r * u, cz + r * k * Math.sin(th)]);
        }
        const maxD = R * 0.34, maxLinks = 10, counts = new Array(N).fill(0), seg: number[] = [];
        for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
          if (counts[i] >= maxLinks || counts[j] >= maxLinks) continue;
          const dx = pts[i][0] - pts[j][0], dy = pts[i][1] - pts[j][1], dz = pts[i][2] - pts[j][2];
          if (dx * dx + dy * dy + dz * dz < maxD * maxD) { seg.push(...pts[i], ...pts[j]); counts[i]++; counts[j]++; }
        }
        const pg = new THREE.BufferGeometry();
        pg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pts.flat()), 3));
        const pm = new THREE.PointsMaterial({ size: 2.2, color: 0xa9bdff, transparent: true, opacity: 0.7, depthWrite: false, sizeAttenuation: false });
        const points = new THREE.Points(pg, pm);
        const lg = new THREE.BufferGeometry();
        lg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(seg), 3));
        const lm = new THREE.LineBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.14, depthWrite: false });
        const lines = new THREE.LineSegments(lg, lm);
        for (const o of [points, lines]) { o.raycast = () => {}; fg.scene().add(o); }
        starLayers.push({ g: pg, m: pm, pts: points }, { g: lg, m: lm, pts: lines });
      };
      buildSphere(0, 0, 0, 190);

      // camera + rotation
      fg.cameraPosition({ x: 0, y: 0, z: 420 });
      const controls: any = fg.controls();
      controls.minDistance = 120;
      controls.maxDistance = 1600;
      controls.autoRotateSpeed = 1.0; // ~60 s per revolution
      controls.autoRotate = motionRef.current;
      controls.addEventListener("start", pauseRotate);
      controls.addEventListener("end", scheduleResume);

      // breathing concept nodes
      const t0 = performance.now();
      const tick = () => {
        raf = requestAnimationFrame(tick);
        if (!motionRef.current) return;
        const t = (performance.now() - t0) / 1000;
        for (const m of conceptMeshes.current) m.scale.setScalar(m.userData.r * (1 + 0.06 * Math.sin(t * 1.4 + m.userData.phase)));
      };
      raf = requestAnimationFrame(tick);

      setReady(true);
    })();

    const onResize = () => {
      const fg = fgRef.current;
      if (fg && el) fg.width(el.clientWidth).height(el.clientHeight);
    };
    window.addEventListener("resize", onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      for (const l of starLayers) { l.pts.removeFromParent?.(); l.g.dispose(); l.m.dispose(); }
      starLayers.length = 0;
      window.removeEventListener("resize", onResize);
      if (idleTimer.current) clearTimeout(idleTimer.current);
      const fg = fgRef.current;
      fgRef.current = null;
      if (fg) {
        try {
          const renderer = fg.renderer();
          fg.pauseAnimation();
          fg._destructor();
          composer?.dispose?.();
          renderer.dispose();
          renderer.forceContextLoss();
        } catch {
          /* ignore */
        }
      }
      for (const m of matsRef.current.values()) m.dispose?.();
      matsRef.current = new Map();
      el.innerHTML = "";
      setReady(false);
    };
  }, [data, pauseRotate, scheduleResume]);

  const applyHighlightRef = useRef(applyHighlight);
  useEffect(() => {
    applyHighlightRef.current = applyHighlight;
  }, [applyHighlight]);

  /* ---------- filters ---------- */
  useEffect(() => {
    const fg = fgRef.current;
    if (!fg) return;
    const visible = (id: string): boolean => {
      const n = byId.get(id);
      if (!n) return true;
      if (n.type === "concept") return filters.concept;
      if (n.type === "source") return n.stance === "contradicts" ? filters.contradicts : filters.paper;
      return n.source ? visible(n.source) : true;
    };
    fg.nodeVisibility((n: any) => visible(n.id)).linkVisibility(
      (l: any) => visible(idOf(l.source)) && visible(idOf(l.target))
    );
    applyHighlightRef.current();
  }, [filters, byId, ready]);

  /* ---------- keyboard + hover tooltip position ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") selectRef.current(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onMouseMove = (e: React.MouseEvent) => {
    const n = hoverRef.current;
    if (n) setHover({ n, x: e.clientX, y: e.clientY });
  };
  const onDoubleClick = () => {
    if (!hoverRef.current) {
      selectRef.current(null);
      resetCamera();
    }
  };

  /* ---------- search ---------- */
  const runSearch = (q: string) => {
    const s = q.trim().toLowerCase();
    if (!s || !fgRef.current) return;
    const nodes: GNode[] = fgRef.current.graphData().nodes;
    const hit =
      nodes.find((n) => n.type === "concept" && n.label.toLowerCase() === s) ||
      nodes.find((n) => n.type === "concept" && n.label.toLowerCase().includes(s)) ||
      nodes.find((n) => n.type === "source" && n.label.toLowerCase().includes(s));
    if (hit) select(hit);
  };
  useEffect(() => {
    if (!query.trim()) return;
    const t = setTimeout(() => runSearch(query), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  /* ---------- drawer content ---------- */
  const liveNode = (id: string) => byId.get(id);
  const drawer = (() => {
    if (!selected) return null;
    const n = selected;
    if (n.type === "concept") {
      const srcs = [...(neighbours.get(n.id) ?? [])].map(liveNode).filter((x): x is GNode => x?.type === "source");
      return (
        <>
          <div className="cst-kind">Concept</div>
          <h2>{n.label}</h2>
          <div className="cst-mono" style={{ fontSize: 12, color: COLORS.concept }}>
            {srcs.length} {srcs.length === 1 ? "source discusses" : "sources discuss"} this
          </div>
          <div style={{ marginTop: 12 }}>
            {srcs.map((s) => (
              <div className="cst-item" key={s.id}>
                <button onClick={() => select(s)}>
                  <span className="cst-dot" style={{ color: STANCE_COLOR[s.stance ?? "mixed"], background: "currentColor", marginRight: 8 }} />
                  {s.label}
                </button>
              </div>
            ))}
          </div>
        </>
      );
    }
    if (n.type === "source") {
      const notes = [...(neighbours.get(n.id) ?? [])].map(liveNode).filter((x): x is GNode => x?.type === "note");
      const stance = n.stance ?? "mixed";
      return (
        <>
          <div className="cst-kind">{n.kind ?? "Source"}{n.year ? ` · ${n.year}` : ""}</div>
          <h2>{n.label}</h2>
          <div className="cst-row" style={{ marginTop: 0 }}>
            <span className="cst-badge" style={{ color: STANCE_COLOR[stance] }}>{stance}</span>
            {n.url && (
              <a className="cst-link" href={n.url} target="_blank" rel="noreferrer">Open source</a>
            )}
          </div>
          <div style={{ marginTop: 12 }}>
            {notes.map((x) => (
              <div className="cst-item" key={x.id}>
                <button onClick={() => select(x)}>{x.label}</button>
                {x.quote && <blockquote>&ldquo;{x.quote}&rdquo;</blockquote>}
              </div>
            ))}
          </div>
        </>
      );
    }
    const v = n.verdict ?? "unverified";
    const src = n.source ? liveNode(n.source) : undefined;
    return (
      <>
        <div className="cst-kind">Note</div>
        <h2>{n.label}</h2>
        {n.quote && <blockquote>&ldquo;{n.quote}&rdquo;</blockquote>}
        <div className="cst-row">
          <span className="cst-badge" style={{ color: VERDICT_COLOR[v] }}>{VERDICT_TEXT[v]}</span>
          {(n.url || src?.url) && (
            <a className="cst-link" href={n.url || src?.url} target="_blank" rel="noreferrer">Open source</a>
          )}
        </div>
        {src && (
          <div className="cst-item" style={{ marginTop: 12 }}>
            <button onClick={() => select(src)}>From: {src.label}</button>
          </div>
        )}
      </>
    );
  })();

  const stats = data?.stats;

  return (
    <div className="cst-root">
      <div
        ref={wrapRef}
        className={`cst-canvas${ready ? " cst-in" : ""}`}
        onMouseMove={onMouseMove}
        onDoubleClick={onDoubleClick}
        style={{ cursor: "grab" }}
      />
      <div className="cst-vignette" />

      {err && <div className="cst-msg">{err}</div>}

      <div className="cst-glass cst-overlay">
        {stats && (
          <div className="cst-counter cst-mono">
            <b>{stats.notes}</b> verified findings · <b>{stats.concepts}</b> concepts · <b>{stats.sources}</b> sources
          </div>
        )}
        <h1 className="cst-headline">{data?.question || "Loading constellation…"}</h1>
        <p className="cst-caption">Bright points are verified quotes; similar ideas sit close together. The faint sphere of dots and lines is decoration.</p>
        <div className="cst-row">
          {sample && <span className="cst-chip cst-sample" title="Placeholder dataset, not from a real run">Sample data</span>}
          {note && <span className="cst-mono" style={{ fontSize: 11, opacity: 0.6 }}>{note}</span>}
          <a className="cst-chip" href="/app">← Back to app</a>
        </div>
      </div>

      <div className="cst-glass cst-search">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ opacity: 0.6 }} aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          aria-label="Search concepts"
          placeholder="Search a concept…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!e.target.value.trim()) select(null);
          }}
          onKeyDown={(e) => e.key === "Enter" && runSearch(query)}
        />
      </div>

      <div className="cst-glass cst-legend">
        {(
          [
            ["concept", "Concept", COLORS.concept],
            ["paper", "Paper", COLORS.source],
            ["contradicts", "Contradicts", COLORS.contradicts],
          ] as const
        ).map(([k, label, c]) => (
          <button
            key={k}
            className={`cst-chip${filters[k] ? "" : " cst-off"}`}
            aria-pressed={filters[k]}
            onClick={() => setFilters((f) => ({ ...f, [k]: !f[k] }))}
          >
            <span className="cst-dot" style={{ color: c, background: c }} />
            {label}
          </button>
        ))}
      </div>

      <div className="cst-bottomright">
        <button className="cst-chip" aria-pressed={motion} onClick={() => setMotion((m) => !m)}>
          Motion {motion ? "on" : "off"}
        </button>
      </div>

      {hover && (
        <div className="cst-glass cst-tooltip" style={{ left: hover.x + 14, top: hover.y + 14 }}>
          <small className="cst-mono">
            {hover.n.type === "concept" ? "Concept" : hover.n.type === "source" ? "Source" : "Note"}
          </small>
          {hover.n.label}
        </div>
      )}

      <aside className={`cst-glass cst-drawer${selected ? " cst-open" : ""}`} aria-hidden={!selected}>
        <button className="cst-close" aria-label="Close" onClick={() => select(null)}>×</button>
        {drawer}
      </aside>
    </div>
  );
}
