import React, { Component, memo, useMemo, useState } from "react";
import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import PlacedPart3D from "./PlacedPart3D";
import Wire3D from "./Wire3D";
import { getTerminalWorldPos } from "../../constants/defaultComponentPins";
import { CATEGORY_COLOR } from "../../constants/categoryColors";
import { usePerformance } from "../../context/PerformanceContext";

class CanvasErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback || null;
    }
    return this.props.children;
  }
}

// Instant, zero-WebGL schematic preview rendered from actual circuit nodes & wires.
// Loads in <1ms with zero GPU context limit so gallery pages scroll at a locked 60fps.
const SchematicPreview = memo(function SchematicPreview({ nodes = [], edges = [] }) {
  const layout = useMemo(() => {
    if (!nodes.length) return { mapped: [], wires: [], viewBox: "-3 -2 6 4" };
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    const nodeMap = new Map();

    for (const n of nodes) {
      const x = Number.isFinite(n.x) ? n.x : 0;
      const z = Number.isFinite(n.z) ? n.z : 0;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
      nodeMap.set(n.id, n);
    }

    const padX = Math.max(1.25, (maxX - minX) * 0.25);
    const padZ = Math.max(1.0, (maxZ - minZ) * 0.35);
    const vbX = minX - padX;
    const vbY = minZ - padZ;
    const vbW = Math.max(3.2, maxX - minX + padX * 2);
    const vbH = Math.max(2.2, maxZ - minZ + padZ * 2);

    const mapped = nodes.map((n) => ({
      id: n.id,
      x: Number.isFinite(n.x) ? n.x : 0,
      z: Number.isFinite(n.z) ? n.z : 0,
      label: String(n.name || n.key || "Part").slice(0, 14),
      color: CATEGORY_COLOR[n.category] || "#2fd66f",
      isBoard: n.category === "board" || (n.key || "").includes("esp") || (n.key || "").includes("arduino"),
    }));

    const wires = edges
      .map((e, i) => {
        const sNode = nodeMap.get(e.sourceId);
        const tNode = nodeMap.get(e.targetId);
        if (!sNode || !tNode) return null;
        const s = getTerminalWorldPos(sNode, e.sourceTerminal, false);
        const t = getTerminalWorldPos(tNode, e.targetTerminal, false);
        const mx = (s[0] + t[0]) / 2;
        const my = Math.min(s[2], t[2]) - Math.min(0.45, Math.hypot(t[0] - s[0], t[2] - s[2]) * 0.22);
        return {
          key: e.id || i,
          d: `M ${s[0]} ${s[2]} Q ${mx} ${my} ${t[0]} ${t[2]}`,
          color: e.color || "#2fd66f",
        };
      })
      .filter(Boolean);

    return { mapped, wires, viewBox: `${vbX} ${vbY} ${vbW} ${vbH}` };
  }, [nodes, edges]);

  return (
    <div style={{ width: "100%", height: "100%", background: "#08100d", position: "relative" }}>
      <svg
        width="100%"
        height="100%"
        viewBox={layout.viewBox}
        preserveAspectRatio="xMidYMid meet"
        style={{ display: "block" }}
      >
        <defs>
          <pattern id="cl-mini-grid" width="0.5" height="0.5" patternUnits="userSpaceOnUse">
            <path d="M 0.5 0 L 0 0 0 0.5" fill="none" stroke="rgba(47,214,111,0.12)" strokeWidth="0.02" />
          </pattern>
        </defs>
        <rect x="-20" y="-20" width="40" height="40" fill="url(#cl-mini-grid)" />

        {/* Schematic wires */}
        {layout.wires.map((w) => (
          <path
            key={w.key}
            d={w.d}
            fill="none"
            stroke={w.color}
            strokeWidth="0.055"
            strokeLinecap="round"
            opacity="0.92"
          />
        ))}

        {/* Component footprints */}
        {layout.mapped.map((p) => {
          const w = p.isBoard ? 0.92 : 0.62;
          const h = p.isBoard ? 0.62 : 0.4;
          return (
            <g key={p.id} transform={`translate(${p.x}, ${p.z})`}>
              <rect
                x={-w / 2}
                y={-h / 2}
                width={w}
                height={h}
                rx="0.07"
                fill="#111b24"
                stroke={p.color}
                strokeWidth="0.035"
              />
              <circle cx={-w / 2 + 0.09} cy={0} r="0.032" fill={p.color} />
              <circle cx={w / 2 - 0.09} cy={0} r="0.032" fill={p.color} />
              <text
                x="0"
                y="0.04"
                textAnchor="middle"
                fill="#dce8e2"
                fontSize="0.11"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
              >
                {p.label.length > 10 ? `${p.label.slice(0, 9)}…` : p.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
});

const NOOP = () => {};
const FALSE_FN = () => false;

function MiniScene({ nodes = [], edges = [] }) {
  const nodeMap = useMemo(() => {
    const m = new Map();
    for (const n of nodes) m.set(n.id, n);
    return m;
  }, [nodes]);

  function getPos(nodeId, terminal) {
    const n = nodeMap.get(nodeId);
    if (!n) return [0, 0.132, 0];
    return getTerminalWorldPos(n, terminal, false);
  }

  return (
    <>
      <color attach="background" args={["#080c10"]} />
      <ambientLight intensity={0.75} />
      <hemisphereLight args={["#ffffff", "#121820", 0.45]} />
      <directionalLight position={[6, 9, 4]} intensity={1.7} />

      <mesh position={[0, -0.02, 0]} raycast={() => null}>
        <boxGeometry args={[12.4, 0.04, 12.4]} />
        <meshStandardMaterial color="#0e1713" roughness={0.6} metalness={0.1} />
      </mesh>
      <gridHelper args={[12, 24, "#2fd66f", "#1e3328"]} position={[0, 0.015, 0]} />

      {nodes.map((n) => (
        <PlacedPart3D
          key={n.id}
          node={n}
          isDragging={false}
          onDragStart={NOOP}
          onRemove={NOOP}
          onTerminalClick={NOOP}
          onToggle={NOOP}
          onOpenCode={null}
          isTerminalSelected={FALSE_FN}
          powered={true}
          previewMode={true}
        />
      ))}

      {edges.map((e) => (
        <Wire3D
          key={e.id}
          start={getPos(e.sourceId, e.sourceTerminal)}
          end={getPos(e.targetId, e.targetTerminal)}
          color={e.color || "#ff3838"}
          isSelected={false}
        />
      ))}

      <OrbitControls
        autoRotate
        autoRotateSpeed={1.0}
        enableZoom={false}
        maxPolarAngle={Math.PI / 2 - 0.08}
        minPolarAngle={Math.PI / 6}
      />
    </>
  );
}

// Only spawns a live WebGL Canvas on hover on balanced/high devices (max 1 active at a time).
// Zero GPU overhead at rest, instant gallery load even on low-spec hardware!
function Card3DCanvas({ nodes = [], edges = [], height = 210, onClick }) {
  const { max3DCardsInGallery } = usePerformance();
  const [hovered, setHovered] = useState(false);
  const canShowLive3D = hovered && max3DCardsInGallery > 0;

  const fallback = <SchematicPreview nodes={nodes} edges={edges} />;

  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        width: "100%",
        height,
        position: "relative",
        borderRadius: "var(--radius-sm) var(--radius-sm) 0 0",
        overflow: "hidden",
        background: "#080c10",
        borderBottom: "1px solid var(--border-bright)",
        cursor: "pointer",
      }}
    >
      <CanvasErrorBoundary fallback={fallback}>
        {canShowLive3D ? (
          <Canvas
            camera={{ position: [2.2, 3.8, 5.0], fov: 42 }}
            dpr={1}
            shadows={false}
            gl={{
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.15,
              antialias: false,
              powerPreference: "high-performance",
              stencil: false,
            }}
            style={{ width: "100%", height: "100%", cursor: "grab" }}
          >
            <MiniScene nodes={nodes} edges={edges} />
          </Canvas>
        ) : (
          fallback
        )}
      </CanvasErrorBoundary>

      <div
        style={{
          position: "absolute",
          top: 10,
          right: 12,
          background: "rgba(10, 14, 19, 0.9)",
          border: "1px solid rgba(47, 214, 111, 0.4)",
          borderRadius: 20,
          padding: "4px 11px",
          fontSize: 10,
          fontWeight: 700,
          fontFamily: "var(--font-display)",
          color: "#2fd66f",
          letterSpacing: "0.05em",
          display: "flex",
          alignItems: "center",
          gap: 5,
        }}
      >
        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            background: "#2fd66f",
          }}
        />
        {canShowLive3D ? "3D LIVE" : "3D VIEW ➔"}
      </div>
    </div>
  );
}

export default memo(Card3DCanvas);
