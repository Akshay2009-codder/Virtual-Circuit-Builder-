export default function PageTransition({ children }) {
  // Instant, zero-wait route rendering on every system.
  // Subtle GPU-only opacity entrance is handled in CSS without holding unmount.
  return <div className="page-enter">{children}</div>;
}
