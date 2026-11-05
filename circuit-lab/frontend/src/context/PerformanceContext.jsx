import { createContext, useContext, useEffect, useState, useMemo } from "react";

const PerformanceContext = createContext(null);

const STORAGE_KEY = "circuitlab_perf_tier";

function detectDeviceCapability() {
  if (typeof window === "undefined") return "high";

  // Check saved preference
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "low" || saved === "balanced" || saved === "high") {
      return saved;
    }
  } catch (err) {
    // ignore localStorage errors (e.g. private mode)
  }

  // Check reduced motion preference
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReducedMotion) return "low";

  // Check CPU cores
  const cores = navigator.hardwareConcurrency || 4;

  // Check device memory (RAM in GB)
  const memory = navigator.deviceMemory || 4;

  // Check touch / mobile
  const isMobile =
    window.matchMedia("(pointer: coarse)").matches ||
    /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

  // If mobile or <= 4 cores or <= 4GB RAM, default to low or balanced
  if (cores <= 2 || memory <= 2) {
    return "low";
  }

  if (isMobile || cores <= 4 || memory <= 4) {
    return "low";
  }

  return "high";
}

export function PerformanceProvider({ children }) {
  const [tier, setTierState] = useState(() => detectDeviceCapability());

  function setTier(newTier) {
    if (newTier === "low" || newTier === "balanced" || newTier === "high") {
      setTierState(newTier);
      try {
        localStorage.setItem(STORAGE_KEY, newTier);
      } catch (err) {
        // ignore
      }
    }
  }

  const isLowEnd = tier === "low";
  const isHighEnd = tier === "high";

  // Sync class on root element for instant CSS optimizations
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("perf-tier-low", "perf-tier-balanced", "perf-tier-high");
    root.classList.add(`perf-tier-${tier}`);
  }, [tier]);

  const value = useMemo(() => {
    // Target DPR:
    // Low: 1.0 (or 0.9 on very low) -> cuts pixel fill-rate by 4x on retina
    // Balanced: 1.0 - 1.25
    // High: Math.min(window.devicePixelRatio || 1, 1.6)
    const nativeDpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    let dpr = 1;
    if (tier === "high") {
      dpr = Math.min(nativeDpr, 1.5);
    } else if (tier === "balanced") {
      dpr = Math.min(nativeDpr, 1.2);
    } else {
      dpr = 1;
    }

    return {
      tier,
      setTier,
      isLowEnd,
      isHighEnd,
      dpr,
      // Granular performance toggles
      shadowsEnabled: tier !== "low",
      softShadows: tier === "high",
      shadowMapSize: tier === "high" ? 1024 : tier === "balanced" ? 512 : 256,
      contactShadowsEnabled: tier === "high",
      environmentMapEnabled: tier === "high",
      animationsEnabled: tier !== "low",
      customCursorEnabled: true,
      max3DCardsInGallery: tier === "low" ? 0 : tier === "balanced" ? 4 : 12,
    };
  }, [tier, isLowEnd, isHighEnd]);

  return <PerformanceContext.Provider value={value}>{children}</PerformanceContext.Provider>;
}

export function usePerformance() {
  const context = useContext(PerformanceContext);
  if (!context) {
    // Fallback safe values if used outside provider
    return {
      tier: "high",
      setTier: () => {},
      isLowEnd: false,
      isHighEnd: true,
      dpr: 1,
      shadowsEnabled: true,
      softShadows: false,
      shadowMapSize: 512,
      contactShadowsEnabled: false,
      environmentMapEnabled: false,
      animationsEnabled: true,
      customCursorEnabled: true,
      max3DCardsInGallery: 4,
    };
  }
  return context;
}
