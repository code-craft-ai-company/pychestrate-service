import { hide_unless_may } from "../shared/permissions.js";
import { show_toast } from "../shared/toast.js";
import { state_label } from "../shared/run-labels.js";
import { confirm_action } from "../shared/confirm.js";
import { message_with_detail, read_problem_detail } from "../shared/problem-detail.js";
import { format_clock_instant, format_instant, parse_timestamp } from "../shared/datetime.js";
import {
  announce_session_expired,
  format_clock_time,
  load_projects
} from "./pods-list-view.js";
import { build_empty_state } from "../shared/empty-state.js";
import { mirror_to_query, page_from_query, query_choice, query_value } from "../shared/view-state.js";
const CLIENT_STATUSES = [
  "ACTIVE",
  "SUSPENDED",
  "REVOKED"
];
const LIVENESS_STATES = [
  "ALIVE",
  "DEGRADED",
  "LOST"
];
const DEFAULT_PER_PAGE = 25;
const CLIENTS_API_PATH = "/api/v1/clients";
const CLIENTS_POLL_INTERVAL_MS = 15e3;
const CAPABILITY_TAG_DISPLAY_LIMIT = 6;
function build_clients_query_url(state) {
  const params = new URLSearchParams();
  if (state.projectFilter.length > 0) {
    params.set("project_id", state.projectFilter);
  }
  if (state.statusFilter.length > 0) {
    params.set("status", state.statusFilter);
  }
  if (state.livenessFilter.length > 0) {
    params.set("liveness_state", state.livenessFilter);
  }
  const query = params.toString();
  if (query.length === 0) {
    const rtnval2 = CLIENTS_API_PATH;
    return rtnval2;
  }
  const rtnval = CLIENTS_API_PATH + "?" + query;
  return rtnval;
}
function build_client_detail_url(client_id) {
  const rtnval = CLIENTS_API_PATH + "/" + encodeURIComponent(client_id);
  return rtnval;
}
function build_client_revoke_url(client_id) {
  const rtnval = build_client_detail_url(client_id) + "/revoke";
  return rtnval;
}
function build_client_capabilities_url(client_id) {
  const rtnval = build_client_detail_url(client_id) + "/capabilities";
  return rtnval;
}
function short_id(client_id) {
  if (typeof client_id !== "string" || client_id.length === 0) {
    const rtnval2 = "";
    return rtnval2;
  }
  const dash_index = client_id.indexOf("-");
  if (dash_index <= 0) {
    const rtnval2 = client_id;
    return rtnval2;
  }
  const rtnval = client_id.slice(0, dash_index);
  return rtnval;
}
function format_timestamp(value) {
  if (value === null || value === void 0 || value.length === 0) {
    const rtnval2 = "—";
    return rtnval2;
  }
  const parsed = parse_timestamp(value);
  if (parsed === null) {
    const rtnval2 = value;
    return rtnval2;
  }
  const rtnval = format_instant(parsed);
  return rtnval;
}
function status_tone(status) {
  if (status === "ACTIVE") {
    const rtnval2 = "ok";
    return rtnval2;
  }
  if (status === "SUSPENDED") {
    const rtnval2 = "warn";
    return rtnval2;
  }
  if (status === "REVOKED") {
    const rtnval2 = "error";
    return rtnval2;
  }
  const rtnval = "neutral";
  return rtnval;
}
function liveness_tone(liveness) {
  if (liveness === "ALIVE") {
    const rtnval2 = "ok";
    return rtnval2;
  }
  if (liveness === "DEGRADED") {
    const rtnval2 = "warn";
    return rtnval2;
  }
  if (liveness === "LOST") {
    const rtnval2 = "error";
    return rtnval2;
  }
  const rtnval = "neutral";
  return rtnval;
}
// What the liveness chip says (RES-36). The heartbeat watchdog keeps
// liveness_state honest (ALIVE / DEGRADED after 90 s of silence / LOST
// after 5 min), and two cases read better than the raw state: a client
// that never heartbeated, and a revoked client, which is not expected
// to heartbeat at all.
// What each liveness state is called on the page, in the filter and on the chip alike.
const LIVENESS_LABELS = { ALIVE: "Alive", DEGRADED: "Stale", LOST: "Lost" };
function client_liveness_display(client) {
  if (client === null || client === void 0) {
    const rtnval2 = { label: "\u2014", tone: "neutral" };
    return rtnval2;
  }
  if (client.status === "REVOKED") {
    const rtnval2 = { label: "\u2014", tone: "neutral" };
    return rtnval2;
  }
  const tone = liveness_tone(client.liveness_state);
  if (client.last_seen === null || client.last_seen === void 0 || client.last_seen === "") {
    const rtnval2 = { label: "Never seen", tone: tone === "ok" ? "neutral" : tone };
    return rtnval2;
  }
  const label = LIVENESS_LABELS[client.liveness_state] || String(client.liveness_state || "\u2014");
  const rtnval = { label, tone };
  return rtnval;
}
function capability_tags(attributes) {
  const rtnval = [];
  if (attributes === null || attributes === void 0) {
    return rtnval;
  }
  const keys = Object.keys(attributes);
  for (const key of keys) {
    const value = attributes[key];
    if (Array.isArray(value) === true) {
      for (const entry of value) {
        if (typeof entry === "string" && entry.length > 0) {
          rtnval.push(key + ":" + entry);
        }
      }
      continue;
    }
    if (typeof value === "string" && value.length > 0) {
      rtnval.push(key + ":" + value);
      continue;
    }
    if (typeof value === "number" || typeof value === "boolean") {
      rtnval.push(key + ":" + String(value));
      continue;
    }
    if (value !== null && typeof value === "object") {
      if (key === "os" && typeof value.family === "string" && value.family.length > 0) {
        rtnval.push("os:" + value.family);
      } else if (key === "concurrency" && typeof value.max_runs === "number") {
        rtnval.push("max_runs:" + String(value.max_runs));
      } else if (key === "host_info") {
        if (typeof value.hostname === "string" && value.hostname.length > 0) {
          rtnval.push("host:" + value.hostname);
        } else if (typeof value.ssh_host === "string" && value.ssh_host.length > 0) {
          rtnval.push("ssh:" + value.ssh_host);
        }
        if (Array.isArray(value.bluetooth_adapters) && value.bluetooth_adapters.length > 0) {
          rtnval.push("bluetooth:" + String(value.bluetooth_adapters.length));
        }
      }
    }
  }
  return rtnval;
}
/**
 * Flatten the capabilities a pod advertised (the rows of
 * ``GET /api/v1/clients/{id}/capabilities``) into the tags dispatch
 * matches a job type's required capabilities against -- the rule of
 * ``orchestration.rpa.candidates.capability_tags_for_client``: every
 * capability ``kind``, plus for the ``rpa`` kind one
 * ``rpa:<job type>`` tag per advertised job type and the pod's
 * free-form ``tags``.
 */
function advertised_capability_tags(capabilities) {
  const rtnval = [];
  if (Array.isArray(capabilities) === false) {
    return rtnval;
  }
  const add_tag = (tag) => {
    if (tag.length > 0 && rtnval.includes(tag) === false) {
      rtnval.push(tag);
    }
  };
  for (const capability of capabilities) {
    if (capability === null || typeof capability !== "object") {
      continue;
    }
    const kind = capability.kind;
    if (typeof kind !== "string" || kind.length === 0) {
      continue;
    }
    add_tag(kind);
    const value = capability.value;
    if (kind !== "rpa" || value === null || typeof value !== "object") {
      continue;
    }
    const job_types = Array.isArray(value.job_types) === true ? value.job_types : [];
    for (const job_type of job_types) {
      const name = String(job_type);
      if (name.length > 0) {
        add_tag("rpa:" + name);
      }
    }
    const tags = Array.isArray(value.tags) === true ? value.tags : [];
    for (const tag of tags) {
      add_tag(String(tag));
    }
  }
  return rtnval;
}
/**
 * Latest ``updated_at`` among advertised capability rows, or ``""``
 * when none carries one.
 */
function latest_capability_update(capabilities) {
  let rtnval = "";
  if (Array.isArray(capabilities) === false) {
    return rtnval;
  }
  for (const capability of capabilities) {
    if (capability === null || typeof capability !== "object") {
      continue;
    }
    const updated_at = capability.updated_at;
    if (typeof updated_at === "string" && updated_at > rtnval) {
      rtnval = updated_at;
    }
  }
  return rtnval;
}
function has_next_page(state) {
  const consumed = state.page * state.perPage;
  const rtnval = consumed < state.total;
  return rtnval;
}
function has_previous_page(state) {
  const rtnval = state.page > 1;
  return rtnval;
}
function clients_load_message_for_status(status) {
  if (status === 401) {
    const rtnval2 = "Your session has expired — sign in again to continue.";
    return rtnval2;
  }
  if (status === 403) {
    const rtnval2 = "You don't have access to clients.";
    return rtnval2;
  }
  if (status === 0) {
    const rtnval2 = "Couldn't reach the service — check your connection and retry.";
    return rtnval2;
  }
  const rtnval = "Failed to load clients (HTTP " + String(status) + "). Try refreshing.";
  return rtnval;
}
function revoke_message_for_status(status) {
  if (status === 200) {
    const rtnval2 = "Client revoked.";
    return rtnval2;
  }
  if (status === 400) {
    const rtnval2 = "The revoke request was rejected (HTTP 400).";
    return rtnval2;
  }
  if (status === 401) {
    const rtnval2 = "Your session has expired — sign in again to continue.";
    return rtnval2;
  }
  if (status === 403) {
    const rtnval2 = "You do not have permission to revoke clients.";
    return rtnval2;
  }
  if (status === 404) {
    const rtnval2 = "No client with this id — it may already be gone.";
    return rtnval2;
  }
  if (status === 0) {
    const rtnval2 = "Couldn't reach the service — check your connection and retry.";
    return rtnval2;
  }
  const rtnval = "Failed to revoke client (HTTP " + String(status) + ").";
  return rtnval;
}
/**
 * POST an admin revoke for one client. The revoke route requires
 * a documented reason; operator-initiated revokes from the fleet
 * UI carry ``ADMIN_REQUEST``.
 *
 * @param client_id The client to revoke.
 *
 * @returns ``{ok, status, message}`` -- ``status`` is 0 on a
 *          network error.
 */
async function perform_client_revoke(client_id) {
  let status = 0;
  let detail = "";
  try {
    const response = await fetch(build_client_revoke_url(client_id), {
      method: "POST",
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        reason: "ADMIN_REQUEST",
        note: "Revoked from the fleet UI"
      })
    });
    status = response.status;
    detail = await read_problem_detail(response);
  } catch (reason) {
    console.warn(
      "pychestrate.ui.clients.revoke_failed",
      { reason: String(reason) }
    );
  }
  if (status === 401) {
    announce_session_expired();
  }
  const ok = status === 200;
  const rtnval = {
    ok,
    status,
    message: message_with_detail("Client not revoked", detail, revoke_message_for_status(status))
  };
  return rtnval;
}
async function perform_client_probe_ssh(payload) {
  let status = 0;
  let body = null;
  let detail = "";
  try {
    const response = await fetch(CLIENTS_API_PATH + "/probe-ssh", {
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
  if (status === 401) {
    announce_session_expired();
  }
  const ok = status === 200 && body !== null;
  return {
    ok,
    status,
    body,
    message: ok ? "Host information detected." : message_with_detail("SSH detection failed", detail, "Could not detect host via SSH (HTTP " + String(status) + ").")
  };
}
async function perform_client_create(payload) {
  let status = 0;
  let body = null;
  let detail = "";
  try {
    const response = await fetch(CLIENTS_API_PATH, {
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
  if (status === 401) {
    announce_session_expired();
  }
  const ok = status === 201 && body !== null;
  return {
    ok,
    status,
    body,
    message: ok ? "Client added." : message_with_detail("Client not added", detail, "Failed to add client (HTTP " + String(status) + ").")
  };
}
class PycClientsList extends HTMLElement {
  _pager;
  _state;
  _clients;
  _projects;
  _projectsAvailable;
  _projectsNoticeKind;
  _root;
  _table_region;
  _projects_notice_region;
  _stamp_region;
  _toast_region;
  _add_panel;
  _add_fields;
  _add_detected_extra;
  _poll_timer;
  _on_visibility_change;
  constructor() {
    super();
    this._state = {
      projectFilter: query_value("project_id"),
      statusFilter: query_choice("status", CLIENT_STATUSES),
      livenessFilter: query_choice("liveness", LIVENESS_STATES),
      page: page_from_query(),
      perPage: DEFAULT_PER_PAGE,
      total: 0,
      loading: false,
      errored: false,
      errorStatus: 0
    };
    this._clients = [];
    this._projects = [];
    this._projectsAvailable = false;
    this._projectsNoticeKind = "";
    this._root = null;
    this._table_region = null;
    this._projects_notice_region = null;
    this._stamp_region = null;
    this._toast_region = null;
    this._add_panel = null;
    this._add_fields = null;
    this._add_detected_extra = {};
    this._pager = null;
    this._poll_timer = null;
    this._on_visibility_change = () => {
      this._handle_visibility_change();
    };
  }
  /**
   * Diagnostic accessor used by unit tests to inspect the
   * filter + pagination state without scraping the DOM.
   */
  get listState() {
    const rtnval = {
      projectFilter: this._state.projectFilter,
      statusFilter: this._state.statusFilter,
      livenessFilter: this._state.livenessFilter,
      page: this._state.page,
      perPage: this._state.perPage,
      total: this._state.total,
      loading: this._state.loading,
      errored: this._state.errored,
      errorStatus: this._state.errorStatus,
      polling: this._poll_timer !== null
    };
    return rtnval;
  }
  /**
   * Lifecycle hook -- render the static chrome, load the projects
   * picker (which kicks off the first clients fetch), and start
   * the liveness poll loop.
   */
  connectedCallback() {
    this._render_chrome();
    void this._load_projects();
    this._start_poll();
    if (typeof document !== "undefined") {
      document.addEventListener(
        "visibilitychange",
        this._on_visibility_change
      );
    }
    return;
  }
  /**
   * Lifecycle hook -- stop the poll timer and drop the visibility
   * listener so a navigation away never leaks either.
   */
  disconnectedCallback() {
    this._stop_poll();
    if (typeof document !== "undefined") {
      document.removeEventListener(
        "visibilitychange",
        this._on_visibility_change
      );
    }
    return;
  }
  _start_poll() {
    if (this._poll_timer !== null) {
      return;
    }
    this._schedule_poll();
    return;
  }
  _schedule_poll() {
    const timer = setTimeout(() => {
      this._poll_timer = null;
      void this._poll_once();
    }, CLIENTS_POLL_INTERVAL_MS);
    const handle = timer;
    if (typeof handle.unref === "function") {
      handle.unref();
    }
    this._poll_timer = timer;
    return;
  }
  /**
   * Run one poll cycle. Exposed so unit tests can drive a cycle
   * without waiting on a real timer.
   */
  async pollOnce() {
    await this._poll_once();
    return;
  }
  async _poll_once() {
    if (typeof document !== "undefined" && document.hidden === true) {
      // The visibility handler restarts the loop when the tab
      // becomes visible again.
      return;
    }
    await this._refresh();
    this._schedule_poll();
    return;
  }
  _stop_poll() {
    if (this._poll_timer !== null) {
      clearTimeout(this._poll_timer);
      this._poll_timer = null;
    }
    return;
  }
  _handle_visibility_change() {
    if (typeof document === "undefined") {
      return;
    }
    if (document.hidden === true) {
      this._stop_poll();
      return;
    }
    if (this._poll_timer === null) {
      void this._refresh();
      this._schedule_poll();
    }
    return;
  }
  _render_chrome() {
    const root = document.createElement("section");
    root.classList.add("pyc-clients-list");
    const heading = document.createElement("h1");
    heading.classList.add("pyc-clients-list__heading");
    heading.textContent = "Clients";
    root.appendChild(heading);
    const subtitle = document.createElement("p");
    subtitle.classList.add("pyc-clients-list__subtitle");
    subtitle.textContent = "Enrolled client runtimes. Each client backs the pod it registers under.";
    root.appendChild(subtitle);
    const filters = document.createElement("div");
    filters.classList.add("pyc-clients-list__filters");
    const project_label = document.createElement("label");
    project_label.classList.add("pyc-clients-list__filter");
    project_label.textContent = "Project";
    const project_select = document.createElement("mj-select");
    project_select.classList.add("pyc-clients-list__select");
    project_select.setAttribute("data-role", "project-select");
    project_select.hidden = true;
    project_select.addEventListener("change", () => {
      this._state.projectFilter = project_select.value;
      this._state.page = 1;
      void this._refresh();
    });
    project_label.appendChild(project_select);
    const project_input = document.createElement("mj-text-field");
    project_input.classList.add("pyc-clients-list__input");
    project_input.setAttribute("type", "text");
    project_input.setAttribute("placeholder", "project id");
    project_input.setAttribute("data-role", "project-filter");
    project_input.hidden = true;
    project_input.addEventListener("change", () => {
      this._state.projectFilter = project_input.value.trim();
      this._state.page = 1;
      void this._refresh();
    });
    project_label.appendChild(project_input);
    filters.appendChild(project_label);
    const status_label = document.createElement("label");
    status_label.classList.add("pyc-clients-list__filter");
    status_label.textContent = "Status";
    const status_select = document.createElement("mj-select");
    status_select.classList.add("pyc-clients-list__select");
    status_select.setAttribute("data-role", "status-filter");
    const any_status = document.createElement("mj-option");
    any_status.setAttribute("value", "");
    any_status.textContent = "All statuses";
    status_select.appendChild(any_status);
    for (const status of CLIENT_STATUSES) {
      const option = document.createElement("mj-option");
      option.setAttribute("value", status);
      option.textContent = state_label(status);
      status_select.appendChild(option);
    }
    status_select.value = this._state.statusFilter;
    status_select.addEventListener("change", () => {
      this._state.statusFilter = status_select.value;
      this._state.page = 1;
      void this._refresh();
    });
    status_label.appendChild(status_select);
    filters.appendChild(status_label);
    const liveness_label = document.createElement("label");
    liveness_label.classList.add("pyc-clients-list__filter");
    liveness_label.textContent = "Liveness";
    const liveness_select = document.createElement("mj-select");
    liveness_select.classList.add("pyc-clients-list__select");
    liveness_select.setAttribute("data-role", "liveness-filter");
    const any_liveness = document.createElement("mj-option");
    any_liveness.setAttribute("value", "");
    any_liveness.textContent = "All liveness";
    liveness_select.appendChild(any_liveness);
    for (const liveness of LIVENESS_STATES) {
      const option = document.createElement("mj-option");
      option.setAttribute("value", liveness);
      option.textContent = LIVENESS_LABELS[liveness] || state_label(liveness);
      liveness_select.appendChild(option);
    }
    liveness_select.value = this._state.livenessFilter;
    liveness_select.addEventListener("change", () => {
      this._state.livenessFilter = liveness_select.value;
      this._state.page = 1;
      void this._refresh();
    });
    liveness_label.appendChild(liveness_select);
    filters.appendChild(liveness_label);
    const refresh_button = document.createElement("mj-button");
    refresh_button.classList.add("pyc-clients-list__button");
    refresh_button.setAttribute("type", "button");
    refresh_button.setAttribute("data-role", "refresh");
    refresh_button.textContent = "Refresh";
    refresh_button.addEventListener("click", () => {
      void this._refresh();
    });
    filters.appendChild(refresh_button);
    const add_button = document.createElement("mj-button");
    add_button.classList.add("pyc-clients-list__button", "pyc-clients-list__add-btn");
    add_button.setAttribute("type", "button");
    add_button.setAttribute("variant", "primary");
    add_button.setAttribute("data-role", "add-client-toggle");
    add_button.textContent = "+ Add Client";
    hide_unless_may(add_button, "system:clients.write");
    add_button.addEventListener("click", () => {
      this._toggle_add_panel();
    });
    filters.appendChild(add_button);
    const stamp = document.createElement("span");
    stamp.classList.add("pyc-clients-list__stamp");
    stamp.setAttribute("data-role", "last-updated");
    filters.appendChild(stamp);
    this._stamp_region = stamp;
    root.appendChild(filters);
    const add_panel = this._build_add_panel();
    root.appendChild(add_panel);
    this._add_panel = add_panel;
    const projects_notice = document.createElement("p");
    projects_notice.classList.add("pyc-clients-list__projects-notice");
    projects_notice.setAttribute("data-role", "projects-notice");
    projects_notice.hidden = true;
    root.appendChild(projects_notice);
    this._projects_notice_region = projects_notice;
    const toast_region = document.createElement("div");
    toast_region.classList.add("pyc-clients-list__toast-region");
    toast_region.setAttribute("data-role", "toast-region");
    root.appendChild(toast_region);
    this._toast_region = toast_region;
    const table_region = document.createElement("div");
    table_region.classList.add("pyc-clients-list__table-region");
    table_region.setAttribute("data-role", "table-region");
    root.appendChild(table_region);
    this._table_region = table_region;
    const pager = document.createElement("mj-pagination");
    pager.classList.add("pyc-clients-list__pager");
    pager.setAttribute("data-role", "pager");
    pager.setAttribute("page", String(this._state.page));
    pager.setAttribute("page-size", String(this._state.perPage));
    pager.setAttribute("total-items", String(this._state.total));
    pager.addEventListener("mj-pagination-change", (event) => {
      // The clients collection is fetched whole and paginated
      // client-side, so a page change only re-slices -- it must
      // not trigger a refetch (which used to reset to page 1).
      this._state.page = event.detail.page;
      mirror_to_query({ page: this._state.page > 1 ? String(this._state.page) : "" });
      this._render_table_region();
    });
    this._pager = pager;
    root.appendChild(pager);
    this._root = root;
    this.replaceChildren(root);
    return;
  }
  /**
   * Fetch the projects collection and populate the picker.
   * Exposed so unit tests can await the bootstrap fetch cycle.
   */
  async loadProjects() {
    await this._load_projects();
    return;
  }
  async _load_projects() {
    const outcome = await load_projects();
    if (outcome.ok === true && outcome.projects.length > 0) {
      this._projects = outcome.projects;
      this._projectsAvailable = true;
      this._projectsNoticeKind = "";
    } else {
      this._projects = [];
      this._projectsAvailable = false;
      if (outcome.ok === true) {
        this._projectsNoticeKind = "empty";
      } else if (outcome.status === 403) {
        this._projectsNoticeKind = "forbidden";
      } else {
        this._projectsNoticeKind = "error";
      }
    }
    this._render_project_control();
    this._populate_add_project_options();
    this._render_projects_notice();
    await this._refresh();
    return;
  }
  _toggle_add_panel(forceOpen) {
    if (this._add_panel === null) {
      return;
    }
    const show = typeof forceOpen === "boolean" ? forceOpen : this._add_panel.hidden;
    this._add_panel.hidden = show === false;
    if (show === true) {
      this._populate_add_project_options();
    }
    return;
  }
  _populate_add_project_options() {
    if (this._add_fields === null) {
      return;
    }
    const sel = this._add_fields.projectSelect;
    const prev = sel.value || this._state.projectFilter;
    sel.replaceChildren();
    if (this._projects.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "— No projects loaded —";
      sel.appendChild(opt);
      return;
    }
    for (const project of this._projects) {
      const opt = document.createElement("option");
      opt.value = project.project_id;
      opt.textContent = project.display_name;
      sel.appendChild(opt);
    }
    if (prev && this._projects.some((p) => p.project_id === prev)) {
      sel.value = prev;
    } else if (this._projects.length > 0) {
      sel.value = this._projects[0].project_id;
    }
    return;
  }
  _make_form_field(labelText, control) {
    const wrap = document.createElement("label");
    wrap.classList.add("pyc-fleet-form__field");
    const caption = document.createElement("span");
    caption.classList.add("pyc-fleet-form__label");
    caption.textContent = labelText;
    wrap.appendChild(caption);
    wrap.appendChild(control);
    return wrap;
  }
  _build_add_panel() {
    const panel = document.createElement("section");
    panel.classList.add("pyc-fleet-panel");
    panel.setAttribute("data-role", "add-client-panel");
    panel.hidden = true;

    const head = document.createElement("div");
    head.classList.add("pyc-fleet-panel__head");
    const titleWrap = document.createElement("div");
    const title = document.createElement("h2");
    title.classList.add("pyc-fleet-panel__title");
    title.textContent = "Add Client";
    const desc = document.createElement("p");
    desc.classList.add("pyc-fleet-panel__subtitle");
    desc.textContent = "Auto-detect host OS, CPU, memory, IPs, and Bluetooth adapters via SSH (or locally), or enter client details manually.";
    titleWrap.append(title, desc);
    const closeBtn = document.createElement("mj-button");
    closeBtn.setAttribute("type", "button");
    closeBtn.setAttribute("variant", "tertiary");
    closeBtn.textContent = "Close";
    closeBtn.addEventListener("click", () => this._toggle_add_panel(false));
    head.append(titleWrap, closeBtn);
    panel.appendChild(head);

    // --- Section 1: SSH / Local Auto-Detect ---
    const probeBox = document.createElement("div");
    probeBox.classList.add("pyc-fleet-panel__subbox");
    const probeHead = document.createElement("h3");
    probeHead.classList.add("pyc-fleet-panel__subhead");
    probeHead.textContent = "Auto-Detect Host Info via SSH";
    probeBox.appendChild(probeHead);

    const probeGrid = document.createElement("div");
    probeGrid.classList.add("pyc-fleet-form__grid");

    const modeSelect = document.createElement("select");
    modeSelect.classList.add("pyc-fleet-form__control");
    modeSelect.setAttribute("data-role", "ssh-mode");
    for (const [val, text] of [
      ["ssh_key", "SSH (Key / Agent)"],
      ["ssh_password", "SSH (Password)"],
      ["local", "Local Host (this server)"]
    ]) {
      const opt = document.createElement("option");
      opt.value = val;
      opt.textContent = text;
      modeSelect.appendChild(opt);
    }

    const sshHostInput = document.createElement("input");
    sshHostInput.type = "text";
    sshHostInput.classList.add("pyc-fleet-form__control");
    sshHostInput.placeholder = "e.g. 192.168.1.50 or worker-01.local";
    sshHostInput.setAttribute("data-role", "ssh-host");

    const sshPortInput = document.createElement("input");
    sshPortInput.type = "number";
    sshPortInput.classList.add("pyc-fleet-form__control");
    sshPortInput.value = "22";
    sshPortInput.min = "1";
    sshPortInput.max = "65535";
    sshPortInput.setAttribute("data-role", "ssh-port");

    const sshUserInput = document.createElement("input");
    sshUserInput.type = "text";
    sshUserInput.classList.add("pyc-fleet-form__control");
    sshUserInput.placeholder = "e.g. ubuntu or myron";
    sshUserInput.setAttribute("data-role", "ssh-user");

    const sshKeyInput = document.createElement("input");
    sshKeyInput.type = "text";
    sshKeyInput.classList.add("pyc-fleet-form__control");
    sshKeyInput.placeholder = "Optional, e.g. ~/.ssh/id_ed25519";
    sshKeyInput.setAttribute("data-role", "ssh-key-path");

    const sshPasswordInput = document.createElement("input");
    sshPasswordInput.type = "password";
    sshPasswordInput.classList.add("pyc-fleet-form__control");
    sshPasswordInput.placeholder = "Used only for detection, never saved";
    sshPasswordInput.autocomplete = "off";
    sshPasswordInput.setAttribute("data-role", "ssh-password");

    const sshHostField = this._make_form_field("Target Host / IP", sshHostInput);
    const sshPortField = this._make_form_field("SSH Port", sshPortInput);
    const sshUserField = this._make_form_field("SSH Username", sshUserInput);
    const sshKeyField = this._make_form_field("SSH Key Path (optional)", sshKeyInput);
    const sshPasswordField = this._make_form_field("SSH Password (not saved)", sshPasswordInput);
    sshPasswordField.hidden = true;

    const syncModeFields = () => {
      const m = modeSelect.value;
      const isLocal = m === "local";
      sshHostField.hidden = isLocal;
      sshPortField.hidden = isLocal;
      sshUserField.hidden = isLocal;
      sshKeyField.hidden = m !== "ssh_key";
      sshPasswordField.hidden = m !== "ssh_password";
    };
    modeSelect.addEventListener("change", syncModeFields);

    probeGrid.append(
      this._make_form_field("Connection Mode", modeSelect),
      sshHostField,
      sshPortField,
      sshUserField,
      sshKeyField,
      sshPasswordField
    );
    probeBox.appendChild(probeGrid);

    const probeActions = document.createElement("div");
    probeActions.classList.add("pyc-fleet-form__actions");
    const detectBtn = document.createElement("mj-button");
    detectBtn.setAttribute("type", "button");
    detectBtn.setAttribute("variant", "secondary");
    detectBtn.setAttribute("data-role", "ssh-probe-action");
    detectBtn.textContent = "Detect Host Info via SSH";
    const probeStatus = document.createElement("span");
    probeStatus.classList.add("pyc-fleet-form__hint");
    probeStatus.setAttribute("data-role", "ssh-probe-status");
    probeActions.append(detectBtn, probeStatus);
    probeBox.appendChild(probeActions);

    const detectedSummary = document.createElement("div");
    detectedSummary.classList.add("pyc-fleet-panel__detected");
    detectedSummary.setAttribute("data-role", "ssh-detected-summary");
    detectedSummary.hidden = true;
    probeBox.appendChild(detectedSummary);

    panel.appendChild(probeBox);

    // --- Section 2: Manual / Review Form ---
    const form = document.createElement("form");
    form.classList.add("pyc-fleet-form");
    form.setAttribute("data-role", "create-client-form");

    const manualHead = document.createElement("h3");
    manualHead.classList.add("pyc-fleet-panel__subhead");
    manualHead.textContent = "Client Information";
    form.appendChild(manualHead);

    const detailsGrid = document.createElement("div");
    detailsGrid.classList.add("pyc-fleet-form__grid");

    const projectSelect = document.createElement("select");
    projectSelect.classList.add("pyc-fleet-form__control");
    projectSelect.required = true;
    projectSelect.setAttribute("data-role", "add-project");

    const podNameInput = document.createElement("input");
    podNameInput.type = "text";
    podNameInput.classList.add("pyc-fleet-form__control");
    podNameInput.required = true;
    podNameInput.placeholder = "e.g. lab-ubuntu-01";
    podNameInput.setAttribute("data-role", "add-pod-name");

    const transportSelect = document.createElement("select");
    transportSelect.classList.add("pyc-fleet-form__control");
    transportSelect.setAttribute("data-role", "add-transport");
    for (const t of ["ssh", "local", "manual", "http", "ws"]) {
      const opt = document.createElement("option");
      opt.value = t;
      opt.textContent = t;
      transportSelect.appendChild(opt);
    }

    const osFamilySelect = document.createElement("select");
    osFamilySelect.classList.add("pyc-fleet-form__control");
    osFamilySelect.setAttribute("data-role", "add-os-family");
    for (const [v, l] of [["", "—"], ["linux", "Linux"], ["macos", "macOS"], ["windows", "Windows"], ["other", "Other"]]) {
      const opt = document.createElement("option");
      opt.value = v;
      opt.textContent = l;
      osFamilySelect.appendChild(opt);
    }

    const osVersionInput = document.createElement("input");
    osVersionInput.type = "text";
    osVersionInput.classList.add("pyc-fleet-form__control");
    osVersionInput.placeholder = "e.g. Ubuntu 24.04 LTS";
    osVersionInput.setAttribute("data-role", "add-os-version");

    const cpuArchSelect = document.createElement("select");
    cpuArchSelect.classList.add("pyc-fleet-form__control");
    cpuArchSelect.setAttribute("data-role", "add-cpu-arch");
    for (const [v, l] of [["", "—"], ["x86_64", "x86_64"], ["arm64", "arm64"], ["riscv64", "riscv64"], ["other", "other"]]) {
      const opt = document.createElement("option");
      opt.value = v;
      opt.textContent = l;
      cpuArchSelect.appendChild(opt);
    }

    const maxRunsInput = document.createElement("input");
    maxRunsInput.type = "number";
    maxRunsInput.classList.add("pyc-fleet-form__control");
    maxRunsInput.value = "4";
    maxRunsInput.min = "0";
    maxRunsInput.max = "65535";
    maxRunsInput.setAttribute("data-role", "add-max-runs");

    const hostnameInput = document.createElement("input");
    hostnameInput.type = "text";
    hostnameInput.classList.add("pyc-fleet-form__control");
    hostnameInput.placeholder = "e.g. lab-ubuntu-01.local";
    hostnameInput.setAttribute("data-role", "add-hostname");

    const ipsInput = document.createElement("input");
    ipsInput.type = "text";
    ipsInput.classList.add("pyc-fleet-form__control");
    ipsInput.placeholder = "Comma-separated IPs";
    ipsInput.setAttribute("data-role", "add-ips");

    const btAdaptersInput = document.createElement("input");
    btAdaptersInput.type = "text";
    btAdaptersInput.classList.add("pyc-fleet-form__control");
    btAdaptersInput.placeholder = "e.g. hci0 (AA:BB:CC:DD:EE:FF)";
    btAdaptersInput.setAttribute("data-role", "add-bt-adapters");

    const notesInput = document.createElement("input");
    notesInput.type = "text";
    notesInput.classList.add("pyc-fleet-form__control");
    notesInput.placeholder = "Optional location or rack notes";
    notesInput.setAttribute("data-role", "add-notes");

    detailsGrid.append(
      this._make_form_field("Project *", projectSelect),
      this._make_form_field("Client / Pod Name *", podNameInput),
      this._make_form_field("Transport", transportSelect),
      this._make_form_field("OS Family", osFamilySelect),
      this._make_form_field("OS Version", osVersionInput),
      this._make_form_field("CPU Architecture", cpuArchSelect),
      this._make_form_field("Max Concurrent Runs", maxRunsInput),
      this._make_form_field("Hostname", hostnameInput),
      this._make_form_field("IP Addresses", ipsInput),
      this._make_form_field("Bluetooth Adapters", btAdaptersInput),
      this._make_form_field("Notes", notesInput)
    );
    form.appendChild(detailsGrid);

    const formActions = document.createElement("div");
    formActions.classList.add("pyc-fleet-form__actions");
    const submitBtn = document.createElement("mj-button");
    submitBtn.setAttribute("type", "submit");
    submitBtn.setAttribute("variant", "primary");
    submitBtn.setAttribute("data-role", "create-client-submit");
    submitBtn.textContent = "Save Client";
    const cancelBtn = document.createElement("mj-button");
    cancelBtn.setAttribute("type", "button");
    cancelBtn.setAttribute("variant", "secondary");
    cancelBtn.textContent = "Cancel";
    cancelBtn.addEventListener("click", () => this._toggle_add_panel(false));
    const formError = document.createElement("span");
    formError.classList.add("pyc-fleet-form__error");
    formError.setAttribute("data-role", "create-client-error");
    formActions.append(submitBtn, cancelBtn, formError);
    form.appendChild(formActions);
    panel.appendChild(form);

    this._add_fields = {
      modeSelect,
      sshHostInput,
      sshPortInput,
      sshUserInput,
      sshKeyInput,
      sshPasswordInput,
      detectBtn,
      probeStatus,
      detectedSummary,
      projectSelect,
      podNameInput,
      transportSelect,
      osFamilySelect,
      osVersionInput,
      cpuArchSelect,
      maxRunsInput,
      hostnameInput,
      ipsInput,
      btAdaptersInput,
      notesInput,
      submitBtn,
      formError
    };

    detectBtn.addEventListener("click", () => {
      void this._on_probe_ssh();
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      void this._on_create_client();
    });

    return panel;
  }
  async _on_probe_ssh() {
    const f = this._add_fields;
    if (f === null) {
      return;
    }
    const modeVal = f.modeSelect.value;
    const apiMode = modeVal === "local" ? "local" : "ssh";
    if (apiMode === "ssh" && (f.sshHostInput.value.trim().length === 0 || f.sshUserInput.value.trim().length === 0)) {
      f.probeStatus.textContent = "Enter target host and SSH username first.";
      f.probeStatus.dataset.tone = "error";
      return;
    }
    f.detectBtn.toggleAttribute("disabled", true);
    f.probeStatus.textContent = apiMode === "local" ? "Probing local host…" : "Connecting via SSH and detecting host info…";
    f.probeStatus.dataset.tone = "";
    f.detectedSummary.hidden = true;

    const outcome = await perform_client_probe_ssh({
      mode: apiMode,
      host: f.sshHostInput.value.trim(),
      port: Number(f.sshPortInput.value || 22),
      username: f.sshUserInput.value.trim(),
      password: modeVal === "ssh_password" ? f.sshPasswordInput.value : null,
      key_path: modeVal === "ssh_key" ? f.sshKeyInput.value.trim() : null
    });
    f.detectBtn.toggleAttribute("disabled", false);
    if (outcome.ok === false || outcome.body === null) {
      f.probeStatus.textContent = outcome.message;
      f.probeStatus.dataset.tone = "error";
      return;
    }
    const d = outcome.body;
    this._add_detected_extra = {
      kernel: d.kernel || "",
      cpu_model: d.cpu_model || "",
      cpu_cores: typeof d.cpu_cores === "number" ? d.cpu_cores : 0,
      memory_mb: typeof d.memory_mb === "number" ? d.memory_mb : 0,
      disk_gb: typeof d.disk_gb === "number" ? d.disk_gb : 0,
      mac_addresses: Array.isArray(d.mac_addresses) ? d.mac_addresses : [],
      probe_mode: d.probe_mode || apiMode
    };
    if (d.suggested_pod_name && f.podNameInput.value.trim().length === 0) {
      f.podNameInput.value = d.suggested_pod_name;
    } else if (d.suggested_pod_name) {
      f.podNameInput.value = d.suggested_pod_name;
    }
    f.transportSelect.value = apiMode === "local" ? "local" : "ssh";
    if (d.os && d.os.family) {
      f.osFamilySelect.value = d.os.family;
    }
    if (d.os && d.os.version) {
      f.osVersionInput.value = d.os.version;
    }
    if (d.cpu_arch) {
      f.cpuArchSelect.value = d.cpu_arch;
    }
    if (d.concurrency && typeof d.concurrency.max_runs === "number") {
      f.maxRunsInput.value = String(d.concurrency.max_runs);
    }
    f.hostnameInput.value = d.hostname || "";
    f.ipsInput.value = Array.isArray(d.ip_addresses) ? d.ip_addresses.join(", ") : "";
    f.btAdaptersInput.value = Array.isArray(d.bluetooth_adapters) ? d.bluetooth_adapters.join("; ") : "";

    f.probeStatus.textContent = "Detected host information — review below and click Save Client.";
    f.probeStatus.dataset.tone = "ok";

    const memGb = d.memory_mb ? (d.memory_mb / 1024).toFixed(1) + " GB RAM" : "";
    const cpuSummary = [d.cpu_cores ? String(d.cpu_cores) + " cores" : "", d.cpu_model || ""].filter(Boolean).join(" · ");
    const diskSummary = d.disk_gb ? String(d.disk_gb) + " GB disk" : "";
    const btSummary = Array.isArray(d.bluetooth_adapters) && d.bluetooth_adapters.length > 0
      ? "Bluetooth: " + d.bluetooth_adapters.join(", ")
      : "No Bluetooth adapters detected";
    const summaryParts = [
      d.os_pretty || "",
      d.kernel ? "Kernel " + d.kernel : "",
      cpuSummary,
      memGb,
      diskSummary,
      btSummary
    ].filter(Boolean);
    f.detectedSummary.textContent = summaryParts.join("  •  ");
    f.detectedSummary.hidden = false;
    return;
  }
  async _on_create_client() {
    const f = this._add_fields;
    if (f === null) {
      return;
    }
    const project_id = f.projectSelect.value.trim();
    const pod_name = f.podNameInput.value.trim();
    f.formError.textContent = "";
    if (project_id.length === 0) {
      f.formError.textContent = "Select a project.";
      return;
    }
    if (pod_name.length === 0) {
      f.formError.textContent = "Client / Pod Name is required.";
      return;
    }
    const modeVal = f.modeSelect.value;
    const probe_mode = this._add_detected_extra.probe_mode || (modeVal === "local" ? "local" : (f.sshHostInput.value.trim() ? "ssh" : "manual"));
    const ips = f.ipsInput.value.split(",").map((s) => s.trim()).filter(Boolean);
    const bt_adapters = f.btAdaptersInput.value.split(/[;,]/).map((s) => s.trim()).filter(Boolean);
    const host_info = {
      hostname: f.hostnameInput.value.trim(),
      ssh_host: probe_mode === "local" ? (f.hostnameInput.value.trim() || "localhost") : f.sshHostInput.value.trim(),
      ssh_port: Number(f.sshPortInput.value || 22),
      ssh_user: probe_mode === "local" ? "" : f.sshUserInput.value.trim(),
      ssh_key_path: modeVal === "ssh_key" ? f.sshKeyInput.value.trim() : "",
      probe_mode,
      os_pretty: f.osVersionInput.value.trim(),
      kernel: this._add_detected_extra.kernel || "",
      cpu_model: this._add_detected_extra.cpu_model || "",
      cpu_cores: this._add_detected_extra.cpu_cores || 0,
      memory_mb: this._add_detected_extra.memory_mb || 0,
      disk_gb: this._add_detected_extra.disk_gb || 0,
      ip_addresses: ips,
      mac_addresses: this._add_detected_extra.mac_addresses || [],
      bluetooth_adapters: bt_adapters,
      notes: f.notesInput.value.trim()
    };

    const payload = {
      project_id,
      pod_name,
      transport_name: f.transportSelect.value || "manual",
      host_info
    };
    if (f.osFamilySelect.value && f.osVersionInput.value.trim()) {
      payload.os = { family: f.osFamilySelect.value, version: f.osVersionInput.value.trim() };
    }
    if (f.cpuArchSelect.value) {
      payload.cpu_arch = f.cpuArchSelect.value;
    }
    if (f.maxRunsInput.value !== "") {
      payload.concurrency = { max_runs: Math.max(0, Number(f.maxRunsInput.value) || 0), current_runs: 0 };
    }

    f.submitBtn.toggleAttribute("disabled", true);
    const outcome = await perform_client_create(payload);
    f.submitBtn.toggleAttribute("disabled", false);
    if (outcome.ok === false) {
      f.formError.textContent = outcome.message;
      return;
    }
    this._add_detected_extra = {};
    f.podNameInput.value = "";
    f.sshPasswordInput.value = "";
    f.notesInput.value = "";
    f.detectedSummary.hidden = true;
    f.probeStatus.textContent = "";
    this._toggle_add_panel(false);
    this._show_toast("Client '" + pod_name + "' added.", "ok");
    await this._refresh();
    return;
  }
  _render_projects_notice() {
    if (this._projects_notice_region === null) {
      return;
    }
    const region = this._projects_notice_region;
    if (this._projectsNoticeKind === "") {
      region.hidden = true;
      region.replaceChildren();
      return;
    }
    region.hidden = false;
    if (this._projectsNoticeKind === "empty") {
      region.classList.remove("pyc-clients-list__projects-notice--error");
      region.textContent = "No projects exist yet — showing clients across all projects.";
      return;
    }
    if (this._projectsNoticeKind === "forbidden") {
      region.classList.add("pyc-clients-list__projects-notice--error");
      region.textContent = "You don't have permission to list projects — enter a project id directly to filter.";
      return;
    }
    region.classList.add("pyc-clients-list__projects-notice--error");
    const message = document.createElement("span");
    message.textContent = "Couldn't load projects.";
    const retry = document.createElement("mj-button");
    retry.classList.add("pyc-clients-list__button");
    retry.setAttribute("type", "button");
    retry.setAttribute("data-role", "projects-retry");
    retry.textContent = "Retry";
    retry.addEventListener("click", () => {
      void this._load_projects();
    });
    region.replaceChildren(message, retry);
    return;
  }
  /**
   * Render the project picker (with an "All projects" option --
   * the clients collection is not project-scoped) or, when no
   * projects collection is available, swap to the manual text
   * input.
   */
  _render_project_control() {
    if (this._root === null) {
      return;
    }
    const select = this._root.querySelector('[data-role="project-select"]');
    const input = this._root.querySelector('[data-role="project-filter"]');
    if (select instanceof HTMLElement === false || input instanceof HTMLElement === false) {
      return;
    }
    const select_el = select;
    const input_el = input;
    if (this._projectsAvailable === true) {
      select_el.hidden = false;
      input_el.hidden = true;
      select_el.replaceChildren();
      const any_project = document.createElement("mj-option");
      any_project.setAttribute("value", "");
      any_project.textContent = "All projects";
      select_el.appendChild(any_project);
      for (const project of this._projects) {
        const option = document.createElement("mj-option");
        option.setAttribute("value", project.project_id);
        option.textContent = project.display_name;
        select_el.appendChild(option);
      }
      select_el.value = this._state.projectFilter;
    } else {
      select_el.hidden = true;
      input_el.hidden = false;
      if (this._state.projectFilter.length > 0) {
        input_el.value = this._state.projectFilter;
      }
    }
    return;
  }
  /**
   * Fetch the clients array from the REST endpoint and re-render
   * the table region. Exposed so unit tests can await a fetch
   * cycle.
   */
  async refresh() {
    await this._refresh();
    return;
  }
  async _refresh() {
    // The address describes what is on screen; "all projects" leaves it out (ORC-27).
    mirror_to_query({
      project_id: this._state.projectFilter,
      status: this._state.statusFilter,
      liveness: this._state.livenessFilter,
      page: this._state.page > 1 ? String(this._state.page) : ""
    });
    this._state.loading = true;
    this._state.errored = false;
    this._state.errorStatus = 0;
    this._render_table_region();
    const url = build_clients_query_url(this._state);
    let clients = null;
    let status = 0;
    try {
      const response = await fetch(url, {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      status = response.status;
      if (response.ok === true) {
        const body = await response.json();
        clients = body;
      }
    } catch (reason) {
      console.warn(
        "pychestrate.ui.clients.list_fetch_failed",
        { reason: String(reason) }
      );
    }
    if (status === 401) {
      announce_session_expired();
    }
    if (clients === null || Array.isArray(clients) === false) {
      this._state.loading = false;
      this._state.errored = true;
      this._state.errorStatus = status;
      this._render_table_region();
      return;
    }
    this._clients = clients;
    this._state.total = clients.length;
    const max_page = Math.max(
      1,
      Math.ceil(clients.length / this._state.perPage)
    );
    if (this._state.page > max_page) {
      this._state.page = max_page;
    }
    this._state.loading = false;
    this._state.errored = false;
    this._state.errorStatus = 0;
    this._render_stamp();
    this._render_table_region();
    return;
  }
  _render_stamp() {
    if (this._stamp_region === null) {
      return;
    }
    this._stamp_region.textContent = "as of " + format_clock_time(new Date());
    return;
  }
  /**
   * Slice the fetched clients array down to the current page.
   *
   * @returns The clients for the current page.
   */
  _page_slice() {
    const start = (this._state.page - 1) * this._state.perPage;
    const end = start + this._state.perPage;
    const rtnval = this._clients.slice(start, end);
    return rtnval;
  }
  _render_table_region() {
    if (this._table_region === null) {
      return;
    }
    const region = this._table_region;
    if (this._state.loading === true) {
      const loading = document.createElement("p");
      loading.classList.add("pyc-clients-list__status");
      loading.setAttribute("data-role", "loading-state");
      loading.textContent = "Loading clients…";
      region.replaceChildren(loading);
      this._render_pager();
      return;
    }
    if (this._state.errored === true) {
      const error = document.createElement("p");
      error.classList.add(
        "pyc-clients-list__status",
        "pyc-clients-list__status--error"
      );
      error.setAttribute("data-role", "error-state");
      const message = document.createElement("span");
      message.textContent = clients_load_message_for_status(
        this._state.errorStatus
      );
      error.appendChild(message);
      const retry = document.createElement("mj-button");
      retry.classList.add("pyc-clients-list__button");
      retry.setAttribute("type", "button");
      retry.setAttribute("data-role", "error-retry");
      retry.textContent = "Retry";
      retry.addEventListener("click", () => {
        void this._refresh();
      });
      error.appendChild(retry);
      region.replaceChildren(error);
      this._render_pager();
      return;
    }
    if (this._clients.length === 0) {
      const empty = build_empty_state({ class_name: "pyc-clients-list__status", message: "No enrolled clients yet.", next_step: "Mint an enrollment token, then enroll the pod client on the machine with it.", link: { href: "/admin/enrollment-tokens", label: "Mint an enrollment token" } });
      region.replaceChildren(empty);
      this._render_pager();
      return;
    }
    const table = this._build_table();
    region.replaceChildren(table);
    this._render_pager();
    return;
  }
  _build_table() {
    const self = this;
    const table = document.createElement("mj-data-table");
    table.classList.add("pyc-clients-list__table");
    table.setAttribute("sortable", "");
    table.setAttribute("resizable", "");
    table.rowClass = "pyc-clients-list__row";
    table.rowAttrs = (client) => ({ "data-client-id": client.client_id });
    table.columns = [
      {
        key: "client_id",
        label: "Client",
        width: "12rem",
        render: (client) => {
          const link = document.createElement("a");
          link.style.color = "var(--pyc-color-accent-on-surface)";
          link.classList.add("pyc-clients-list__client-link");
          link.setAttribute("href", "/clients/" + client.client_id);
          link.textContent = short_id(client.client_id);
          link.title = client.client_id;
          return link;
        }
      },
      {
        key: "pod_name",
        label: "Pod",
        width: "12rem",
        render: (client) => client.pod_name !== null && client.pod_name.length > 0 ? client.pod_name : "—"
      },
      {
        key: "status",
        label: "Status",
        width: "8rem",
        render: (client) => {
          const status_badge = document.createElement("mj-chip");
          status_badge.classList.add("pyc-clients-list__badge");
          status_badge.setAttribute("data-tone", status_tone(client.status));
          status_badge.textContent = state_label(client.status);
          return status_badge;
        }
      },
      {
        key: "liveness_state",
        label: "Liveness",
        width: "9rem",
        render: (client) => {
          const liveness_badge = document.createElement("mj-chip");
          liveness_badge.classList.add("pyc-clients-list__badge");
          const liveness = client_liveness_display(client);
          liveness_badge.setAttribute("data-tone", liveness.tone);
          liveness_badge.textContent = liveness.label;
          return liveness_badge;
        }
      },
      {
        key: "last_seen",
        label: "Last heartbeat",
        width: "14rem",
        render: (client) => format_timestamp(client.last_seen)
      },
      {
        key: "last_agent_version",
        label: "Runtime version",
        width: "10rem",
        render: (client) => client.last_agent_version !== null && client.last_agent_version !== void 0 && client.last_agent_version.length > 0 ? client.last_agent_version : "—"
      },
      {
        key: "capabilities",
        label: "Capabilities",
        width: "16rem",
        sortable: false,
        render: (client) => {
          const tags = capability_tags(client.attributes);
          if (tags.length === 0) {
            const rtnval2 = document.createTextNode("—");
            return rtnval2;
          }
          const fragment = document.createElement("span");
          fragment.classList.add("pyc-clients-list__tags");
          const visible = tags.slice(0, CAPABILITY_TAG_DISPLAY_LIMIT);
          for (const tag of visible) {
            const chip = document.createElement("mj-chip");
            chip.classList.add("pyc-clients-list__tag");
            chip.textContent = tag;
            fragment.appendChild(chip);
          }
          if (tags.length > CAPABILITY_TAG_DISPLAY_LIMIT) {
            const hidden = tags.slice(CAPABILITY_TAG_DISPLAY_LIMIT);
            const more = document.createElement("mj-chip");
            more.classList.add(
              "pyc-clients-list__tag",
              "pyc-clients-list__tag--overflow"
            );
            more.textContent = "+" + String(hidden.length) + " more";
            more.title = hidden.join(", ");
            fragment.appendChild(more);
          }
          return fragment;
        }
      },
      {
        key: "actions",
        label: "Actions",
        width: "8rem",
        sortable: false,
        render: (client) => {
          const revoke_button = document.createElement("mj-button");
          revoke_button.classList.add(
            "pyc-clients-list__button",
            "pyc-clients-list__row-action"
          );
          revoke_button.setAttribute("type", "button");
          revoke_button.setAttribute("data-role", "revoke-action");
          revoke_button.textContent = "Revoke";
          hide_unless_may(revoke_button, "system:clients.write");
          if (client.status === "REVOKED") {
            revoke_button.toggleAttribute("disabled", true);
            revoke_button.title = "This client is already revoked.";
          } else {
            revoke_button.addEventListener("click", () => {
              revoke_button.toggleAttribute("disabled", true);
              void self._on_revoke_client(client, revoke_button);
            });
          }
          return revoke_button;
        }
      }
    ];
    table.rows = this._page_slice();
    return table;
  }
  async _on_revoke_client(client, button) {
    const confirmed = await confirm_action(this, "Revoke client " + short_id(client.client_id) + "? The client's certificate is revoked and the pod it backs stops receiving work. This cannot be undone from this UI.", "Revoke client");
    if (confirmed !== true) {
      button.toggleAttribute("disabled", false);
      return;
    }
    const outcome = await perform_client_revoke(client.client_id);
    button.toggleAttribute("disabled", false);
    this._show_toast(outcome.message, outcome.ok === true ? "ok" : "error");
    if (outcome.ok === true) {
      await this._refresh();
    }
    return;
  }
  /**
   * Show a toast in the toast region through the shared service: one at a
   * time, announced to assistive technology, a plain success goes away by itself.
   *
   * @param message The toast message text.
   * @param tone ``"ok"`` | ``"error"`` | ``"neutral"``.
   */
  _show_toast(message, tone) {
    show_toast(this._toast_region, message, tone, { class_prefix: "pyc-clients-list" });
    return;
  }
  _render_pager() {
    if (this._pager === null || this._pager === undefined) {
      return;
    }
    this._pager.setAttribute("page", String(this._state.page));
    this._pager.setAttribute("page-size", String(this._state.perPage));
    this._pager.setAttribute("total-items", String(this._state.total));
    return;
  }
}
export {
  CLIENT_STATUSES,
  LIVENESS_STATES,
  PycClientsList,
  advertised_capability_tags,
  build_client_capabilities_url,
  build_client_detail_url,
  build_client_revoke_url,
  build_clients_query_url,
  capability_tags,
  client_liveness_display,
  clients_load_message_for_status,
  format_timestamp,
  has_next_page,
  has_previous_page,
  latest_capability_update,
  liveness_tone,
  perform_client_create,
  perform_client_probe_ssh,
  perform_client_revoke,
  revoke_message_for_status,
  short_id,
  status_tone
};
