"""
    flows.py

    Component catalog entries for Pychestrate's experimental graphical
    automation-flow builder controls (group ``flows``).
"""

from ccai.pychestrate.webservice.webinterface.blueprints.xtest.testcomponents.catalog.attributedoc import AttributeDoc
from ccai.pychestrate.webservice.webinterface.blueprints.xtest.testcomponents.catalog.componentdoc import ComponentDoc
from ccai.pychestrate.webservice.webinterface.blueprints.xtest.testcomponents.catalog.componentexample import ComponentExample


COMPONENTS = [
    ComponentDoc(
        tag="pyc-flow-designer",
        title="Automation Flow Designer",
        group="flows",
        summary=(
            "Complete graphical automation-flow studio combining a draggable node "
            "palette, pan/zoom DAG canvas, live node/edge inspector, run simulator, "
            "and Pipeline YAML/JSON exporter."
        ),
        description=(
            "<p>Drop <code>&lt;pyc-flow-designer&gt;</code> into a page to prototype end-to-end visual "
            "automation pipelines. Switch between starter templates (CI Build &amp; Test, "
            "RPA Work-Packet Flow, Staged Infra Rollout), drag new steps from the "
            "palette, wire ports with Bezier curves, validate DAG acyclicity, "
            "simulate execution, and inspect generated Pychestrate pipeline YAML.</p>"
        ),
        how_to_use=(
            "<p>Place <code>&lt;pyc-flow-designer template=&quot;ci_pipeline&quot;&gt;&lt;/pyc-flow-designer&gt;</code> "
            "in a container with at least 640px height. Listen for <code>pyc-flow-change</code>, "
            "<code>pyc-flow-validate</code>, <code>pyc-flow-run</code>, and <code>pyc-flow-export</code> "
            "to persist or execute the graph.</p>"
        ),
        attributes=[
            AttributeDoc(
                name="template",
                kind="enum",
                values=["ci_pipeline", "rpa_work_packet", "staged_provision"],
                default="ci_pipeline",
                description="Starter automation flow template loaded on mount.",
            ),
        ],
        events=[
            ("pyc-flow-change", "Fired whenever nodes or connections change.", "{ action, nodeCount, edgeCount, valid, issues }"),
            ("pyc-node-select", "Fired when a node or edge is selected or deselected.", "{ node, edge }"),
            ("pyc-edge-connect", "Fired when two ports are wired together.", "{ id, from, fromPort, to, condition }"),
            ("pyc-flow-validate", "Fired when DAG validation runs.", "{ valid, issues, order }"),
            ("pyc-flow-run", "Fired when a flow simulation starts and completes.", "{ status, steps }"),
        ],
        examples=[
            ComponentExample(
                key="ci",
                title="CI Build & Test Studio",
                description="Default multi-stage CI pipeline with fan-out test suites and notification.",
                html='<pyc-flow-designer template="ci_pipeline"></pyc-flow-designer>',
                height=680,
            ),
            ComponentExample(
                key="rpa",
                title="RPA Work-Packet Flow",
                description="Folder watch trigger feeding an RPA task and conditional quality gate.",
                html='<pyc-flow-designer template="rpa_work_packet"></pyc-flow-designer>',
                height=680,
            ),
            ComponentExample(
                key="infra",
                title="Staged Infra Rollout",
                description="Terraform plan gated by a Blast-Radius Guard before production apply.",
                html='<pyc-flow-designer template="staged_provision"></pyc-flow-designer>',
                height=680,
            ),
        ],
    ),
    ComponentDoc(
        tag="pyc-flow-canvas",
        title="Flow Graph Canvas",
        group="flows",
        summary=(
            "Interactive SVG + HTML pan/zoom DAG canvas with draggable typed "
            "automation nodes, port-to-port Bezier wiring, cycle detection, and "
            "animated execution simulation."
        ),
        description=(
            "<p>Use <code>&lt;pyc-flow-canvas&gt;</code> standalone or paired with "
            "<code>&lt;pyc-flow-palette&gt;</code> and <code>&lt;pyc-flow-inspector&gt;</code>. "
            "Drag nodes to reposition (snaps to a 16px grid), drag from an output handle "
            "to an input handle to connect stages, scroll to zoom, and call "
            "<code>autoLayout()</code> or <code>simulateRun()</code> programmatically.</p>"
        ),
        how_to_use=(
            "<p>Give <code>&lt;pyc-flow-canvas&gt;</code> an explicit height (for example "
            "<code>style=&quot;height:460px&quot;</code>) and optionally set <code>template</code>, "
            "<code>snap-grid</code>, or <code>readonly</code>. Call <code>getGraph()</code> or "
            "<code>toPipelineYaml()</code> to extract the DAG.</p>"
        ),
        attributes=[
            AttributeDoc(
                name="template",
                kind="enum",
                values=["ci_pipeline", "rpa_work_packet", "staged_provision"],
                default="ci_pipeline",
                description="Initial starter graph loaded when the canvas mounts.",
            ),
            AttributeDoc(
                name="snap-grid",
                kind="boolean",
                default="true",
                description="Snap dragged node positions to a 16px grid.",
            ),
            AttributeDoc(
                name="readonly",
                kind="boolean",
                default="false",
                description="Disable dragging, wiring, and deletion for read-only DAG viewing.",
            ),
        ],
        methods=[
            ("setGraph(graph)", "Replace the canvas nodes and edges."),
            ("getGraph()", "Return a cloned `{ nodes, edges }` graph object."),
            ("addNode(kind, pos?)", "Insert a new automation step node and select it."),
            ("autoLayout()", "Arrange nodes left-to-right by topological DAG depth."),
            ("validate()", "Check for cycles, missing triggers, and disconnected nodes."),
            ("simulateRun()", "Animate simulated execution along topological stage order."),
            ("toPipelineYaml(name)", "Serialize the current DAG to Pychestrate pipeline YAML."),
        ],
        events=[
            ("pyc-flow-change", "Graph mutated (add/move/delete/connect/layout).", "{ action, nodeCount, edgeCount, valid }"),
            ("pyc-node-select", "Node or edge selection changed.", "{ node, edge }"),
            ("pyc-edge-connect", "Two ports were connected.", "{ id, from, fromPort, to }"),
        ],
        examples=[
            ComponentExample(
                key="interactive",
                title="Interactive Canvas + Actions",
                description="Drag nodes, wire ports, run auto-layout, or simulate execution.",
                html="""<div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">
  <mj-button id="btn-add" variant="secondary">+ Add Test Node</mj-button>
  <mj-button id="btn-layout" variant="secondary">Auto-Layout</mj-button>
  <mj-button id="btn-sim" variant="primary">Simulate Run</mj-button>
</div>
<pyc-flow-canvas id="demo-canvas" template="ci_pipeline" style="height:460px"></pyc-flow-canvas>""",
                script="""const canvas = document.getElementById("demo-canvas")
document.getElementById("btn-add").addEventListener("click", () => canvas.addNode("test"))
document.getElementById("btn-layout").addEventListener("click", () => canvas.autoLayout())
document.getElementById("btn-sim").addEventListener("click", () => canvas.simulateRun())""",
                height=540,
            ),
            ComponentExample(
                key="readonly",
                title="Read-Only Pipeline Viewer",
                description="Locked DAG canvas for embedding on pipeline detail pages.",
                html='<pyc-flow-canvas template="staged_provision" readonly style="height:420px"></pyc-flow-canvas>',
                height=460,
            ),
        ],
    ),
    ComponentDoc(
        tag="pyc-flow-palette",
        title="Flow Node Palette",
        group="flows",
        summary=(
            "Categorized library of automation step types (Triggers, Orchestration, "
            "Control Flow, Operations) supporting click-to-add and HTML5 drag-and-drop."
        ),
        description=(
            "<p>Pairs with <code>&lt;pyc-flow-canvas&gt;</code>. Emits <code>pyc-palette-add</code> "
            "with <code>{ kind }</code> on click, and populates <code>application/x-pyc-flow-node</code> "
            "during dragstart so dropping onto a canvas creates a node at the exact drop coordinates.</p>"
        ),
        how_to_use=(
            "<p>Place <code>&lt;pyc-flow-palette&gt;</code> in a sidebar next to "
            "<code>&lt;pyc-flow-canvas&gt;</code> and forward <code>pyc-palette-add</code> "
            "events into <code>canvas.addNode(event.detail.kind)</code>.</p>"
        ),
        events=[
            ("pyc-palette-add", "User clicked a node type in the palette.", "{ kind }"),
        ],
        examples=[
            ComponentExample(
                key="default",
                title="Categorized Node Palette",
                description="Click any node type and watch <code>pyc-palette-add</code> appear in the Events panel.",
                html='<div style="max-width:240px"><pyc-flow-palette></pyc-flow-palette></div>',
                height=480,
            ),
        ],
    ),
    ComponentDoc(
        tag="pyc-flow-inspector",
        title="Flow Properties Inspector",
        group="flows",
        summary=(
            "Live property editor for the selected automation node (label, step kind, "
            "target pod, run condition, timeout, retries, inputs JSON) or connection."
        ),
        description=(
            "<p>Bind <code>&lt;pyc-flow-inspector&gt;</code> to <code>&lt;pyc-flow-canvas&gt;</code> "
            "selection via <code>setSelection({ node, edge })</code> and "
            "<code>setValidation(result)</code>.</p>"
        ),
        how_to_use=(
            "<p>Listen for <code>pyc-node-select</code> on the canvas and call "
            "<code>inspector.setSelection(event.detail)</code>; apply edits emitted by "
            "<code>pyc-inspector-node-change</code> and <code>pyc-inspector-edge-change</code> "
            "back to the canvas.</p>"
        ),
        methods=[
            ("setSelection({ node, edge })", "Bind the inspector to a node, an edge, or empty state."),
            ("setValidation(result)", "Render DAG validation errors, warnings, or healthy summary."),
        ],
        events=[
            ("pyc-inspector-node-change", "A node property was edited.", "{ id, patch }"),
            ("pyc-inspector-edge-change", "An edge property was edited.", "{ id, patch }"),
            ("pyc-inspector-delete", "The user clicked Delete Node or Delete Connection.", "{}"),
        ],
        examples=[
            ComponentExample(
                key="node",
                title="Inspecting a Test Suite Node",
                description="Pre-bound to a sample node with live change events.",
                html='<div style="max-width:300px"><pyc-flow-inspector id="insp"></pyc-flow-inspector></div>',
                script="""const insp = document.getElementById("insp")
insp.setSelection({
  node: {
    id: "n3",
    kind: "test",
    label: "Unit Tests",
    pod: "e2e-live-pod",
    when: "on_success",
    timeout: 300,
    retries: 1,
    params: { runner: "testbase", suite: "singlehost" }
  },
  edge: null
})""",
                height=520,
            ),
        ],
    ),
]
