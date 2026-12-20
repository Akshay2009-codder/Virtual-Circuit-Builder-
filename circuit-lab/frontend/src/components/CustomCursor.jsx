import { useEffect, useRef } from "react";
import { usePerformance } from "../context/PerformanceContext";

const INTERACTIVE_SELECTOR = "a, button, [draggable='true'], input, textarea, select, .cursor-hover";

// Zero-React-render GPU-composited custom cursor using direct DOM transforms.
// Automatically disabled on low-end/touch devices so native OS hardware cursor has 0ms lag.
export default function CustomCursor() {
  const { customCursorEnabled } = usePerformance();
  const dotRef = useRef(null);
  const ringRef = useRef(null);

  useEffect(() => {
    if (!customCursorEnabled || typeof window === "undefined") {
      document.body.classList.remove("custom-cursor-active");
      return;
    }

    const isTouchOnly =
      window.matchMedia("(pointer: coarse)").matches &&
      !window.matchMedia("(pointer: fine)").matches;
    if (isTouchOnly) {
      document.body.classList.remove("custom-cursor-active");
      return;
    }

    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!dot || !ring) return;

    document.body.classList.add("custom-cursor-active");

    let targetX = -100;
    let targetY = -100;
    let ringX = -100;
    let ringY = -100;
    let visible = false;
    let hovering = false;
    let rafId = 0;
    let lastHoverCheck = 0;

    function tick() {
      rafId = 0;
      dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) scale(${hovering ? 0 : 1})`;

      const dx = targetX - ringX;
      const dy = targetY - ringY;
      if (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25) {
        ringX += dx * 0.24;
        ringY += dy * 0.24;
        rafId = requestAnimationFrame(tick);
      } else {
        ringX = targetX;
        ringY = targetY;
      }
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) scale(${hovering ? 1 : 0.45})`;
    }

    function scheduleTick() {
      if (!rafId) rafId = requestAnimationFrame(tick);
    }

    function handleMove(e) {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        visible = true;
        ringX = targetX;
        ringY = targetY;
        dot.style.opacity = "1";
        ring.style.opacity = "1";
      }

      const now = performance.now();
      if (now - lastHoverCheck > 80) {
        lastHoverCheck = now;
        hovering = Boolean(e.target?.closest?.(INTERACTIVE_SELECTOR));
      }
      scheduleTick();
    }

    function handleLeave() {
      visible = false;
      dot.style.opacity = "0";
      ring.style.opacity = "0";
    }

    function handleEnter() {
      visible = true;
      dot.style.opacity = "1";
      ring.style.opacity = "1";
    }

    window.addEventListener("mousemove", handleMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", handleLeave);
    document.documentElement.addEventListener("mouseenter", handleEnter);

    return () => {
      window.removeEventListener("mousemove", handleMove);
      document.documentElement.removeEventListener("mouseleave", handleLeave);
      document.documentElement.removeEventListener("mouseenter", handleEnter);
      document.body.classList.remove("custom-cursor-active");
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [customCursorEnabled]);

  if (!customCursorEnabled) return null;

  return (
    <div className="custom-cursor-container" aria-hidden="true">
      <div ref={dotRef} className="cursor-core" style={{ opacity: 0 }} />
      <div ref={ringRef} className="cursor-ring" style={{ opacity: 0 }} />
    </div>
  );
}
