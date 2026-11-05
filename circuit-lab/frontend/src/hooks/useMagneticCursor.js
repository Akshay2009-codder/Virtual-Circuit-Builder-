/**
 * Magnetic Snap Cursor Effect Hook & Finder for 3D Wire Terminals
 */
import { useState, useEffect } from "react";

export function useMagneticCursor(targetTerminals = []) {
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMove = (e) => {
      setCursorPos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener("mousemove", handleMove);
    return () => window.removeEventListener("mousemove", handleMove);
  }, []);

  return cursorPos;
}

/**
 * Finds the nearest target terminal within a 3D magnetic snap radius
 * @param {[number, number, number]|{x:number, z:number}} worldPoint - Current 3D ground hit point
 * @param {Array<{nodeId: string, terminal: string, pos: [number, number, number], label?: string, role?: string}>} targetTerminals
 * @param {number} snapRadius - Magnetic snap radius in 3D world units (default 0.45)
 * @returns {object|null} The snapped target terminal, or null if none within range
 */
export function findMagneticTarget(worldPoint, targetTerminals = [], snapRadius = 0.45) {
  if (!worldPoint || !Array.isArray(targetTerminals) || targetTerminals.length === 0) return null;
  const px = Array.isArray(worldPoint) ? worldPoint[0] : worldPoint.x;
  const pz = Array.isArray(worldPoint) ? worldPoint[2] : worldPoint.z;

  if (typeof px !== "number" || typeof pz !== "number") return null;

  let best = null;
  let minDist = Infinity;

  for (const t of targetTerminals) {
    if (!t || !Array.isArray(t.pos)) continue;
    const dx = t.pos[0] - px;
    const dz = t.pos[2] - pz;
    const dist = Math.hypot(dx, dz);
    if (dist < snapRadius && dist < minDist) {
      minDist = dist;
      best = { ...t, distance: dist };
    }
  }
  return best;
}
