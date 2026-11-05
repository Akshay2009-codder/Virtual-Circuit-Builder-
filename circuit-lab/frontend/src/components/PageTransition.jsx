import { motion } from "framer-motion";
import { usePerformance } from "../context/PerformanceContext";

export default function PageTransition({ children }) {
  const { isLowEnd, animationsEnabled } = usePerformance();

  if (isLowEnd || !animationsEnabled) {
    return <div style={{ width: "100%", height: "100%" }}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      style={{ width: "100%", height: "100%" }}
    >
      {children}
    </motion.div>
  );
}
