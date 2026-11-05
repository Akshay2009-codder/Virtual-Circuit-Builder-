import { useEffect, useState, useCallback, useRef } from "react";
import { motion, useMotionValue, useSpring, AnimatePresence } from "framer-motion";
import { usePerformance } from "../context/PerformanceContext";

const INTERACTIVE_SELECTOR = "a, button, [draggable='true'], input, textarea, select, .cursor-hover";
let sparkId = 0;

export default function CustomCursor() {
  const { customCursorEnabled } = usePerformance();
  const [enabled, setEnabled] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [sparks, setSparks] = useState([]);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);

  // Smooth springs for cursor followers - silky smooth comet trail & reticle
  const t1x = useSpring(mouseX, { damping: 24, stiffness: 280, mass: 0.3 });
  const t1y = useSpring(mouseY, { damping: 24, stiffness: 280, mass: 0.3 });
  const ringX = useSpring(mouseX, { damping: 26, stiffness: 240, mass: 0.3 });
  const ringY = useSpring(mouseY, { damping: 26, stiffness: 240, mass: 0.3 });

  const lastTargetCheckRef = useRef(0);
  const rafCheckRef = useRef(null);

  // Spawns bursting electric sparks on click, kept contained in viewport
  const spawnSpark = useCallback((x, y) => {
    const id = sparkId++;
    setSparks((s) => (s.length > 8 ? [...s.slice(-6), { id, x, y }] : [...s, { id, x, y }]));
    setTimeout(() => setSparks((s) => s.filter((sp) => sp.id !== id)), 350);
  }, []);

  useEffect(() => {
    // Only disable if device is pure touch without fine pointer capability
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches &&
      !window.matchMedia("(pointer: fine)").matches
    ) {
      setEnabled(false);
      document.body.classList.remove("custom-cursor-active");
      return;
    }

    // Always preserve and contain the cursor animation
    setEnabled(true);
    document.body.classList.add("custom-cursor-active");

    function handleMove(e) {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
      setIsVisible(true);

      // Throttle checking DOM ancestry to avoid layout thrashing
      const now = performance.now();
      if (now - lastTargetCheckRef.current > 40) {
        lastTargetCheckRef.current = now;
        if (rafCheckRef.current) cancelAnimationFrame(rafCheckRef.current);
        rafCheckRef.current = requestAnimationFrame(() => {
          setIsHovering(Boolean(e.target && e.target.closest && e.target.closest(INTERACTIVE_SELECTOR)));
        });
      }
    }

    function handleDown(e) {
      spawnSpark(e.clientX, e.clientY);
    }

    function handleLeaveWindow() {
      setIsVisible(false);
    }

    function handleEnterWindow() {
      setIsVisible(true);
    }

    window.addEventListener("mousemove", handleMove, { passive: true });
    window.addEventListener("mousedown", handleDown, { passive: true });
    document.documentElement.addEventListener("mouseleave", handleLeaveWindow);
    document.documentElement.addEventListener("mouseenter", handleEnterWindow);

    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mousedown", handleDown);
      document.documentElement.removeEventListener("mouseleave", handleLeaveWindow);
      document.documentElement.removeEventListener("mouseenter", handleEnterWindow);
      document.body.classList.remove("custom-cursor-active");
      if (rafCheckRef.current) cancelAnimationFrame(rafCheckRef.current);
    };
  }, [mouseX, mouseY, spawnSpark]);

  // Keep cursor enabled and don't remove it
  if (!enabled || customCursorEnabled === false) return null;

  return (
    <div
      className="custom-cursor-container"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        pointerEvents: "none",
        overflow: "hidden",
        zIndex: 99999,
      }}
      aria-hidden="true"
    >
      {/* Comet trail dot */}
      <motion.div
        className="cursor-trail"
        style={{ translateX: t1x, translateY: t1y }}
        animate={{ opacity: isVisible ? 0.55 : 0 }}
        transition={{ duration: 0.1 }}
      />

      {/* Core reticle dot */}
      <motion.div
        className="cursor-core"
        style={{ translateX: mouseX, translateY: mouseY }}
        animate={{ opacity: isVisible ? 1 : 0, scale: isHovering ? 0 : 1 }}
        transition={{ duration: 0.12 }}
      />

      {/* Hover ring */}
      <motion.div
        className="cursor-ring"
        style={{ translateX: ringX, translateY: ringY }}
        animate={{
          opacity: isVisible ? 1 : 0,
          scale: isHovering ? 1 : 0.45,
        }}
        transition={{ duration: 0.15 }}
      />

      {/* Contained click burst sparks */}
      <AnimatePresence>
        {sparks.map((s) =>
          Array.from({ length: 4 }).map((_, i) => {
            const angle = (i / 4) * Math.PI * 2;
            return (
              <motion.div
                key={`${s.id}-${i}`}
                className="cursor-spark"
                style={{ left: s.x, top: s.y }}
                initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                animate={{ x: Math.cos(angle) * 18, y: Math.sin(angle) * 18, opacity: 0, scale: 0.2 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
              />
            );
          })
        )}
      </AnimatePresence>
    </div>
  );
}
