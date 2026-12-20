import { memo, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { MODEL_BY_TYPE } from "../3d/PartModels";
import { CATEGORY_COLOR } from "../../constants/categoryColors";
import { DEFAULT_COMPONENT_PINS, getResolvedPins } from "../../constants/defaultComponentPins";

// Shared lightweight geometries for soft floor shadow & LED glow halos (zero shader/render-target cost)
const SHADOW_DISC_GEO = new THREE.CircleGeometry(0.55, 16);
const SHADOW_DISC_MAT = new THREE.MeshBasicMaterial({
  color: "#000000",
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
});
const GLOW_HALO_GEO = new THREE.SphereGeometry(0.22, 12, 10);
const HIT_DISC_SMALL_GEO = new THREE.CircleGeometry(0.72, 16);
const HIT_DISC_LARGE_GEO = new THREE.CircleGeometry(1.1, 16);
const HIT_PIN_GEO = new THREE.CylinderGeometry(0.075, 0.075, 0.18, 8);
const HIT_LEAD_GEO = new THREE.CylinderGeometry(0.09, 0.09, 0.18, 8);
const RING_PIN_GEO = new THREE.RingGeometry(0.035, 0.075, 14);
const RING_LEAD_GEO = new THREE.RingGeometry(0.04, 0.085, 14);
const INVISIBLE_MAT = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
const PAD_MAT = new THREE.MeshStandardMaterial({ color: "#1a232e", roughness: 0.45, metalness: 0.5 });

const SCALE = 0.34;
const TERMINAL_OFFSET = 0.19;

// Boards (ESP32 etc) have many pins laid out in two columns instead of the
// simple left/right pair every other part uses.
const BOARD_X_OFFSET = 0.255;
const BOARD_PIN_PITCH = 0.051;

const PIN_ROLE_COLOR = {
  power: "#ff4757",
  ground: "#4a4a4a",
  gpio: "#45d8c4",
};

// Parts where terminal order actually matters in real life. Terminal "a"
// (left) is treated as positive/anode, "b" (right) as negative/cathode -
// matches real red/black wire convention and gives a visual +/- marker.
const POLARIZED_KEYS = new Set([
  "battery_9v",
  "battery_aa",
  "solar_panel",
  "led",
  "capacitor_electrolytic",
  "coin_cell",
  "bench_power_supply",
  "usb_power",
  "rgb_led",
  "lithium_battery",
  "power_bank",
]);

const TOGGLE_KEYS = new Set(["switch", "dip_switch", "rocker_switch", "slide_switch", "limit_switch", "reed_switch"]);

// How quickly the part glides toward its target position/lift each frame.
// Higher = snappier, lower = floatier. 0.2 lands in ~150-200ms, no
// perceptible lag behind the cursor while dragging, but no more hard snaps.
const LERP_SPEED = 0.22;

function PlacedPart3D({
  node,
  isDragging,
  onDragStart,
  onRemove,
  onTerminalClick,
  onToggle,
  onOpenCode,
  selectedTerminalKey = null,
  snappedTerminalKey = null,
  isTerminalSelected,
  powered,
  reading,
  previewMode = false,
}) {
  const [hovered, setHovered] = useState(false);
  const [hoveredPin, setHoveredPin] = useState(null);
  const [labelOpen, setLabelOpen] = useState(false);
  const Model =
    (node.key && MODEL_BY_TYPE[node.key]) ||
    (node.modelType && MODEL_BY_TYPE[node.modelType]) ||
    (node.category && MODEL_BY_TYPE[node.category]) ||
    MODEL_BY_TYPE.resistor;
  const accent = CATEGORY_COLOR[node.category] || "#45d8c4";
  const lifted = isDragging;
  const isLed = node.key === "led";
  const isPolarized = POLARIZED_KEYS.has(node.key);
  const isToggleable = TOGGLE_KEYS.has(node.key);
  const isOn = node.on !== false; // default on
  const labelColor = powered ? "#3ddc84" : accent;

  // Memoize heavy inner 3D model tree so hovering pins or selecting wires doesn't reconcile 50+ meshes
  const renderedModel = useMemo(
    () =>
      Model ? (
        <Model
          lit={isLed ? powered : undefined}
          on={isToggleable ? isOn : undefined}
          node={node}
          modelType={node.modelType}
          partKey={node.key}
          name={node.name}
        />
      ) : null,
    [Model, isLed, powered, isToggleable, isOn, node.modelType, node.key, node.name]
  );

  // Resolve pins once per node change
  const effectivePins = useMemo(() => getResolvedPins(node), [node]);
  const hasBoardPins = Array.isArray(effectivePins) && effectivePins.length > 0;
  const isCodeable = !previewMode && node.category === "board" && typeof onOpenCode === "function";

  // Precompute pin positions once so drag/render never re-filters arrays per pin
  const resolvedPinPositions = useMemo(() => {
    if (!hasBoardPins) return [];
    const leftCol = effectivePins.filter((p) => p.side === "left");
    const rightCol = effectivePins.filter((p) => p.side !== "left");
    return effectivePins.map((pin) => {
      if (typeof pin.xOffset === "number" && typeof pin.zOffset === "number") {
        return { pin, xPos: pin.xOffset, zPos: pin.zOffset };
      }
      const col = pin.side === "left" ? leftCol : rightCol;
      const count = col.length;
      const idxInCol = pin.order ?? col.findIndex((p) => p.terminal === pin.terminal);
      return {
        pin,
        xPos: pin.side === "left" ? -BOARD_X_OFFSET : BOARD_X_OFFSET,
        zPos: (idxInCol - (count - 1) / 2) * BOARD_PIN_PITCH,
      };
    });
  }, [effectivePins, hasBoardPins]);

  const groupRef = useRef(null);
  const initedRef = useRef(false);
  const liftRef = useRef(null);

  useFrame(() => {
    const g = groupRef.current;
    if (!g) return;
    const targetX = Number.isFinite(node.x) ? node.x : 0;
    const targetZ = Number.isFinite(node.z) ? node.z : 0;
    const targetLift = lifted ? 0.24 : 0.12;
    const l = liftRef.current;

    if (!initedRef.current) {
      g.position.set(targetX, 0, targetZ);
      if (l) l.position.y = targetLift;
      initedRef.current = true;
      return;
    }

    const dx = targetX - g.position.x;
    const dz = targetZ - g.position.z;
    if (Math.abs(dx) > 0.0005) g.position.x += dx * LERP_SPEED;
    else g.position.x = targetX;

    if (Math.abs(dz) > 0.0005) g.position.z += dz * LERP_SPEED;
    else g.position.z = targetZ;

    if (l) {
      const dy = targetLift - l.position.y;
      if (Math.abs(dy) > 0.0005) l.position.y += dy * LERP_SPEED;
      else l.position.y = targetLift;
    }
  });

  function getClosestTerminal(clickPoint) {
    if (!clickPoint) return hasBoardPins ? effectivePins[0]?.terminal : "a";

    const clickX = clickPoint.x;
    const clickZ = clickPoint.z;

    if (hasBoardPins) {
      let closestPin = resolvedPinPositions[0]?.pin || effectivePins[0];
      let minDist = Infinity;

      for (const { pin, xPos, zPos } of resolvedPinPositions) {
        const dx = clickX - (node.x + xPos);
        const dz = clickZ - (node.z + zPos);
        const dist = dx * dx + dz * dz;
        if (dist < minDist) {
          minDist = dist;
          closestPin = pin;
        }
      }
      return closestPin.terminal;
    } else {
      const posXA = node.x - TERMINAL_OFFSET;
      const posXB = node.x + TERMINAL_OFFSET;
      const distA = (clickX - posXA) ** 2 + (clickZ - node.z) ** 2;
      const distB = (clickX - posXB) ** 2 + (clickZ - node.z) ** 2;
      return distA <= distB ? "a" : "b";
    }
  }

  return (
    <group ref={groupRef}>
      {/* Lightweight soft contact shadow disc beneath component (zero extra render passes) */}
      <mesh
        geometry={SHADOW_DISC_GEO}
        material={SHADOW_DISC_MAT}
        position={[0, 0.019, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={hasBoardPins ? [1.9, 1.3, 1] : [1.15, 0.85, 1]}
        raycast={() => null}
      />

      {/* Lightweight emissive glow halo for powered LEDs/parts (no dynamic shader-recompiling pointLights) */}
      {powered && (
        <mesh
          geometry={GLOW_HALO_GEO}
          position={[0, 0.28, 0]}
          scale={isLed ? 1.35 : 0.8}
          raycast={() => null}
        >
          <meshBasicMaterial
            color={isLed ? "#ff5555" : "#3ddc84"}
            transparent
            opacity={isLed ? 0.24 : 0.12}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Stage Mounting Pad beneath the part */}
      <mesh position={[0, 0.01, 0]} material={PAD_MAT} raycast={() => null}>
        <boxGeometry args={[hasBoardPins ? 1.8 : 1.1, 0.015, hasBoardPins ? 1.2 : 0.8]} />
      </mesh>

      {/* Primary interactive drag & direct component wire handle */}
      <mesh
        geometry={hasBoardPins ? HIT_DISC_LARGE_GEO : HIT_DISC_SMALL_GEO}
        material={INVISIBLE_MAT}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.02, 0]}
        onPointerDown={(e) => {
          e.stopPropagation();
          onDragStart(node.id);
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (isToggleable) {
            onToggle(node.id);
          } else {
            const closest = getClosestTerminal(e.point);
            onTerminalClick(node.id, closest);
          }
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          setLabelOpen((o) => !o);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
      />

      {/* 3D Model group - Clicking directly on the actual 3D component model connects a wire to it */}
      <group
        ref={liftRef}
        scale={SCALE}
        position={[0, 0.12, 0]}
        onClick={(e) => {
          e.stopPropagation();
          if (isToggleable) {
            onToggle(node.id);
          } else {
            const closest = getClosestTerminal(e.point);
            onTerminalClick(node.id, closest);
          }
        }}
      >
        {renderedModel}
      </group>

      {/* direct pin connection hit areas (connects directly to component pins like real life) */}
      {hasBoardPins
        ? resolvedPinPositions.map(({ pin, xPos, zPos }) => {
            const pinKey = `${node.id}::${pin.terminal}`;
            const selected =
              selectedTerminalKey === pinKey ||
              snappedTerminalKey === pinKey ||
              (isTerminalSelected ? isTerminalSelected(node.id, pin.terminal) : false);
            const liftY = isDragging ? 0.252 : 0.132;
            const pos = [xPos, liftY, zPos];
            return (
              <group key={pin.terminal}>
                {/* Invisible hit box surrounding header pin / lead */}
                <mesh
                  geometry={HIT_PIN_GEO}
                  material={INVISIBLE_MAT}
                  position={pos}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onTerminalClick(node.id, pin.terminal);
                  }}
                  onPointerOver={(e) => {
                    e.stopPropagation();
                    setHoveredPin(pin.terminal);
                  }}
                  onPointerOut={(e) => {
                    e.stopPropagation();
                    setHoveredPin((curr) => (curr === pin.terminal ? null : curr));
                  }}
                />

                {/* Glowing ring when pin is hovered or selected for wiring */}
                {(selected || hoveredPin === pin.terminal) && (
                  <mesh geometry={RING_PIN_GEO} position={[pos[0], pos[1] + 0.02, pos[2]]} rotation={[-Math.PI / 2, 0, 0]}>
                    <meshBasicMaterial
                      color={selected ? "#2fd66f" : "#38bdf8"}
                      side={2}
                      transparent
                      opacity={0.95}
                    />
                  </mesh>
                )}
              </group>
            );
          })
        : ["a", "b"].map((t, i) => {
            const leadKey = `${node.id}::${t}`;
            const selected =
              selectedTerminalKey === leadKey ||
              snappedTerminalKey === leadKey ||
              (isTerminalSelected ? isTerminalSelected(node.id, t) : false);
            const liftY = isDragging ? 0.28 : 0.16;
            const pos = [i === 0 ? -TERMINAL_OFFSET : TERMINAL_OFFSET, liftY, 0];
            return (
              <group key={t}>
                {/* Invisible hit box for direct lead/terminal clicking */}
                <mesh
                  geometry={HIT_LEAD_GEO}
                  material={INVISIBLE_MAT}
                  position={pos}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onTerminalClick(node.id, t);
                  }}
                  onPointerOver={(e) => {
                    e.stopPropagation();
                    setHoveredPin(t);
                  }}
                  onPointerOut={(e) => {
                    e.stopPropagation();
                    setHoveredPin((curr) => (curr === t ? null : curr));
                  }}
                />

                {/* Glowing ring when lead is hovered or selected for wiring */}
                {(selected || hoveredPin === t) && (
                  <mesh geometry={RING_LEAD_GEO} position={[pos[0], pos[1] + 0.02, pos[2]]} rotation={[-Math.PI / 2, 0, 0]}>
                    <meshBasicMaterial
                      color={selected ? "#2fd66f" : "#38bdf8"}
                      side={2}
                      transparent
                      opacity={0.95}
                    />
                  </mesh>
                )}
              </group>
            );
          })}

      {/* Small persistent "open code" badge for boards - stays available even
          with the label closed, since double-click no longer opens code
          directly. Styled with an explicit color, not left to external CSS. */}
      {isCodeable && !labelOpen && (
        <Html position={[0, 1.15, 0]} center distanceFactor={8}>
          <button
            className="part3d-code-badge"
            onClick={(e) => {
              e.stopPropagation();
              onOpenCode(node.id);
            }}
            title={`Edit code for ${node.name}`}
            style={{ color: labelColor, borderColor: labelColor }}
          >
            {"</>"}
          </button>
        </Html>
      )}

      {labelOpen && (
        <Html position={[0, 1.15, 0]} center distanceFactor={8}>
          <div
            className="part3d-label"
            style={{ borderColor: powered ? "#3ddc84" : accent }}
          >
            <span className="part3d-label-dot" style={{ background: powered ? "#3ddc84" : accent }} />
            <div className="part3d-label-text">
              <span className="part3d-label-name" style={{ color: labelColor }}>
                {node.name}
              </span>
              {reading && reading.state === "on" ? (
                <span className="part3d-label-value" style={{ color: "#3ddc84" }}>
                  {reading.voltage.toFixed(2)}V · {reading.current_mA.toFixed(1)}mA
                </span>
              ) : (
                node.unit && (
                  <span className="part3d-label-value" style={{ color: "var(--text-faint, #6c7a85)" }}>
                    {node.default_value} {node.unit}
                  </span>
                )
              )}
            </div>
            {isCodeable && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenCode(node.id);
                }}
                title="Edit code"
                style={{ marginRight: 2, color: labelColor }}
              >
                {"</>"}
              </button>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRemove(node.id);
              }}
              title="Remove"
            >
              ×
            </button>
          </div>
          {isToggleable && (
            <button
              className="part3d-toggle"
              style={{ background: isOn ? "#2fd66f" : "#ff4757" }}
              onClick={(e) => {
                e.stopPropagation();
                onToggle(node.id);
              }}
            >
              {isOn ? "ON" : "OFF"}
            </button>
          )}
        </Html>
      )}
    </group>
  );
}

export default memo(PlacedPart3D);