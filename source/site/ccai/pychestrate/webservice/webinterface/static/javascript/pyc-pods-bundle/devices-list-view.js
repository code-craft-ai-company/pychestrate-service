import { hide_unless_may } from "../shared/permissions.js";
import { show_toast } from "../shared/toast.js";
import { state_label } from "../shared/run-labels.js";
import { confirm_action } from "../shared/confirm.js";
import { message_with_detail, read_problem_detail } from "../shared/problem-detail.js";
import { build_empty_state } from "../shared/empty-state.js";
import { mirror_to_query, query_value } from "../shared/view-state.js";
import {
  announce_session_expired,
  format_clock_time,
  load_projects
} from "./pods-list-view.js";

const RESOURCES_API_PATH = "/api/v1/resources";
const CLIENTS_API_PATH = "/api/v1/clients";
const BT_SCAN_API_PATH = "/api/v1/devices/bluetooth/scan";
const DEVICES_BATCH_API_PATH = "/api/v1/devices/register-batch";

const CONNECTION_TYPES = [
  ["bluetooth", "Bluetooth"],
  ["ethernet", "Ethernet"],
  ["wifi", "Wi-Fi"],
  ["usb", "USB"],
  ["serial", "Serial"],
  ["other", "Other"]
];

function device_state_tone(state) {
  const norm = String(state || "").toUpperCase();
  if (norm === "AVAILABLE") return "ok";
  if (norm === "QUARANTINED" || norm === "MAINTENANCE") return "warn";
  if (norm === "RETIRED") return "error";
  return "neutral";
}

function connection_label(attrs) {
  const ct = String((attrs && attrs.connection_type) || "").toLowerCase();
  if (ct === "bluetooth" || (attrs && attrs.bluetooth_address)) return "Bluetooth";
  if (ct === "wifi") return "Wi-Fi";
  if (ct === "ethernet") return "Ethernet";
  if (ct === "usb") return "USB";
  if (ct === "serial") return "Serial";
  return ct ? ct : "Device";
}

function is_bluetooth_device(resource) {
  const attrs = (resource && resource.attributes) || {};
  return String(attrs.connection_type || "").toLowerCase() === "bluetooth" || Boolean(attrs.bluetooth_address);
}

class PycDevicesList extends HTMLElement {
  constructor() {
    super();
    this._state = {
      projectId: query_value("project_id"),
      clientIdParam: query_value("client_id"),
      autoScan: query_value("scan") === "1",
      connectionFilter: query_value("connection"),
      search: query_value("q"),
      loading: false,
      errored: false,
      errorStatus: 0
    };
    this._projects = [];
    this._clients = [];
    this._devices = [];
    this._scanResults = null;
    this._selectedMacs = new Set();
    this._root = null;
    this._toast_region = null;
    this._stamp_region = null;
    this._table_region = null;
    this._scan_panel = null;
    this._scan_fields = null;
    this._add_panel = null;
    this._add_fields = null;
    this._project_select = null;
  }

  connectedCallback() {
    this._render_chrome();
    void this._bootstrap();
  }

  async _bootstrap() {
    const [projectsOutcome, clientsList] = await Promise.all([
      load_projects(),
      this._fetch_clients()
    ]);
    if (projectsOutcome.ok === true && Array.isArray(projectsOutcome.projects)) {
      this._projects = projectsOutcome.projects;
    } else {
      this._projects = [];
    }
    this._clients = clientsList;

    if (!this._state.projectId && this._projects.length > 0) {
      this._state.projectId = this._projects[0].project_id;
    }
    this._populate_project_selects();
    this._populate_client_selects();
    await this._refresh();

    if (this._state.clientIdParam) {
      this._toggle_scan_panel(true);
      if (this._scan_fields && this._scan_fields.clientSelect) {
        this._scan_fields.clientSelect.value = this._state.clientIdParam;
        this._sync_selected_client_hint();
      }
      if (this._state.autoScan === true) {
        this._state.autoScan = false;
        void this._on_run_bluetooth_scan();
      }
    }
  }

  async _fetch_clients() {
    try {
      const response = await fetch(CLIENTS_API_PATH, {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      if (response.status === 401) {
        announce_session_expired();
        return [];
      }
      if (response.ok === true) {
        const body = await response.json();
        return Array.isArray(body) ? body : [];
      }
    } catch (_err) {
      // Non-fatal: scan panel shows a helpful message if no clients loaded.
    }
    return [];
  }

  _make_field(labelText, control) {
    const wrap = document.createElement("label");
    wrap.classList.add("pyc-fleet-form__field");
    const caption = document.createElement("span");
    caption.classList.add("pyc-fleet-form__label");
    caption.textContent = labelText;
    wrap.append(caption, control);
    return wrap;
  }

  _render_chrome() {
    const root = document.createElement("section");
    root.classList.add("pyc-devices-list");

    const heading = document.createElement("h1");
    heading.classList.add("pyc-devices-list__heading");
    heading.textContent = "Devices";
    root.appendChild(heading);

    const subtitle = document.createElement("p");
    subtitle.classList.add("pyc-devices-list__subtitle");
    subtitle.textContent = "Physical and Bluetooth devices registered to your fleet. Scan nearby Bluetooth devices using any enrolled client.";
    root.appendChild(subtitle);

    const filters = document.createElement("div");
    filters.classList.add("pyc-devices-list__filters");

    const projectLabel = document.createElement("label");
    projectLabel.classList.add("pyc-devices-list__filter");
    projectLabel.textContent = "Project";
    const projectSelect = document.createElement("select");
    projectSelect.classList.add("pyc-fleet-form__control", "pyc-devices-list__select");
    projectSelect.setAttribute("data-role", "project-select");
    projectSelect.addEventListener("change", () => {
      this._state.projectId = projectSelect.value;
      void this._refresh();
    });
    projectLabel.appendChild(projectSelect);
    this._project_select = projectSelect;
    filters.appendChild(projectLabel);

    const connLabel = document.createElement("label");
    connLabel.classList.add("pyc-devices-list__filter");
    connLabel.textContent = "Connection";
    const connSelect = document.createElement("select");
    connSelect.classList.add("pyc-fleet-form__control", "pyc-devices-list__select");
    connSelect.setAttribute("data-role", "connection-filter");
    for (const [val, label] of [["", "All devices"], ["bluetooth", "Bluetooth"], ["other", "Network / Other"]]) {
      const opt = document.createElement("option");
      opt.value = val;
      opt.textContent = label;
      connSelect.appendChild(opt);
    }
    connSelect.value = this._state.connectionFilter;
    connSelect.addEventListener("change", () => {
      this._state.connectionFilter = connSelect.value;
      this._render_table_region();
    });
    connLabel.appendChild(connSelect);
    filters.appendChild(connLabel);

    const searchLabel = document.createElement("label");
    searchLabel.classList.add("pyc-devices-list__filter");
    searchLabel.textContent = "Search";
    const searchInput = document.createElement("input");
    searchInput.type = "search";
    searchInput.classList.add("pyc-fleet-form__control");
    searchInput.placeholder = "Name, MAC, vendor, client…";
    searchInput.value = this._state.search;
    searchInput.setAttribute("data-role", "search-filter");
    searchInput.addEventListener("input", () => {
      this._state.search = searchInput.value.trim();
      this._render_table_region();
    });
    searchLabel.appendChild(searchInput);
    filters.appendChild(searchLabel);

    const refreshBtn = document.createElement("mj-button");
    refreshBtn.classList.add("pyc-clients-list__button");
    refreshBtn.setAttribute("type", "button");
    refreshBtn.setAttribute("data-role", "refresh");
    refreshBtn.textContent = "Refresh";
    refreshBtn.addEventListener("click", () => {
      void this._refresh();
    });
    filters.appendChild(refreshBtn);

    const scanBtn = document.createElement("mj-button");
    scanBtn.classList.add("pyc-clients-list__button");
    scanBtn.setAttribute("type", "button");
    scanBtn.setAttribute("variant", "primary");
    scanBtn.setAttribute("data-role", "scan-bluetooth-toggle");
    scanBtn.textContent = "Scan Bluetooth";
    scanBtn.addEventListener("click", () => {
      this._toggle_scan_panel();
    });
    filters.appendChild(scanBtn);

    const addBtn = document.createElement("mj-button");
    addBtn.classList.add("pyc-clients-list__button");
    addBtn.setAttribute("type", "button");
    addBtn.setAttribute("variant", "secondary");
    addBtn.setAttribute("data-role", "add-device-toggle");
    addBtn.textContent = "+ Add Device";
    hide_unless_may(addBtn, "system:resources.write");
    addBtn.addEventListener("click", () => {
      this._toggle_add_panel();
    });
    filters.appendChild(addBtn);

    const stamp = document.createElement("span");
    stamp.classList.add("pyc-clients-list__stamp");
    stamp.setAttribute("data-role", "last-updated");
    filters.appendChild(stamp);
    this._stamp_region = stamp;

    root.appendChild(filters);

    const scanPanel = this._build_scan_panel();
    root.appendChild(scanPanel);
    this._scan_panel = scanPanel;

    const addPanel = this._build_add_panel();
    root.appendChild(addPanel);
    this._add_panel = addPanel;

    const toastRegion = document.createElement("div");
    toastRegion.classList.add("pyc-clients-list__toast-region");
    toastRegion.setAttribute("data-role", "toast-region");
    root.appendChild(toastRegion);
    this._toast_region = toastRegion;

    const tableRegion = document.createElement("div");
    tableRegion.classList.add("pyc-clients-list__table-region");
    tableRegion.setAttribute("data-role", "table-region");
    root.appendChild(tableRegion);
    this._table_region = tableRegion;

    this._root = root;
    this.replaceChildren(root);
  }

  _toggle_scan_panel(forceOpen) {
    if (!this._scan_panel) return;
    const show = typeof forceOpen === "boolean" ? forceOpen : this._scan_panel.hidden;
    this._scan_panel.hidden = show === false;
    if (show === true && this._add_panel) {
      this._add_panel.hidden = true;
    }
    if (show === true) {
      this._sync_selected_client_hint();
    }
  }

  _toggle_add_panel(forceOpen) {
    if (!this._add_panel) return;
    const show = typeof forceOpen === "boolean" ? forceOpen : this._add_panel.hidden;
    this._add_panel.hidden = show === false;
    if (show === true && this._scan_panel) {
      this._scan_panel.hidden = true;
    }
  }

  _populate_project_selects() {
    if (!this._project_select) return;
    this._project_select.replaceChildren();
    if (this._projects.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "No projects";
      this._project_select.appendChild(opt);
      return;
    }
    for (const p of this._projects) {
      const opt = document.createElement("option");
      opt.value = p.project_id;
      opt.textContent = p.display_name;
      this._project_select.appendChild(opt);
    }
    this._project_select.value = this._state.projectId;
  }

  _populate_client_selects() {
    const activeClients = this._clients.filter((c) => c.status !== "REVOKED");
    if (this._scan_fields && this._scan_fields.clientSelect) {
      const sel = this._scan_fields.clientSelect;
      const prev = sel.value;
      sel.replaceChildren();
      if (activeClients.length === 0) {
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = "No active clients — add a client in Fleet → Clients first";
        sel.appendChild(opt);
      } else {
        for (const c of activeClients) {
          const opt = document.createElement("option");
          opt.value = c.client_id;
          const host = c.attributes && c.attributes.host_info ? c.attributes.host_info : {};
          const where = host.probe_mode === "local"
            ? "local host"
            : host.ssh_host
              ? (host.ssh_user ? host.ssh_user + "@" : "") + host.ssh_host
              : "no SSH configured";
          const btCount = Array.isArray(host.bluetooth_adapters) ? host.bluetooth_adapters.length : 0;
          const btTag = btCount > 0 ? " · " + String(btCount) + " BT adapter" + (btCount === 1 ? "" : "s") : "";
          opt.textContent = c.pod_name + " (" + where + btTag + ")";
          sel.appendChild(opt);
        }
        if (prev && activeClients.some((c) => c.client_id === prev)) {
          sel.value = prev;
        }
      }
      this._sync_selected_client_hint();
    }
    if (this._add_fields && this._add_fields.clientSelect) {
      const sel = this._add_fields.clientSelect;
      sel.replaceChildren();
      const noneOpt = document.createElement("option");
      noneOpt.value = "";
      noneOpt.textContent = "— None —";
      sel.appendChild(noneOpt);
      for (const c of activeClients) {
        const opt = document.createElement("option");
        opt.value = c.client_id;
        opt.textContent = c.pod_name;
        sel.appendChild(opt);
      }
    }
  }

  _selected_client_record() {
    if (!this._scan_fields) return null;
    const cid = this._scan_fields.clientSelect.value;
    return this._clients.find((c) => c.client_id === cid) || null;
  }

  _sync_selected_client_hint() {
    if (!this._scan_fields) return;
    const client = this._selected_client_record();
    const f = this._scan_fields;
    if (!client) {
      f.clientHint.textContent = "Add a client in Fleet → Clients first so Pychestrate knows which host should scan for Bluetooth devices.";
      return;
    }
    const host = (client.attributes && client.attributes.host_info) || {};
    if (host.probe_mode === "local" || client.transport_name === "local") {
      f.clientHint.textContent = "Will run Bluetooth discovery locally on this server (" + (host.hostname || "localhost") + ").";
      f.overrideDetails.open = false;
    } else if (host.ssh_host && host.ssh_user) {
      f.clientHint.textContent = "Will SSH to " + host.ssh_user + "@" + host.ssh_host + ":" + String(host.ssh_port || 22) + " to scan nearby Bluetooth devices.";
      f.overrideHost.placeholder = host.ssh_host;
      f.overrideUser.placeholder = host.ssh_user;
      f.overridePort.placeholder = String(host.ssh_port || 22);
    } else {
      f.clientHint.textContent = "This client has no saved SSH host/username. Expand SSH Override below to enter connection details for the scan.";
      f.overrideDetails.open = true;
    }
  }

  _build_scan_panel() {
    const panel = document.createElement("section");
    panel.classList.add("pyc-fleet-panel");
    panel.setAttribute("data-role", "bluetooth-scan-panel");
    panel.hidden = true;

    const head = document.createElement("div");
    head.classList.add("pyc-fleet-panel__head");
    const titleWrap = document.createElement("div");
    const title = document.createElement("h2");
    title.classList.add("pyc-fleet-panel__title");
    title.textContent = "Detect Bluetooth Devices via Client";
    const desc = document.createElement("p");
    desc.classList.add("pyc-fleet-panel__subtitle");
    desc.textContent = "Pick a client host with a Bluetooth adapter, run a live discovery scan, and add discovered devices to your inventory.";
    titleWrap.append(title, desc);
    const closeBtn = document.createElement("mj-button");
    closeBtn.setAttribute("type", "button");
    closeBtn.setAttribute("variant", "tertiary");
    closeBtn.textContent = "Close";
    closeBtn.addEventListener("click", () => this._toggle_scan_panel(false));
    head.append(titleWrap, closeBtn);
    panel.appendChild(head);

    const grid = document.createElement("div");
    grid.classList.add("pyc-fleet-form__grid");

    const clientSelect = document.createElement("select");
    clientSelect.classList.add("pyc-fleet-form__control");
    clientSelect.setAttribute("data-role", "bt-client-select");
    clientSelect.addEventListener("change", () => this._sync_selected_client_hint());

    const durationSelect = document.createElement("select");
    durationSelect.classList.add("pyc-fleet-form__control");
    durationSelect.setAttribute("data-role", "bt-scan-duration");
    for (const [sec, label] of [["3", "3 seconds (fast)"], ["6", "6 seconds (recommended)"], ["10", "10 seconds"], ["15", "15 seconds (thorough)"]]) {
      const opt = document.createElement("option");
      opt.value = sec;
      opt.textContent = label;
      if (sec === "6") opt.selected = true;
      durationSelect.appendChild(opt);
    }

    grid.append(
      this._make_field("Client to Scan From *", clientSelect),
      this._make_field("Scan Duration", durationSelect)
    );
    panel.appendChild(grid);

    const clientHint = document.createElement("p");
    clientHint.classList.add("pyc-fleet-form__hint");
    clientHint.setAttribute("data-role", "bt-client-hint");
    panel.appendChild(clientHint);

    // Optional SSH Override
    const overrideDetails = document.createElement("details");
    overrideDetails.classList.add("pyc-fleet-panel__details");
    const overrideSummary = document.createElement("summary");
    overrideSummary.textContent = "SSH connection override (optional — e.g. one-time password or custom host)";
    overrideDetails.appendChild(overrideSummary);

    const ovGrid = document.createElement("div");
    ovGrid.classList.add("pyc-fleet-form__grid");
    const overrideMode = document.createElement("select");
    overrideMode.classList.add("pyc-fleet-form__control");
    for (const [v, l] of [["", "Use client default"], ["ssh", "SSH"], ["local", "Local host"]]) {
      const opt = document.createElement("option");
      opt.value = v;
      opt.textContent = l;
      overrideMode.appendChild(opt);
    }
    const overrideHost = document.createElement("input");
    overrideHost.type = "text";
    overrideHost.classList.add("pyc-fleet-form__control");
    overrideHost.placeholder = "Override SSH host";
    const overridePort = document.createElement("input");
    overridePort.type = "number";
    overridePort.classList.add("pyc-fleet-form__control");
    overridePort.placeholder = "22";
    const overrideUser = document.createElement("input");
    overrideUser.type = "text";
    overrideUser.classList.add("pyc-fleet-form__control");
    overrideUser.placeholder = "Override SSH username";
    const overridePassword = document.createElement("input");
    overridePassword.type = "password";
    overridePassword.autocomplete = "off";
    overridePassword.classList.add("pyc-fleet-form__control");
    overridePassword.placeholder = "Optional SSH password (not saved)";
    const overrideKey = document.createElement("input");
    overrideKey.type = "text";
    overrideKey.classList.add("pyc-fleet-form__control");
    overrideKey.placeholder = "Optional key path";

    ovGrid.append(
      this._make_field("Mode", overrideMode),
      this._make_field("SSH Host", overrideHost),
      this._make_field("Port", overridePort),
      this._make_field("SSH User", overrideUser),
      this._make_field("SSH Password", overridePassword),
      this._make_field("SSH Key Path", overrideKey)
    );
    overrideDetails.appendChild(ovGrid);
    panel.appendChild(overrideDetails);

    const actions = document.createElement("div");
    actions.classList.add("pyc-fleet-form__actions");
    const runScanBtn = document.createElement("mj-button");
    runScanBtn.setAttribute("type", "button");
    runScanBtn.setAttribute("variant", "primary");
    runScanBtn.setAttribute("data-role", "bt-scan-run");
    runScanBtn.textContent = "Start Bluetooth Scan";
    runScanBtn.addEventListener("click", () => {
      void this._on_run_bluetooth_scan();
    });
    const scanStatus = document.createElement("span");
    scanStatus.classList.add("pyc-fleet-form__hint");
    scanStatus.setAttribute("data-role", "bt-scan-status");
    actions.append(runScanBtn, scanStatus);
    panel.appendChild(actions);

    const resultsRegion = document.createElement("div");
    resultsRegion.classList.add("pyc-devices-list__scan-results");
    resultsRegion.setAttribute("data-role", "bt-scan-results");
    resultsRegion.hidden = true;
    panel.appendChild(resultsRegion);

    this._scan_fields = {
      clientSelect,
      durationSelect,
      clientHint,
      overrideDetails,
      overrideMode,
      overrideHost,
      overridePort,
      overrideUser,
      overridePassword,
      overrideKey,
      runScanBtn,
      scanStatus,
      resultsRegion
    };
    return panel;
  }

  async _on_run_bluetooth_scan() {
    const f = this._scan_fields;
    if (!f) return;
    const client_id = f.clientSelect.value.trim();
    if (!client_id) {
      f.scanStatus.textContent = "Select a client first.";
      f.scanStatus.dataset.tone = "error";
      return;
    }
    const scan_seconds = Number(f.durationSelect.value || 6);
    f.runScanBtn.toggleAttribute("disabled", true);
    f.scanStatus.textContent = "Scanning for Bluetooth devices via client (" + String(scan_seconds) + "s)…";
    f.scanStatus.dataset.tone = "";
    f.resultsRegion.hidden = true;

    const payload = {
      client_id,
      project_id: this._state.projectId || undefined,
      scan_seconds
    };
    if (f.overrideMode.value) payload.mode = f.overrideMode.value;
    if (f.overrideHost.value.trim()) payload.host = f.overrideHost.value.trim();
    if (f.overridePort.value.trim()) payload.port = Number(f.overridePort.value);
    if (f.overrideUser.value.trim()) payload.username = f.overrideUser.value.trim();
    if (f.overridePassword.value) payload.password = f.overridePassword.value;
    if (f.overrideKey.value.trim()) payload.key_path = f.overrideKey.value.trim();

    let status = 0;
    let body = null;
    let detail = "";
    try {
      const response = await fetch(BT_SCAN_API_PATH, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });
      status = response.status;
      if (response.ok === true) {
        body = await response.json();
      } else {
        detail = await read_problem_detail(response);
      }
    } catch (reason) {
      detail = String(reason);
    }
    f.runScanBtn.toggleAttribute("disabled", false);
    if (status === 401) {
      announce_session_expired();
      return;
    }
    if (status !== 200 || body === null) {
      f.scanStatus.textContent = message_with_detail("Bluetooth scan failed", detail, "Scan failed (HTTP " + String(status) + ").");
      f.scanStatus.dataset.tone = "error";
      return;
    }
    this._scanResults = body;
    this._selectedMacs = new Set();
    for (const dev of body.devices || []) {
      if (dev.already_registered !== true && dev.mac_address) {
        this._selectedMacs.add(dev.mac_address);
      }
    }
    const foundCount = (body.devices || []).length;
    f.scanStatus.textContent = "Scan complete on " + body.pod_name + " — found " + String(foundCount) + " Bluetooth device" + (foundCount === 1 ? "" : "s") + ".";
    f.scanStatus.dataset.tone = foundCount > 0 ? "ok" : "";
    this._render_scan_results();
  }

  _render_scan_results() {
    const f = this._scan_fields;
    const res = this._scanResults;
    if (!f || !res) return;
    const region = f.resultsRegion;
    region.replaceChildren();
    region.hidden = false;

    if (Array.isArray(res.adapters) && res.adapters.length > 0) {
      const adapterBanner = document.createElement("p");
      adapterBanner.classList.add("pyc-fleet-panel__detected");
      adapterBanner.textContent = "Bluetooth Adapter(s) on " + res.pod_name + ": " + res.adapters.join(", ");
      region.appendChild(adapterBanner);
    }

    if (Array.isArray(res.warnings) && res.warnings.length > 0) {
      for (const w of res.warnings) {
        const warn = document.createElement("p");
        warn.classList.add("pyc-devices-list__warning");
        warn.textContent = w;
        region.appendChild(warn);
      }
    }

    const devices = Array.isArray(res.devices) ? res.devices : [];
    if (devices.length === 0) {
      const empty = document.createElement("p");
      empty.classList.add("pyc-fleet-form__hint");
      empty.textContent = "No nearby Bluetooth devices were found. Put target devices into pairing/discoverable mode and scan again.";
      region.appendChild(empty);
      return;
    }

    const tableWrap = document.createElement("div");
    tableWrap.classList.add("pyc-devices-list__scan-table-wrap");
    const table = document.createElement("table");
    table.classList.add("pyc-devices-list__scan-table");
    const thead = document.createElement("thead");
    thead.innerHTML = "<tr><th>Select</th><th>Name</th><th>MAC Address</th><th>Type</th><th>Signal</th><th>State</th><th>Inventory</th></tr>";
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    for (const dev of devices) {
      const tr = document.createElement("tr");
      const tdSel = document.createElement("td");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = this._selectedMacs.has(dev.mac_address);
      cb.disabled = dev.already_registered === true;
      cb.addEventListener("change", () => {
        if (cb.checked) this._selectedMacs.add(dev.mac_address);
        else this._selectedMacs.delete(dev.mac_address);
        updateImportButton();
      });
      tdSel.appendChild(cb);

      const tdName = document.createElement("td");
      tdName.textContent = dev.name || dev.mac_address;

      const tdMac = document.createElement("td");
      tdMac.classList.add("pyc-mono");
      tdMac.textContent = dev.mac_address;

      const tdType = document.createElement("td");
      tdType.textContent = dev.device_type || "bluetooth";

      const tdRssi = document.createElement("td");
      tdRssi.textContent = typeof dev.rssi === "number" ? String(dev.rssi) + " dBm" : "—";

      const tdState = document.createElement("td");
      const flags = [];
      if (dev.connected) flags.push("Connected");
      if (dev.paired) flags.push("Paired");
      if (dev.trusted) flags.push("Trusted");
      tdState.textContent = flags.length > 0 ? flags.join(", ") : "Nearby";

      const tdInv = document.createElement("td");
      const badge = document.createElement("span");
      badge.classList.add("pyc-clients-list__badge");
      if (dev.already_registered === true) {
        badge.setAttribute("data-tone", "ok");
        badge.textContent = "Registered";
      } else {
        badge.setAttribute("data-tone", "neutral");
        badge.textContent = "New";
      }
      tdInv.appendChild(badge);

      tr.append(tdSel, tdName, tdMac, tdType, tdRssi, tdState, tdInv);
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    tableWrap.appendChild(table);
    region.appendChild(tableWrap);

    const footer = document.createElement("div");
    footer.classList.add("pyc-fleet-form__actions");
    const importBtn = document.createElement("mj-button");
    importBtn.setAttribute("type", "button");
    importBtn.setAttribute("variant", "primary");
    importBtn.setAttribute("data-role", "bt-import-selected");
    hide_unless_may(importBtn, "system:resources.write");

    const updateImportButton = () => {
      const count = this._selectedMacs.size;
      importBtn.textContent = "Add Selected Devices (" + String(count) + ")";
      importBtn.toggleAttribute("disabled", count === 0);
    };
    updateImportButton();

    importBtn.addEventListener("click", () => {
      void this._on_import_scanned_devices(importBtn);
    });
    footer.appendChild(importBtn);
    region.appendChild(footer);
  }

  async _on_import_scanned_devices(button) {
    if (!this._scanResults || !this._state.projectId) {
      this._show_toast("Select a project before adding devices.", "error");
      return;
    }
    const chosen = (this._scanResults.devices || []).filter((d) => this._selectedMacs.has(d.mac_address));
    if (chosen.length === 0) return;

    button.toggleAttribute("disabled", true);
    let status = 0;
    let body = null;
    let detail = "";
    try {
      const response = await fetch(DEVICES_BATCH_API_PATH, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          project_id: this._state.projectId,
          client_id: this._scanResults.client_id,
          client_pod_name: this._scanResults.pod_name,
          devices: chosen.map((d) => ({
            display_name: d.name || d.mac_address,
            mac_address: d.mac_address,
            bluetooth_address: d.mac_address,
            connection_type: "bluetooth",
            bluetooth_type: d.device_type || "bluetooth",
            vendor: d.manufacturer || "",
            rssi: d.rssi,
            paired: d.paired,
            connected: d.connected
          }))
        })
      });
      status = response.status;
      if (response.ok === true) {
        body = await response.json();
      } else {
        detail = await read_problem_detail(response);
      }
    } catch (reason) {
      detail = String(reason);
    }
    button.toggleAttribute("disabled", false);
    if (status === 401) {
      announce_session_expired();
      return;
    }
    if (!body) {
      this._show_toast(message_with_detail("Could not add devices", detail, "Import failed (HTTP " + String(status) + ")."), "error");
      return;
    }
    const added = (body.registered || []).length;
    const skipped = (body.skipped || []).length;
    for (const reg of body.registered || []) {
      const mac = String((reg.attributes && (reg.attributes.bluetooth_address || reg.attributes.mac_address)) || "").toUpperCase();
      for (const d of this._scanResults.devices || []) {
        if (d.mac_address === mac) {
          d.already_registered = true;
          this._selectedMacs.delete(mac);
        }
      }
    }
    this._render_scan_results();
    this._show_toast(
      "Added " + String(added) + " Bluetooth device" + (added === 1 ? "" : "s") + (skipped > 0 ? " (" + String(skipped) + " already registered)" : "") + ".",
      added > 0 ? "ok" : "neutral"
    );
    await this._refresh();
  }

  _build_add_panel() {
    const panel = document.createElement("section");
    panel.classList.add("pyc-fleet-panel");
    panel.setAttribute("data-role", "add-device-panel");
    panel.hidden = true;

    const head = document.createElement("div");
    head.classList.add("pyc-fleet-panel__head");
    const titleWrap = document.createElement("div");
    const title = document.createElement("h2");
    title.classList.add("pyc-fleet-panel__title");
    title.textContent = "Add Device Manually";
    const desc = document.createElement("p");
    desc.classList.add("pyc-fleet-panel__subtitle");
    desc.textContent = "Register a Bluetooth, network, USB, or lab device directly into the selected project.";
    titleWrap.append(title, desc);
    const closeBtn = document.createElement("mj-button");
    closeBtn.setAttribute("type", "button");
    closeBtn.setAttribute("variant", "tertiary");
    closeBtn.textContent = "Close";
    closeBtn.addEventListener("click", () => this._toggle_add_panel(false));
    head.append(titleWrap, closeBtn);
    panel.appendChild(head);

    const form = document.createElement("form");
    form.classList.add("pyc-fleet-form");
    const grid = document.createElement("div");
    grid.classList.add("pyc-fleet-form__grid");

    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.required = true;
    nameInput.classList.add("pyc-fleet-form__control");
    nameInput.placeholder = "e.g. Lab Temp Sensor or Sony Headset";
    nameInput.setAttribute("data-role", "device-name");

    const connSelect = document.createElement("select");
    connSelect.classList.add("pyc-fleet-form__control");
    connSelect.setAttribute("data-role", "device-connection-type");
    for (const [v, l] of CONNECTION_TYPES) {
      const opt = document.createElement("option");
      opt.value = v;
      opt.textContent = l;
      connSelect.appendChild(opt);
    }

    const macInput = document.createElement("input");
    macInput.type = "text";
    macInput.classList.add("pyc-fleet-form__control");
    macInput.placeholder = "e.g. AA:BB:CC:DD:EE:FF";
    macInput.setAttribute("data-role", "device-mac");

    const hostnameInput = document.createElement("input");
    hostnameInput.type = "text";
    hostnameInput.classList.add("pyc-fleet-form__control");
    hostnameInput.placeholder = "Auto-generated from MAC/name if blank";
    hostnameInput.setAttribute("data-role", "device-hostname");

    const vendorInput = document.createElement("input");
    vendorInput.type = "text";
    vendorInput.classList.add("pyc-fleet-form__control");
    vendorInput.placeholder = "e.g. Nordic, Apple, Raspberry Pi";

    const modelInput = document.createElement("input");
    modelInput.type = "text";
    modelInput.classList.add("pyc-fleet-form__control");
    modelInput.placeholder = "Optional model";

    const locationInput = document.createElement("input");
    locationInput.type = "text";
    locationInput.classList.add("pyc-fleet-form__control");
    locationInput.placeholder = "e.g. Bench 2";

    const clientSelect = document.createElement("select");
    clientSelect.classList.add("pyc-fleet-form__control");
    clientSelect.setAttribute("data-role", "device-client");

    const notesInput = document.createElement("input");
    notesInput.type = "text";
    notesInput.classList.add("pyc-fleet-form__control");
    notesInput.placeholder = "Optional notes";

    grid.append(
      this._make_field("Device Name *", nameInput),
      this._make_field("Connection Type", connSelect),
      this._make_field("MAC / Bluetooth Address", macInput),
      this._make_field("Hostname / Identifier", hostnameInput),
      this._make_field("Vendor", vendorInput),
      this._make_field("Model", modelInput),
      this._make_field("Location", locationInput),
      this._make_field("Attached / Detecting Client", clientSelect),
      this._make_field("Notes", notesInput)
    );
    form.appendChild(grid);

    const actions = document.createElement("div");
    actions.classList.add("pyc-fleet-form__actions");
    const submitBtn = document.createElement("mj-button");
    submitBtn.setAttribute("type", "submit");
    submitBtn.setAttribute("variant", "primary");
    submitBtn.setAttribute("data-role", "add-device-submit");
    submitBtn.textContent = "Save Device";
    const cancelBtn = document.createElement("mj-button");
    cancelBtn.setAttribute("type", "button");
    cancelBtn.setAttribute("variant", "secondary");
    cancelBtn.textContent = "Cancel";
    cancelBtn.addEventListener("click", () => this._toggle_add_panel(false));
    const formError = document.createElement("span");
    formError.classList.add("pyc-fleet-form__error");
    actions.append(submitBtn, cancelBtn, formError);
    form.appendChild(actions);

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      void this._on_add_device_manual();
    });

    panel.appendChild(form);
    this._add_fields = {
      nameInput,
      connSelect,
      macInput,
      hostnameInput,
      vendorInput,
      modelInput,
      locationInput,
      clientSelect,
      notesInput,
      submitBtn,
      formError
    };
    return panel;
  }

  async _on_add_device_manual() {
    const f = this._add_fields;
    if (!f) return;
    f.formError.textContent = "";
    if (!this._state.projectId) {
      f.formError.textContent = "Select a project first.";
      return;
    }
    const name = f.nameInput.value.trim();
    if (!name) {
      f.formError.textContent = "Device Name is required.";
      return;
    }
    const client = this._clients.find((c) => c.client_id === f.clientSelect.value);
    f.submitBtn.toggleAttribute("disabled", true);
    let status = 0;
    let body = null;
    let detail = "";
    try {
      const response = await fetch(DEVICES_BATCH_API_PATH, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          project_id: this._state.projectId,
          client_id: client ? client.client_id : "",
          client_pod_name: client ? client.pod_name : "",
          devices: [{
            display_name: name,
            connection_type: f.connSelect.value || "bluetooth",
            mac_address: f.macInput.value.trim(),
            hostname: f.hostnameInput.value.trim(),
            vendor: f.vendorInput.value.trim(),
            model: f.modelInput.value.trim(),
            location: f.locationInput.value.trim(),
            notes: f.notesInput.value.trim()
          }]
        })
      });
      status = response.status;
      if (response.ok === true) {
        body = await response.json();
      } else {
        detail = await read_problem_detail(response);
      }
    } catch (reason) {
      detail = String(reason);
    }
    f.submitBtn.toggleAttribute("disabled", false);
    if (!body) {
      f.formError.textContent = message_with_detail("Device not saved", detail, "Failed to register device (HTTP " + String(status) + ").");
      return;
    }
    if ((body.errors || []).length > 0) {
      f.formError.textContent = body.errors[0].detail || "Invalid device data.";
      return;
    }
    if ((body.skipped || []).length > 0 && (body.registered || []).length === 0) {
      f.formError.textContent = "A device with this hostname and MAC address is already registered.";
      return;
    }
    f.nameInput.value = "";
    f.macInput.value = "";
    f.hostnameInput.value = "";
    f.vendorInput.value = "";
    f.modelInput.value = "";
    f.locationInput.value = "";
    f.notesInput.value = "";
    this._toggle_add_panel(false);
    this._show_toast("Device '" + name + "' added.", "ok");
    await this._refresh();
  }

  async _refresh() {
    mirror_to_query({
      project_id: this._state.projectId,
      connection: this._state.connectionFilter,
      q: this._state.search
    });
    if (!this._state.projectId) {
      this._devices = [];
      this._render_table_region();
      return;
    }
    this._state.loading = true;
    this._state.errored = false;
    this._render_table_region();
    const url = RESOURCES_API_PATH + "?project_id=" + encodeURIComponent(this._state.projectId) + "&kind=device&per_page=200";
    let status = 0;
    let items = null;
    try {
      const response = await fetch(url, {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      status = response.status;
      if (response.ok === true) {
        const body = await response.json();
        items = Array.isArray(body && body.items) ? body.items : [];
      }
    } catch (_err) {
      items = null;
    }
    if (status === 401) {
      announce_session_expired();
    }
    this._state.loading = false;
    if (items === null) {
      this._state.errored = true;
      this._state.errorStatus = status;
      this._render_table_region();
      return;
    }
    this._devices = items;
    if (this._stamp_region) {
      this._stamp_region.textContent = "as of " + format_clock_time(new Date());
    }
    this._render_table_region();
  }

  _filtered_devices() {
    const q = this._state.search.toLowerCase();
    return this._devices.filter((res) => {
      if (this._state.connectionFilter === "bluetooth" && is_bluetooth_device(res) === false) {
        return false;
      }
      if (this._state.connectionFilter === "other" && is_bluetooth_device(res) === true) {
        return false;
      }
      if (q.length > 0) {
        const attrs = res.attributes || {};
        const hay = [
          res.display_name,
          attrs.hostname,
          attrs.mac_address,
          attrs.bluetooth_address,
          attrs.vendor,
          attrs.model,
          attrs.discovered_by_pod_name,
          attrs.location
        ].join(" ").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  _render_table_region() {
    if (!this._table_region) return;
    const region = this._table_region;
    if (this._state.loading === true) {
      const p = document.createElement("p");
      p.classList.add("pyc-clients-list__status");
      p.textContent = "Loading devices…";
      region.replaceChildren(p);
      return;
    }
    if (this._state.errored === true) {
      const p = document.createElement("p");
      p.classList.add("pyc-clients-list__status", "pyc-clients-list__status--error");
      p.textContent = "Failed to load devices (HTTP " + String(this._state.errorStatus) + ").";
      region.replaceChildren(p);
      return;
    }
    const filtered = this._filtered_devices();
    if (filtered.length === 0) {
      const empty = build_empty_state({
        class_name: "pyc-clients-list__status",
        message: this._devices.length === 0 ? "No devices registered in this project yet." : "No devices match your filter.",
        next_step: "Click 'Scan Bluetooth' to discover Bluetooth devices via a client, or click '+ Add Device' to register one manually."
      });
      region.replaceChildren(empty);
      return;
    }
    const table = document.createElement("mj-data-table");
    table.classList.add("pyc-clients-list__table");
    table.setAttribute("sortable", "");
    table.setAttribute("resizable", "");
    const self = this;
    table.columns = [
      {
        key: "display_name",
        label: "Device",
        width: "12rem",
        render: (res) => {
          const link = document.createElement("a");
          link.classList.add("pyc-clients-list__client-link");
          link.setAttribute("href", "/resource-pools/resources/" + encodeURIComponent(res.resource_id));
          link.textContent = res.display_name;
          return link;
        }
      },
      {
        key: "connection",
        label: "Connection",
        width: "7.5rem",
        render: (res) => {
          const chip = document.createElement("mj-chip");
          chip.classList.add("pyc-clients-list__badge");
          chip.setAttribute("data-tone", is_bluetooth_device(res) ? "ok" : "neutral");
          chip.textContent = connection_label(res.attributes);
          return chip;
        }
      },
      {
        key: "address",
        label: "MAC / Address",
        width: "11.5rem",
        render: (res) => {
          const attrs = res.attributes || {};
          return attrs.bluetooth_address || attrs.mac_address || attrs.ipv4 || attrs.hostname || "—";
        }
      },
      {
        key: "details",
        label: "Type / Vendor",
        width: "10rem",
        sortable: false,
        render: (res) => {
          const attrs = res.attributes || {};
          const parts = [attrs.bluetooth_type, attrs.vendor, attrs.model].filter(Boolean);
          if (attrs.rssi) parts.push(String(attrs.rssi) + " dBm");
          return parts.length > 0 ? parts.join(" · ") : "—";
        }
      },
      {
        key: "client",
        label: "Detected by Client",
        width: "10rem",
        render: (res) => {
          const attrs = res.attributes || {};
          if (attrs.discovered_by_client_id) {
            const link = document.createElement("a");
            link.classList.add("pyc-clients-list__client-link");
            link.setAttribute("href", "/clients/" + encodeURIComponent(attrs.discovered_by_client_id));
            link.textContent = attrs.discovered_by_pod_name || attrs.discovered_by_client_id.slice(0, 8);
            return link;
          }
          return attrs.discovered_by_pod_name || "—";
        }
      },
      {
        key: "state",
        label: "State",
        width: "7rem",
        render: (res) => {
          const badge = document.createElement("mj-chip");
          badge.classList.add("pyc-clients-list__badge");
          badge.setAttribute("data-tone", device_state_tone(res.state));
          badge.textContent = state_label(res.state);
          return badge;
        }
      },
      {
        key: "actions",
        label: "Actions",
        width: "7rem",
        sortable: false,
        render: (res) => {
          const btn = document.createElement("mj-button");
          btn.classList.add("pyc-clients-list__button", "pyc-clients-list__row-action");
          btn.setAttribute("type", "button");
          btn.textContent = "Retire";
          hide_unless_may(btn, "system:resources.write");
          if (String(res.state || "").toUpperCase() === "RETIRED") {
            btn.toggleAttribute("disabled", true);
          } else {
            btn.addEventListener("click", () => {
              void self._on_retire_device(res, btn);
            });
          }
          return btn;
        }
      }
    ];
    table.rows = filtered;
    region.replaceChildren(table);
  }

  async _on_retire_device(res, button) {
    const confirmed = await confirm_action(this, "Retire device '" + res.display_name + "'? It will be removed from active devices.", "Retire device");
    if (confirmed !== true) return;
    button.toggleAttribute("disabled", true);
    try {
      const response = await fetch(RESOURCES_API_PATH + "/" + encodeURIComponent(res.resource_id) + "/state", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ state: "retired", reason: "Retired from Fleet → Devices" })
      });
      if (response.ok === true) {
        this._show_toast("Device '" + res.display_name + "' retired.", "ok");
        await this._refresh();
      } else {
        const detail = await read_problem_detail(response);
        this._show_toast(message_with_detail("Could not retire device", detail, "Retire failed."), "error");
      }
    } catch (reason) {
      this._show_toast("Could not retire device: " + String(reason), "error");
    } finally {
      button.toggleAttribute("disabled", false);
    }
  }

  _show_toast(message, tone) {
    show_toast(this._toast_region, message, tone, { class_prefix: "pyc-clients-list" });
  }
}

export {
  PycDevicesList,
  connection_label,
  device_state_tone,
  is_bluetooth_device
};
