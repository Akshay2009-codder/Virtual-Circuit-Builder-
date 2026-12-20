import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Grid } from "@react-three/drei";
import PlacedPart3D from "./PlacedPart3D";
import Wire3D from "./Wire3D";
import { getWireAutoColor, getTerminalWorldPos, getResolvedPins } from "../../constants/defaultComponentPins";
import { BOARD_COLORS } from "../../constants/themePalette";
import { usePerformance } from "../../context/PerformanceContext";

function CameraCapture({ cameraRef }) {
  const { camera } = useThree();
  useEffect(() => {
    cameraRef.current = camera;
  }, [camera, cameraRef]);
  return null;
}

export default function Scene3D({
  nodes,
  edges,
  draggingId,
  onDragStart,
  onDragMove,
  onDragEnd,
  onTerminalClick,
  onToggle,
  onOpenCode,
  selectedTerminal,
  onCancelWire,
  onRemove,
  onRemoveEdge,
  cameraRef,
  poweredIds,
  readings,
  activeWireColor,
  workbenchTheme,
  boardColor,
}) {
  const { isLowEnd, dpr, shadowsEnabled, shadowMapSize } = usePerformance();

  const [mouseWorldPos, setMouseWorldPos] = useState(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [snappedTerminal, setSnappedTerminal] = useState(null);
  const lastDragSnapRef = useRef({ id: null, x: null, z: null });
  const lastPreviewRef = useRef({ x: null, z: null });
  const selectedEdgeIdRef = useRef(selectedEdgeId);
  selectedEdgeIdRef.current = selectedEdgeId;
  const onRemoveEdgeRef = useRef(onRemoveEdge);
  onRemoveEdgeRef.current = onRemoveEdge;

  const handleSelectEdge = useCallback((edgeId) => {
    if (selectedEdgeIdRef.current === edgeId && onRemoveEdgeRef.current) {
      onRemoveEdgeRef.current(edgeId);
      setSelectedEdgeId(null);
    } else {
      setSelectedEdgeId(edgeId);
    }
  }, []);

  // Clear stale wire preview state when wiring stops
  useEffect(() => {
    if (!selectedTerminal) {
      setMouseWorldPos(null);
      setSnappedTerminal(null);
      lastPreviewRef.current = { x: null, z: null };
    }
  }, [selectedTerminal]);

  // Reset drag deduplicator when dragging ends
  useEffect(() => {
    if (!draggingId) {
      lastDragSnapRef.current = { id: null, x: null, z: null };
    }
  }, [draggingId]);

  // O(1) node lookup map
  const nodeMap = useMemo(() => {
    const m = new Map();
    for (const n of nodes) m.set(n.id, n);
    return m;
  }, [nodes]);

  // Derive active board color theme
  const activeBoard = useMemo(() => {
    if (boardColor && typeof boardColor === "object" && boardColor.matColor) return boardColor;
    if (typeof boardColor === "string") {
      const match = BOARD_COLORS.find((b) => b.id === boardColor);
      if (match) return match;
    }
    if (workbenchTheme && typeof workbenchTheme === "object" && workbenchTheme.matColor) {
      return {
        id: workbenchTheme.id,
        name: workbenchTheme.name,
        matColor: workbenchTheme.matColor,
        benchColor: workbenchTheme.benchColor,
        gridCell: workbenchTheme.cellColor,
        gridSection: workbenchTheme.sectionColor,
        matRoughness: workbenchTheme.matRoughness,
        matMetalness: workbenchTheme.matMetalness,
        canvasBg: workbenchTheme.canvasBg,
        fogColor: workbenchTheme.fogColor,
      };
    }
    return BOARD_COLORS[0]; // Default Modern Slate
  }, [boardColor, workbenchTheme]);

  const terminalWorldPos = useCallback(
    (nodeId, terminal) => {
      const n = nodeMap.get(nodeId);
      if (!n) return [0, 0.132, 0];
      return getTerminalWorldPos(n, terminal, draggingId === nodeId);
    },
    [nodeMap, draggingId]
  );

  const getEdgeColor = useCallback(
    (edge) => {
      if (edge.color) return edge.color;

      const srcNode = nodeMap.get(edge.sourceId);
      const pins = getResolvedPins(srcNode);
      const pin = pins.find((p) => p.terminal === edge.sourceTerminal);
      if (pin) {
        return getWireAutoColor(pin.role, pin.label);
      }

      if (edge.sourceTerminal === "a" || edge.sourceTerminal === "pos") return "#ff3838";
      if (edge.sourceTerminal === "b" || edge.sourceTerminal === "neg") return "#2ed573";

      return activeWireColor || "#2ed573";
    },
    [nodeMap, activeWireColor]
  );

  // Pre-calculate all available terminals ONLY while wiring
  const candidateTargets = useMemo(() => {
    if (!selectedTerminal) return [];
    const list = [];
    for (const n of nodes) {
      const pins = getResolvedPins(n);
      const pinsList =
        Array.isArray(pins) && pins.length > 0
          ? pins
          : [
              { terminal: "a", label: "Pin A", role: "gpio", xOffset: -0.19, zOffset: 0 },
              { terminal: "b", label: "Pin B", role: "gpio", xOffset: 0.19, zOffset: 0 },
            ];
      for (const p of pinsList) {
        if (n.id === selectedTerminal.nodeId && p.terminal === selectedTerminal.terminal) continue;
        list.push({
          nodeId: n.id,
          nodeName: n.name,
          terminal: p.terminal,
          label: p.label || p.terminal,
          role: p.role,
          pos: getTerminalWorldPos(n, p.terminal, draggingId === n.id),
        });
      }
    }
    return list;
  }, [nodes, draggingId, selectedTerminal]);

  const selectedStartPos = useMemo(() => {
    if (!selectedTerminal) return null;
    return terminalWorldPos(selectedTerminal.nodeId, selectedTerminal.terminal);
  }, [selectedTerminal, terminalWorldPos]);

  // Dynamic preview color based on the selected pin's role
  const previewWireColor = useMemo(() => {
    if (!selectedTerminal) return activeWireColor || "#2ed573";
    const srcNode = nodeMap.get(selectedTerminal.nodeId);
    const pins = getResolvedPins(srcNode);
    const pin = pins?.find((p) => p.terminal === selectedTerminal.terminal);
    return (pin && getWireAutoColor(pin.role, pin.label)) || activeWireColor || "#2ed573";
  }, [selectedTerminal, nodeMap, activeWireColor]);

  function handleGroundMove(e) {
    // Fast-path exit when idle — avoids 60-144Hz React re-renders just moving mouse over board
    if ((!draggingId && !selectedTerminal) || !e.point) return;

    if (draggingId) {
      const gx = Math.round(e.point.x / 0.25) * 0.25;
      const gz = Math.round(e.point.z / 0.25) * 0.25;
      const prev = lastDragSnapRef.current;
      if (prev.id !== draggingId || prev.x !== gx || prev.z !== gz) {
        lastDragSnapRef.current = { id: draggingId, x: gx, z: gz };
        onDragMove(draggingId, gx, gz);
      }
      return;
    }

    // Smooth magnetic snapping to candidate pins when wiring
    if (selectedTerminal && candidateTargets.length > 0) {
      let bestDistSq = 0.44 * 0.44;
      let bestTarget = null;

      for (const cand of candidateTargets) {
        const dx = cand.pos[0] - e.point.x;
        const dz = cand.pos[2] - e.point.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestTarget = cand;
        }
      }

      if (bestTarget) {
        if (
          !snappedTerminal ||
          snappedTerminal.nodeId !== bestTarget.nodeId ||
          snappedTerminal.terminal !== bestTarget.terminal
        ) {
          setSnappedTerminal(bestTarget);
          setMouseWorldPos(bestTarget.pos);
        }
        return;
      }
    }

    if (snappedTerminal) setSnappedTerminal(null);
    const lp = lastPreviewRef.current;
    if (lp.x === null || Math.abs(lp.x - e.point.x) > 0.03 || Math.abs(lp.z - e.point.z) > 0.03) {
      lastPreviewRef.current = { x: e.point.x, z: e.point.z };
      setMouseWorldPos([e.point.x, 0.16, e.point.z]);
    }
  }

  function handleGroundUp() {
    if (draggingId) onDragEnd();
  }

  function handleGroundLeave() {
    if (draggingId) onDragEnd();
  }

  function handleGroundClick() {
    if (selectedTerminal) {
      if (snappedTerminal) {
        onTerminalClick(snappedTerminal.nodeId, snappedTerminal.terminal);
        setSnappedTerminal(null);
      } else {
        onCancelWire?.();
      }
    } else {
      setSelectedEdgeId(null);
    }
  }

  const selectedTerminalKey = selectedTerminal ? `${selectedTerminal.nodeId}::${selectedTerminal.terminal}` : null;
  const snappedTerminalKey = snappedTerminal ? `${snappedTerminal.nodeId}::${snappedTerminal.terminal}` : null;

  return (
    <Canvas
      camera={{ position: [2.5, 4.2, 5.8], fov: 42 }}
      dpr={dpr}
      shadows={shadowsEnabled}
      gl={{
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.2,
        antialias: !isLowEnd,
        powerPreference: isLowEnd ? "low-power" : "high-performance",
        stencil: false,
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        if (selectedTerminal) {
          onCancelWire?.();
        }
      }}
    >
      <color attach="background" args={[activeBoard.canvasBg || "#080c10"]} />
      <fog attach="fog" args={[activeBoard.fogColor || "#080c10", 14, 32]} />

      <ambientLight intensity={isLowEnd ? 0.72 : 0.48} />
      <hemisphereLight args={["#ffffff", "#121820", 0.4]} />

      {/* Main Studio Key Light */}
      <directionalLight
        position={[6, 9, 4]}
        intensity={2.2}
        castShadow={shadowsEnabled}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-near={1}
        shadow-camera-far={22}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-6, 4, -4]} intensity={0.4} color="#5f8ab8" />
      <directionalLight position={[0, 4, -6]} intensity={0.55} color="#45d8c4" />

      <CameraCapture cameraRef={cameraRef} />

      {/* Workbench Base Platform */}
      <mesh position={[0, -0.2, 0]} receiveShadow={shadowsEnabled} raycast={() => null}>
        <boxGeometry args={[16, 0.38, 12]} />
        <meshStandardMaterial
          color={activeBoard.benchColor || "#1a2230"}
          roughness={0.45}
          metalness={0.2}
        />
      </mesh>

      {/* Electronics Working Mat Surface */}
      <mesh position={[0, 0.005, 0]} receiveShadow={shadowsEnabled} raycast={() => null}>
        <boxGeometry args={[12.4, 0.03, 12.4]} />
        <meshStandardMaterial
          color={activeBoard.matColor || "#141c28"}
          roughness={activeBoard.matRoughness ?? 0.52}
          metalness={activeBoard.matMetalness ?? 0.14}
        />
      </mesh>

      {isLowEnd ? (
        <gridHelper
          args={[12, 24, activeBoard.gridSection || "#38bdf8", activeBoard.gridCell || "#1e2c40"]}
          position={[0, 0.022, 0]}
        />
      ) : (
        <Grid
          args={[12, 12]}
          cellSize={0.5}
          cellThickness={0.6}
          cellColor={activeBoard.gridCell || "#1e2c40"}
          sectionSize={2.5}
          sectionThickness={1.2}
          sectionColor={activeBoard.gridSection || "#38bdf8"}
          fadeDistance={14}
          fadeStrength={1.5}
          position={[0, 0.022, 0]}
        />
      )}

      {/* Fully raycastable transparent floor plane */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerMove={handleGroundMove}
        onPointerUp={handleGroundUp}
        onPointerLeave={handleGroundLeave}
        onClick={handleGroundClick}
      >
        <planeGeometry args={[60, 60]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {nodes.map((n) => (
        <PlacedPart3D
          key={n.id}
          node={n}
          isDragging={draggingId === n.id}
          onDragStart={onDragStart}
          onRemove={onRemove}
          onTerminalClick={onTerminalClick}
          onToggle={onToggle}
          onOpenCode={onOpenCode}
          powered={poweredIds ? poweredIds.has(n.id) : false}
          reading={readings ? readings[n.id] : null}
          selectedTerminalKey={selectedTerminalKey}
          snappedTerminalKey={snappedTerminalKey}
        />
      ))}

      {edges.map((e) => {
        const srcNode = nodeMap.get(e.sourceId);
        const tgtNode = nodeMap.get(e.targetId);
        if (!srcNode || !tgtNode) return null;

        const start = terminalWorldPos(e.sourceId, e.sourceTerminal);
        const end = terminalWorldPos(e.targetId, e.targetTerminal);
        const wireColor = getEdgeColor(e);
        const isPowered = poweredIds ? (poweredIds.has(e.sourceId) || poweredIds.has(e.targetId)) : false;
        const isSelected = selectedEdgeId === e.id;

        return (
          <Wire3D
            key={e.id}
            edgeId={e.id}
            start={start}
            end={end}
            color={wireColor}
            powered={isPowered}
            selected={isSelected}
            onSelectEdge={handleSelectEdge}
          />
        );
      })}

      {/* Dynamic 3D Live Wire Preview while drawing */}
      {selectedTerminal && selectedStartPos && mouseWorldPos && (
        <Wire3D
          start={selectedStartPos}
          end={mouseWorldPos}
          color={previewWireColor}
          isPreview
        />
      )}

      <OrbitControls
        makeDefault
        enabled={!draggingId && !selectedTerminal}
        enableDamping
        dampingFactor={0.08}
        minDistance={2.0}
        maxDistance={15}
        maxPolarAngle={Math.PI / 2.05}
      />
    </Canvas>
  );
}
