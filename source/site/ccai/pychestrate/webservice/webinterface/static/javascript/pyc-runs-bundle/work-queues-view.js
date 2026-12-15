import { format_clock_instant, format_instant, parse_timestamp } from "../shared/datetime.js";
import { job_type_label, run_title, state_label } from "../shared/run-labels.js";
import { mirror_to_query, query_value } from "../shared/view-state.js";
import { show_caption } from "../shared/filter-caption.js";
import {
  emit_session_expired,
  fetch_projects,
  login_next_url,
  short_run_id,
  state_badge_tone
} from "./runs-list-view.js";

const WORK_QUEUES_API_PATH = "/api/v1/work-queues";
const POLL_INTERVAL_MS = 5000;

function format_wait(seconds) {
  if (typeof seconds !== "number" || Number.isFinite(seconds) === false || seconds < 0) {
    const rtnval = "\u2014";
    return rtnval;
  }
  if (seconds < 1) {
    const rtnval = "< 1s";
    return rtnval;
  }
  const total = Math.round(seconds);
  if (total < 60) {
    const rtnval = String(total) + "s";
    return rtnval;
  }
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  if (mins < 60) {
    const rtnval = String(mins) + "m " + String(secs) + "s";
    return rtnval;
  }
  const hours = Math.floor(mins / 60);
  const rem_mins = mins % 60;
  const rtnval = String(hours) + "h " + String(rem_mins) + "m";
  return rtnval;
}

function pod_state_tone(state) {
  const normalized = String(state || "").toLowerCase();
  if (normalized === "ready" || normalized === "in_use") {
    return "ok";
  }
  if (normalized === "draining" || normalized === "defined") {
    return "warn";
  }
  if (normalized === "retired" || normalized === "offline" || normalized === "error") {
    return "error";
  }
  return "neutral";
}

function pod_state_label(state) {
  const normalized = String(state || "").toLowerCase();
  if (normalized === "in_use") {
    return "in use";
  }
  if (normalized.length === 0) {
    return "\u2014";
  }
  return normalized.replace(/_/g, " ");
}

function cancel_status_tone(status) {
  const normalized = String(status || "").toLowerCase();
  if (normalized === "failed") {
    return "error";
  }
  if (normalized === "queued_offline" || normalized === "pending" || normalized === "transmitted" || normalized === "queued") {
    return "warn";
  }
  return "neutral";
}

function make_badge(text, tone) {
  const badge = document.createElement("mj-chip");
  badge.classList.add("pyc-runs-list__badge");
  badge.setAttribute("data-tone", tone);
  badge.textContent = text;
  return badge;
}

function build_work_queues_url(state) {
  const params = new URLSearchParams();
  if (state.projectFilter.length > 0) {
    params.set("project_id", state.projectFilter);
  }
  if (state.podFilter.length > 0) {
    params.set("pod_id", state.podFilter);
  }
  const query = params.toString();
  const rtnval = query.length > 0 ? WORK_QUEUES_API_PATH + "?" + query : WORK_QUEUES_API_PATH;
  return rtnval;
}

class PycWorkQueues extends HTMLElement {
  constructor() {
    super();
    this._state = {
      projectFilter: "",
      podFilter: "",
      loading: true,
      error: null,
      authLost: false
    };
    this._projects = [];
    this._pods_for_picker = [];
    this._snapshot = null;
    this._project_select = null;
    this._pod_select = null;
    this._refresh_stamp = null;
    this._transport_badge = null;
    this._summary_region = null;
    this._pods_region = null;
    this._active_region = null;
    this._cancels_region = null;
    this._status_region = null;
    this._poll_timer = null;
    this._in_flight = false;
    this._visibility_handler = () => {
      this._on_visibility_change();
    };
  }

  connectedCallback() {
    if (typeof document !== "undefined") {
      document.title = "Work Queues \u2014 Pychestrate";
    }
    this._state.projectFilter = query_value("project_id");
    this._state.podFilter = query_value("pod_id");
    this._render_frame();
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", this._visibility_handler);
    }
    void this._load_projects_and_refresh();
    this._schedule_poll();
    return;
  }

  disconnectedCallback() {
    this._clear_poll();
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this._visibility_handler);
    }
    return;
  }

  _clear_poll() {
    if (this._poll_timer !== null) {
      clearTimeout(this._poll_timer);
      this._poll_timer = null;
    }
    return;
  }

  _schedule_poll() {
    this._clear_poll();
    if (this._state.authLost === true) {
      return;
    }
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
      return;
    }
    this._poll_timer = setTimeout(() => {
      this._poll_timer = null;
      void this._refresh(true);
    }, POLL_INTERVAL_MS);
    return;
  }

  _on_visibility_change() {
    if (typeof document !== "undefined" && document.visibilityState === "visible") {
      void this._refresh(true);
    } else {
      this._clear_poll();
    }
    return;
  }

  _render_frame() {
    const root = document.createElement("section");
    root.classList.add("pyc-work-queues");
    root.setAttribute("aria-label", "Work Queues");

    const header = document.createElement("div");
    header.classList.add("pyc-work-queues__header");

    const title_group = document.createElement("div");
    title_group.classList.add("pyc-work-queues__title-group");

    const heading = document.createElement("h1");
    heading.classList.add("pyc-work-queues__heading");
    heading.textContent = "Work Queues";
    title_group.appendChild(heading);

    const subtitle = document.createElement("p");
    subtitle.classList.add("pyc-work-queues__subtitle");
    subtitle.textContent = "Live job dispatch queues, per-pod depth, and pending cancellations.";
    title_group.appendChild(subtitle);
    header.appendChild(title_group);

    const transport_wrap = document.createElement("div");
    transport_wrap.classList.add("pyc-work-queues__transport");
    const transport_badge = make_badge("Dispatch queue: checking\u2026", "neutral");
    transport_badge.setAttribute("data-role", "transport-status");
    transport_wrap.appendChild(transport_badge);
    this._transport_badge = transport_badge;
    header.appendChild(transport_wrap);

    root.appendChild(header);

    const filters = document.createElement("div");
    filters.classList.add("pyc-work-queues__filters");

    const project_field = document.createElement("div");
    project_field.classList.add("pyc-runs-list__filter");
    show_caption(project_field, "Project");
    const project_select = document.createElement("mj-select");
    project_select.setAttribute("label", "Project");
    project_select.classList.add("pyc-runs-list__select");
    project_select.setAttribute("data-role", "project-filter");
    const all_projects_opt = document.createElement("mj-option");
    all_projects_opt.setAttribute("value", "");
    all_projects_opt.textContent = "All projects";
    project_select.appendChild(all_projects_opt);
    project_select.value = this._state.projectFilter;
    project_select.addEventListener("change", () => {
      this._state.projectFilter = project_select.value;
      this._state.podFilter = "";
      if (this._pod_select !== null) {
        this._pod_select.value = "";
      }
      void this._refresh(false);
    });
    project_field.appendChild(project_select);
    this._project_select = project_select;
    filters.appendChild(project_field);

    const pod_field = document.createElement("div");
    pod_field.classList.add("pyc-runs-list__filter");
    show_caption(pod_field, "Pod");
    const pod_select = document.createElement("mj-select");
    pod_select.setAttribute("label", "Pod");
    pod_select.classList.add("pyc-runs-list__select");
    pod_select.setAttribute("data-role", "pod-filter");
    const all_pods_opt = document.createElement("mj-option");
    all_pods_opt.setAttribute("value", "");
    all_pods_opt.textContent = "All pods";
    pod_select.appendChild(all_pods_opt);
    pod_select.value = this._state.podFilter;
    pod_select.addEventListener("change", () => {
      this._state.podFilter = pod_select.value;
      void this._refresh(false);
    });
    pod_field.appendChild(pod_select);
    this._pod_select = pod_select;
    filters.appendChild(pod_field);

    const refresh_button = document.createElement("mj-button");
    refresh_button.classList.add("pyc-runs-list__button");
    refresh_button.setAttribute("type", "button");
    refresh_button.setAttribute("variant", "secondary");
    refresh_button.setAttribute("data-role", "refresh");
    refresh_button.textContent = "Refresh";
    refresh_button.addEventListener("click", () => {
      void this._refresh(false);
    });
    filters.appendChild(refresh_button);

    const all_runs_link = document.createElement("a");
    all_runs_link.classList.add("pyc-runs-list__export-link");
    all_runs_link.setAttribute("href", "/runs");
    all_runs_link.textContent = "All runs";
    filters.appendChild(all_runs_link);

    const stamp = document.createElement("span");
    stamp.classList.add("pyc-runs-list__stamp");
    stamp.setAttribute("data-role", "refresh-stamp");
    stamp.hidden = true;
    filters.appendChild(stamp);
    this._refresh_stamp = stamp;

    root.appendChild(filters);

    const status_region = document.createElement("div");
    status_region.classList.add("pyc-work-queues__status-region");
    status_region.setAttribute("data-role", "status-region");
    root.appendChild(status_region);
    this._status_region = status_region;

    const summary_region = document.createElement("div");
    summary_region.classList.add("pyc-work-queues__cards");
    summary_region.setAttribute("data-role", "summary-cards");
    root.appendChild(summary_region);
    this._summary_region = summary_region;

    const pods_section = document.createElement("section");
    pods_section.classList.add("pyc-work-queues__section");
    pods_section.setAttribute("aria-label", "Per-pod queues");
    const pods_heading = document.createElement("h2");
    pods_heading.classList.add("pyc-work-queues__section-heading");
    pods_heading.textContent = "Pod Queues";
    pods_section.appendChild(pods_heading);
    const pods_region = document.createElement("div");
    pods_region.setAttribute("data-role", "pod-queues");
    pods_section.appendChild(pods_region);
    this._pods_region = pods_region;
    root.appendChild(pods_section);

    const active_section = document.createElement("section");
    active_section.classList.add("pyc-work-queues__section");
    active_section.setAttribute("aria-label", "Queued and running jobs");
    const active_heading = document.createElement("h2");
    active_heading.classList.add("pyc-work-queues__section-heading");
    active_heading.textContent = "Queued & Active Jobs";
    active_section.appendChild(active_heading);
    const active_region = document.createElement("div");
    active_region.setAttribute("data-role", "active-items");
    active_section.appendChild(active_region);
    this._active_region = active_region;
    root.appendChild(active_section);

    const cancels_section = document.createElement("section");
    cancels_section.classList.add("pyc-work-queues__section");
    cancels_section.setAttribute("aria-label", "Pending cancellations");
    const cancels_heading = document.createElement("h2");
    cancels_heading.classList.add("pyc-work-queues__section-heading");
    cancels_heading.textContent = "Pending Cancellations";
    cancels_section.appendChild(cancels_heading);
    const cancels_region = document.createElement("div");
    cancels_region.setAttribute("data-role", "cancel-queue");
    cancels_section.appendChild(cancels_region);
    this._cancels_region = cancels_region;
    root.appendChild(cancels_section);

    this.replaceChildren(root);
    this._render_loading();
    return;
  }

  async _load_projects_and_refresh() {
    const projects = await fetch_projects();
    if (Array.isArray(projects) === true) {
      this._projects = projects;
      this._sync_project_picker();
    }
    await this._refresh(false);
    return;
  }

  _sync_project_picker() {
    const select = this._project_select;
    if (select === null) {
      return;
    }
    const current = this._state.projectFilter;
    const all_opt = document.createElement("mj-option");
    all_opt.setAttribute("value", "");
    all_opt.textContent = "All projects";
    const opts = [all_opt];
    for (const proj of this._projects) {
      const opt = document.createElement("mj-option");
      opt.setAttribute("value", proj.project_id);
      opt.textContent = proj.display_name;
      opts.push(opt);
    }
    select.replaceChildren(...opts);
    select.value = current;
    return;
  }

  _sync_pod_picker(pod_queues) {
    const select = this._pod_select;
    if (select === null || Array.isArray(pod_queues) === false) {
      return;
    }
    if (this._state.podFilter.length === 0) {
      this._pods_for_picker = pod_queues.map((p) => ({
        pod_id: p.pod_id,
        pod_name: p.pod_name || p.pod_id
      }));
    }
    const source = this._pods_for_picker.length > 0 ? this._pods_for_picker : pod_queues;
    const all_opt = document.createElement("mj-option");
    all_opt.setAttribute("value", "");
    all_opt.textContent = "All pods";
    const opts = [all_opt];
    for (const pod of source) {
      const opt = document.createElement("mj-option");
      opt.setAttribute("value", pod.pod_id);
      opt.textContent = pod.pod_name || pod.pod_id;
      opts.push(opt);
    }
    select.replaceChildren(...opts);
    select.value = this._state.podFilter;
    return;
  }

  async _refresh(silent) {
    if (this._in_flight === true) {
      return;
    }
    this._in_flight = true;
    mirror_to_query({
      project_id: this._state.projectFilter,
      pod_id: this._state.podFilter
    });
    if (silent !== true && this._snapshot === null) {
      this._state.loading = true;
      this._render_loading();
    }
    try {
      const url = build_work_queues_url(this._state);
      const response = await fetch(url, {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      if (response.status === 401) {
        this._state.authLost = true;
        this._state.loading = false;
        emit_session_expired();
        this._render_error("Your session has expired. Sign in again to view work queues.", true);
        return;
      }
      if (response.status === 403) {
        this._state.loading = false;
        this._render_error("You do not have permission to view work queues (requires runs and pods read access).", false);
        return;
      }
      if (response.ok !== true) {
        this._state.loading = false;
        this._render_error("Failed to load work queues (HTTP " + String(response.status) + ").", false);
        return;
      }
      const body = await response.json();
      this._snapshot = body;
      this._state.loading = false;
      this._state.error = null;
      this._sync_pod_picker(body.pod_queues || []);
      this._render_snapshot(body);
    } catch (reason) {
      this._state.loading = false;
      this._render_error("Could not reach the work queues endpoint: " + String(reason), false);
    } finally {
      this._in_flight = false;
      this._schedule_poll();
    }
    return;
  }

  _render_loading() {
    if (this._status_region === null) {
      return;
    }
    const p = document.createElement("p");
    p.classList.add("pyc-runs-list__status");
    p.textContent = "Loading work queues\u2026";
    this._status_region.replaceChildren(p);
    return;
  }

  _render_error(message, show_login) {
    if (this._status_region === null) {
      return;
    }
    const p = document.createElement("p");
    p.classList.add("pyc-runs-list__status", "pyc-runs-list__status--error");
    p.textContent = message;
    if (show_login === true) {
      const space = document.createTextNode(" ");
      const link = document.createElement("a");
      link.classList.add("pyc-runs-list__status-link");
      link.setAttribute("href", login_next_url());
      link.textContent = "Sign in";
      p.appendChild(space);
      p.appendChild(link);
    }
    this._status_region.replaceChildren(p);
    return;
  }

  _render_snapshot(data) {
    if (this._status_region !== null) {
      this._status_region.replaceChildren();
    }
    const summary = data.summary || {};
    if (this._refresh_stamp !== null) {
      const ts = parse_timestamp(data.generated_at) || new Date();
      this._refresh_stamp.textContent = "as of " + format_clock_instant(ts) + " \u00b7 auto-refresh 5s";
      this._refresh_stamp.hidden = false;
    }
    if (this._transport_badge !== null) {
      const status = summary.transport_status || "degraded";
      const name = summary.transport_name || "none";
      const label = status === "ok"
        ? "Dispatch queue: active (" + name + ")"
        : "Dispatch queue: degraded (not configured)";
      this._transport_badge.textContent = label;
      this._transport_badge.setAttribute("data-tone", status === "ok" ? "ok" : "warn");
    }

    this._render_summary_cards(summary);
    this._render_pod_queues(data.pod_queues || []);
    this._render_active_items(data.active_items || []);
    this._render_cancel_queue(data.cancel_queue || []);
    return;
  }

  _render_summary_cards(summary) {
    if (this._summary_region === null) {
      return;
    }
    const cards_spec = [
      {
        label: "Queued",
        value: String(summary.queued ?? 0),
        detail: summary.oldest_queued_wait_seconds !== null && summary.oldest_queued_wait_seconds !== undefined
          ? "Oldest wait: " + format_wait(summary.oldest_queued_wait_seconds)
          : "No backlog",
        tone: (summary.queued || 0) > 0 ? "warn" : "neutral"
      },
      {
        label: "Running",
        value: String(summary.running ?? 0),
        detail: "Executing on pods",
        tone: (summary.running || 0) > 0 ? "ok" : "neutral"
      },
      {
        label: "Stalled",
        value: String(summary.stalled ?? 0),
        detail: "Needs attention",
        tone: (summary.stalled || 0) > 0 ? "error" : "neutral"
      },
      {
        label: "Cancelling",
        value: String(summary.cancelling ?? 0),
        detail: "Stopping in flight",
        tone: (summary.cancelling || 0) > 0 ? "warn" : "neutral"
      },
      {
        label: "Pending Dispatches",
        value: String(summary.pending_dispatches ?? 0),
        detail: "Awaiting pod pull/ack",
        tone: (summary.pending_dispatches || 0) > 0 ? "warn" : "neutral"
      },
      {
        label: "Pending Cancels",
        value: String(summary.pending_cancels ?? 0),
        detail: "Queued for pod pull",
        tone: (summary.pending_cancels || 0) > 0 ? "warn" : "neutral"
      }
    ];

    const nodes = [];
    for (const item of cards_spec) {
      const card = document.createElement("div");
      card.classList.add("pyc-work-queues__card");
      if (item.tone !== "neutral") {
        card.classList.add("pyc-work-queues__card--" + item.tone);
      }
      const lbl = document.createElement("span");
      lbl.classList.add("pyc-work-queues__card-label");
      lbl.textContent = item.label;
      const val = document.createElement("span");
      val.classList.add("pyc-work-queues__card-value");
      val.textContent = item.value;
      const det = document.createElement("span");
      det.classList.add("pyc-work-queues__card-detail");
      det.textContent = item.detail;
      card.appendChild(lbl);
      card.appendChild(val);
      card.appendChild(det);
      nodes.push(card);
    }
    this._summary_region.replaceChildren(...nodes);
    return;
  }

  _render_pod_queues(pod_queues) {
    if (this._pods_region === null) {
      return;
    }
    if (pod_queues.length === 0) {
      const empty = document.createElement("p");
      empty.classList.add("pyc-runs-list__status");
      empty.textContent = "No pods match the current filter.";
      this._pods_region.replaceChildren(empty);
      return;
    }
    const table = document.createElement("mj-data-table");
    table.classList.add("pyc-runs-list__table");
    table.setAttribute("sortable", "");
    table.setAttribute("resizable", "");
    table.columns = [
      {
        key: "pod_name",
        label: "Pod",
        width: "14rem",
        render: (row) => {
          const link = document.createElement("a");
          link.style.color = "var(--pyc-color-accent-on-surface)";
          link.style.fontWeight = "600";
          link.style.textDecoration = "none";
          const qs = row.project_id ? "?project_id=" + encodeURIComponent(row.project_id) : "";
          link.setAttribute("href", "/pods/" + row.pod_id + qs);
          link.textContent = row.pod_name || short_run_id(row.pod_id);
          link.title = row.pod_id;
          return link;
        }
      },
      {
        key: "project_name",
        label: "Project",
        width: "9rem",
        render: (row) => row.project_name || row.project_id || "\u2014"
      },
      {
        key: "pod_state",
        label: "Pod State",
        width: "8rem",
        render: (row) => make_badge(pod_state_label(row.pod_state), pod_state_tone(row.pod_state))
      },
      {
        key: "queued_count",
        label: "Queued",
        width: "6.5rem",
        render: (row) => String(row.queued_count ?? 0)
      },
      {
        key: "running_count",
        label: "Running",
        width: "6.5rem",
        render: (row) => String(row.running_count ?? 0)
      },
      {
        key: "pending_dispatches_count",
        label: "Dispatches",
        width: "7.5rem",
        render: (row) => String(row.pending_dispatches_count ?? 0)
      },
      {
        key: "pending_cancels_count",
        label: "Cancels",
        width: "7rem",
        render: (row) => String(row.pending_cancels_count ?? 0)
      },
      {
        key: "oldest_wait_seconds",
        label: "Oldest Wait",
        width: "7.5rem",
        render: (row) => format_wait(row.oldest_wait_seconds)
      }
    ];
    table.rows = pod_queues;
    this._pods_region.replaceChildren(table);
    return;
  }

  _render_active_items(items) {
    if (this._active_region === null) {
      return;
    }
    if (items.length === 0) {
      const empty = document.createElement("p");
      empty.classList.add("pyc-runs-list__status");
      empty.textContent = "All queues are clear \u2014 no jobs are currently queued or running.";
      this._active_region.replaceChildren(empty);
      return;
    }
    const table = document.createElement("mj-data-table");
    table.classList.add("pyc-runs-list__table");
    table.setAttribute("sortable", "");
    table.setAttribute("resizable", "");
    table.columns = [
      {
        key: "job_name",
        label: "Job",
        width: "14rem",
        render: (run) => {
          const cell = document.createElement("span");
          const link = document.createElement("a");
          link.style.color = "var(--pyc-color-accent-on-surface)";
          link.style.textDecoration = "none";
          link.style.fontWeight = "500";
          link.setAttribute("href", "/runs/" + run.run_id);
          link.textContent = run_title(run);
          link.title = run.run_id;
          cell.appendChild(link);
          const id = document.createElement("span");
          id.classList.add("pyc-runs-list__run-id");
          id.textContent = " " + short_run_id(run.run_id);
          cell.appendChild(id);
          return cell;
        }
      },
      {
        key: "job_type",
        label: "Type",
        width: "9rem",
        render: (run) => job_type_label(run.job_type)
      },
      {
        key: "pod_name",
        label: "Pod",
        width: "10rem",
        render: (run) => {
          if (!run.pod_id) {
            return "\u2014";
          }
          const link = document.createElement("a");
          link.style.color = "var(--pyc-color-accent-on-surface)";
          link.style.textDecoration = "none";
          const qs = run.project_id ? "?project_id=" + encodeURIComponent(run.project_id) : "";
          link.setAttribute("href", "/pods/" + run.pod_id + qs);
          link.textContent = run.pod_name || short_run_id(run.pod_id);
          return link;
        }
      },
      {
        key: "project_name",
        label: "Project",
        width: "8.5rem",
        render: (run) => run.project_name || run.project_id || "\u2014"
      },
      {
        key: "state",
        label: "State",
        width: "8.5rem",
        render: (run) => make_badge(state_label(run.state), state_badge_tone(run.state))
      },
      {
        key: "dispatch_status",
        label: "Dispatch",
        width: "8rem",
        render: (run) => run.dispatch_status ? String(run.dispatch_status).replace(/_/g, " ") : "\u2014"
      },
      {
        key: "wait_seconds",
        label: "Age / Wait",
        width: "7rem",
        render: (run) => format_wait(run.wait_seconds)
      },
      {
        key: "triggered_by",
        label: "Triggered by",
        width: "8.5rem",
        render: (run) => run.triggered_by || "\u2014"
      }
    ];
    table.rows = items;
    this._active_region.replaceChildren(table);
    return;
  }

  _render_cancel_queue(cancels) {
    if (this._cancels_region === null) {
      return;
    }
    if (cancels.length === 0) {
      const empty = document.createElement("p");
      empty.classList.add("pyc-runs-list__status");
      empty.textContent = "No pending cancellations waiting for pod delivery.";
      this._cancels_region.replaceChildren(empty);
      return;
    }
    const table = document.createElement("mj-data-table");
    table.classList.add("pyc-runs-list__table");
    table.setAttribute("sortable", "");
    table.setAttribute("resizable", "");
    table.columns = [
      {
        key: "run_id",
        label: "Run",
        width: "9rem",
        render: (item) => {
          const link = document.createElement("a");
          link.style.color = "var(--pyc-color-accent-on-surface)";
          link.style.fontFamily = "var(--pyc-font-family-mono, monospace)";
          link.style.textDecoration = "none";
          link.setAttribute("href", "/runs/" + item.run_id);
          link.textContent = short_run_id(item.run_id);
          link.title = item.run_id;
          return link;
        }
      },
      {
        key: "pod_name",
        label: "Pod",
        width: "10rem",
        render: (item) => item.pod_name || (item.pod_id ? short_run_id(item.pod_id) : "\u2014")
      },
      {
        key: "project_name",
        label: "Project",
        width: "9rem",
        render: (item) => item.project_name || item.project_id || "\u2014"
      },
      {
        key: "status",
        label: "Status",
        width: "9rem",
        render: (item) => make_badge(String(item.status || "").replace(/_/g, " "), cancel_status_tone(item.status))
      },
      {
        key: "reason",
        label: "Reason",
        width: "14rem",
        render: (item) => item.reason && item.reason.length > 0 ? item.reason : "\u2014"
      },
      {
        key: "requested_at",
        label: "Requested",
        width: "11rem",
        render: (item) => item.requested_at ? format_instant(item.requested_at) : "\u2014"
      },
      {
        key: "wait_seconds",
        label: "Waiting",
        width: "7rem",
        render: (item) => format_wait(item.wait_seconds)
      }
    ];
    table.rows = cancels;
    this._cancels_region.replaceChildren(table);
    return;
  }
}

export {
  POLL_INTERVAL_MS,
  PycWorkQueues,
  WORK_QUEUES_API_PATH,
  build_work_queues_url,
  format_wait
};
