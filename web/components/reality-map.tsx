/** Hero backdrop: many candidate claim paths across the five pipeline checkpoints, one verified path in orange.
 *  It is an illustration of the pipeline (nothing here is data). The orange path draws once on load. */
const X = [140, 300, 460, 620, 780];
const LABELS = ["Scope", "Plan", "Gather", "Verify", "Review"];

const GREY = [
  "M0 420 C120 420 160 300 300 300 S460 380 620 340 S760 300 880 300",
  "M0 420 C120 420 180 520 300 520 S460 460 620 500 S760 540 880 540",
  "M0 420 C140 420 200 200 300 200 S480 260 620 220 S780 160 880 160",
  "M0 420 C100 420 220 600 300 600 S480 560 620 580 S780 620 880 620",
  "M300 300 C380 300 420 200 460 220 S560 120 620 120 S800 100 880 100",
  "M300 520 C380 520 440 620 460 600 S560 680 620 680 S800 700 880 700",
];
const ORANGE = "M0 420 C120 420 180 380 300 380 S440 330 460 330 S560 420 620 420 S780 400 880 400";

export function RealityMap() {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 880 760" preserveAspectRatio="xMaxYMid slice" aria-hidden
      style={{ maskImage: "linear-gradient(90deg, transparent 0%, transparent 48%, #000 82%)", WebkitMaskImage: "linear-gradient(90deg, transparent 0%, transparent 48%, #000 82%)" }}>
      {X.map((x, i) => (
        <g key={x}>
          <line x1={x} y1="60" x2={x} y2="720" stroke="rgba(240,237,230,0.06)" />
          <text x={x} y="56" textAnchor="middle" fill="rgba(240,237,230,0.35)" fontSize="11" fontFamily="var(--font-jetbrains), monospace" letterSpacing="1">{`0${i + 1} ${LABELS[i].toUpperCase()}`}</text>
        </g>
      ))}
      {GREY.map((d, i) => <path key={i} d={d} fill="none" stroke="rgba(240,237,230,0.16)" strokeWidth="1.2" />)}
      {X.map((x) => [300, 380, 520].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.5" fill="rgba(240,237,230,0.3)" />))}
      <path d={ORANGE} fill="none" stroke="var(--mark)" strokeWidth="2" className="draw" style={{ ["--len" as string]: 1100 }} />
      <circle cx="880" cy="400" r="6" fill="var(--mark)" className="rise" style={{ animationDelay: "2400ms" }} />
    </svg>
  );
}
