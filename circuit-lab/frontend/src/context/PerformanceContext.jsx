import { createContext, useContext, useEffect, useState, useMemo } from "react";

const PerformanceContext = createContext(null);

const STORAGE_KEY = "circuitlab_perf_tier";

function detectWeakGpu() {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl", { powerPreference: "low-power" }) || canvas.getContext("experimental-webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "").toLowerCase();
    // Software renderers and older integrated GPUs struggle with shadows/envmaps/blur/high-DPR
    const isSoftware = /swiftshader|llvmpipe|software|mesa offscreen|microsoft basic/i.test(renderer);
    const isOlderIntegrated = /intel.*(hd|uhd|gma|iris\s*(plus|pro)?\s*[0-5]\d\d)|mali-[4gt]|adreno\s*[2-5]\d\d/i.test(renderer);
    // Clean up probe context immediately
    const lose = gl.getExtension("WEBGL_lose_context");
    if (lose) lose.loseContext();
    return isSoftware || isOlderIntegrated;
  } catch {
    return false;
  }
}

function detectDeviceCapability() {
  if (typeof window === "undefined") return "balanced";

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "low" || saved === "balanced" || saved === "high") {
      return saved;
    }
  } catch {
    // ignore localStorage errors (e.g. private mode)
  }

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "low";

  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  const isMobile =
    window.matchMedia("(pointer: coarse)").matches ||
    /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

  if (isMobile || saveData || cores <= 2 || memory <= 2) {
    return "low";
  }

  const weakGpu = detectWeakGpu();
  if (weakGpu) return "low";

  if (cores <= 4 || memory <= 4) {
    return "balanced";
  }

  return "balanced";
}

export function PerformanceProvider({ children }) {
  const [tier, setTierState] = useState(() => detectDeviceCapability());

  function setTier(newTier) {
    if (newTier === "low" || newTier === "balanced" || newTier === "high") {
      setTierState(newTier);
      try {
        localStorage.setItem(STORAGE_KEY, newTier);
      } catch {
        // ignore
      }
    }
  }

  const isLowEnd = tier === "low";
  const isHighEnd = tier === "high";

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("perf-tier-low", "perf-tier-balanced", "perf-tier-high");
    root.classList.add(`perf-tier-${tier}`);
  }, [tier]);

  const value = useMemo(() => {
    const nativeDpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    let dpr = 1;
    if (tier === "high") {
      dpr = Math.min(nativeDpr, 1.5);
    } else if (tier === "balanced") {
      dpr = Math.min(nativeDpr, 1.15);
    } else {
      dpr = 1;
    }

    return {
      tier,
      setTier,
      isLowEnd,
      isHighEnd,
      dpr,
      // Shadow maps & runtime HDR envmaps are huge stalls on laptops/integrated GPUs.
      // Every placed part already renders an instant zero-cost soft contact shadow disc.
      shadowsEnabled: tier === "high",
      softShadows: false,
      shadowMapSize: tier === "high" ? 512 : 256,
      contactShadowsEnabled: false,
      environmentMapEnabled: false,
      animationsEnabled: true,
      customCursorEnabled: tier !== "low",
      max3DCardsInGallery: tier === "low" ? 0 : 1,
    };
  }, [tier, isLowEnd, isHighEnd]);

  return <PerformanceContext.Provider value={value}>{children}</PerformanceContext.Provider>;
}

export function usePerformance() {
  const context = useContext(PerformanceContext);
  if (!context) {
    return {
      tier: "balanced",
      setTier: () => {},
      isLowEnd: false,
      isHighEnd: false,
      dpr: 1,
      shadowsEnabled: false,
      softShadows: false,
      shadowMapSize: 256,
      contactShadowsEnabled: false,
      environmentMapEnabled: false,
      animationsEnabled: true,
      customCursorEnabled: false,
      max3DCardsInGallery: 1,
    };
  }
  return context;
}
