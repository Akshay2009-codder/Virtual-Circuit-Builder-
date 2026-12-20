import { Component, Suspense, useCallback, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { MODEL_BY_TYPE } from "./PartModels";
import { usePerformance } from "../../context/PerformanceContext";

class ViewerErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={fallbackStyle}>
          <span>3D preview unavailable for this component.</span>
        </div>
      );
    }
    return this.props.children;
  }
}

const fallbackStyle = {
  width: "100%",
  height: "100%",
  display: "grid",
  placeItems: "center",
  background: "#131920",
  color: "var(--text-dim)",
  fontSize: 13,
  fontFamily: "var(--font-display)",
  textAlign: "center",
  padding: 20,
};

const CAMERA_CFG = { position: [1.8, 1.4, 2.2], fov: 40 };

function resolveModel(partKey, modelType) {
  return (partKey && MODEL_BY_TYPE[partKey]) || (modelType && MODEL_BY_TYPE[modelType]) || MODEL_BY_TYPE.resistor;
}

// Persistent single-Canvas viewer with ErrorBoundary + WebGL context-loss recovery
// so switching components is instant and never blinks or black-screens the page.
export default function PartViewer({ modelType, partKey, name }) {
  const { isLowEnd, dpr } = usePerformance();
  const [contextLost, setContextLost] = useState(false);

  const resetKey = `${partKey || ""}::${modelType || ""}`;
  const Model = resolveModel(partKey, modelType);

  const glConfig = useMemo(
    () => ({
      antialias: !isLowEnd,
      powerPreference: isLowEnd ? "low-power" : "high-performance",
      depth: true,
      stencil: false,
      preserveDrawingBuffer: false,
    }),
    [isLowEnd]
  );

  const handleCreated = useCallback(({ gl }) => {
    const canvas = gl?.domElement;
    if (!canvas) return;
    const onLost = (e) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    canvas.addEventListener("webglcontextlost", onLost, false);
    canvas.addEventListener("webglcontextrestored", onRestored, false);
  }, []);

  return (
    <div style={{ width: "100%", height: "100%", background: "#131920", position: "relative" }}>
      <ViewerErrorBoundary resetKey={resetKey}>
        {contextLost ? (
          <div style={fallbackStyle}>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "center" }}>
              <span>3D graphics context paused.</span>
              <button
                type="button"
                onClick={() => setContextLost(false)}
                style={{
                  background: "var(--surface-2)",
                  border: "1px solid var(--border-bright)",
                  color: "var(--text)",
                  borderRadius: 6,
                  padding: "6px 12px",
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                Reload 3D preview
              </button>
            </div>
          </div>
        ) : (
          <Canvas
            camera={CAMERA_CFG}
            dpr={dpr}
            shadows={false}
            gl={glConfig}
            onCreated={handleCreated}
          >
            <color attach="background" args={["#131920"]} />

            <ambientLight intensity={0.72} />
            <hemisphereLight args={["#cfe8ff", "#1a120a", 0.45]} />
            <directionalLight position={[3, 4, 2]} intensity={1.9} />
            <directionalLight position={[-3, 2, -2]} intensity={0.5} color="#45d8c4" />
            <directionalLight position={[0, 1.5, -3]} intensity={0.45} color="#8fd6ff" />

            <Suspense fallback={null}>
              <group key={resetKey}>
                {Model ? <Model partKey={partKey} modelType={modelType} name={name} /> : null}
              </group>
            </Suspense>

            <OrbitControls
              enablePan={false}
              enableDamping={!isLowEnd}
              dampingFactor={0.1}
              minDistance={1.6}
              maxDistance={4}
              autoRotate
              autoRotateSpeed={1.6}
            />
          </Canvas>
        )}
      </ViewerErrorBoundary>
    </div>
  );
}
