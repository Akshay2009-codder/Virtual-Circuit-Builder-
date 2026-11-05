import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import client from "../api/client";
import {
  CloseIcon,
  AlertTriangleIcon,
  CheckIcon,
  ClipboardListIcon,
  CrownIcon,
  UsersIcon,
} from "./icons/SvgIcons";

export default function ShareModal({ open, onClose, projectId, projectData, onCollaboratorsChange }) {
  const [collaborators, setCollaborators] = useState([]);
  const [pendingInvites, setPendingInvites] = useState([]);
  const [username, setUsername] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  const searchTimerRef = useRef(null);

  // Fetch team collaborators and pending invites whenever modal opens
  useEffect(() => {
    if (!open || !projectId) return;
    setLoading(true);
    setError("");
    setSuccess("");
    Promise.all([
      client.get(`/projects/${projectId}/collaborators`),
      client.get(`/projects/${projectId}/invites`),
    ])
      .then(([collabRes, inviteRes]) => {
        setCollaborators(collabRes.data.collaborators || []);
        setPendingInvites(inviteRes.data.invites || []);
      })
      .catch((err) => {
        setError(err.response?.data?.error || "Could not load team data.");
      })
      .finally(() => setLoading(false));
  }, [open, projectId]);

  // Live user search autocomplete as user types username
  useEffect(() => {
    const query = username.trim().replace(/^@/, "");
    if (!query || query.length < 1) {
      setSuggestions([]);
      return;
    }

    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      setSearching(true);
      client
        .get(`/users/search?q=${encodeURIComponent(query)}`)
        .then((res) => {
          const users = res.data.users || [];
          // Exclude users who are already collaborators
          const existingIds = new Set(collaborators.map((c) => c.user_id));
          setSuggestions(users.filter((u) => !existingIds.has(u.id)));
        })
        .catch(() => setSuggestions([]))
        .finally(() => setSearching(false));
    }, 250);

    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, [username, collaborators]);

  async function handleAddCollaborator(targetUsername) {
    const raw = (targetUsername || username).trim().replace(/^@/, "");
    if (!raw) return;
    setSubmitting(true);
    setError("");
    setSuccess("");
    try {
      const res = await client.post(`/projects/${projectId}/collaborators`, { username: raw });
      const newCollab = res.data.collaborator;
      setCollaborators((prev) => [...prev.filter((c) => c.id !== newCollab.id), newCollab]);
      setPendingInvites((prev) => prev.filter((i) => i.to_username.toLowerCase() !== raw.toLowerCase()));
      setSuccess(res.data.message || `Added @${raw} to the team!`);
      setUsername("");
      setSuggestions([]);
      if (onCollaboratorsChange) onCollaboratorsChange();
    } catch (err) {
      setError(err.response?.data?.error || "Could not add teammate. Check the username.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemove(collabId, collabName) {
    try {
      await client.delete(`/projects/${projectId}/collaborators/${collabId}`);
      setCollaborators((c) => c.filter((x) => x.id !== collabId));
      setSuccess(`Removed ${collabName || "member"} from team access.`);
      if (onCollaboratorsChange) onCollaboratorsChange();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to remove collaborator.");
    }
  }

  function handleCopyLink() {
    const url = `${window.location.origin}/builder/${projectId}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          style={styles.backdrop}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            style={styles.card}
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={styles.cardGlow} />

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
              <div>
                <div className="eyebrow" style={{ color: "var(--primary)", marginBottom: 4 }}>
                  Team Collaboration
                </div>
                <h2 style={{ margin: 0, fontSize: 20, color: "var(--text)" }}>Share this circuit</h2>
              </div>
              <button onClick={onClose} style={styles.closeBtn} title="Close">
                <CloseIcon size={14} />
              </button>
            </div>

            <p style={{ color: "var(--text-dim)", fontSize: 13, lineHeight: 1.5, margin: "0 0 16px" }}>
              Add teammates by their <strong>username</strong>. They can open this circuit in their Builder, make live changes, simulate, and save updates together.
            </p>

            {/* Username Search / Add Form */}
            <div style={{ position: "relative", marginBottom: 16 }}>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAddCollaborator();
                }}
                style={{ display: "flex", gap: 8 }}
              >
                <div style={{ position: "relative", flex: 1 }}>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter teammate username (e.g. yuvraj_07)"
                    style={styles.input}
                    autoFocus
                  />
                  {searching && (
                    <span style={styles.searchSpinner}>…</span>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={submitting || !username.trim()}
                  style={{
                    ...styles.addBtn,
                    opacity: submitting || !username.trim() ? 0.6 : 1,
                    cursor: submitting || !username.trim() ? "not-allowed" : "pointer",
                  }}
                >
                  {submitting ? "Adding…" : "Add to Team"}
                </button>
              </form>

              {/* Autocomplete Dropdown */}
              {suggestions.length > 0 && (
                <div style={styles.dropdown}>
                  {suggestions.map((u) => (
                    <div
                      key={u.id}
                      style={styles.dropdownItem}
                      onClick={() => {
                        setUsername(u.username);
                        handleAddCollaborator(u.username);
                      }}
                    >
                      <div style={styles.avatar}>
                        {(u.name || u.username)[0].toUpperCase()}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)" }}>{u.name}</div>
                        <div style={{ fontSize: 11.5, color: "var(--primary)" }}>@{u.username}</div>
                      </div>
                      <span style={styles.selectBadge}>Click to add</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Feedback Alerts */}
            {error && (
              <div style={styles.errorAlert}>
                <AlertTriangleIcon size={14} style={{ marginRight: 6 }} /> {error}
              </div>
            )}
            {success && (
              <div style={styles.successAlert}>
                <CheckIcon size={14} style={{ marginRight: 6 }} /> {success}
              </div>
            )}

            {/* Quick Share Link */}
            <div style={styles.linkBar}>
              <span style={{ fontSize: 12, color: "var(--text-faint)", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {window.location.origin}/builder/{projectId}
              </span>
              <button onClick={handleCopyLink} style={styles.copyBtn}>
                {copied ? (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <CheckIcon size={13} /> Copied
                  </span>
                ) : (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <ClipboardListIcon size={13} /> Copy Link
                  </span>
                )}
              </button>
            </div>

            {loading ? (
              <p style={{ color: "var(--text-dim)", fontSize: 13, textAlign: "center", margin: "24px 0" }}>Loading team access…</p>
            ) : (
              <div style={{ maxHeight: 240, overflowY: "auto", paddingRight: 4, marginTop: 14 }}>
                {/* Circuit Owner Row */}
                {projectData?.owner_name && (
                  <div style={{ ...styles.collabRow, marginBottom: 8, borderColor: "rgba(46, 213, 115, 0.3)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ ...styles.avatar, background: "rgba(46, 213, 115, 0.2)", color: "var(--primary)" }}>
                        <CrownIcon size={16} color="var(--primary)" />
                      </div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)" }}>
                          {projectData.owner_name}
                        </div>
                        <div style={{ fontSize: 11.5, color: "var(--text-faint)" }}>
                          @{projectData.owner_username}
                        </div>
                      </div>
                    </div>
                    <span style={styles.ownerBadge}>Owner</span>
                  </div>
                )}

                {/* Team Collaborators List */}
                <div className="eyebrow" style={{ margin: "14px 0 8px", fontSize: 11 }}>
                  Team Collaborators ({collaborators.length})
                </div>

                {collaborators.length === 0 ? (
                  <div style={styles.emptyState}>
                    <UsersIcon size={24} color="var(--text-faint)" />
                    <span>No other teammates added yet. Enter a username above to collaborate!</span>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {collaborators.map((c) => (
                      <div key={c.id} style={styles.collabRow}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <div style={styles.avatar}>
                            {(c.name || c.username || "U")[0].toUpperCase()}
                          </div>
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)" }}>
                              {c.name || c.username}
                            </div>
                            <div style={{ fontSize: 11.5, color: "var(--text-faint)" }}>
                              @{c.username || "user"}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={styles.editorBadge}>Can edit</span>
                          <button
                            onClick={() => handleRemove(c.id, c.name || c.username)}
                            style={styles.removeBtn}
                            title="Remove collaborator"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Pending Invites if any */}
                {pendingInvites.length > 0 && (
                  <>
                    <div className="eyebrow" style={{ margin: "14px 0 6px", fontSize: 11 }}>
                      Pending Invites ({pendingInvites.length})
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {pendingInvites.map((i) => (
                        <div key={i.id} style={{ ...styles.collabRow, opacity: 0.85 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <div style={{ ...styles.avatar, background: "rgba(255, 177, 66, 0.2)", color: "var(--gold)" }}>
                              ⏳
                            </div>
                            <div>
                              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)" }}>{i.to_name}</div>
                              <div style={{ fontSize: 11.5, color: "var(--text-faint)" }}>@{i.to_username}</div>
                            </div>
                          </div>
                          <span style={{ fontSize: 11.5, color: "var(--gold)", fontWeight: 500 }}>Invited</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 20 }}>
              <button onClick={onClose} style={styles.doneBtn}>
                Done
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const styles = {
  backdrop: {
    position: "fixed",
    inset: 0,
    background: "rgba(5, 7, 10, 0.75)",
    backdropFilter: "blur(4px)",
    display: "grid",
    placeItems: "center",
    zIndex: 9999,
  },
  card: {
    position: "relative",
    width: "100%",
    maxWidth: 480,
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding: "26px 24px",
    boxShadow: "0 28px 80px rgba(0,0,0,0.65)",
    overflow: "hidden",
    margin: "0 20px",
  },
  cardGlow: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    background: "linear-gradient(90deg, var(--primary), var(--accent))",
  },
  closeBtn: {
    background: "transparent",
    border: "none",
    color: "var(--text-dim)",
    fontSize: 16,
    cursor: "pointer",
    padding: 4,
  },
  input: {
    width: "100%",
    background: "var(--surface-2)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-sm)",
    padding: "10px 14px",
    color: "var(--text)",
    fontSize: 13,
    outline: "none",
    boxSizing: "border-box",
  },
  searchSpinner: {
    position: "absolute",
    right: 12,
    top: 10,
    color: "var(--text-dim)",
    fontSize: 14,
  },
  addBtn: {
    background: "var(--primary)",
    color: "#062011",
    border: "none",
    borderRadius: "var(--radius-sm)",
    padding: "10px 18px",
    fontSize: 13,
    fontWeight: 600,
    whiteSpace: "nowrap",
  },
  dropdown: {
    position: "absolute",
    top: "100%",
    left: 0,
    right: 0,
    marginTop: 4,
    background: "var(--surface-2)",
    border: "1px solid var(--border-bright)",
    borderRadius: "var(--radius-sm)",
    boxShadow: "0 12px 30px rgba(0,0,0,0.5)",
    zIndex: 100,
    maxHeight: 180,
    overflowY: "auto",
  },
  dropdownItem: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "9px 12px",
    cursor: "pointer",
    borderBottom: "1px solid var(--border)",
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: "50%",
    background: "rgba(255,255,255,0.08)",
    color: "var(--text)",
    display: "grid",
    placeItems: "center",
    fontSize: 12,
    fontWeight: 700,
    flexShrink: 0,
  },
  selectBadge: {
    fontSize: 11,
    color: "var(--primary)",
    background: "rgba(46, 213, 115, 0.12)",
    padding: "3px 8px",
    borderRadius: 4,
  },
  errorAlert: {
    background: "rgba(255, 71, 87, 0.12)",
    border: "1px solid rgba(255, 71, 87, 0.3)",
    color: "var(--danger)",
    padding: "8px 12px",
    borderRadius: "var(--radius-sm)",
    fontSize: 12.5,
    marginBottom: 12,
  },
  successAlert: {
    background: "rgba(46, 213, 115, 0.12)",
    border: "1px solid rgba(46, 213, 115, 0.3)",
    color: "var(--primary)",
    padding: "8px 12px",
    borderRadius: "var(--radius-sm)",
    fontSize: 12.5,
    marginBottom: 12,
  },
  linkBar: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    background: "rgba(0,0,0,0.25)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-sm)",
    padding: "6px 10px",
    marginBottom: 12,
  },
  copyBtn: {
    background: "var(--surface-2)",
    border: "1px solid var(--border-bright)",
    color: "var(--text)",
    borderRadius: 4,
    padding: "4px 10px",
    fontSize: 11.5,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },
  collabRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    background: "var(--surface-2)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-sm)",
    padding: "8px 12px",
  },
  ownerBadge: {
    fontSize: 11,
    color: "var(--primary)",
    background: "rgba(46, 213, 115, 0.12)",
    border: "1px solid rgba(46, 213, 115, 0.25)",
    padding: "2px 8px",
    borderRadius: 4,
    fontWeight: 600,
  },
  editorBadge: {
    fontSize: 11,
    color: "var(--accent)",
    background: "rgba(56, 178, 248, 0.12)",
    padding: "2px 8px",
    borderRadius: 4,
  },
  removeBtn: {
    background: "transparent",
    border: "1px solid var(--border-bright)",
    color: "var(--text-faint)",
    borderRadius: "var(--radius-sm)",
    padding: "4px 8px",
    fontSize: 11,
    cursor: "pointer",
  },
  emptyState: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "16px 12px",
    color: "var(--text-faint)",
    fontSize: 12.5,
    background: "rgba(255,255,255,0.02)",
    borderRadius: "var(--radius-sm)",
    border: "1px dashed var(--border)",
  },
  doneBtn: {
    background: "var(--surface-2)",
    border: "1px solid var(--border-bright)",
    color: "var(--text)",
    borderRadius: "var(--radius-sm)",
    padding: "8px 20px",
    fontSize: 13,
    fontWeight: 500,
    cursor: "pointer",
  },
};
