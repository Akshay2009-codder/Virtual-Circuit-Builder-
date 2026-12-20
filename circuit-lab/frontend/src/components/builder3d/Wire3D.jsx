import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Html } from "@react-three/drei";
import * as THREE from "three";

// Shared GPU geometries & materials for connector boots across all wires
const BOOT_HOUSING_GEO = new THREE.BoxGeometry(0.028, 0.048, 0.028);
const BOOT_COLLAR_GEO = new THREE.BoxGeometry(0.029, 0.014, 0.029);
const BOOT_CRIMP_GEO = new THREE.CylinderGeometry(0.012, 0.012, 0.008, 6);
const BOOT_TIP_GEO = new THREE.CylinderGeometry(0.013, 0.013, 0.018, 6);
const PREVIEW_RING_GEO = new THREE.RingGeometry(0.03, 0.065, 12);

const BOOT_HOUSING_MAT = new THREE.MeshStandardMaterial({ color: "#182028", roughness: 0.35, metalness: 0.25 });
const BOOT_CRIMP_MAT = new THREE.MeshStandardMaterial({ color: "#c9d1d9", roughness: 0.2, metalness: 0.9 });
const BOOT_TIP_MAT = new THREE.MeshStandardMaterial({ color: "#d4af37", roughness: 0.2, metalness: 0.9 });

// Cache collar materials by color to avoid leaking/recompiling materials across wires
const collarMatCache = new Map();
function getCollarMat(color) {
  let mat = collarMatCache.get(color);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.4 });
    collarMatCache.set(color, mat);
  }
  return mat;
}

const ConnectorBoot = memo(function ConnectorBoot({ position, color }) {
  const collarMat = getCollarMat(color);
  return (
    <group position={position}>
      <mesh geometry={BOOT_HOUSING_GEO} material={BOOT_HOUSING_MAT} position={[0, 0.012, 0]} raycast={() => null} />
      <mesh geometry={BOOT_COLLAR_GEO} material={collarMat} position={[0, 0.032, 0]} raycast={() => null} />
      <mesh geometry={BOOT_CRIMP_GEO} material={BOOT_CRIMP_MAT} position={[0, 0.042, 0]} raycast={() => null} />
      <mesh geometry={BOOT_TIP_GEO} material={BOOT_TIP_MAT} position={[0, -0.012, 0]} raycast={() => null} />
    </group>
  );
});

function Wire3D({
  edgeId = null,
  start,
  startPos,
  end,
  endPos,
  color = "#2fd66f",
  powered = false,
  selected = false,
  isSelected = false,
  isPreview = false,
  onClick = null,
  onSelectEdge = null,
}) {
  const [hovered, setHovered] = useState(false);

  const activeSelected = selected || isSelected;
  const rawStart = start || startPos || [0, 0.16, 0];
  const rawEnd = end || endPos || [0, 0.16, 0];
  const sx = typeof rawStart[0] === "number" ? rawStart[0] : 0;
  const sy = typeof rawStart[1] === "number" ? rawStart[1] : 0.16;
  const sz = typeof rawStart[2] === "number" ? rawStart[2] : 0;
  const ex = typeof rawEnd[0] === "number" ? rawEnd[0] : 0;
  const ey = typeof rawEnd[1] === "number" ? rawEnd[1] : 0.16;
  const ez = typeof rawEnd[2] === "number" ? rawEnd[2] : 0;

  const { tubeGeometry, startVec, endVec, midPoint } = useMemo(() => {
    const s = new THREE.Vector3(sx, sy, sz);
    const e = new THREE.Vector3(ex, ey, ez);
    const dist = s.distanceTo(e);

    const lift = Math.min(0.38, 0.09 + dist * 0.12);
    const cp1 = new THREE.Vector3(s.x, s.y + lift, s.z);
    const cp2 = new THREE.Vector3(e.x, e.y + lift, e.z);

    const curve = new THREE.CubicBezierCurve3(s, cp1, cp2, e);
    const radius = isPreview ? 0.007 : 0.0095;
    // Leaner segment counts keep wires silky smooth with ~40% fewer GPU triangles
    const geo = new THREE.TubeGeometry(curve, isPreview ? 12 : 16, radius, isPreview ? 5 : 6, false);

    const midP = curve.getPoint(0.5);

    return { tubeGeometry: geo, startVec: s, endVec: e, midPoint: midP };
  }, [sx, sy, sz, ex, ey, ez, isPreview]);

  // Dispose replaced GPU geometry to prevent memory leaks during dragging / live wiring
  useEffect(() => {
    return () => {
      tubeGeometry?.dispose();
    };
  }, [tubeGeometry]);

  const activeColor = activeSelected ? "#ffffff" : hovered ? "#ff4757" : color;
  const interactive = Boolean(onSelectEdge || onClick) && !isPreview;
  const triggerClick = () => {
    if (onSelectEdge && edgeId !== null) onSelectEdge(edgeId);
    else if (onClick) onClick();
  };

  return (
    <group>
      <mesh
        geometry={tubeGeometry}
        castShadow={false}
        receiveShadow={false}
        raycast={isPreview ? () => null : undefined}
        onPointerOver={
          interactive
            ? (e) => {
                e.stopPropagation();
                setHovered(true);
              }
            : undefined
        }
        onPointerOut={interactive ? () => setHovered(false) : undefined}
        onClick={
          interactive
            ? (e) => {
                e.stopPropagation();
                triggerClick();
              }
            : undefined
        }
      >
        <meshStandardMaterial
          color={activeColor}
          roughness={0.28}
          metalness={0.25}
          emissive={powered || isPreview || activeSelected || hovered ? activeColor : "#000000"}
          emissiveIntensity={hovered ? 1.5 : isPreview ? 0.9 : activeSelected ? 1.3 : powered ? 0.55 : 0}
          transparent={isPreview}
          opacity={isPreview ? 0.85 : 1.0}
        />
      </mesh>

      {!isPreview && (
        <>
          <ConnectorBoot position={[startVec.x, startVec.y, startVec.z]} color={activeColor} />
          <ConnectorBoot position={[endVec.x, endVec.y, endVec.z]} color={activeColor} />
        </>
      )}

      {isPreview && (
        <mesh
          geometry={PREVIEW_RING_GEO}
          position={[endVec.x, endVec.y + 0.015, endVec.z]}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={() => null}
        >
          <meshBasicMaterial color={activeColor} side={2} transparent opacity={0.85} />
        </mesh>
      )}

      {hovered && interactive && (
        <Html position={[midPoint.x, midPoint.y + 0.06, midPoint.z]} center distanceFactor={9}>
          <button
            onClick={(e) => {
              e.stopPropagation();
              triggerClick();
            }}
            style={{
              background: "#ff4757",
              color: "#ffffff",
              border: "1px solid #ff6b81",
              borderRadius: "12px",
              padding: "3px 8px",
              fontSize: "10px",
              fontWeight: 700,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            Disconnect ✕
          </button>
        </Html>
      )}
    </group>
  );
}

export default memo(Wire3D);
