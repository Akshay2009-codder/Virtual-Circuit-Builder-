// Ambient background: PCB-style traces with a subtle "current" pulse
// Optimized for low-end hardware and zero CPU overhead.
import { usePerformance } from "../context/PerformanceContext";

export default function CircuitBackground() {
  const { isLowEnd } = usePerformance();

  const traces = [
    "M -20 120 H 220 V 40 H 460 V 260 H 900",
    "M -20 420 H 160 V 520 H 520 V 340 H 1000",
    "M 1200 80 H 940 V 220 H 700",
    "M 1200 600 H 980 V 460 H 640 V 560 H 300",
  ];

  return (
    <svg
      className="circuit-bg"
      viewBox="0 0 1200 680"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <style>{`
          .circuit-bg {
            position: fixed;
            inset: 0;
            width: 100%;
            height: 100%;
            z-index: 0;
            opacity: 0.35;
            pointer-events: none;
          }
          .trace {
            fill: none;
            stroke: var(--border-bright);
            stroke-width: 1.5;
            stroke-linecap: round;
          }
          .pulse {
            fill: none;
            stroke: var(--accent);
            stroke-width: 2;
            stroke-linecap: round;
            stroke-dasharray: 6 240;
            animation: flow 7s linear infinite;
            will-change: stroke-dashoffset;
          }
          .pulse.copper {
            stroke: var(--primary);
            animation-duration: 9s;
          }
          .node {
            fill: var(--surface-2);
            stroke: var(--border-bright);
            stroke-width: 1.5;
          }
          @keyframes flow {
            from { stroke-dashoffset: 0; }
            to { stroke-dashoffset: -1000; }
          }
          .perf-tier-low .pulse {
            animation: none !important;
            stroke-dasharray: none !important;
            opacity: 0.25;
          }
        `}</style>
      </defs>

      {traces.map((d, i) => (
        <path key={`base-${i}`} className="trace" d={d} />
      ))}
      {!isLowEnd &&
        traces.map((d, i) => (
          <path
            key={`pulse-${i}`}
            className={`pulse ${i % 2 === 1 ? "copper" : ""}`}
            d={d}
            style={{ animationDelay: `${i * 1.5}s` }}
          />
        ))}

      {[
        [220, 120], [460, 40], [900, 260],
        [160, 420], [520, 340], [980, 460],
      ].map(([cx, cy], i) => (
        <circle key={i} className="node" cx={cx} cy={cy} r="3.5" />
      ))}
    </svg>
  );
}
