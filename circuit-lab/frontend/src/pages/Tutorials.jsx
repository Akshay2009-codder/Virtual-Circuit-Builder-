import { useEffect, useMemo, useRef, useState } from "react";
import AppShell from "../components/AppShell";
import {
  TOPICS,
  TAG_COLOR,
  DIFFICULTY_COLOR,
  CATEGORY_ORDER,
} from "../constants/tutorialsData";

export default function Tutorials() {
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState("All");
  const [activeIndex, setActiveIndex] = useState(null);
  const modalBodyRef = useRef(null);

  const counts = useMemo(() => {
    const map = { All: TOPICS.length };
    for (const tag of CATEGORY_ORDER) {
      map[tag] = TOPICS.filter((t) => t.tag === tag).length;
    }
    return map;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TOPICS.map((topic, idx) => ({ topic, idx })).filter(({ topic }) => {
      if (activeTag !== "All" && topic.tag !== activeTag) return false;
      if (!q) return true;
      return (
        topic.title.toLowerCase().includes(q) ||
        topic.summary.toLowerCase().includes(q) ||
        topic.tag.toLowerCase().includes(q)
      );
    });
  }, [query, activeTag]);

  // Keyboard navigation while reading a lesson
  useEffect(() => {
    if (activeIndex === null) return;
    function onKey(e) {
      if (e.key === "Escape") setActiveIndex(null);
      if (e.key === "ArrowRight") setActiveIndex((i) => (i !== null && i < TOPICS.length - 1 ? i + 1 : i));
      if (e.key === "ArrowLeft") setActiveIndex((i) => (i !== null && i > 0 ? i - 1 : i));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex]);

  useEffect(() => {
    if (modalBodyRef.current) modalBodyRef.current.scrollTop = 0;
  }, [activeIndex]);

  const activeTopic = activeIndex !== null ? TOPICS[activeIndex] : null;
  const activeColor = activeTopic ? TAG_COLOR[activeTopic.tag] || "var(--primary)" : "var(--primary)";
  const paragraphs = useMemo(
    () => (activeTopic ? activeTopic.body.split(/\n\n+/) : []),
    [activeTopic]
  );
  const readMins = useMemo(() => {
    if (!activeTopic) return 1;
    return Math.max(1, Math.round(activeTopic.body.trim().split(/\s+/).length / 200));
  }, [activeTopic]);

  return (
    <AppShell>
      <style>{TUTORIALS_CSS}</style>

      <div style={styles.page}>
        {/* Minimal header + search */}
        <header style={styles.header}>
          <div>
            <div className="eyebrow">Learn</div>
            <h1 style={styles.title}>Tutorials</h1>
            <p style={styles.subtitle}>
              {TOPICS.length} concise electronics guides covering fundamentals, components, and debugging.
            </p>
          </div>

          <div style={styles.searchWrap}>
            <svg width="15" height="15" viewBox="0 0 24 24" style={styles.searchIcon} aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" strokeWidth="2" fill="none" />
              <path d="M20 20 15.5 15.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tutorials…"
              aria-label="Search tutorials"
              style={styles.searchInput}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                style={styles.clearBtn}
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>
        </header>

        {/* Category filter pills */}
        <nav style={styles.filters} aria-label="Tutorial categories">
          {["All", ...CATEGORY_ORDER].map((tag) => {
            const selected = activeTag === tag;
            const color = TAG_COLOR[tag] || "var(--primary)";
            return (
              <button
                key={tag}
                type="button"
                onClick={() => setActiveTag(tag)}
                className="tut-pill"
                style={{
                  ...styles.pill,
                  borderColor: selected ? color : "var(--border)",
                  color: selected ? color : "var(--text-dim)",
                  background: selected ? `color-mix(in srgb, ${color} 12%, var(--surface))` : "transparent",
                }}
              >
                <span>{tag}</span>
                <span style={styles.pillCount}>{counts[tag]}</span>
              </button>
            );
          })}
        </nav>

        {/* Lessons grid */}
        {filtered.length === 0 ? (
          <div style={styles.empty}>
            <p style={{ margin: 0, fontSize: 14.5, fontWeight: 600, color: "var(--text)" }}>
              No tutorials match "{query}"
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveTag("All");
              }}
              style={styles.resetBtn}
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div style={styles.grid}>
            {filtered.map(({ topic, idx }) => {
              const color = TAG_COLOR[topic.tag] || "var(--primary)";
              const diffColor = DIFFICULTY_COLOR[topic.difficulty] || "var(--text-dim)";
              return (
                <button
                  key={topic.title}
                  type="button"
                  className="tut-card"
                  style={{ ...styles.card, "--tut-accent": color }}
                  onClick={() => setActiveIndex(idx)}
                >
                  <div style={styles.cardMeta}>
                    <span style={styles.catLabel}>
                      <span style={{ ...styles.dot, background: color }} />
                      {topic.tag}
                    </span>
                    <span style={{ ...styles.diffBadge, color: diffColor }}>
                      {topic.difficulty}
                    </span>
                  </div>

                  <h2 style={styles.cardTitle}>{topic.title}</h2>
                  <p style={styles.cardSummary}>{topic.summary}</p>

                  <span style={{ ...styles.readLink, color }}>
                    Read <span className="tut-arrow">→</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Clean reader modal */}
      {activeTopic && (
        <div
          className="tut-backdrop"
          style={styles.backdrop}
          onClick={() => setActiveIndex(null)}
        >
          <div
            className="tut-modal-pop"
            role="dialog"
            aria-modal="true"
            aria-label={activeTopic.title}
            style={styles.modal}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={styles.progressTrack}>
              <div
                style={{
                  ...styles.progressFill,
                  width: `${((activeIndex + 1) / TOPICS.length) * 100}%`,
                  background: activeColor,
                }}
              />
            </div>

            <div style={styles.modalHeader}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={styles.modalMeta}>
                  <span style={{ ...styles.catPill, color: activeColor, borderColor: activeColor }}>
                    {activeTopic.tag}
                  </span>
                  <span style={{ ...styles.diffBadge, color: DIFFICULTY_COLOR[activeTopic.difficulty] }}>
                    {activeTopic.difficulty}
                  </span>
                  <span style={styles.readTime}>{readMins} min read</span>
                </div>
                <h2 style={styles.modalTitle}>{activeTopic.title}</h2>
              </div>

              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                style={styles.closeBtn}
                aria-label="Close lesson"
              >
                ×
              </button>
            </div>

            <div ref={modalBodyRef} style={styles.modalBody}>
              {paragraphs.map((p, i) => (
                <p key={i} style={styles.paragraph}>
                  {p}
                </p>
              ))}
            </div>

            <div style={styles.modalFooter}>
              <button
                type="button"
                disabled={activeIndex === 0}
                onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                style={{ ...styles.navBtn, opacity: activeIndex === 0 ? 0.35 : 1 }}
              >
                ← Previous
              </button>
              <span style={styles.counter}>
                {activeIndex + 1} / {TOPICS.length}
              </span>
              <button
                type="button"
                disabled={activeIndex === TOPICS.length - 1}
                onClick={() => setActiveIndex((i) => Math.min(TOPICS.length - 1, i + 1))}
                style={{ ...styles.navBtn, opacity: activeIndex === TOPICS.length - 1 ? 0.35 : 1 }}
              >
                Next →
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

const TUTORIALS_CSS = `
.tut-pill {
  transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
}
.tut-pill:hover {
  border-color: var(--border-bright) !important;
  color: var(--text) !important;
}
.tut-card {
  transition: transform 0.18s ease, border-color 0.18s ease, background 0.18s ease;
}
.tut-card:hover {
  transform: translate3d(0, -3px, 0);
  border-color: color-mix(in srgb, var(--tut-accent) 55%, var(--border-bright)) !important;
  background: var(--surface-2) !important;
}
.tut-card:active {
  transform: scale(0.99);
}
.tut-arrow {
  display: inline-block;
  transition: transform 0.16s ease;
}
.tut-card:hover .tut-arrow {
  transform: translateX(4px);
}
`;

const styles = {
  page: {
    maxWidth: 1120,
    margin: "0 auto",
    padding: "36px 5vw 72px",
    display: "flex",
    flexDirection: "column",
    gap: 24,
  },
  header: {
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 20,
    flexWrap: "wrap",
    paddingBottom: 20,
    borderBottom: "1px solid var(--border)",
  },
  title: {
    margin: "6px 0 0",
    fontSize: 28,
    fontWeight: 700,
    fontFamily: "var(--font-body)",
    color: "var(--text)",
  },
  subtitle: {
    margin: "6px 0 0",
    fontSize: 14,
    color: "var(--text-dim)",
    maxWidth: 500,
    lineHeight: 1.5,
  },
  searchWrap: {
    position: "relative",
    width: "min(280px, 100%)",
  },
  searchIcon: {
    position: "absolute",
    left: 11,
    top: "50%",
    transform: "translateY(-50%)",
    color: "var(--text-faint)",
    pointerEvents: "none",
  },
  searchInput: {
    width: "100%",
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-sm)",
    padding: "9px 30px 9px 34px",
    color: "var(--text)",
    fontSize: 13,
    outline: "none",
  },
  clearBtn: {
    position: "absolute",
    right: 6,
    top: "50%",
    transform: "translateY(-50%)",
    background: "transparent",
    border: "none",
    color: "var(--text-faint)",
    fontSize: 16,
    cursor: "pointer",
    padding: "2px 6px",
  },
  filters: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
  },
  pill: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: "6px 12px",
    borderRadius: 999,
    border: "1px solid var(--border)",
    fontSize: 12,
    fontFamily: "var(--font-display)",
    cursor: "pointer",
    whiteSpace: "nowrap",
  },
  pillCount: {
    fontSize: 10.5,
    opacity: 0.65,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
    gap: 14,
  },
  card: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
    textAlign: "left",
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding: "18px 20px",
    cursor: "pointer",
    font: "inherit",
    color: "inherit",
  },
  cardMeta: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  catLabel: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    fontSize: 11,
    fontFamily: "var(--font-display)",
    color: "var(--text-dim)",
    letterSpacing: "0.02em",
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: "50%",
    flexShrink: 0,
  },
  diffBadge: {
    fontSize: 10.5,
    fontFamily: "var(--font-display)",
    fontWeight: 600,
    letterSpacing: "0.03em",
  },
  cardTitle: {
    margin: 0,
    fontSize: 15,
    fontWeight: 600,
    lineHeight: 1.38,
    color: "var(--text)",
    fontFamily: "var(--font-body)",
  },
  cardSummary: {
    margin: 0,
    fontSize: 13,
    color: "var(--text-dim)",
    lineHeight: 1.5,
    flex: 1,
  },
  readLink: {
    fontSize: 12,
    fontFamily: "var(--font-display)",
    fontWeight: 600,
    marginTop: 4,
  },
  empty: {
    border: "1px dashed var(--border-bright)",
    borderRadius: "var(--radius)",
    padding: "40px 20px",
    textAlign: "center",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 12,
  },
  resetBtn: {
    background: "var(--surface-2)",
    border: "1px solid var(--border-bright)",
    color: "var(--text)",
    borderRadius: "var(--radius-sm)",
    padding: "7px 14px",
    fontSize: 12.5,
    cursor: "pointer",
  },
  backdrop: {
    position: "fixed",
    inset: 0,
    background: "rgba(5, 8, 12, 0.78)",
    display: "grid",
    placeItems: "center",
    padding: "4vh 4vw",
    zIndex: 80,
  },
  modal: {
    width: "min(640px, 100%)",
    maxHeight: "84vh",
    background: "var(--surface)",
    border: "1px solid var(--border-bright)",
    borderRadius: "var(--radius)",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    boxShadow: "0 24px 60px rgba(0, 0, 0, 0.55)",
  },
  progressTrack: {
    height: 3,
    background: "var(--border)",
    flexShrink: 0,
  },
  progressFill: {
    height: "100%",
    transition: "width 0.25s ease",
  },
  modalHeader: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 16,
    padding: "22px 26px 14px",
    borderBottom: "1px solid var(--border)",
  },
  modalMeta: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
    marginBottom: 8,
  },
  catPill: {
    fontSize: 10,
    fontFamily: "var(--font-display)",
    letterSpacing: "0.04em",
    padding: "2px 8px",
    borderRadius: 999,
    border: "1px solid",
  },
  readTime: {
    fontSize: 11,
    color: "var(--text-faint)",
    fontFamily: "var(--font-display)",
  },
  modalTitle: {
    margin: 0,
    fontSize: 19,
    fontWeight: 700,
    lineHeight: 1.32,
    color: "var(--text)",
    fontFamily: "var(--font-body)",
  },
  closeBtn: {
    background: "var(--surface-2)",
    border: "1px solid var(--border)",
    color: "var(--text-dim)",
    width: 32,
    height: 32,
    borderRadius: "50%",
    fontSize: 20,
    lineHeight: 1,
    cursor: "pointer",
    flexShrink: 0,
    display: "grid",
    placeItems: "center",
  },
  modalBody: {
    padding: "22px 26px",
    overflowY: "auto",
    flex: 1,
  },
  paragraph: {
    margin: "0 0 16px",
    fontSize: 14.5,
    lineHeight: 1.78,
    color: "var(--text-dim)",
  },
  modalFooter: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "14px 26px",
    borderTop: "1px solid var(--border)",
  },
  navBtn: {
    background: "var(--surface-2)",
    border: "1px solid var(--border)",
    color: "var(--text)",
    borderRadius: "var(--radius-sm)",
    padding: "7px 14px",
    fontSize: 12.5,
    fontFamily: "var(--font-display)",
    cursor: "pointer",
  },
  counter: {
    fontSize: 11.5,
    color: "var(--text-faint)",
    fontFamily: "var(--font-display)",
  },
};
