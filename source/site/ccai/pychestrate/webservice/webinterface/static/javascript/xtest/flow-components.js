/*
 * flow-components.js
 *
 * Interactive Web Components for graphically designing, wiring, validating,
 * simulating, and exporting Pychestrate automation flows:
 *   - <pyc-flow-canvas>
 *   - <pyc-flow-palette>
 *   - <pyc-flow-inspector>
 *   - <pyc-flow-designer>
 */

export const NODE_TYPES = {
  trigger: {
    kind: "trigger",
    category: "Triggers",
    label: "Trigger",
    accent: "#0ea5e9",
    icon: "⚡",
    hasInput: false,
    outputs: [{ id: "out", label: "next" }],
    defaultParams: { source: "webhook", branch: "main" }
  },
  build: {
    kind: "build",
    category: "Orchestration",
    label: "Build",
    accent: "#7c3aed",
    icon: "🔨",
    hasInput: true,
    outputs: [{ id: "out", label: "next" }],
    defaultParams: { target: "wheel", pod: "build-linux" }
  },
  test: {
    kind: "test",
    category: "Orchestration",
    label: "Test Suite",
    accent: "#2563eb",
    icon: "✓",
    hasInput: true,
    outputs: [{ id: "out", label: "next" }],
    defaultParams: { runner: "testbase", suite: "singlehost" }
  },
  rpa: {
    kind: "rpa",
    category: "Orchestration",
    label: "RPA Task",
    accent: "#0d9488",
    icon: "⚙",
    hasInput: true,
    outputs: [{ id: "out", label: "next" }],
    defaultParams: { spec: "invoice-sync", work_packet: { batch_size: 25 } }
  },
  condition: {
    kind: "condition",
    category: "Control Flow",
    label: "Condition / Gate",
    accent: "#d97706",
    icon: "◆",
    hasInput: true,
    outputs: [
      { id: "pass", label: "pass" },
      { id: "fail", label: "fail" }
    ],
    defaultParams: { guard: "blast-radius", max_changes: 5 }
  },
  parallel: {
    kind: "parallel",
    category: "Control Flow",
    label: "Parallel Fan-Out",
    accent: "#4f46e5",
    icon: "⫘",
    hasInput: true,
    outputs: [{ id: "out", label: "fan-out" }],
    defaultParams: { matrix: { os: ["linux", "macos"], py: ["3.12"] } }
  },
  deploy: {
    kind: "deploy",
    category: "Operations",
    label: "Deploy / Provision",
    accent: "#059669",
    icon: "▲",
    hasInput: true,
    outputs: [{ id: "out", label: "next" }],
    defaultParams: { environment: "staging", strategy: "rolling" }
  },
  notify: {
    kind: "notify",
    category: "Operations",
    label: "Notify",
    accent: "#e11d48",
    icon: "✉",
    hasInput: true,
    outputs: [{ id: "out", label: "next" }],
    defaultParams: { channel: "ops-webhook", severity: "info" }
  }
};

export const FLOW_TEMPLATES = {
  ci_pipeline: {
    name: "CI Build & Test",
    nodes: [
      { id: "n1", kind: "trigger", label: "Git Push", x: 48, y: 144, pod: "", when: "always", timeout: 60, retries: 0, params: { source: "git-push", branch: "main" } },
      { id: "n2", kind: "build", label: "Build Service", x: 272, y: 144, pod: "e2e-live-pod", when: "on_success", timeout: 600, retries: 1, params: { target: "wheel" } },
      { id: "n3", kind: "test", label: "Unit Tests", x: 512, y: 64, pod: "e2e-live-pod", when: "on_success", timeout: 300, retries: 1, params: { runner: "testbase", suite: "singlehost" } },
      { id: "n4", kind: "test", label: "E2E Smoke", x: 512, y: 224, pod: "e2e-live-pod", when: "on_success", timeout: 600, retries: 0, params: { runner: "playwright" } },
      { id: "n5", kind: "deploy", label: "Deploy Staging", x: 752, y: 144, pod: "staging-pod", when: "on_success", timeout: 300, retries: 0, params: { environment: "staging" } },
      { id: "n6", kind: "notify", label: "Notify Ops", x: 976, y: 144, pod: "", when: "always", timeout: 30, retries: 2, params: { channel: "ops-webhook" } }
    ],
    edges: [
      { id: "e1", from: "n1", fromPort: "out", to: "n2", condition: "on_success", label: "" },
      { id: "e2", from: "n2", fromPort: "out", to: "n3", condition: "on_success", label: "" },
      { id: "e3", from: "n2", fromPort: "out", to: "n4", condition: "on_success", label: "" },
      { id: "e4", from: "n3", fromPort: "out", to: "n5", condition: "on_success", label: "" },
      { id: "e5", from: "n4", fromPort: "out", to: "n5", condition: "on_success", label: "" },
      { id: "e6", from: "n5", fromPort: "out", to: "n6", condition: "always", label: "always" }
    ]
  },
  rpa_work_packet: {
    name: "RPA Work-Packet Flow",
    nodes: [
      { id: "n1", kind: "trigger", label: "Folder Watch", x: 48, y: 144, pod: "", when: "always", timeout: 30, retries: 0, params: { watch: "inbound-drop" } },
      { id: "n2", kind: "rpa", label: "Parse & Enrich", x: 272, y: 144, pod: "rpa-pod-01", when: "on_success", timeout: 180, retries: 2, params: { spec: "packet-enricher", work_packet: { batch: 50 } } },
      { id: "n3", kind: "condition", label: "Quality Gate", x: 512, y: 144, pod: "", when: "on_success", timeout: 60, retries: 0, params: { min_confidence: 0.95 } },
      { id: "n4", kind: "rpa", label: "Commit ERP", x: 768, y: 64, pod: "rpa-pod-01", when: "on_success", timeout: 240, retries: 1, params: { spec: "erp-writer" } },
      { id: "n5", kind: "notify", label: "Escalate Review", x: 768, y: 240, pod: "", when: "on_failure", timeout: 30, retries: 1, params: { channel: "human-review" } }
    ],
    edges: [
      { id: "e1", from: "n1", fromPort: "out", to: "n2", condition: "on_success", label: "" },
      { id: "e2", from: "n2", fromPort: "out", to: "n3", condition: "on_success", label: "" },
      { id: "e3", from: "n3", fromPort: "pass", to: "n4", condition: "on_success", label: "pass" },
      { id: "e4", from: "n3", fromPort: "fail", to: "n5", condition: "on_failure", label: "fail" }
    ]
  },
  staged_provision: {
    name: "Staged Infra Rollout",
    nodes: [
      { id: "n1", kind: "trigger", label: "Release Tag", x: 48, y: 144, pod: "", when: "always", timeout: 30, retries: 0, params: { tag_pattern: "v*" } },
      { id: "n2", kind: "deploy", label: "Terraform Plan", x: 272, y: 144, pod: "infra-pod", when: "on_success", timeout: 300, retries: 0, params: { action: "plan" } },
      { id: "n3", kind: "condition", label: "Blast-Radius Guard", x: 512, y: 144, pod: "", when: "on_success", timeout: 120, retries: 0, params: { max_destroy: 0 } },
      { id: "n4", kind: "deploy", label: "Apply Prod", x: 768, y: 80, pod: "infra-pod", when: "on_success", timeout: 600, retries: 0, params: { action: "apply", environment: "production" } },
      { id: "n5", kind: "notify", label: "Guard Blocked", x: 768, y: 240, pod: "", when: "on_failure", timeout: 30, retries: 1, params: { channel: "secops-alerts" } }
    ],
    edges: [
      { id: "e1", from: "n1", fromPort: "out", to: "n2", condition: "on_success", label: "" },
      { id: "e2", from: "n2", fromPort: "out", to: "n3", condition: "on_success", label: "" },
      { id: "e3", from: "n3", fromPort: "pass", to: "n4", condition: "on_success", label: "approved" },
      { id: "e4", from: "n3", fromPort: "fail", to: "n5", condition: "on_failure", label: "blocked" }
    ]
  }
};

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function slugify(text, fallback) {
  const cleaned = String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return cleaned.length > 0 ? cleaned : fallback;
}

function validateGraph(nodes, edges) {
  const issues = [];
  const nodeIds = new Set(nodes.map((n) => n.id));
  const inDegree = new Map();
  const adj = new Map();
  for (const n of nodes) {
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
  }
  const cycleEdgeIds = new Set();
  for (const e of edges) {
    if (!nodeIds.has(e.from) || !nodeIds.has(e.to)) {
      issues.push({ level: "error", message: "Edge " + e.id + " references a missing node." });
      continue;
    }
    adj.get(e.from).push(e);
    inDegree.set(e.to, (inDegree.get(e.to) || 0) + 1);
  }
  // Kahn's topological sort to detect cycles
  const queue = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }
  const visited = [];
  while (queue.length > 0) {
    const cur = queue.shift();
    visited.push(cur);
    for (const edge of adj.get(cur) || []) {
      const next = edge.to;
      inDegree.set(next, inDegree.get(next) - 1);
      if (inDegree.get(next) === 0) queue.push(next);
    }
  }
  if (visited.length < nodes.length) {
    const cyclic = new Set(nodes.filter((n) => !visited.includes(n.id)).map((n) => n.id));
    for (const e of edges) {
      if (cyclic.has(e.from) && cyclic.has(e.to)) cycleEdgeIds.add(e.id);
    }
    issues.push({ level: "error", message: "Cycle detected involving " + cyclic.size + " node(s) — pipelines must be a DAG." });
  }
  const triggers = nodes.filter((n) => n.kind === "trigger");
  if (nodes.length > 0 && triggers.length === 0) {
    issues.push({ level: "warn", message: "No Trigger node found — add a Trigger to define how the flow starts." });
  }
  if (nodes.length > 1) {
    const connected = new Set();
    for (const e of edges) {
      connected.add(e.from);
      connected.add(e.to);
    }
    const orphans = nodes.filter((n) => !connected.has(n.id));
    if (orphans.length > 0) {
      issues.push({ level: "warn", message: orphans.length + " disconnected node(s): " + orphans.map((o) => o.label).join(", ") });
    }
  }
  return {
    valid: !issues.some((i) => i.level === "error"),
    issues,
    order: visited,
    cycleEdgeIds
  };
}

function graphToPipelineYaml(name, nodes, edges) {
  const lines = [
    "name: " + JSON.stringify(name || "untitled-flow"),
    "version: 1",
    "stages:"
  ];
  const idToSlug = {};
  const used = new Set();
  for (const n of nodes) {
    let base = slugify(n.label, n.id);
    let candidate = base;
    let idx = 2;
    while (used.has(candidate)) {
      candidate = base + "_" + String(idx);
      idx += 1;
    }
    used.add(candidate);
    idToSlug[n.id] = candidate;
  }
  const incoming = new Map();
  for (const e of edges) {
    if (!incoming.has(e.to)) incoming.set(e.to, []);
    incoming.get(e.to).push(e);
  }
  for (const n of nodes) {
    const slug = idToSlug[n.id];
    const deps = (incoming.get(n.id) || []).map((e) => idToSlug[e.from]).filter(Boolean);
    lines.push("  - id: " + slug);
    lines.push("    name: " + JSON.stringify(n.label));
    lines.push("    kind: " + n.kind);
    if (deps.length > 0) {
      lines.push("    needs: [" + deps.join(", ") + "]");
    }
    if (n.when && n.when !== "on_success") {
      lines.push("    when: " + n.when);
    }
    if (n.pod) {
      lines.push("    pod: " + JSON.stringify(n.pod));
    }
    if (n.timeout) {
      lines.push("    timeout_seconds: " + String(n.timeout));
    }
    if (n.retries && Number(n.retries) > 0) {
      lines.push("    retries: " + String(n.retries));
    }
    if (n.params && Object.keys(n.params).length > 0) {
      lines.push("    inputs: " + JSON.stringify(n.params));
    }
  }
  return lines.join("\n") + "\n";
}

/* =========================================================================
 * <pyc-flow-canvas>
 * ========================================================================= */

const CANVAS_CSS = `
:host {
  display: block;
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 440px;
  font-family: var(--mj-font-sans, system-ui, -apple-system, sans-serif);
  color: var(--mj-text, #0f172a);
  --fc-bg: var(--mj-bg-subtle, #f8fafc);
  --fc-surface: var(--mj-surface, #ffffff);
  --fc-border: var(--mj-border, #e2e8f0);
  --fc-border-strong: var(--mj-border-strong, #cbd5e1);
  --fc-muted: var(--mj-text-muted, #64748b);
  --fc-accent: var(--mj-accent, #2563eb);
  --fc-grid: color-mix(in srgb, var(--fc-border-strong) 45%, transparent);
  user-select: none;
}
.viewport {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: inherit;
  overflow: hidden;
  border: 1px solid var(--fc-border);
  border-radius: 10px;
  background-color: var(--fc-bg);
  background-image: radial-gradient(circle, var(--fc-grid) 1.25px, transparent 1.25px);
  background-size: 20px 20px;
  cursor: grab;
  outline: none;
}
.viewport.panning { cursor: grabbing; }
.stage {
  position: absolute;
  inset: 0;
  transform-origin: 0 0;
}
svg.edges {
  position: absolute;
  inset: 0;
  width: 4000px;
  height: 3000px;
  overflow: visible;
  pointer-events: none;
}
.edge-hit {
  fill: none;
  stroke: transparent;
  stroke-width: 16;
  pointer-events: stroke;
  cursor: pointer;
}
.edge-path {
  fill: none;
  stroke: var(--fc-border-strong);
  stroke-width: 2.25;
  transition: stroke 120ms ease, stroke-width 120ms ease;
}
.edge-path.selected { stroke: var(--fc-accent); stroke-width: 3; }
.edge-path.cycle { stroke: #dc2626; stroke-dasharray: 6 4; }
.edge-path.running { stroke: #0ea5e9; stroke-width: 3; stroke-dasharray: 8 5; animation: fc-dash 0.7s linear infinite; }
.edge-path.passed { stroke: #16a34a; stroke-width: 2.5; }
.edge-path.draft { stroke: var(--fc-accent); stroke-width: 2; stroke-dasharray: 5 5; }
@keyframes fc-dash { to { stroke-dashoffset: -26; } }
.edge-label {
  font-size: 11px;
  font-weight: 600;
  fill: var(--fc-muted);
  text-anchor: middle;
  pointer-events: none;
}
.nodes-layer {
  position: absolute;
  inset: 0;
}
.node {
  position: absolute;
  width: 184px;
  background: var(--fc-surface);
  border: 1.5px solid var(--fc-border-strong);
  border-left: 4px solid var(--node-accent, #2563eb);
  border-radius: 10px;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
  cursor: move;
  transition: box-shadow 120ms ease, border-color 120ms ease;
}
.node:hover {
  box-shadow: 0 6px 16px rgba(15, 23, 42, 0.14);
}
.node.selected {
  border-color: var(--fc-accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--fc-accent) 22%, transparent);
}
.node.sim-running {
  border-color: #0ea5e9;
  box-shadow: 0 0 0 4px rgba(14, 165, 233, 0.28);
}
.node.sim-passed {
  border-color: #16a34a;
}
.node.sim-failed {
  border-color: #dc2626;
}
.node-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px 4px;
}
.node-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  font-size: 12px;
  color: #ffffff;
  background: var(--node-accent, #2563eb);
  flex: none;
}
.node-title {
  font-size: 13px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}
.node-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 2px 10px 8px;
  font-size: 11px;
  color: var(--fc-muted);
}
.node-pill {
  padding: 1px 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--node-accent, #2563eb) 14%, transparent);
  color: var(--node-accent, #2563eb);
  font-weight: 600;
  font-size: 9.5px;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  white-space: nowrap;
  flex-shrink: 0;
  max-width: 104px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.port {
  position: absolute;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: var(--fc-surface);
  border: 2px solid var(--node-accent, #2563eb);
  cursor: crosshair;
  z-index: 3;
  transition: transform 100ms ease, background 100ms ease;
}
.port:hover {
  transform: scale(1.28);
  background: var(--node-accent, #2563eb);
}
.port-in { left: -8px; top: 50%; transform: translateY(-50%); }
.port-in:hover { transform: translateY(-50%) scale(1.28); }
.port-out { right: -8px; }
.port-label {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 9px;
  font-weight: 600;
  color: var(--fc-muted);
  pointer-events: none;
  text-transform: uppercase;
}
.hud {
  position: absolute;
  right: 12px;
  bottom: 12px;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  background: var(--fc-surface);
  border: 1px solid var(--fc-border);
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.1);
  z-index: 5;
}
.hud button {
  padding: 4px 8px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.hud button:hover {
  background: color-mix(in srgb, var(--fc-accent) 12%, transparent);
}
.hud .zoom-readout {
  font-size: 11px;
  color: var(--fc-muted);
  padding: 0 4px;
  font-variant-numeric: tabular-nums;
}
.empty-hint {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  color: var(--fc-muted);
  font-size: 13px;
}
.empty-hint[hidden] {
  display: none;
}
`;

const NODE_W = 184;
const NODE_H = 62;

class PycFlowCanvas extends HTMLElement {
  static get observedAttributes() {
    return ["readonly", "snap-grid"];
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._nodes = [];
    this._edges = [];
    this._selectedNodeId = null;
    this._selectedEdgeId = null;
    this._pan = { x: 24, y: 24 };
    this._zoom = 1;
    this._history = [];
    this._future = [];
    this._simStates = new Map();
    this._simEdgeStates = new Map();
    this._simTimer = null;
    this._drag = null;
    this._wiring = null;
    this._nextSeq = 100;
  }

  connectedCallback() {
    this._renderShell();
    if (this._nodes.length === 0) {
      const tpl = this.getAttribute("template");
      if (tpl && FLOW_TEMPLATES[tpl]) {
        this.setGraph(deepClone(FLOW_TEMPLATES[tpl]), false);
      }
    } else {
      this._renderGraph();
    }
  }

  disconnectedCallback() {
    if (this._simTimer !== null) {
      clearTimeout(this._simTimer);
      this._simTimer = null;
    }
  }

  get readonly() { return this.hasAttribute("readonly"); }
  get snapGrid() { return !this.hasAttribute("snap-grid") || this.getAttribute("snap-grid") !== "false"; }

  _pushHistory() {
    this._history.push(deepClone({ nodes: this._nodes, edges: this._edges }));
    if (this._history.length > 40) this._history.shift();
    this._future = [];
  }

  undo() {
    if (this._history.length === 0) return false;
    this._future.push(deepClone({ nodes: this._nodes, edges: this._edges }));
    const prev = this._history.pop();
    this._nodes = prev.nodes;
    this._edges = prev.edges;
    this._renderGraph();
    this._emitChange("undo");
    return true;
  }

  redo() {
    if (this._future.length === 0) return false;
    this._history.push(deepClone({ nodes: this._nodes, edges: this._edges }));
    const next = this._future.pop();
    this._nodes = next.nodes;
    this._edges = next.edges;
    this._renderGraph();
    this._emitChange("redo");
    return true;
  }

  setGraph(graph, recordHistory = true) {
    if (recordHistory) this._pushHistory();
    this._nodes = deepClone((graph && graph.nodes) || []);
    this._edges = deepClone((graph && graph.edges) || []);
    this._selectedNodeId = null;
    this._selectedEdgeId = null;
    this._simStates.clear();
    this._simEdgeStates.clear();
    this._renderGraph();
    this._emitChange("set-graph");
    this._emitSelection();
  }

  getGraph() {
    return deepClone({ nodes: this._nodes, edges: this._edges });
  }

  addNode(kind, pos) {
    if (this.readonly) return null;
    const spec = NODE_TYPES[kind] || NODE_TYPES.test;
    this._pushHistory();
    this._nextSeq += 1;
    const id = "n" + String(this._nextSeq);
    const snap = (v) => (this.snapGrid ? Math.round(v / 16) * 16 : Math.round(v));
    const x = pos ? snap(pos.x) : snap(80 + (this._nodes.length % 4) * 210);
    const y = pos ? snap(pos.y) : snap(64 + Math.floor(this._nodes.length / 4) * 112);
    const node = {
      id,
      kind: spec.kind,
      label: spec.label + " " + String(this._nodes.length + 1),
      x,
      y,
      pod: spec.kind === "build" || spec.kind === "test" || spec.kind === "rpa" ? "e2e-live-pod" : "",
      when: spec.kind === "trigger" ? "always" : "on_success",
      timeout: 300,
      retries: 0,
      params: deepClone(spec.defaultParams || {})
    };
    this._nodes.push(node);
    this._selectedNodeId = id;
    this._selectedEdgeId = null;
    this._renderGraph();
    this._emitChange("add-node");
    this._emitSelection();
    return deepClone(node);
  }

  updateNode(id, patch) {
    const node = this._nodes.find((n) => n.id === id);
    if (!node) return;
    this._pushHistory();
    Object.assign(node, patch);
    this._renderGraph();
    this._emitChange("update-node");
  }

  updateEdge(id, patch) {
    const edge = this._edges.find((e) => e.id === id);
    if (!edge) return;
    this._pushHistory();
    Object.assign(edge, patch);
    this._renderGraph();
    this._emitChange("update-edge");
  }

  deleteSelected() {
    if (this.readonly) return false;
    if (this._selectedNodeId) {
      this._pushHistory();
      const id = this._selectedNodeId;
      this._nodes = this._nodes.filter((n) => n.id !== id);
      this._edges = this._edges.filter((e) => e.from !== id && e.to !== id);
      this._selectedNodeId = null;
      this._renderGraph();
      this._emitChange("delete-node");
      this._emitSelection();
      return true;
    }
    if (this._selectedEdgeId) {
      this._pushHistory();
      const id = this._selectedEdgeId;
      this._edges = this._edges.filter((e) => e.id !== id);
      this._selectedEdgeId = null;
      this._renderGraph();
      this._emitChange("delete-edge");
      this._emitSelection();
      return true;
    }
    return false;
  }

  autoLayout() {
    if (this._nodes.length === 0) return;
    this._pushHistory();
    const val = validateGraph(this._nodes, this._edges);
    const depth = new Map();
    for (const n of this._nodes) depth.set(n.id, 0);
    for (const id of val.order) {
      const d = depth.get(id) || 0;
      for (const e of this._edges) {
        if (e.from === id) {
          depth.set(e.to, Math.max(depth.get(e.to) || 0, d + 1));
        }
      }
    }
    const cols = new Map();
    for (const n of this._nodes) {
      const col = depth.get(n.id) || 0;
      if (!cols.has(col)) cols.set(col, []);
      cols.get(col).push(n);
    }
    for (const [col, list] of cols.entries()) {
      list.forEach((n, rowIdx) => {
        n.x = 48 + col * 240;
        n.y = 48 + rowIdx * 116;
      });
    }
    this._renderGraph();
    this.fitView();
    this._emitChange("auto-layout");
  }

  fitView() {
    const vp = this.shadowRoot.querySelector(".viewport");
    if (!vp || this._nodes.length === 0) {
      this._pan = { x: 24, y: 24 };
      this._zoom = 1;
      this._applyTransform();
      return;
    }
    const rect = vp.getBoundingClientRect();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of this._nodes) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + NODE_W);
      maxY = Math.max(maxY, n.y + NODE_H);
    }
    const pad = 48;
    const spanW = Math.max(200, maxX - minX + pad * 2);
    const spanH = Math.max(160, maxY - minY + pad * 2);
    const z = Math.max(0.45, Math.min(1.1, Math.min(rect.width / spanW, rect.height / spanH)));
    this._zoom = Math.round(z * 100) / 100;
    this._pan = {
      x: Math.round((rect.width - (maxX - minX) * this._zoom) / 2 - minX * this._zoom),
      y: Math.round((rect.height - (maxY - minY) * this._zoom) / 2 - minY * this._zoom)
    };
    this._applyTransform();
  }

  validate() {
    const res = validateGraph(this._nodes, this._edges);
    this.dispatchEvent(new CustomEvent("pyc-flow-validate", { bubbles: true, composed: true, detail: res }));
    return res;
  }

  simulateRun() {
    if (this._simTimer !== null) {
      clearTimeout(this._simTimer);
      this._simTimer = null;
    }
    const val = this.validate();
    if (!val.valid || val.order.length === 0) {
      return val;
    }
    this._simStates.clear();
    this._simEdgeStates.clear();
    this._renderGraph();
    this.dispatchEvent(new CustomEvent("pyc-flow-run", { bubbles: true, composed: true, detail: { status: "started", steps: val.order.length } }));

    let idx = 0;
    const step = () => {
      if (idx > 0) {
        const prevId = val.order[idx - 1];
        this._simStates.set(prevId, "passed");
        for (const e of this._edges) {
          if (e.from === prevId) this._simEdgeStates.set(e.id, "passed");
        }
      }
      if (idx >= val.order.length) {
        this._renderGraph();
        this._simTimer = null;
        this.dispatchEvent(new CustomEvent("pyc-flow-run", { bubbles: true, composed: true, detail: { status: "completed", steps: val.order.length } }));
        return;
      }
      const curId = val.order[idx];
      this._simStates.set(curId, "running");
      for (const e of this._edges) {
        if (e.to === curId) this._simEdgeStates.set(e.id, "running");
      }
      this._renderGraph();
      idx += 1;
      this._simTimer = setTimeout(step, 520);
    };
    step();
    return val;
  }

  toPipelineYaml(name) {
    return graphToPipelineYaml(name, this._nodes, this._edges);
  }

  _emitChange(action) {
    const val = validateGraph(this._nodes, this._edges);
    this.dispatchEvent(new CustomEvent("pyc-flow-change", {
      bubbles: true,
      composed: true,
      detail: {
        action,
        nodeCount: this._nodes.length,
        edgeCount: this._edges.length,
        valid: val.valid,
        issues: val.issues
      }
    }));
  }

  _emitSelection() {
    const node = this._selectedNodeId ? this._nodes.find((n) => n.id === this._selectedNodeId) || null : null;
    const edge = this._selectedEdgeId ? this._edges.find((e) => e.id === this._selectedEdgeId) || null : null;
    this.dispatchEvent(new CustomEvent("pyc-node-select", {
      bubbles: true,
      composed: true,
      detail: { node: node ? deepClone(node) : null, edge: edge ? deepClone(edge) : null }
    }));
  }

  _renderShell() {
    this.shadowRoot.innerHTML = `
      <style>${CANVAS_CSS}</style>
      <div class="viewport" tabindex="0" aria-label="Automation flow canvas">
        <div class="stage">
          <svg class="edges"></svg>
          <div class="nodes-layer"></div>
        </div>
        <div class="empty-hint" hidden>Drag nodes from the palette or click a node type to start building a flow.</div>
        <div class="hud">
          <button type="button" data-act="zoom-out" title="Zoom out">−</button>
          <span class="zoom-readout">100%</span>
          <button type="button" data-act="zoom-in" title="Zoom in">+</button>
          <button type="button" data-act="fit" title="Fit to view">Fit</button>
        </div>
      </div>
    `;
    const vp = this.shadowRoot.querySelector(".viewport");
    this.shadowRoot.querySelector('[data-act="zoom-in"]').addEventListener("click", () => {
      this._zoom = Math.min(1.8, Math.round((this._zoom + 0.15) * 100) / 100);
      this._applyTransform();
    });
    this.shadowRoot.querySelector('[data-act="zoom-out"]').addEventListener("click", () => {
      this._zoom = Math.max(0.4, Math.round((this._zoom - 0.15) * 100) / 100);
      this._applyTransform();
    });
    this.shadowRoot.querySelector('[data-act="fit"]').addEventListener("click", () => this.fitView());

    vp.addEventListener("wheel", (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      this._zoom = Math.max(0.4, Math.min(1.8, Math.round((this._zoom + delta) * 100) / 100));
      this._applyTransform();
    }, { passive: false });

    vp.addEventListener("pointerdown", (e) => {
      if (e.target === vp || e.target.classList.contains("stage") || e.target.classList.contains("nodes-layer")) {
        this._selectedNodeId = null;
        this._selectedEdgeId = null;
        this._renderGraph();
        this._emitSelection();
        this._drag = { mode: "pan", startX: e.clientX, startY: e.clientY, origPanX: this._pan.x, origPanY: this._pan.y };
        vp.classList.add("panning");
        vp.setPointerCapture(e.pointerId);
      }
    });

    vp.addEventListener("pointermove", (e) => {
      if (this._drag) {
        if (this._drag.mode === "pan") {
          this._pan.x = this._drag.origPanX + (e.clientX - this._drag.startX);
          this._pan.y = this._drag.origPanY + (e.clientY - this._drag.startY);
          this._applyTransform();
        } else if (this._drag.mode === "node") {
          const dx = (e.clientX - this._drag.startX) / this._zoom;
          const dy = (e.clientY - this._drag.startY) / this._zoom;
          const node = this._nodes.find((n) => n.id === this._drag.nodeId);
          if (node) {
            const nx = this._drag.origX + dx;
            const ny = this._drag.origY + dy;
            node.x = this.snapGrid ? Math.round(nx / 16) * 16 : Math.round(nx);
            node.y = this.snapGrid ? Math.round(ny / 16) * 16 : Math.round(ny);
            this._renderGraph();
          }
        }
      } else if (this._wiring) {
        const pt = this._clientToStage(e.clientX, e.clientY);
        this._wiring.curX = pt.x;
        this._wiring.curY = pt.y;
        this._renderEdges();
      }
    });

    const endPointer = () => {
      if (this._drag) {
        const wasNode = this._drag.mode === "node";
        this._drag = null;
        vp.classList.remove("panning");
        if (wasNode) this._emitChange("move-node");
      }
      if (this._wiring) {
        this._wiring = null;
        this._renderEdges();
      }
    };
    vp.addEventListener("pointerup", endPointer);
    vp.addEventListener("pointercancel", endPointer);

    vp.addEventListener("keydown", (e) => {
      if (e.key === "Delete" || e.key === "Backspace") {
        if (this.deleteSelected()) e.preventDefault();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) this.redo(); else this.undo();
      }
    });

    // Drop target from <pyc-flow-palette>
    vp.addEventListener("dragover", (e) => {
      if (this.readonly) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
    });
    vp.addEventListener("drop", (e) => {
      if (this.readonly) return;
      e.preventDefault();
      const kind = e.dataTransfer.getData("application/x-pyc-flow-node") || e.dataTransfer.getData("text/plain");
      if (kind && NODE_TYPES[kind]) {
        const pt = this._clientToStage(e.clientX, e.clientY);
        this.addNode(kind, { x: pt.x - NODE_W / 2, y: pt.y - NODE_H / 2 });
      }
    });
    this._applyTransform();
  }

  _clientToStage(clientX, clientY) {
    const vp = this.shadowRoot.querySelector(".viewport");
    const rect = vp.getBoundingClientRect();
    return {
      x: (clientX - rect.left - this._pan.x) / this._zoom,
      y: (clientY - rect.top - this._pan.y) / this._zoom
    };
  }

  _applyTransform() {
    const stage = this.shadowRoot.querySelector(".stage");
    const readout = this.shadowRoot.querySelector(".zoom-readout");
    if (stage) {
      stage.style.transform = "translate(" + this._pan.x + "px, " + this._pan.y + "px) scale(" + this._zoom + ")";
    }
    if (readout) {
      readout.textContent = String(Math.round(this._zoom * 100)) + "%";
    }
  }

  _portPos(node, side, portId) {
    const spec = NODE_TYPES[node.kind] || NODE_TYPES.test;
    if (side === "in") {
      return { x: node.x, y: node.y + NODE_H / 2 };
    }
    const outs = spec.outputs || [{ id: "out", label: "next" }];
    const idx = Math.max(0, outs.findIndex((o) => o.id === portId));
    const frac = (idx + 1) / (outs.length + 1);
    return { x: node.x + NODE_W, y: node.y + NODE_H * frac };
  }

  _bezier(x1, y1, x2, y2) {
    const dx = Math.max(48, Math.abs(x2 - x1) * 0.5);
    return "M " + x1 + " " + y1 + " C " + (x1 + dx) + " " + y1 + ", " + (x2 - dx) + " " + y2 + ", " + x2 + " " + y2;
  }

  _renderEdges() {
    const svg = this.shadowRoot.querySelector("svg.edges");
    if (!svg) return;
    const val = validateGraph(this._nodes, this._edges);
    const byId = new Map(this._nodes.map((n) => [n.id, n]));
    const parts = [
      '<defs><marker id="fc-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor"/></marker></defs>'
    ];
    for (const e of this._edges) {
      const src = byId.get(e.from);
      const dst = byId.get(e.to);
      if (!src || !dst) continue;
      const p1 = this._portPos(src, "out", e.fromPort || "out");
      const p2 = this._portPos(dst, "in", "in");
      const d = this._bezier(p1.x, p1.y, p2.x, p2.y);
      const cls = ["edge-path"];
      if (e.id === this._selectedEdgeId) cls.push("selected");
      if (val.cycleEdgeIds.has(e.id)) cls.push("cycle");
      const sim = this._simEdgeStates.get(e.id);
      if (sim) cls.push(sim);
      parts.push('<path class="edge-hit" data-edge-id="' + e.id + '" d="' + d + '"/>');
      parts.push('<path class="' + cls.join(" ") + '" d="' + d + '" marker-end="url(#fc-arrow)"/>');
      const lbl = e.label || (e.condition && e.condition !== "on_success" ? e.condition.replace(/_/g, " ") : "");
      if (lbl) {
        const mx = (p1.x + p2.x) / 2;
        const my = (p1.y + p2.y) / 2 - 8;
        parts.push('<text class="edge-label" x="' + mx + '" y="' + my + '">' + lbl.replace(/</g, "&lt;") + "</text>");
      }
    }
    if (this._wiring) {
      const d = this._bezier(this._wiring.x1, this._wiring.y1, this._wiring.curX, this._wiring.curY);
      parts.push('<path class="edge-path draft" d="' + d + '"/>');
    }
    svg.innerHTML = parts.join("");
    for (const hit of svg.querySelectorAll(".edge-hit")) {
      hit.addEventListener("pointerdown", (ev) => {
        ev.stopPropagation();
        this._selectedEdgeId = hit.getAttribute("data-edge-id");
        this._selectedNodeId = null;
        this._renderGraph();
        this._emitSelection();
      });
    }
  }

  _renderGraph() {
    const layer = this.shadowRoot.querySelector(".nodes-layer");
    const hint = this.shadowRoot.querySelector(".empty-hint");
    if (!layer) return;
    if (hint) hint.hidden = this._nodes.length > 0;
    layer.replaceChildren();

    for (const node of this._nodes) {
      const spec = NODE_TYPES[node.kind] || NODE_TYPES.test;
      const el = document.createElement("div");
      el.className = "node";
      if (node.id === this._selectedNodeId) el.classList.add("selected");
      const sim = this._simStates.get(node.id);
      if (sim) el.classList.add("sim-" + sim);
      el.style.left = node.x + "px";
      el.style.top = node.y + "px";
      el.style.setProperty("--node-accent", spec.accent);
      el.dataset.nodeId = node.id;

      const head = document.createElement("div");
      head.className = "node-head";
      const ico = document.createElement("span");
      ico.className = "node-icon";
      ico.textContent = spec.icon;
      const ttl = document.createElement("span");
      ttl.className = "node-title";
      ttl.textContent = node.label;
      head.append(ico, ttl);

      const meta = document.createElement("div");
      meta.className = "node-meta";
      const pill = document.createElement("span");
      pill.className = "node-pill";
      pill.textContent = spec.label;
      const sub = document.createElement("span");
      sub.textContent = sim ? sim : (node.pod || node.when || "");
      meta.append(pill, sub);
      el.append(head, meta);

      if (spec.hasInput) {
        const pin = document.createElement("div");
        pin.className = "port port-in";
        pin.title = "Drop wire here to connect";
        pin.addEventListener("pointerup", (ev) => {
          ev.stopPropagation();
          if (this._wiring && this._wiring.fromId !== node.id) {
            const exists = this._edges.some((e) => e.from === this._wiring.fromId && e.to === node.id && e.fromPort === this._wiring.fromPort);
            if (!exists) {
              this._pushHistory();
              this._nextSeq += 1;
              const edge = {
                id: "e" + String(this._nextSeq),
                from: this._wiring.fromId,
                fromPort: this._wiring.fromPort,
                to: node.id,
                condition: this._wiring.fromPort === "fail" ? "on_failure" : "on_success",
                label: this._wiring.fromPort !== "out" ? this._wiring.fromPort : ""
              };
              this._edges.push(edge);
              this._selectedEdgeId = edge.id;
              this._selectedNodeId = null;
              this.dispatchEvent(new CustomEvent("pyc-edge-connect", { bubbles: true, composed: true, detail: deepClone(edge) }));
              this._emitChange("connect-edge");
              this._emitSelection();
            }
            this._wiring = null;
            this._renderGraph();
          }
        });
        el.appendChild(pin);
      }

      const outs = spec.outputs || [{ id: "out", label: "next" }];
      outs.forEach((outSpec, idx) => {
        const pout = document.createElement("div");
        pout.className = "port port-out";
        const frac = (idx + 1) / (outs.length + 1);
        pout.style.top = "calc(" + Math.round(frac * 100) + "% - 7px)";
        pout.title = "Drag to connect (" + outSpec.label + ")";
        if (outs.length > 1) {
          const pl = document.createElement("span");
          pl.className = "port-label";
          pl.textContent = outSpec.label;
          pout.appendChild(pl);
        }
        pout.addEventListener("pointerdown", (ev) => {
          if (this.readonly) return;
          ev.stopPropagation();
          const p = this._portPos(node, "out", outSpec.id);
          this._wiring = { fromId: node.id, fromPort: outSpec.id, x1: p.x, y1: p.y, curX: p.x, curY: p.y };
        });
        el.appendChild(pout);
      });

      el.addEventListener("pointerdown", (ev) => {
        if (ev.target.classList.contains("port")) return;
        ev.stopPropagation();
        this._selectedNodeId = node.id;
        this._selectedEdgeId = null;
        this._renderGraph();
        this._emitSelection();
        if (!this.readonly) {
          this._pushHistory();
          this._drag = { mode: "node", nodeId: node.id, startX: ev.clientX, startY: ev.clientY, origX: node.x, origY: node.y };
          const vp = this.shadowRoot.querySelector(".viewport");
          if (vp) vp.setPointerCapture(ev.pointerId);
        }
      });

      layer.appendChild(el);
    }
    this._renderEdges();
  }
}

/* =========================================================================
 * <pyc-flow-palette>
 * ========================================================================= */

const PALETTE_CSS = `
:host {
  display: block;
  font-family: var(--mj-font-sans, system-ui, -apple-system, sans-serif);
  color: var(--mj-text, #0f172a);
  --fp-surface: var(--mj-surface, #ffffff);
  --fp-border: var(--mj-border, #e2e8f0);
  --fp-muted: var(--mj-text-muted, #64748b);
  --fp-hover: var(--mj-bg-subtle, #f1f5f9);
}
.panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
  background: var(--fp-surface);
  border: 1px solid var(--fp-border);
  border-radius: 10px;
}
.cat-title {
  margin: 0 0 6px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--fp-muted);
}
.items {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 9px;
  border: 1px solid var(--fp-border);
  border-left: 3px solid var(--item-accent);
  border-radius: 8px;
  background: var(--fp-surface);
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  text-align: left;
  cursor: grab;
  transition: background 120ms ease, transform 100ms ease;
}
.item:hover {
  background: var(--fp-hover);
  transform: translateX(2px);
}
.ico {
  width: 20px;
  height: 20px;
  border-radius: 5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: #fff;
  background: var(--item-accent);
  flex: none;
}
.hint {
  margin: 0;
  font-size: 11px;
  color: var(--fp-muted);
}
`;

class PycFlowPalette extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }
  connectedCallback() {
    const groups = new Map();
    for (const spec of Object.values(NODE_TYPES)) {
      if (!groups.has(spec.category)) groups.set(spec.category, []);
      groups.get(spec.category).push(spec);
    }
    const panel = document.createElement("div");
    panel.className = "panel";
    for (const [cat, list] of groups.entries()) {
      const sec = document.createElement("div");
      const h = document.createElement("div");
      h.className = "cat-title";
      h.textContent = cat;
      const items = document.createElement("div");
      items.className = "items";
      for (const spec of list) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "item";
        btn.draggable = true;
        btn.style.setProperty("--item-accent", spec.accent);
        const ico = document.createElement("span");
        ico.className = "ico";
        ico.textContent = spec.icon;
        const txt = document.createElement("span");
        txt.textContent = spec.label;
        btn.append(ico, txt);
        btn.addEventListener("click", () => {
          this.dispatchEvent(new CustomEvent("pyc-palette-add", {
            bubbles: true,
            composed: true,
            detail: { kind: spec.kind }
          }));
        });
        btn.addEventListener("dragstart", (ev) => {
          ev.dataTransfer.setData("application/x-pyc-flow-node", spec.kind);
          ev.dataTransfer.setData("text/plain", spec.kind);
          ev.dataTransfer.effectAllowed = "copy";
        });
        items.appendChild(btn);
      }
      sec.append(h, items);
      panel.appendChild(sec);
    }
    const hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent = "Click or drag any node onto the canvas.";
    panel.appendChild(hint);

    this.shadowRoot.innerHTML = `<style>${PALETTE_CSS}</style>`;
    this.shadowRoot.appendChild(panel);
  }
}

/* =========================================================================
 * <pyc-flow-inspector>
 * ========================================================================= */

const INSPECTOR_CSS = `
:host {
  display: block;
  font-family: var(--mj-font-sans, system-ui, -apple-system, sans-serif);
  color: var(--mj-text, #0f172a);
  --fi-surface: var(--mj-surface, #ffffff);
  --fi-border: var(--mj-border, #e2e8f0);
  --fi-muted: var(--mj-text-muted, #64748b);
  --fi-bg: var(--mj-bg-subtle, #f8fafc);
}
.panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  background: var(--fi-surface);
  border: 1px solid var(--fi-border);
  border-radius: 10px;
}
h3 {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--fi-muted);
}
label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  font-weight: 500;
}
input, select, textarea {
  font: inherit;
  font-size: 12.5px;
  padding: 6px 8px;
  border: 1px solid var(--fi-border);
  border-radius: 6px;
  background: var(--fi-bg);
  color: inherit;
  box-sizing: border-box;
  width: 100%;
}
textarea {
  font-family: var(--mj-font-mono, ui-monospace, monospace);
  min-height: 76px;
  resize: vertical;
}
.row2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.btn-danger {
  padding: 7px 10px;
  border: 1px solid rgba(220, 38, 38, 0.45);
  border-radius: 6px;
  background: rgba(220, 38, 38, 0.08);
  color: #dc2626;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.btn-danger:hover { background: rgba(220, 38, 38, 0.16); }
.empty {
  margin: 0;
  font-size: 12.5px;
  color: var(--fi-muted);
  line-height: 1.5;
}
.issue {
  padding: 6px 8px;
  border-radius: 6px;
  font-size: 12px;
}
.issue.error { background: rgba(220, 38, 38, 0.12); color: #dc2626; }
.issue.warn { background: rgba(217, 119, 6, 0.14); color: #b45309; }
.issue.ok { background: rgba(22, 163, 74, 0.12); color: #15803d; }
`;

class PycFlowInspector extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._selection = { node: null, edge: null };
    this._validation = null;
  }

  connectedCallback() {
    this._render();
  }

  setSelection(selection) {
    this._selection = selection || { node: null, edge: null };
    this._render();
  }

  setValidation(validation) {
    this._validation = validation;
    this._render();
  }

  _render() {
    this.shadowRoot.innerHTML = `<style>${INSPECTOR_CSS}</style>`;
    const panel = document.createElement("div");
    panel.className = "panel";
    const h = document.createElement("h3");

    if (this._selection.node) {
      const node = this._selection.node;
      h.textContent = "Node Inspector (" + node.id + ")";
      panel.appendChild(h);

      const mkField = (labelText, inputEl) => {
        const lbl = document.createElement("label");
        lbl.textContent = labelText;
        lbl.appendChild(inputEl);
        return lbl;
      };
      const emit = (patch) => {
        this.dispatchEvent(new CustomEvent("pyc-inspector-node-change", {
          bubbles: true, composed: true, detail: { id: node.id, patch }
        }));
      };

      const labelIn = document.createElement("input");
      labelIn.value = node.label || "";
      labelIn.addEventListener("input", () => emit({ label: labelIn.value }));
      panel.appendChild(mkField("Label", labelIn));

      const kindSel = document.createElement("select");
      for (const spec of Object.values(NODE_TYPES)) {
        const opt = document.createElement("option");
        opt.value = spec.kind;
        opt.textContent = spec.label;
        opt.selected = spec.kind === node.kind;
        kindSel.appendChild(opt);
      }
      kindSel.addEventListener("change", () => emit({ kind: kindSel.value }));
      panel.appendChild(mkField("Step Kind", kindSel));

      const podIn = document.createElement("input");
      podIn.value = node.pod || "";
      podIn.placeholder = "e.g. e2e-live-pod";
      podIn.addEventListener("input", () => emit({ pod: podIn.value }));
      panel.appendChild(mkField("Target Pod", podIn));

      const whenSel = document.createElement("select");
      for (const optVal of ["on_success", "on_failure", "always"]) {
        const opt = document.createElement("option");
        opt.value = optVal;
        opt.textContent = optVal.replace(/_/g, " ");
        opt.selected = optVal === (node.when || "on_success");
        whenSel.appendChild(opt);
      }
      whenSel.addEventListener("change", () => emit({ when: whenSel.value }));
      panel.appendChild(mkField("Run When", whenSel));

      const row2 = document.createElement("div");
      row2.className = "row2";
      const toIn = document.createElement("input");
      toIn.type = "number";
      toIn.min = "0";
      toIn.value = String(node.timeout ?? 300);
      toIn.addEventListener("change", () => emit({ timeout: Number(toIn.value) || 0 }));
      const retIn = document.createElement("input");
      retIn.type = "number";
      retIn.min = "0";
      retIn.max = "10";
      retIn.value = String(node.retries ?? 0);
      retIn.addEventListener("change", () => emit({ retries: Number(retIn.value) || 0 }));
      row2.append(mkField("Timeout (s)", toIn), mkField("Retries", retIn));
      panel.appendChild(row2);

      const paramsTa = document.createElement("textarea");
      paramsTa.value = JSON.stringify(node.params || {}, null, 2);
      paramsTa.addEventListener("change", () => {
        try {
          const parsed = JSON.parse(paramsTa.value);
          paramsTa.style.borderColor = "";
          emit({ params: parsed });
        } catch (_err) {
          paramsTa.style.borderColor = "#dc2626";
        }
      });
      panel.appendChild(mkField("Inputs / Work Packet (JSON)", paramsTa));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-danger";
      delBtn.textContent = "Delete Node";
      delBtn.addEventListener("click", () => {
        this.dispatchEvent(new CustomEvent("pyc-inspector-delete", { bubbles: true, composed: true }));
      });
      panel.appendChild(delBtn);
    } else if (this._selection.edge) {
      const edge = this._selection.edge;
      h.textContent = "Connection (" + edge.from + " → " + edge.to + ")";
      panel.appendChild(h);
      const emit = (patch) => {
        this.dispatchEvent(new CustomEvent("pyc-inspector-edge-change", {
          bubbles: true, composed: true, detail: { id: edge.id, patch }
        }));
      };
      const lbl = document.createElement("label");
      lbl.textContent = "Edge Label";
      const inEl = document.createElement("input");
      inEl.value = edge.label || "";
      inEl.placeholder = "optional label";
      inEl.addEventListener("input", () => emit({ label: inEl.value }));
      lbl.appendChild(inEl);
      panel.appendChild(lbl);

      const condLbl = document.createElement("label");
      condLbl.textContent = "Condition";
      const condSel = document.createElement("select");
      for (const v of ["on_success", "on_failure", "always"]) {
        const o = document.createElement("option");
        o.value = v;
        o.textContent = v.replace(/_/g, " ");
        o.selected = v === (edge.condition || "on_success");
        condSel.appendChild(o);
      }
      condSel.addEventListener("change", () => emit({ condition: condSel.value }));
      condLbl.appendChild(condSel);
      panel.appendChild(condLbl);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-danger";
      delBtn.textContent = "Delete Connection";
      delBtn.addEventListener("click", () => {
        this.dispatchEvent(new CustomEvent("pyc-inspector-delete", { bubbles: true, composed: true }));
      });
      panel.appendChild(delBtn);
    } else {
      h.textContent = "Flow Inspector";
      panel.appendChild(h);
      const p = document.createElement("p");
      p.className = "empty";
      p.textContent = "Select any node or connection on the canvas to edit its properties. Drag from a right-hand output port to a left-hand input port to wire steps together.";
      panel.appendChild(p);
    }

    if (this._validation) {
      const vh = document.createElement("h3");
      vh.textContent = "DAG Validation";
      panel.appendChild(vh);
      if (this._validation.issues.length === 0) {
        const ok = document.createElement("div");
        ok.className = "issue ok";
        ok.textContent = "Valid DAG (" + this._validation.order.length + " stages in topological order).";
        panel.appendChild(ok);
      } else {
        for (const issue of this._validation.issues) {
          const row = document.createElement("div");
          row.className = "issue " + issue.level;
          row.textContent = issue.message;
          panel.appendChild(row);
        }
      }
    }
    this.shadowRoot.appendChild(panel);
  }
}

/* =========================================================================
 * <pyc-flow-designer>
 * ========================================================================= */

const DESIGNER_CSS = `
:host {
  display: block;
  width: 100%;
  font-family: var(--mj-font-sans, system-ui, -apple-system, sans-serif);
  color: var(--mj-text, #0f172a);
  --fd-surface: var(--mj-surface, #ffffff);
  --fd-border: var(--mj-border, #e2e8f0);
  --fd-muted: var(--mj-text-muted, #64748b);
  --fd-bg: var(--mj-bg-subtle, #f8fafc);
  --fd-accent: var(--mj-accent, #2563eb);
}
.designer {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: var(--fd-surface);
  border: 1px solid var(--fd-border);
  border-radius: 10px;
}
.toolbar select, .toolbar button {
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  padding: 6px 10px;
  border-radius: 7px;
  border: 1px solid var(--fd-border);
  background: var(--fd-surface);
  color: inherit;
  cursor: pointer;
}
.toolbar button:hover { background: var(--fd-bg); }
.toolbar button.primary {
  background: var(--fd-accent);
  border-color: var(--fd-accent);
  color: #ffffff;
}
.toolbar button.primary:hover { filter: brightness(1.06); }
.toolbar .spacer { margin-left: auto; }
.toolbar .status {
  font-size: 12px;
  color: var(--fd-muted);
}
.workspace {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr) 260px;
  gap: 12px;
  align-items: stretch;
  min-height: 540px;
}
@media (max-width: 960px) {
  .workspace { grid-template-columns: 1fr; }
}
.export-drawer {
  padding: 12px;
  background: var(--fd-surface);
  border: 1px solid var(--fd-border);
  border-radius: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.export-drawer[hidden] { display: none; }
.export-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.export-head button {
  font: inherit;
  font-size: 12px;
  padding: 4px 9px;
  border-radius: 6px;
  border: 1px solid var(--fd-border);
  background: var(--fd-bg);
  color: inherit;
  cursor: pointer;
}
.export-drawer pre {
  margin: 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--fd-bg);
  border: 1px solid var(--fd-border);
  font-family: var(--mj-font-mono, ui-monospace, monospace);
  font-size: 12px;
  max-height: 240px;
  overflow: auto;
  white-space: pre;
}
`;

class PycFlowDesigner extends HTMLElement {
  static get observedAttributes() {
    return ["template"];
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._templateKey = "ci_pipeline";
    this._exportFormat = "yaml";
  }

  connectedCallback() {
    const attr = this.getAttribute("template");
    if (attr && FLOW_TEMPLATES[attr]) this._templateKey = attr;
    this._render();
  }

  _render() {
    const optionsHtml = Object.entries(FLOW_TEMPLATES)
      .map(([k, v]) => '<option value="' + k + '"' + (k === this._templateKey ? " selected" : "") + ">" + v.name + "</option>")
      .join("");
    this.shadowRoot.innerHTML = `
      <style>${DESIGNER_CSS}</style>
      <div class="designer">
        <div class="toolbar">
          <select data-act="template" aria-label="Flow template">${optionsHtml}</select>
          <button type="button" data-act="layout">Auto-Layout</button>
          <button type="button" data-act="validate">Validate DAG</button>
          <button type="button" class="primary" data-act="simulate">▶ Simulate Run</button>
          <button type="button" data-act="undo">Undo</button>
          <button type="button" data-act="redo">Redo</button>
          <button type="button" data-act="export">YAML / JSON</button>
          <button type="button" data-act="clear">Clear</button>
          <span class="spacer"></span>
          <span class="status" data-role="status">Ready</span>
        </div>
        <div class="workspace">
          <pyc-flow-palette></pyc-flow-palette>
          <pyc-flow-canvas snap-grid="true"></pyc-flow-canvas>
          <pyc-flow-inspector></pyc-flow-inspector>
        </div>
        <div class="export-drawer" hidden>
          <div class="export-head">
            <strong>Pipeline Definition</strong>
            <button type="button" data-fmt="yaml">YAML</button>
            <button type="button" data-fmt="json">JSON</button>
            <button type="button" data-act="copy">Copy</button>
          </div>
          <pre data-role="export-code"></pre>
        </div>
      </div>
    `;

    const palette = this.shadowRoot.querySelector("pyc-flow-palette");
    const canvas = this.shadowRoot.querySelector("pyc-flow-canvas");
    const inspector = this.shadowRoot.querySelector("pyc-flow-inspector");
    const status = this.shadowRoot.querySelector('[data-role="status"]');
    const drawer = this.shadowRoot.querySelector(".export-drawer");
    const exportCode = this.shadowRoot.querySelector('[data-role="export-code"]');

    const refreshExport = () => {
      if (drawer.hidden) return;
      const tpl = FLOW_TEMPLATES[this._templateKey];
      const name = tpl ? tpl.name : "custom-flow";
      exportCode.textContent = this._exportFormat === "yaml"
        ? canvas.toPipelineYaml(name)
        : JSON.stringify(canvas.getGraph(), null, 2);
    };

    const loadTemplate = (key) => {
      this._templateKey = key;
      const tpl = FLOW_TEMPLATES[key] || FLOW_TEMPLATES.ci_pipeline;
      canvas.setGraph(deepClone(tpl), false);
      inspector.setValidation(canvas.validate());
      status.textContent = "Loaded template: " + tpl.name;
      refreshExport();
    };

    palette.addEventListener("pyc-palette-add", (e) => {
      canvas.addNode(e.detail.kind);
    });
    canvas.addEventListener("pyc-node-select", (e) => {
      inspector.setSelection(e.detail);
    });
    canvas.addEventListener("pyc-flow-change", (e) => {
      inspector.setValidation({ valid: e.detail.valid, issues: e.detail.issues, order: canvas.validate().order });
      status.textContent = e.detail.nodeCount + " nodes · " + e.detail.edgeCount + " connections";
      refreshExport();
    });
    canvas.addEventListener("pyc-flow-run", (e) => {
      status.textContent = e.detail.status === "completed"
        ? "Simulation completed (" + e.detail.steps + " stages passed)"
        : "Simulating " + e.detail.steps + " stages…";
    });
    inspector.addEventListener("pyc-inspector-node-change", (e) => {
      canvas.updateNode(e.detail.id, e.detail.patch);
    });
    inspector.addEventListener("pyc-inspector-edge-change", (e) => {
      canvas.updateEdge(e.detail.id, e.detail.patch);
    });
    inspector.addEventListener("pyc-inspector-delete", () => {
      canvas.deleteSelected();
    });

    this.shadowRoot.querySelector('[data-act="template"]').addEventListener("change", (e) => {
      loadTemplate(e.target.value);
    });
    this.shadowRoot.querySelector('[data-act="layout"]').addEventListener("click", () => canvas.autoLayout());
    this.shadowRoot.querySelector('[data-act="validate"]').addEventListener("click", () => {
      const res = canvas.validate();
      inspector.setValidation(res);
      status.textContent = res.valid ? "DAG valid" : "DAG has errors";
    });
    this.shadowRoot.querySelector('[data-act="simulate"]').addEventListener("click", () => canvas.simulateRun());
    this.shadowRoot.querySelector('[data-act="undo"]').addEventListener("click", () => canvas.undo());
    this.shadowRoot.querySelector('[data-act="redo"]').addEventListener("click", () => canvas.redo());
    this.shadowRoot.querySelector('[data-act="clear"]').addEventListener("click", () => {
      canvas.setGraph({ nodes: [], edges: [] });
      status.textContent = "Canvas cleared";
    });
    this.shadowRoot.querySelector('[data-act="export"]').addEventListener("click", () => {
      drawer.hidden = !drawer.hidden;
      refreshExport();
    });
    for (const fmtBtn of this.shadowRoot.querySelectorAll("[data-fmt]")) {
      fmtBtn.addEventListener("click", () => {
        this._exportFormat = fmtBtn.getAttribute("data-fmt");
        refreshExport();
      });
    }
    this.shadowRoot.querySelector('[data-act="copy"]').addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(exportCode.textContent);
        status.textContent = "Copied " + this._exportFormat.toUpperCase() + " to clipboard";
      } catch (_err) {
        status.textContent = "Select text to copy";
      }
    });

    loadTemplate(this._templateKey);
    requestAnimationFrame(() => canvas.fitView());
  }
}

export const registeredFlowTags = [
  "pyc-flow-canvas",
  "pyc-flow-palette",
  "pyc-flow-inspector",
  "pyc-flow-designer"
];

if (typeof customElements !== "undefined") {
  if (!customElements.get("pyc-flow-canvas")) customElements.define("pyc-flow-canvas", PycFlowCanvas);
  if (!customElements.get("pyc-flow-palette")) customElements.define("pyc-flow-palette", PycFlowPalette);
  if (!customElements.get("pyc-flow-inspector")) customElements.define("pyc-flow-inspector", PycFlowInspector);
  if (!customElements.get("pyc-flow-designer")) customElements.define("pyc-flow-designer", PycFlowDesigner);
}

export {
  PycFlowCanvas,
  PycFlowPalette,
  PycFlowInspector,
  PycFlowDesigner
};
