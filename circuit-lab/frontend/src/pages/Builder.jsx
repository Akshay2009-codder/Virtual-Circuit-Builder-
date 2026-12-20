    import { useCallback, useEffect, useMemo, useRef, useState } from "react";
    import { useLocation, useNavigate, useParams } from "react-router-dom";
    import AppShell from "../components/AppShell";
    import ComponentPalette from "../components/builder/ComponentPalette";
    import Scene3D from "../components/builder3d/Scene3D";
    import { screenToGround } from "../components/builder3d/raycast";
    import ShareModal from "../components/ShareModal";
    import BoardCodeEditor from "../components/builder/BoardCodeEditor";
    import MeasurementsPanel from "../components/builder/MeasurementsPanel";
    import client, { fetchComponentsCached, getCachedComponents } from "../api/client";
    import { DEFAULT_COMPONENT_PINS, getWireAutoColor, getResolvedPins } from "../constants/defaultComponentPins";
    import { WORKBENCH_THEMES, BOARD_COLORS } from "../constants/themePalette";
    
    import {
      UsersIcon,
      RotateCwIcon,
      GlobeIcon,
      LockIcon,
      PlayIcon,
      CheckIcon,
      CloseIcon,
      UndoIcon,
      RedoIcon,
      ResultStatusIcon,
    } from "../components/icons/SvgIcons";

    let idCounter = 1;
    const nextId = () => `n${idCounter++}`;
    const syncIdCounter = (loadedNodes = [], loadedEdges = []) => {
      let maxNum = idCounter;
      for (const item of [...loadedNodes, ...loadedEdges]) {
        const m = String(item?.id || "").match(/^n(\d+)$/);
        if (m) maxNum = Math.max(maxNum, Number(m[1]) + 1);
      }
      idCounter = maxNum;
    };

    const LIVE_TICK_MS = 150;

    export default function Builder() {
      const { id } = useParams(); // undefined => new project
      const navigate = useNavigate();
      const location = useLocation();
      const sharedState = location.state?.fromShared ? location.state : null;
      const wrapperRef = useRef(null);
      const cameraRef = useRef(null);
      

      const [nodes, setNodes] = useState([]);
      const [edges, setEdges] = useState([]);
      const [components, setComponents] = useState(() => getCachedComponents() || []);
      const [projectId, setProjectId] = useState(id ? Number(id) : null);
      const [projectName, setProjectName] = useState("Untitled Circuit");
      const [description, setDescription] = useState("");
      const [showDetails, setShowDetails] = useState(false);
      const [loading, setLoading] = useState(() => Boolean(id && !sharedState));
      const [saveState, setSaveState] = useState("idle"); // idle | saving | saved | error

      const [draggingId, setDraggingId] = useState(null);
      const [selectedTerminal, setSelectedTerminal] = useState(null);
      const [activeWireColor, setActiveWireColor] = useState("#ff3838");
      const [simResult, setSimResult] = useState(null);
      const [simRunning, setSimRunning] = useState(false);
      const [shareOpen, setShareOpen] = useState(false);
      const [isPublic, setIsPublic] = useState(false);
      const [publishing, setPublishing] = useState(false);
      const [projectData, setProjectData] = useState(null);
      const [syncing, setSyncing] = useState(false);
      const [isDropTarget, setIsDropTarget] = useState(false);

      // 3D Workbench theme palette state
      const [workbenchThemeKey, setWorkbenchThemeKey] = useState("esd_blue");
      const [showThemeMenu, setShowThemeMenu] = useState(false);
      const themeMenuRef = useRef(null);
      const currentTheme = WORKBENCH_THEMES[workbenchThemeKey] || WORKBENCH_THEMES.esd_blue;

      function handleThemeChange(key) {
        if (WORKBENCH_THEMES[key]) {
          setWorkbenchThemeKey(key);
        }
      }

      // Close workbench theme dropdown on outside click
      useEffect(() => {
        function handleClickOutside(event) {
          if (themeMenuRef.current && !themeMenuRef.current.contains(event.target)) {
            setShowThemeMenu(false);
          }
        }
        if (showThemeMenu) {
          document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
          document.removeEventListener("mousedown", handleClickOutside);
        };
      }, [showThemeMenu]);

      

      // Which board (ESP32 etc) has its code editor open, if any
      const [codeEditorNodeId, setCodeEditorNodeId] = useState(null);
      // Latest per-pin voltages from the last live-code tick, keyed "nodeId::terminal"
      const pinVoltagesRef = useRef({});
      const liveTickTimerRef = useRef(null);
      const liveInFlightRef = useRef(false);
      const lastLiveSigRef = useRef("");
      const nodesRef = useRef(nodes);
      const edgesRef = useRef(edges);
      const selectedTerminalRef = useRef(selectedTerminal);
      const activeWireColorRef = useRef(activeWireColor);
      nodesRef.current = nodes;
      edgesRef.current = edges;
      selectedTerminalRef.current = selectedTerminal;
      activeWireColorRef.current = activeWireColor;

      const poweredIdsSet = useMemo(
        () => (simResult?.poweredIds ? new Set(simResult.poweredIds) : null),
        [simResult]
      );

      // Load the component catalog for the palette (instant from cache on repeat visits)
      useEffect(() => {
        let active = true;
        fetchComponentsCached()
          .then((list) => {
            if (active) setComponents(list);
          })
          .catch(() => {});
        return () => {
          active = false;
        };
      }, []);

      // Load an existing project if editing one, OR a demo/shared circuit
      // passed via router state from Share.jsx (which has no real project id
      // to fetch - see DEMO_PROJECTS in Share.jsx). Without this, navigating
      // here from a shared demo card opened an empty Builder.
      useEffect(() => {
        if (sharedState) {
          setProjectName(sharedState.projectName || "Shared Circuit");
          setDescription(sharedState.ownerName ? `Shared by ${sharedState.ownerName}` : "");
          if (sharedState.ownerName) setShowDetails(true);
          setNodes(sharedState.circuit?.nodes || []);
          setEdges(sharedState.circuit?.edges || []);
          setProjectId(null); // treat as a new, unsaved project - "Save circuit" will create your own copy
          setLoading(false);
          return;
        }
        if (!id) {
          setLoading(false);
          return;
        }
        setProjectId(Number(id));
        client
          .get(`/projects/${id}`)
          .then((res) => {
            const p = res.data.project;
            setProjectData(p);
            setProjectName(p.name);
            setDescription(p.description || "");
            setIsPublic(!!p.is_public);
            if (p.description) setShowDetails(true);
            setNodes(p.circuit_json?.nodes || []);
            setEdges(p.circuit_json?.edges || []);
            syncIdCounter(p.circuit_json?.nodes || [], p.circuit_json?.edges || []);
          })
          .catch(() => {
            setProjectName("Couldn't load this circuit");
            setDescription("This circuit doesn't exist, or you don't have access to it.");
            setShowDetails(true);
          })
          .finally(() => setLoading(false));
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [id]);

      useEffect(() => {
        if (location.state?.openShare) {
          setShareOpen(true);
        }
      }, [location.state]);

      // any edit invalidates the last simulation result
      useEffect(() => {
        setSimResult(null);
      }, [nodes, edges]);

      useEffect(() => {
        return () => {
          if (liveTickTimerRef.current) clearInterval(liveTickTimerRef.current);
        };
      }, []);

      // Undo/redo history - snapshots of {nodes, edges} taken before each
      // mutating action. Capped so it doesn't grow forever on a long session.
      const [past, setPast] = useState([]);
      const [future, setFuture] = useState([]);
      const HISTORY_LIMIT = 50;

      const pushHistory = useCallback(() => {
        setPast((p) => [
          ...p.slice(-HISTORY_LIMIT + 1),
          { nodes: nodesRef.current, edges: edgesRef.current },
        ]);
        setFuture([]);
      }, []);

      const handleUndo = useCallback(() => {
        setPast((p) => {
          if (p.length === 0) return p;
          const prev = p[p.length - 1];
          setFuture((f) => [{ nodes: nodesRef.current, edges: edgesRef.current }, ...f].slice(0, HISTORY_LIMIT));
          setNodes(prev.nodes);
          setEdges(prev.edges);
          setSelectedTerminal(null);
          return p.slice(0, -1);
        });
      }, []);

      const handleRedo = useCallback(() => {
        setFuture((f) => {
          if (f.length === 0) return f;
          const next = f[0];
          setPast((p) => [...p, { nodes: nodesRef.current, edges: edgesRef.current }].slice(-HISTORY_LIMIT));
          setNodes(next.nodes);
          setEdges(next.edges);
          setSelectedTerminal(null);
          return f.slice(1);
        });
      }, []);

      useEffect(() => {
        function onKeyDown(e) {
          const tag = document.activeElement?.tagName;
          if (tag === "INPUT" || tag === "TEXTAREA") return; // don't hijack text field undo
          if (e.key === "Escape") {
            e.preventDefault();
            setSelectedTerminal(null);
            return;
          }
          if (!(e.ctrlKey || e.metaKey)) return;
          if (e.key.toLowerCase() === "z" && !e.shiftKey) {
            e.preventDefault();
            handleUndo();
          } else if (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey)) {
            e.preventDefault();
            handleRedo();
          }
        }
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
      }, [handleUndo, handleRedo]);

      function onDragOver(e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (!isDropTarget) setIsDropTarget(true);
      }

      function onDragLeave() {
        setIsDropTarget(false);
      }

      function onDrop(e) {
        e.preventDefault();
        setIsDropTarget(false);
        try {
          const raw = e.dataTransfer.getData("application/circuitlab-component");
          if (!raw || !cameraRef.current || !wrapperRef.current) return;
          const component = JSON.parse(raw);

          const rect = wrapperRef.current.getBoundingClientRect();
          const { x, z } = screenToGround(e.clientX, e.clientY, rect, cameraRef.current);

          const dropX = Number.isFinite(x) ? Math.round(x / 0.5) * 0.5 : 0;
          const dropZ = Number.isFinite(z) ? Math.round(z / 0.5) * 0.5 : 0;

          pushHistory();
          setNodes((nds) =>
            nds.concat({
              id: nextId(),
              key: component.key || "component",
              name: component.name || "Component",
              category: component.category || "passive",
              unit: component.unit || "",
              default_value: component.default_value || "",
              component_id: component.id,
              modelType: component.model_type || component.key || "ic_dip",
              pins: DEFAULT_COMPONENT_PINS[component.key] || DEFAULT_COMPONENT_PINS[component.model_type] || (Array.isArray(component.spec?.pins) && component.spec.pins.length > 0 ? component.spec.pins : undefined),
              on: component.key === "switch" || component.key === "dip_switch" ? true : undefined,
              x: dropX,
              z: dropZ,
            })
          );
        } catch (err) {
          console.error("Error dropping component:", err);
        }
      }

      const handleDragStart = useCallback((nodeId) => {
        pushHistory();
        setDraggingId(nodeId);
      }, [pushHistory]);

      const handleDragMove = useCallback((nodeId, x, z) => {
        const newX = Math.round(x / 0.25) * 0.25;
        const newZ = Math.round(z / 0.25) * 0.25;
        setNodes((nds) => {
          const target = nds.find((n) => n.id === nodeId);
          if (target && target.x === newX && target.z === newZ) return nds;
          return nds.map((n) => (n.id === nodeId ? { ...n, x: newX, z: newZ } : n));
        });
      }, []);

      const handleDragEnd = useCallback(() => {
        setDraggingId(null);
      }, []);

      const handleRemove = useCallback((nodeId) => {
        pushHistory();
        setNodes((nds) => nds.filter((n) => n.id !== nodeId));
        setEdges((eds) => eds.filter((e) => e.sourceId !== nodeId && e.targetId !== nodeId));
        setSelectedTerminal((sel) => (sel && sel.nodeId === nodeId ? null : sel));
        setCodeEditorNodeId((curr) => (curr === nodeId ? null : curr));
      }, [pushHistory]);

      const handleRemoveEdge = useCallback((edgeId) => {
        pushHistory();
        setEdges((eds) => eds.filter((e) => e.id !== edgeId));
      }, [pushHistory]);

      const handleToggle = useCallback((nodeId) => {
        pushHistory();
        setNodes((nds) => nds.map((n) => (n.id === nodeId ? { ...n, on: !(n.on !== false) } : n)));
      }, [pushHistory]);

      const handleCancelWire = useCallback(() => {
        setSelectedTerminal(null);
      }, []);

      const handleTerminalClick = useCallback((nodeId, terminal) => {
        const currSel = selectedTerminalRef.current;
        if (!currSel) {
          setSelectedTerminal({ nodeId, terminal });
          return;
        }
        if (currSel.nodeId === nodeId && currSel.terminal === terminal) {
          setSelectedTerminal(null);
          return;
        }
        if (currSel.nodeId === nodeId) {
          const node = nodesRef.current.find((n) => n.id === nodeId);
          const pins = getResolvedPins(node);
          if (pins.length <= 2) {
            setSelectedTerminal({ nodeId, terminal });
            return;
          }
        }
        pushHistory();
        const srcNode = nodesRef.current.find((n) => n.id === currSel.nodeId);
        const pins = getResolvedPins(srcNode);
        const pin = pins?.find((p) => p.terminal === currSel.terminal);
        const autoColor = pin ? getWireAutoColor(pin.role, pin.label) : activeWireColorRef.current;

        setEdges((eds) =>
          eds.concat({
            id: nextId(),
            sourceId: currSel.nodeId,
            sourceTerminal: currSel.terminal,
            targetId: nodeId,
            targetTerminal: terminal,
            color: autoColor || activeWireColorRef.current,
          })
        );
        setSelectedTerminal(null);
      }, [pushHistory]);

      async function handleSave(options = {}) {
        const { openShareAfter = false } = options;
        setSaveState("saving");
        const circuit_json = { nodes, edges };
        try {
          let pid = projectId;
          if (pid) {
            const res = await client.put(`/projects/${pid}`, { name: projectName, description, circuit_json });
            if (res.data?.project) setProjectData(res.data.project);
          } else {
            const res = await client.post("/projects", { name: projectName, description, circuit_json });
            pid = res.data.project.id;
            setProjectId(pid);
            setProjectData(res.data.project);
            navigate(`/builder/${pid}`, { replace: true, state: openShareAfter ? { openShare: true } : undefined });
          }
          setSaveState("saved");
          setTimeout(() => setSaveState("idle"), 1500);
          return pid;
        } catch {
          setSaveState("error");
          setTimeout(() => setSaveState("idle"), 1500);
          return null;
        }
      }

      async function handleShareClick() {
        if (projectId) {
          setShareOpen(true);
          return;
        }
        const pid = await handleSave({ openShareAfter: true });
        if (pid) {
          setShareOpen(true);
        }
      }

      async function handleSync() {
        if (!projectId) return;
        setSyncing(true);
        try {
          const res = await client.get(`/projects/${projectId}`);
          const p = res.data.project;
          setProjectData(p);
          setProjectName(p.name);
          setDescription(p.description || "");
          setIsPublic(!!p.is_public);
          setNodes(p.circuit_json?.nodes || []);
          setEdges(p.circuit_json?.edges || []);
          setSaveState("saved");
          setTimeout(() => setSaveState("idle"), 1200);
        } catch (err) {
          console.error("Failed to sync project:", err);
        } finally {
          setSyncing(false);
        }
      }

      async function handleTogglePublic() {
        const pid = projectId || (await handleSave());
        if (!pid) return;
        setPublishing(true);
        try {
          const res = await client.put(`/projects/${pid}`, { is_public: !isPublic });
          setIsPublic(!!res.data.project.is_public);
        } finally {
          setPublishing(false);
        }
      }

      async function handleRunCircuit() {
        setSimRunning(true);
        setSimResult(null);
        try {
          if (!projectId) {
            const pid = await handleSave();
            if (!pid) return;
            const res = await client.post(`/projects/${pid}/simulate`);
            setSimResult(res.data);
            pinVoltagesRef.current = res.data.pinVoltages || {};
          } else {
            // Save + simulate in a single network roundtrip
            setSaveState("saving");
            const res = await client.post(`/projects/${projectId}/simulate`, {
              name: projectName,
              description,
              circuit_json: { nodes, edges },
            });
            setSimResult(res.data);
            pinVoltagesRef.current = res.data.pinVoltages || {};
            setSaveState("saved");
            setTimeout(() => setSaveState("idle"), 1500);
          }
        } catch (err) {
          setSaveState("error");
          setSimResult({
            status: "error",
            message: err.response?.data?.error || "Couldn't run the simulation. Try again.",
            poweredIds: [],
            suggestions: [],
          });
        } finally {
          setSimRunning(false);
        }
      }

      function handleSaveCode(nodeId, code) {
        setNodes((nds) => nds.map((n) => (n.id === nodeId ? { ...n, code } : n)));
      }

      function getLivePinVoltage(nodeId, terminal) {
        return pinVoltagesRef.current[`${nodeId}::${terminal}`] || 0;
      }

      // Called while a board's code is running; skips overlapping ticks and identical pin states.
      async function handleLivePinsChange(nodeId, pinStates) {
        if (liveInFlightRef.current) return;
        const sig = `${nodeId}|${edgesRef.current.length}|${nodesRef.current.length}|${JSON.stringify(pinStates)}`;
        if (sig === lastLiveSigRef.current) return;

        liveInFlightRef.current = true;
        const patchedNodes = nodesRef.current.map((n) => (n.id === nodeId ? { ...n, pin_states: pinStates } : n));
        const endpoint = projectId ? `/projects/${projectId}/simulate/live` : `/projects/simulate/live`;
        try {
          const res = await client.post(endpoint, {
            nodes: patchedNodes,
            edges: edgesRef.current,
          });
          lastLiveSigRef.current = sig;
          setSimResult(res.data);
          pinVoltagesRef.current = res.data.pinVoltages || {};
        } catch {
          // transient network hiccup during a live tick - ignore, next tick will retry
        } finally {
          liveInFlightRef.current = false;
        }
      }

      const codeEditorNode = codeEditorNodeId ? nodes.find((n) => n.id === codeEditorNodeId) : null;

      return (
        <>
          <style>{GLOBAL_CSS}</style>
          <AppShell>
            <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 65px)", position: "relative" }}>
              {/* Dynamic ambient background glow tuned to current workbench theme */}
              <div
                className="cl-ambient-bg"
                style={{
                  background: `radial-gradient(ellipse 65% 50% at 20% 0%, ${currentTheme.glowColor}, transparent 65%),
                               radial-gradient(ellipse 55% 45% at 95% 95%, ${currentTheme.glowColor}, transparent 60%)`,
                }}
              />

              <div style={styles.toolbar} className="cl-toolbar">
                <div style={{ display: "flex", alignItems: "center", gap: 16, flex: 1, minWidth: 0 }}>
                  <div className="cl-name-wrap">
                    <input
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      style={styles.nameInput}
                      placeholder="Untitled Circuit"
                      className="cl-name-input"
                    />
                    <span className="cl-name-underline" />
                  </div>
                  <button
                    style={styles.detailsToggle}
                    onClick={() => setShowDetails((s) => !s)}
                    className="cl-btn cl-btn-ghost"
                  >
                    {showDetails ? "Hide details" : description ? "Edit details" : "+ Add details"}
                  </button>
                  <span style={styles.statText} className="cl-stat">
                    <span className="cl-stat-dot" />
                    {nodes.length} components · {edges.length} connections
                  </span>
                  {projectData?.is_collaborator && (
                    <span style={styles.teamBadge} title={`Owned by ${projectData.owner_name} (@${projectData.owner_username})`}>
                      <UsersIcon size={13} style={{ marginRight: 5 }} /> Team Circuit · @{projectData.owner_username}
                    </span>
                  )}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <SaveStatus state={saveState} />
                  <PowerIndicator status={simResult?.status} running={simRunning} />

                  {/* Workbench Theme Switcher Popover */}
                  <div style={{ position: "relative" }} ref={themeMenuRef}>
                    <button
                      onClick={() => setShowThemeMenu((s) => !s)}
                      style={styles.themeBtn}
                      className="cl-btn cl-btn-ghost"
                      title="Customize 3D Workbench Theme"
                    >
                      <span style={{ width: 8, height: 8, borderRadius: "50%", background: currentTheme.sectionColor, display: "inline-block" }} />
                      <span style={{ fontWeight: 600 }}>{currentTheme.name}</span>
                      <span style={{ fontSize: 10, opacity: 0.7 }}>▾</span>
                    </button>
                    {showThemeMenu && (
                      <div className="cl-theme-dropdown">
                        <div className="cl-theme-dropdown-header">
                          <span>Workbench Theme</span>
                        </div>
                        {Object.values(WORKBENCH_THEMES).map((th) => {
                          const isSelected = th.id === workbenchThemeKey;
                          return (
                            <button
                              key={th.id}
                              onClick={() => {
                                handleThemeChange(th.id);
                                setShowThemeMenu(false);
                              }}
                              className={`cl-theme-option ${isSelected ? "cl-theme-option-active" : ""}`}
                            >
                              <div
                                className="cl-theme-swatch"
                                style={{
                                  background: th.matColor,
                                  borderColor: th.sectionColor,
                                  boxShadow: isSelected ? `0 0 10px ${th.sectionColor}88` : "none",
                                }}
                              >
                                <div style={{ width: 6, height: 6, borderRadius: "50%", background: th.sectionColor }} />
                              </div>
                              <div style={{ display: "flex", flexDirection: "column", textAlign: "left", flex: 1, minWidth: 0 }}>
                                <span style={{ fontSize: 12.5, fontWeight: 600, color: isSelected ? th.accentHex : "#f8fafc" }}>
                                  {th.name}
                                </span>
                                <span style={{ fontSize: 10.5, color: "#94a3b8" }}>{th.description}</span>
                              </div>
                              {isSelected && <CheckIcon size={14} color={th.accentHex} strokeWidth={2.5} />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <button
                    onClick={handleUndo}
                    disabled={past.length === 0}
                    style={{ ...styles.shareBtn, opacity: past.length === 0 ? 0.4 : 1 }}
                    title="Undo (Ctrl+Z)"
                    className="cl-btn cl-btn-ghost"
                  >
                    <UndoIcon size={13} style={{ marginRight: 4 }} /> Undo
                  </button>
                  <button
                    onClick={handleRedo}
                    disabled={future.length === 0}
                    style={{ ...styles.shareBtn, opacity: future.length === 0 ? 0.4 : 1 }}
                    title="Redo (Ctrl+Y)"
                    className="cl-btn cl-btn-ghost"
                  >
                    <RedoIcon size={13} style={{ marginRight: 4 }} /> Redo
                  </button>
                  <button onClick={handleSave} style={styles.saveBtn} className="cl-btn cl-btn-save">
                    Save circuit
                  </button>
                  <button
                    onClick={handleRunCircuit}
                    style={styles.runBtn}
                    disabled={simRunning}
                    className={`cl-btn cl-btn-run ${simRunning ? "cl-btn-run-active" : "cl-btn-run-pulse"}`}
                  >
                    <span className={`cl-run-icon ${simRunning ? "cl-spin" : ""}`}>
                      {simRunning ? "◐" : <PlayIcon size={12} />}
                    </span>
                    {simRunning ? "Running…" : "Run circuit"}
                  </button>
                  {projectId && (
                    <button
                      onClick={handleSync}
                      disabled={syncing}
                      style={styles.syncBtn}
                      title="Fetch latest circuit updates saved by teammates"
                      className="cl-btn cl-btn-ghost"
                    >
                      <span className={syncing ? "cl-spin" : ""} style={{ display: "inline-flex", alignItems: "center" }}>
                        <RotateCwIcon size={13} />
                      </span>{" "}
                      {syncing ? "Syncing…" : "Sync"}
                    </button>
                  )}
                  <button
                    onClick={handleShareClick}
                    style={styles.shareBtn}
                    title={projectId ? "Share circuit with team by username" : "Save circuit, then share with team"}
                    className="cl-btn cl-btn-ghost"
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                      <UsersIcon size={13} /> Team {projectData?.collaborators_count ? `(${projectData.collaborators_count})` : "Share"}
                    </span>
                  </button>
                  <button
                    onClick={handleTogglePublic}
                    disabled={publishing}
                    style={{
                      ...styles.publishBtn,
                      borderColor: isPublic ? "var(--primary)" : "var(--border-bright)",
                      color: isPublic ? "var(--primary)" : "var(--text-dim)",
                    }}
                    title={isPublic ? "Visible in the community gallery - click to make private" : "Publish to the community gallery"}
                    className={`cl-btn cl-btn-ghost ${isPublic ? "cl-btn-public" : ""}`}
                  >
                    {isPublic ? (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                        <GlobeIcon size={13} /> Public
                      </span>
                    ) : (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                        <LockIcon size={13} /> Private
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {showDetails && (
                <div style={styles.detailsBar} className="cl-details-bar">
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What does this circuit do? e.g. 'ESP32-based temperature monitor that lights an LED above 30°C.'"
                    style={styles.descInput}
                    rows={2}
                    className="cl-textarea"
                  />
                </div>
              )}

              <div style={{ flex: 1, display: "flex", minHeight: 0, gap: 14, padding: "0 16px 16px" }}>
                <div
                  ref={wrapperRef}
                  style={{ flex: 1, position: "relative" }}
                  onDragOver={onDragOver}
                  onDragLeave={onDragLeave}
                  onDrop={onDrop}
                  className={`cl-bench ${isDropTarget ? "cl-drop-target" : ""}`}
                >
                  <div className="cl-bench-grid" />
                  <span className="cl-corner cl-corner-tl" />
                  <span className="cl-corner cl-corner-tr" />
                  <span className="cl-corner cl-corner-bl" />
                  <span className="cl-corner cl-corner-br" />
                  <div className="cl-bench-scanline" />

                  {/* Hint bar HUD */}
                  <div className="cl-hint-pill">
                    <span className="cl-hint-dot" style={{ background: currentTheme.sectionColor, boxShadow: `0 0 6px ${currentTheme.sectionColor}` }} />
                    Drag a part onto the board · drag to move · click two terminals to wire · double-click for name ·{" "}
                    {"</>"} on a board for code · drag empty space to orbit
                  </div>

                  {/* Result toast - floats over the top-center of the viewport */}
                  {simResult && (
                    <div
                      key={simResult.status + (simResult.message || "")}
                      style={{ ...styles.resultToast, ...RESULT_STYLE[simResult.status] }}
                      className={`cl-result-toast ${simResult.status === "short" ? "cl-result-alert" : ""}`}
                    >
                      <span className={simResult.status === "complete" ? "cl-icon-pop" : ""} style={{ display: "inline-flex", alignItems: "center" }}>
                        <ResultStatusIcon status={simResult.status} size={15} />
                      </span>
                      <span>{simResult.message}</span>
                    </div>
                  )}

                  {/* Floating 3D Wire Color Palette HUD */}
                  <div
                    style={{
                      position: "absolute",
                      bottom: 16,
                      right: 16,
                      zIndex: 10,
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      background: "rgba(16, 24, 32, 0.85)",
                      backdropFilter: "blur(8px)",
                      padding: "6px 12px",
                      borderRadius: 20,
                      border: "1px solid var(--border)",
                      boxShadow: "0 4px 16px rgba(0,0,0,0.4)",
                    }}
                  >
                    <span style={{ fontSize: 11, fontWeight: 600, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      Wire Color:
                    </span>
                    {[
                      { color: "#ff3838", label: "Red (VCC/5V)" },
                      { color: "#2ed573", label: "Green (Data/Signal)" },
                      { color: "#1e90ff", label: "Blue (Signal)" },
                      { color: "#ffa801", label: "Amber (Clock)" },
                      { color: "#9c88ff", label: "Purple (PWM)" },
                      { color: "#1e272e", label: "Black (GND)" },
                    ].map((item) => (
                      <button
                        key={item.color}
                        onClick={() => setActiveWireColor(item.color)}
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: "50%",
                          backgroundColor: item.color,
                          border: activeWireColor === item.color ? "2px solid #ffffff" : "1px solid rgba(255,255,255,0.25)",
                          cursor: "pointer",
                          transform: activeWireColor === item.color ? "scale(1.2)" : "scale(1.0)",
                          transition: "transform 0.15s ease",
                          outline: "none",
                        }}
                        title={item.label}
                      />
                    ))}
                  </div>

                  {!loading && (
                    <Scene3D
                      nodes={nodes}
                      edges={edges}
                      draggingId={draggingId}
                      onDragStart={handleDragStart}
                      onDragMove={handleDragMove}
                      onDragEnd={handleDragEnd}
                      onTerminalClick={handleTerminalClick}
                      onToggle={handleToggle}
                      onOpenCode={setCodeEditorNodeId}
                      selectedTerminal={selectedTerminal}
                      onCancelWire={handleCancelWire}
                      onRemove={handleRemove}
                      onRemoveEdge={handleRemoveEdge}
                      activeWireColor={activeWireColor}
                      cameraRef={cameraRef}
                      poweredIds={poweredIdsSet}
                      readings={simResult?.readings || null}
                      workbenchTheme={currentTheme}
                      boardColor={null}
                    />
                  )}

                  {loading && (
                    <div className="cl-loading-overlay">
                      <span className="cl-loading-spinner" />
                      <span className="cl-loading-text">Loading circuit…</span>
                    </div>
                  )}
                </div>

                {/* Measurements panel: only shown once you've run the circuit (or
                    while it's running) - was previously always mounted, which
                    showed an empty/stale panel before any simulation had happened. */}
                {(simResult || simRunning) && (
                  <MeasurementsPanel simResult={simResult} nodes={nodes} simRunning={simRunning} />
                )}

                <ComponentPalette components={components} loading={loading} />
              </div>
            </div>
          </AppShell>

          {codeEditorNode && (
            <BoardCodeEditor
              node={codeEditorNode}
              onClose={() => setCodeEditorNodeId(null)}
              onSaveCode={handleSaveCode}
              onLivePinsChange={handleLivePinsChange}
              getLivePinVoltage={getLivePinVoltage}
            />
          )}

          <ShareModal
            open={shareOpen}
            onClose={() => setShareOpen(false)}
            projectId={projectId}
            projectData={projectData}
            onCollaboratorsChange={() => {
              if (projectId) {
                client.get(`/projects/${projectId}`).then((r) => setProjectData(r.data.project));
              }
            }}
          />
        </>
      );
    }

    function SaveStatus({ state }) {
      if (state === "idle") return null;
      const label = { saving: "Saving…", saved: "Saved", error: "Couldn't save" }[state];
      const color = state === "error" ? "var(--danger)" : "var(--primary)";
      const icon =
        state === "saving" ? (
          <RotateCwIcon size={12} />
        ) : state === "saved" ? (
          <CheckIcon size={12} strokeWidth={2.5} />
        ) : (
          <CloseIcon size={12} />
        );
      return (
        <span className="mono cl-save-status" style={{ fontSize: 12, color, display: "inline-flex", alignItems: "center", gap: 5 }}>
          <span className={state === "saving" ? "cl-spin-slow" : "cl-icon-pop"}>{icon}</span>
          {label}
        </span>
      );
    }

    function PowerIndicator({ status, running }) {
      // off = no sim yet, otherwise reflect the health of the last run — like the
      // power LED on a real bench supply.
      const map = {
        complete: { color: "#2fd66f", label: "Powered", cls: "cl-led-on" },
        open: { color: "#ffc94d", label: "Open loop", cls: "cl-led-amber" },
        short: { color: "#ff4757", label: "Short circuit", cls: "cl-led-short" },
        no_source: { color: "#7a8a99", label: "No source", cls: "cl-led-dim" },
        error: { color: "#ff4757", label: "Fault", cls: "cl-led-amber" },
      };
      const cfg = running ? { color: "#ffc94d", label: "Testing…", cls: "cl-led-testing" } : map[status];
      const dim = !running && !status;

      return (
        <span className="cl-power-indicator" title={cfg?.label || "No test run yet"}>
          <span
            className={`cl-led ${dim ? "cl-led-dim" : cfg.cls}`}
            style={{ "--led-color": dim ? "#3a4650" : cfg.color }}
          />
          <span className="cl-power-label">{dim ? "Idle" : cfg.label}</span>
        </span>
      );
    }

    const RESULT_STYLE = {
      complete: { color: "var(--primary)", borderColor: "var(--primary)" },
      open: { color: "var(--gold)", borderColor: "var(--gold)" },
      short: { color: "var(--danger)", borderColor: "var(--danger)" },
      no_source: { color: "var(--text-dim)", borderColor: "var(--border-bright)" },
      error: { color: "var(--danger)", borderColor: "var(--danger)" },
    };

    const styles = {
      toolbar: {
        position: "relative",
        zIndex: 5,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        margin: "12px 16px 0",
        padding: "10px 18px",
        borderRadius: "var(--radius)",
        border: "1px solid rgba(56, 189, 248, 0.16)",
        background: "rgba(15, 23, 42, 0.8)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        boxShadow: "0 12px 32px -8px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.05)",
        gap: 16,
      },
      nameInput: {
        background: "transparent",
        border: "none",
        color: "var(--text)",
        fontSize: 15.5,
        fontWeight: 600,
        outline: "none",
        fontFamily: "var(--font-body)",
        minWidth: 160,
      },
      detailsToggle: {
        background: "rgba(30, 41, 59, 0.55)",
        border: "1px solid rgba(148, 163, 184, 0.2)",
        color: "var(--text-dim)",
        borderRadius: "var(--radius-sm)",
        padding: "6px 12px",
        fontSize: 12,
        cursor: "pointer",
        flexShrink: 0,
      },
      statText: {
        color: "var(--text-faint)",
        fontSize: 12,
        fontFamily: "var(--font-display)",
        whiteSpace: "nowrap",
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
      },
      themeBtn: {
        background: "rgba(30, 41, 59, 0.65)",
        border: "1px solid rgba(148, 163, 184, 0.22)",
        color: "var(--text)",
        borderRadius: "var(--radius-sm)",
        padding: "6px 12px",
        fontSize: 12.5,
        cursor: "pointer",
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
      },
      saveBtn: {
        background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
        color: "#ffffff",
        border: "none",
        borderRadius: "var(--radius-sm)",
        padding: "7px 16px",
        fontSize: 13,
        fontWeight: 600,
        cursor: "pointer",
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        boxShadow: "0 2px 10px rgba(16, 185, 129, 0.35)",
      },
      runBtn: {
        background: "linear-gradient(135deg, #0ea5e9 0%, #2563eb 100%)",
        color: "#ffffff",
        border: "none",
        borderRadius: "var(--radius-sm)",
        padding: "7px 16px",
        fontSize: 13,
        fontWeight: 600,
        cursor: "pointer",
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        boxShadow: "0 2px 12px rgba(14, 165, 233, 0.4)",
      },
      teamBadge: {
        background: "rgba(56, 178, 248, 0.12)",
        color: "var(--accent)",
        border: "1px solid rgba(56, 178, 248, 0.3)",
        borderRadius: "var(--radius-sm)",
        padding: "4px 10px",
        fontSize: 12,
        fontWeight: 600,
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
      },
      syncBtn: {
        background: "rgba(30, 41, 59, 0.6)",
        color: "var(--text-dim)",
        border: "1px solid rgba(148, 163, 184, 0.2)",
        borderRadius: "var(--radius-sm)",
        padding: "6px 12px",
        fontSize: 12.5,
        fontWeight: 600,
        cursor: "pointer",
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
      },
      shareBtn: {
        background: "rgba(30, 41, 59, 0.6)",
        color: "var(--text-dim)",
        border: "1px solid rgba(148, 163, 184, 0.2)",
        borderRadius: "var(--radius-sm)",
        padding: "6px 12px",
        fontSize: 12.5,
        fontWeight: 600,
        cursor: "pointer",
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
      },
      publishBtn: {
        background: "rgba(30, 41, 59, 0.6)",
        border: "1px solid rgba(148, 163, 184, 0.2)",
        borderRadius: "var(--radius-sm)",
        padding: "6px 12px",
        fontSize: 12.5,
        fontWeight: 600,
        cursor: "pointer",
      },
      resultToast: {
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "9px 18px",
        borderRadius: 999,
        border: "1px solid",
        background: "rgba(15, 23, 42, 0.88)",
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
        fontSize: 12.5,
        fontWeight: 500,
        boxShadow: "0 12px 28px -8px rgba(0,0,0,0.6)",
      },
      detailsBar: {
        position: "relative",
        zIndex: 5,
        margin: "10px 16px 0",
        padding: "10px 20px",
        borderRadius: "var(--radius)",
        border: "1px solid rgba(56, 189, 248, 0.16)",
        background: "rgba(15, 23, 42, 0.8)",
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
        boxShadow: "0 8px 20px -8px rgba(0,0,0,0.4)",
      },
      descInput: {
        width: "100%",
        background: "rgba(30, 41, 59, 0.65)",
        border: "1px solid rgba(148, 163, 184, 0.2)",
        borderRadius: "var(--radius-sm)",
        padding: "8px 12px",
        color: "var(--text)",
        fontSize: 13,
        fontFamily: "var(--font-body)",
        outline: "none",
        resize: "vertical",
      },
    };

    /* ---------------------------------------------------------------------
       Animation + depth layer. Kept separate from the inline style objects
       above (which React needs for static layout) since hover states,
       keyframes, gradients, and pseudo-elements aren't expressible inline.
    ------------------------------------------------------------------------ */
    const GLOBAL_CSS = `
    @keyframes cl-fade-slide-down {
      from { opacity: 0; transform: translate(-50%, -10px); }
      to   { opacity: 1; transform: translate(-50%, 0); }
    }
    @keyframes cl-fade-slide-down-block {
      from { opacity: 0; transform: translateY(-6px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    @keyframes cl-fade-in {
      from { opacity: 0; }
      to   { opacity: 1; }
    }
    @keyframes cl-pop {
      0%   { transform: scale(0.4); opacity: 0; }
      60%  { transform: scale(1.15); opacity: 1; }
      100% { transform: scale(1); }
    }
    @keyframes cl-spin {
      to { transform: rotate(360deg); }
    }
    @keyframes cl-run-pulse {
      0%, 100% { box-shadow: 0 0 0 0 rgba(255, 190, 90, 0); }
      50%      { box-shadow: 0 0 0 5px rgba(255, 190, 90, 0.08); }
    }
    @keyframes cl-shake {
      0%, 100% { transform: translate(-50%, 0); }
      20%      { transform: translate(calc(-50% - 3px), 0); }
      40%      { transform: translate(calc(-50% + 3px), 0); }
      60%      { transform: translate(calc(-50% - 2px), 0); }
      80%      { transform: translate(calc(-50% + 2px), 0); }
    }
    @keyframes cl-dot-pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50%      { opacity: 0.4; transform: scale(0.8); }
    }
    @keyframes cl-ambient-drift {
      0%, 100% { transform: translate(0, 0); }
      50%      { transform: translate(-2%, 1.5%); }
    }

    /* Very low-opacity radial wash behind the whole shell - gives the
       floating panels something to sit "above" instead of one flat color
       filling the entire page edge to edge. */
    .cl-ambient-bg {
      position: absolute;
      inset: 0;
      z-index: 0;
      pointer-events: none;
      background:
        radial-gradient(ellipse 60% 45% at 18% 0%, rgba(47, 214, 111, 0.07), transparent 60%),
        radial-gradient(ellipse 50% 40% at 100% 100%, rgba(255, 111, 94, 0.05), transparent 60%);
      animation: cl-ambient-drift 22s ease-in-out infinite;
    }

    .cl-name-wrap { position: relative; }
    .cl-name-input { transition: color 0.15s ease; }
    .cl-name-underline {
      position: absolute;
      left: 0; right: 0; bottom: -3px;
      height: 2px;
      background: var(--accent);
      border-radius: 2px;
      transform: scaleX(0);
      transform-origin: left;
      transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
      pointer-events: none;
    }
    .cl-name-input:focus ~ .cl-name-underline { transform: scaleX(1); }

    .cl-stat-dot {
      width: 6px; height: 6px; border-radius: 50%;
      background: var(--primary);
      animation: cl-dot-pulse 2.4s ease-in-out infinite;
      flex-shrink: 0;
    }

    .cl-btn {
      transition: transform 0.15s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.2s ease,
        background 0.2s ease, border-color 0.2s ease, opacity 0.15s ease;
      will-change: transform;
    }
    .cl-btn:hover:not(:disabled) { transform: translateY(-1px); }
    .cl-btn:active:not(:disabled) { transform: translateY(0) scale(0.97); }
    .cl-btn:disabled { opacity: 0.6; cursor: default; transform: none; }

    .cl-btn-save:hover:not(:disabled) {
      box-shadow: 0 4px 18px rgba(16, 185, 129, 0.55) !important;
      transform: translateY(-1px);
    }

    .cl-btn-ghost:hover:not(:disabled) {
      border-color: #38bdf8 !important;
      color: #38bdf8 !important;
      background: rgba(30, 41, 59, 0.85) !important;
      box-shadow: 0 0 12px rgba(56, 189, 248, 0.2);
    }

    .cl-btn-run:hover:not(:disabled) {
      box-shadow: 0 4px 20px rgba(14, 165, 233, 0.6) !important;
      transform: translateY(-1px);
    }
    .cl-btn-run-pulse { animation: cl-run-pulse 2.6s ease-in-out infinite; }
    .cl-btn-run-active { opacity: 0.95; }
    .cl-run-icon { display: inline-block; font-size: 11px; }
    .cl-spin { animation: cl-spin 0.9s linear infinite; display: inline-block; }
    .cl-spin-slow { animation: cl-spin 1.1s linear infinite; display: inline-block; }

    .cl-btn-public {
      box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.15);
      border-color: var(--primary) !important;
      color: var(--primary) !important;
    }

    /* Floating Wire HUD */
    .cl-wire-hud {
      position: absolute;
      bottom: 14px;
      right: 14px;
      z-index: 10;
      display: flex;
      align-items: center;
      gap: 10px;
      background: rgba(15, 23, 42, 0.88);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      padding: 7px 14px;
      border-radius: 999px;
      border: 1px solid rgba(56, 189, 248, 0.22);
      box-shadow: 0 8px 24px -4px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08);
    }
    .cl-wire-hud-title {
      font-size: 11px;
      font-weight: 700;
      color: #94a3b8;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      font-family: var(--font-display);
    }
    .cl-wire-swatches {
      display: flex;
      align-items: center;
      gap: 7px;
    }
    .cl-wire-dot {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      border: 2px solid transparent;
      cursor: pointer;
      position: relative;
      transition: transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s ease, border-color 0.2s ease;
      outline: none;
      padding: 0;
    }
    .cl-wire-dot:hover {
      transform: scale(1.22);
    }
    .cl-wire-dot-active {
      transform: scale(1.25);
      border-color: #ffffff !important;
    }

    /* Workbench Theme Dropdown */
    .cl-theme-dropdown {
      position: absolute;
      top: calc(100% + 8px);
      right: 0;
      z-index: 100;
      width: 270px;
      background: rgba(15, 23, 42, 0.94);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid rgba(56, 189, 248, 0.22);
      border-radius: var(--radius);
      box-shadow: 0 20px 40px -10px rgba(0, 0, 0, 0.7), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      padding: 6px;
      display: flex;
      flex-direction: column;
      gap: 3px;
      animation: cl-fade-slide-down-block 0.18s ease;
    }
    .cl-theme-dropdown-header {
      padding: 8px 10px 4px;
      font-size: 10.5px;
      font-family: var(--font-display);
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #64748b;
    }
    .cl-theme-option {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      border-radius: var(--radius-sm);
      border: 1px solid transparent;
      background: transparent;
      cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease;
      width: 100%;
    }
    .cl-theme-option:hover {
      background: rgba(30, 41, 59, 0.7);
      border-color: rgba(148, 163, 184, 0.2);
    }
    .cl-theme-option-active {
      background: rgba(56, 189, 248, 0.12);
      border-color: rgba(56, 189, 248, 0.35);
    }
    .cl-theme-swatch {
      width: 24px;
      height: 24px;
      border-radius: 6px;
      border: 1.5px solid;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .cl-save-status {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      animation: cl-fade-in 0.2s ease;
    }
    .cl-icon-pop { display: inline-block; animation: cl-pop 0.3s cubic-bezier(0.34, 1.56, 0.64, 1); }

    .cl-details-bar { animation: cl-fade-slide-down-block 0.2s ease; }
    .cl-textarea { transition: border-color 0.15s ease, box-shadow 0.15s ease; }
    .cl-textarea:focus { border-color: var(--primary) !important; box-shadow: 0 0 0 3px rgba(47, 214, 111, 0.08); }

    /* Floating hint pill */
    .cl-hint-pill-wiring {
      border-color: var(--primary) !important;
      background: color-mix(in srgb, var(--surface) 92%, transparent) !important;
      color: var(--text) !important;
      box-shadow: 0 10px 28px -6px rgba(16, 185, 129, 0.4) !important;
      animation: cl-fade-in 0.2s ease;
    }
    .cl-hint-pill {
      position: absolute;
      left: 14px;
      bottom: 14px;
      z-index: 4;
      max-width: calc(100% - 340px);
      padding: 7px 14px;
      border-radius: 999px;
      border: 1px solid rgba(56, 189, 248, 0.18);
      background: rgba(15, 23, 42, 0.85);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      color: #94a3b8;
      font-size: 11.5px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      display: flex;
      align-items: center;
      gap: 7px;
      box-shadow: 0 10px 24px -10px rgba(0,0,0,0.55);
    }
    .cl-hint-dot {
      width: 6px; height: 6px; border-radius: 50%;
      flex-shrink: 0;
    }

    /* Floating result toast - anchored top-center of the viewport. */
    .cl-result-toast {
      position: absolute;
      top: 14px;
      left: 50%;
      z-index: 6;
      transform: translate(-50%, 0);
      animation: cl-fade-slide-down 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }
    .cl-result-alert { animation: cl-fade-slide-down 0.3s cubic-bezier(0.4, 0, 0.2, 1), cl-shake 0.4s ease 0.3s; }

    .cl-drop-target { box-shadow: inset 0 0 0 2px rgba(56, 189, 248, 0.45); transition: box-shadow 0.15s ease; }

    .cl-loading-overlay {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      color: #94a3b8;
      font-size: 12px;
      animation: cl-fade-in 0.2s ease;
    }
    .cl-loading-spinner {
      width: 22px; height: 22px;
      border-radius: 50%;
      border: 2px solid rgba(148, 163, 184, 0.2);
      border-top-color: var(--primary);
      animation: cl-spin 0.7s linear infinite;
    }
    .cl-loading-text { font-family: var(--font-display); letter-spacing: 0.03em; }

    @keyframes cl-led-blink {
      0%, 100% { opacity: 1; }
      50%      { opacity: 0.25; }
    }
    .cl-power-indicator {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 12px;
      border-radius: 999px;
      background: rgba(30, 41, 59, 0.65);
      border: 1px solid rgba(148, 163, 184, 0.2);
    }
    .cl-led {
      width: 8px; height: 8px;
      border-radius: 50%;
      background: var(--led-color, #3a4650);
      box-shadow: 0 0 0 rgba(0,0,0,0);
      transition: background 0.25s ease, box-shadow 0.25s ease;
    }
    .cl-led-on { box-shadow: 0 0 8px 2px var(--led-color), 0 0 2px #fff; }
    .cl-led-amber { box-shadow: 0 0 6px 2px var(--led-color); animation: cl-led-blink 1.6s ease-in-out infinite; }
    .cl-led-short { box-shadow: 0 0 8px 2px var(--led-color); animation: cl-led-blink 0.35s ease-in-out infinite; }
    .cl-led-testing { box-shadow: 0 0 6px 1px var(--led-color); animation: cl-led-blink 0.6s ease-in-out infinite; }
    .cl-led-dim { box-shadow: none; }
    .cl-power-label {
      font-size: 10.5px;
      font-family: var(--font-display);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-dim);
      white-space: nowrap;
    }

    /* Bench viewport */
    .cl-bench {
      position: relative;
      z-index: 1;
      overflow: hidden;
      border-radius: var(--radius);
      border: 1px solid var(--border);
      box-shadow: 0 20px 50px -20px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.03);
    }
    .cl-bench-grid {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 1;
      background-image:
        linear-gradient(rgba(47, 214, 111, 0.05) 1px, transparent 1px),
        linear-gradient(90deg, rgba(47, 214, 111, 0.05) 1px, transparent 1px);
      background-size: 28px 28px;
      mask-image: radial-gradient(ellipse at center, black 55%, transparent 92%);
      -webkit-mask-image: radial-gradient(ellipse at center, black 55%, transparent 92%);
    }
    .cl-bench-scanline {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 2;
      box-shadow: inset 0 0 90px rgba(0, 0, 0, 0.45);
    }
    .cl-corner {
      position: absolute;
      width: 22px; height: 22px;
      border-color: var(--border-bright);
      opacity: 0.8;
      pointer-events: none;
      z-index: 3;
      transition: border-color 0.2s ease, opacity 0.2s ease;
    }
    .cl-corner-tl { top: 10px; left: 10px; border-top: 2px solid; border-left: 2px solid; border-radius: 3px 0 0 0; }
    .cl-corner-tr { top: 10px; right: 10px; border-top: 2px solid; border-right: 2px solid; border-radius: 0 3px 0 0; }
    .cl-corner-bl { bottom: 10px; left: 10px; border-bottom: 2px solid; border-left: 2px solid; border-radius: 0 0 0 3px; }
    .cl-corner-br { bottom: 10px; right: 10px; border-bottom: 2px solid; border-right: 2px solid; border-radius: 0 0 3px 0; }
    .cl-drop-target .cl-corner { border-color: var(--primary); opacity: 1; }

    @media (prefers-reduced-motion: reduce) {
      .cl-toolbar *, .cl-result-toast, .cl-details-bar, .cl-btn, .cl-stat-dot, .cl-spin,
      .cl-spin-slow, .cl-icon-pop, .cl-loading-spinner, .cl-led-amber,
      .cl-led-short, .cl-led-testing, .cl-ambient-bg {
        animation: none !important;
        transition: none !important;
      }
    }
    .perf-tier-low .cl-ambient-bg,
    .perf-tier-balanced .cl-ambient-bg,
    .perf-tier-low .cl-btn-run-pulse,
    .perf-tier-balanced .cl-btn-run-pulse,
    .perf-tier-low .cl-stat-dot {
      animation: none !important;
    }
    `;