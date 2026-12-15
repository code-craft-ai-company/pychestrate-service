// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/shared/datetime.js
var ISO_DATE_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/;
var ZONE_DESIGNATOR_PATTERN = /(?:Z|[+-]\d{2}:?\d{2})$/i;
function pad_two(number) {
  const rtnval = (number < 10 ? "0" : "") + String(number);
  return rtnval;
}
function parse_timestamp(value) {
  if (typeof value !== "string" || value.length === 0) {
    const rtnval2 = null;
    return rtnval2;
  }
  let text = value.trim();
  if (ISO_DATE_TIME_PATTERN.test(text) === true && ZONE_DESIGNATOR_PATTERN.test(text) === false) {
    text = text.replace(" ", "T") + "Z";
  }
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime()) === true) {
    const rtnval2 = null;
    return rtnval2;
  }
  const rtnval = parsed;
  return rtnval;
}
function zone_label(instant) {
  try {
    const parts = new Intl.DateTimeFormat(void 0, { timeZoneName: "short" }).formatToParts(instant);
    for (const part of parts) {
      if (part.type === "timeZoneName" && part.value.length > 0) {
        const rtnval2 = part.value;
        return rtnval2;
      }
    }
  } catch (error) {
  }
  const offset_minutes = -instant.getTimezoneOffset();
  const sign = offset_minutes >= 0 ? "+" : "-";
  const magnitude = Math.abs(offset_minutes);
  const rtnval = "UTC" + sign + pad_two(Math.floor(magnitude / 60)) + ":" + pad_two(magnitude % 60);
  return rtnval;
}
function format_instant(instant) {
  const date_part = instant.getFullYear() + "-" + pad_two(instant.getMonth() + 1) + "-" + pad_two(instant.getDate());
  const time_part = pad_two(instant.getHours()) + ":" + pad_two(instant.getMinutes());
  const rtnval = date_part + " " + time_part + " " + zone_label(instant);
  return rtnval;
}
function format_clock_instant(instant) {
  const rtnval = pad_two(instant.getHours()) + ":" + pad_two(instant.getMinutes()) + ":" + pad_two(instant.getSeconds()) + " " + zone_label(instant);
  return rtnval;
}
function format_duration(started, finished, still_running, now) {
  const start = parse_timestamp(started);
  if (start === null) {
    return "\u2014";
  }
  let end = parse_timestamp(finished);
  let open = false;
  if (end === null) {
    if (still_running !== true) {
      return "\u2014";
    }
    end = now instanceof Date ? now : /* @__PURE__ */ new Date();
    open = true;
  }
  const total = Math.max(0, Math.round((end.getTime() - start.getTime()) / 1e3));
  let text;
  if (total < 1) {
    text = "< 1s";
  } else if (total < 60) {
    text = String(total) + "s";
  } else if (total < 3600) {
    text = String(Math.floor(total / 60)) + "m " + String(total % 60) + "s";
  } else if (total < 86400) {
    text = String(Math.floor(total / 3600)) + "h " + String(Math.floor(total % 3600 / 60)) + "m";
  } else {
    text = String(Math.floor(total / 86400)) + "d " + String(Math.floor(total % 86400 / 3600)) + "h";
  }
  return open ? text + " so far" : text;
}

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/shared/run-labels.js
var JOB_TYPE_KINDS = [
  ["rpa-", "RPA"],
  ["build-", "Build"],
  ["provision-", "Provisioning"]
];
function state_label(state) {
  if (typeof state !== "string" || state.length === 0) {
    return "\u2014";
  }
  const words = state.replace(/[_-]+/g, " ");
  return /^[A-Z0-9 ]+$/.test(words) ? words.toLowerCase() : words;
}
function job_type_label(job_type) {
  const text = typeof job_type === "string" ? job_type.trim() : "";
  if (text.length === 0) {
    return "\u2014";
  }
  for (const [prefix, label] of JOB_TYPE_KINDS) {
    if (text.startsWith(prefix) === true) {
      const detail = text.slice(prefix.length);
      return detail.length > 0 ? label + " \xB7 " + detail : label;
    }
  }
  return "Test \xB7 " + text;
}
var IDENTIFIER_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$|^[0-9a-f]{16,}$/i;
var KIND_TITLES = [
  ["rpa-", "RPA run"],
  ["build-", "Build run"],
  ["provision-", "Provisioning run"]
];
function run_title(run) {
  const name = typeof run.job_name === "string" ? run.job_name.trim() : "";
  if (name.length > 0 && IDENTIFIER_PATTERN.test(name) === false) {
    return name;
  }
  const job_type = typeof run.job_type === "string" ? run.job_type.trim() : "";
  for (const [prefix, title] of KIND_TITLES) {
    if (job_type.startsWith(prefix) === true) {
      return title;
    }
  }
  return "Test run";
}

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/shared/view-state.js
function query_value(name) {
  if (typeof window === "undefined") {
    return "";
  }
  const value = new URLSearchParams(window.location.search).get(name);
  return value === null ? "" : value.trim();
}
function query_choice(name, allowed) {
  const value = query_value(name);
  return allowed.indexOf(value) >= 0 ? value : "";
}
function page_from_query() {
  const parsed = Number.parseInt(query_value("page"), 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
}
function mirror_to_query(values) {
  if (typeof window === "undefined" || typeof window.history === "undefined") {
    return;
  }
  const url = new URL(window.location.href);
  for (const name of Object.keys(values)) {
    const value = values[name];
    if (typeof value === "string" && value.length > 0) {
      url.searchParams.set(name, value);
    } else {
      url.searchParams.delete(name);
    }
  }
  const next = url.pathname + url.search + url.hash;
  if (next !== window.location.pathname + window.location.search + window.location.hash) {
    window.history.replaceState(window.history.state, "", next);
  }
}
function keep_list_state_on_back(anchor, list_path) {
  anchor.addEventListener("click", (event) => {
    try {
      const from = new URL(document.referrer);
      if (from.origin === window.location.origin && from.pathname === list_path && window.history.length > 1) {
        event.preventDefault();
        window.history.back();
      }
    } catch (reason) {
    }
  });
}

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/shared/filter-caption.js
function show_caption(wrapper, text) {
  const caption = document.createElement("span");
  caption.classList.add("pyc-filter-caption");
  caption.setAttribute("aria-hidden", "true");
  caption.textContent = text;
  wrapper.insertBefore(caption, wrapper.firstChild);
  return wrapper;
}

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/pyc-runs-bundle/runs-list-view.js
var RUN_STATES = [
  "pending",
  "dispatching",
  "dispatched",
  "dispatch_unconfirmed",
  "dispatch_lost",
  "dispatch_failed",
  "running",
  "progress_stalled",
  "cancel_requested",
  "cancelling",
  "cancelled",
  "completing",
  "completed",
  "failed",
  "needs_investigation"
];
var DEFAULT_PER_PAGE = 25;
var RUNS_API_PATH = "/api/v1/runs";
var PROJECTS_API_PATH = "/api/v1/projects";
var PROJECTS_LIST_URL = PROJECTS_API_PATH + "?per_page=500";
var POLL_INTERVAL_MS = 5e3;
var SESSION_EXPIRED_EVENT = "pyc-session-401";
function emit_session_expired() {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(
    new CustomEvent(SESSION_EXPIRED_EVENT, {
      bubbles: false,
      detail: {}
    })
  );
  return;
}
function login_next_url() {
  const here = window.location.pathname + window.location.search;
  const rtnval = "/login?next=" + encodeURIComponent(here);
  return rtnval;
}
async function fetch_projects() {
  let projects = null;
  try {
    const response = await fetch(PROJECTS_LIST_URL, {
      method: "GET",
      credentials: "same-origin",
      headers: { Accept: "application/json" }
    });
    if (response.ok === true) {
      const body = await response.json();
      projects = extract_projects(body);
    }
  } catch (reason) {
    console.warn(
      "pychestrate.ui.runs.projects_fetch_failed",
      { reason: String(reason) }
    );
  }
  return projects;
}
function extract_projects(body) {
  let raw = [];
  if (Array.isArray(body) === true) {
    raw = body;
  } else if (body !== null && typeof body === "object") {
    const items = body.items;
    if (Array.isArray(items) === true) {
      raw = items;
    }
  }
  const rtnval = [];
  for (const item of raw) {
    if (item === null || typeof item !== "object") {
      continue;
    }
    const record = item;
    const project_id = record.project_id;
    if (typeof project_id !== "string" || project_id.length === 0) {
      continue;
    }
    const display = record.display_name;
    const display_name = typeof display === "string" && display.length > 0 ? display : project_id;
    rtnval.push({ project_id, display_name });
  }
  return rtnval;
}
function project_display_map(projects) {
  const rtnval = {};
  for (const project of projects) {
    rtnval[project.project_id] = project.display_name;
  }
  return rtnval;
}
function build_runs_query_url(state) {
  const params = new URLSearchParams();
  if (state.projectFilter.length > 0) {
    params.set("project_id", state.projectFilter);
  }
  if (state.stateFilter.length > 0) {
    params.set("state", state.stateFilter);
  }
  params.set("page", String(state.page));
  params.set("per_page", String(state.perPage));
  const query = params.toString();
  const rtnval = RUNS_API_PATH + "?" + query;
  return rtnval;
}
function short_run_id(run_id) {
  if (typeof run_id !== "string" || run_id.length === 0) {
    const rtnval2 = "";
    return rtnval2;
  }
  const dash_index = run_id.indexOf("-");
  if (dash_index <= 0) {
    const rtnval2 = run_id;
    return rtnval2;
  }
  const rtnval = run_id.slice(0, dash_index);
  return rtnval;
}
function format_timestamp(value) {
  if (value === null || value === void 0 || value.length === 0) {
    const rtnval2 = "\u2014";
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
function state_badge_tone(run_state) {
  if (run_state === "completed") {
    const rtnval2 = "ok";
    return rtnval2;
  }
  const error_states = ["failed", "dispatch_failed", "dispatch_lost", "needs_investigation"];
  if (error_states.indexOf(run_state) >= 0) {
    const rtnval2 = "error";
    return rtnval2;
  }
  const warn_states = ["progress_stalled", "dispatch_unconfirmed", "cancel_requested", "cancelling", "cancelled"];
  if (warn_states.indexOf(run_state) >= 0) {
    const rtnval2 = "warn";
    return rtnval2;
  }
  const rtnval = "neutral";
  return rtnval;
}
function project_from_search() {
  if (typeof window === "undefined") {
    const rtnval2 = "";
    return rtnval2;
  }
  const value = new URLSearchParams(window.location.search).get("project_id");
  const rtnval = value === null ? "" : value.trim();
  return rtnval;
}
var PycRunsList = class extends HTMLElement {
  _pager;
  _state;
  _runs;
  _root;
  _table_region;
  _projects;
  _project_names;
  _projectsAvailable;
  _projects_errored;
  _state_select;
  _project_select;
  _project_input;
  _projects_notice;
  _refresh_stamp;
  _export_link;
  _last_refreshed_at;
  _poll_timer;
  _poll_enabled;
  _visibility_handler;
  _session_expired;
  _fetch_seq;
  constructor() {
    super();
    this._state = {
      stateFilter: query_choice("state", RUN_STATES),
      projectFilter: project_from_search(),
      page: page_from_query(),
      perPage: DEFAULT_PER_PAGE,
      total: 0,
      loading: false,
      errored: false,
      errorStatus: 0
    };
    this._runs = [];
    this._root = null;
    this._table_region = null;
    this._pager = null;
    this._projects = [];
    this._project_names = {};
    this._projectsAvailable = false;
    this._projects_errored = false;
    this._state_select = null;
    this._project_select = null;
    this._project_input = null;
    this._projects_notice = null;
    this._refresh_stamp = null;
    this._export_link = null;
    this._last_refreshed_at = null;
    this._poll_timer = null;
    this._poll_enabled = false;
    this._visibility_handler = null;
    this._session_expired = false;
    this._fetch_seq = 0;
  }
  /**
   * Diagnostic accessor used by unit tests to inspect the
   * filter + pagination state without scraping the DOM.
   */
  get listState() {
    const rtnval = {
      stateFilter: this._state.stateFilter,
      projectFilter: this._state.projectFilter,
      page: this._state.page,
      perPage: this._state.perPage,
      total: this._state.total,
      loading: this._state.loading,
      errored: this._state.errored,
      errorStatus: this._state.errorStatus,
      projectsAvailable: this._projectsAvailable,
      polling: this._poll_enabled
    };
    return rtnval;
  }
  /**
   * Lifecycle hook -- render the static chrome, load the projects
   * collection, kick off the first fetch, and start the live-poll
   * loop when the element is inserted into the document.
   */
  connectedCallback() {
    this._render_chrome();
    this._wire_visibility();
    void this._bootstrap();
    return;
  }
  /**
   * Lifecycle hook -- stop the live-poll timer and unhook the
   * visibility listener so a navigation away from the list never
   * leaks a timer or listener.
   */
  disconnectedCallback() {
    this._stop_poll();
    this._unwire_visibility();
    return;
  }
  /**
   * Load the projects collection (for display names + the
   * project filter), render the project control, run the first
   * fetch, and start the live-poll loop. Exposed via
   * ``connectedCallback``; separated so unit tests can await it.
   */
  async _bootstrap() {
    await this._load_projects();
    this._render_project_control();
    await this._refresh();
    if (this._state.errorStatus !== 401 && this._state.errorStatus !== 403) {
      this._start_poll();
    }
    return;
  }
  /**
   * Fetch the projects collection once and build the
   * id -> display-name map used by the project column and the
   * project filter. A failed fetch flags ``_projects_errored`` so
   * the chrome can surface the degraded filter honestly.
   */
  async _load_projects() {
    const projects = await fetch_projects();
    if (projects === null) {
      this._projects = [];
      this._project_names = {};
      this._projectsAvailable = false;
      this._projects_errored = true;
      return;
    }
    this._projects = projects;
    this._project_names = project_display_map(projects);
    this._projectsAvailable = projects.length > 0;
    this._projects_errored = false;
    return;
  }
  /**
   * Build the persistent chrome -- heading, filter controls,
   * pagination controls, and the table region the data render
   * replaces on every fetch.
   */
  _render_chrome() {
    const root = document.createElement("section");
    root.classList.add("pyc-runs-list");
    const heading = document.createElement("h1");
    heading.classList.add("pyc-runs-list__heading");
    heading.textContent = "Runs";
    root.appendChild(heading);
    const filters = document.createElement("div");
    filters.classList.add("pyc-runs-list__filters");
    const state_field = document.createElement("div");
    state_field.classList.add("pyc-runs-list__filter");
    show_caption(state_field, "State");
    const state_select = document.createElement("mj-select");
    state_select.setAttribute("label", "State");
    state_select.classList.add("pyc-runs-list__select");
    state_select.setAttribute("data-role", "state-filter");
    const any_option = document.createElement("mj-option");
    any_option.setAttribute("value", "");
    any_option.textContent = "All states";
    state_select.appendChild(any_option);
    for (const run_state of RUN_STATES) {
      const option = document.createElement("mj-option");
      option.setAttribute("value", run_state);
      option.textContent = state_label(run_state);
      state_select.appendChild(option);
    }
    state_select.value = this._state.stateFilter;
    state_select.addEventListener("change", () => {
      this._state.stateFilter = state_select.value;
      this._state.page = 1;
      void this._refresh();
    });
    state_field.appendChild(state_select);
    this._state_select = state_select;
    filters.appendChild(state_field);
    const project_label = document.createElement("div");
    project_label.classList.add("pyc-runs-list__filter");
    show_caption(project_label, "Project");
    const project_select = document.createElement("mj-select");
    project_select.setAttribute("label", "Project");
    project_select.classList.add("pyc-runs-list__select");
    project_select.setAttribute("data-role", "project-filter");
    const all_projects_option = document.createElement("mj-option");
    all_projects_option.setAttribute("value", "");
    all_projects_option.textContent = "All projects";
    project_select.appendChild(all_projects_option);
    project_select.addEventListener("change", () => {
      this._state.projectFilter = project_select.value;
      this._state.page = 1;
      void this._refresh();
    });
    project_label.appendChild(project_select);
    this._project_select = project_select;
    const project_input = document.createElement("mj-text-field");
    project_input.classList.add("pyc-runs-list__input");
    project_input.setAttribute("type", "text");
    project_input.setAttribute("placeholder", "project id");
    project_input.setAttribute("label", "Project id");
    project_input.setAttribute("data-role", "project-filter-input");
    project_input.hidden = true;
    project_input.addEventListener("change", () => {
      this._state.projectFilter = project_input.value.trim();
      this._state.page = 1;
      void this._refresh();
    });
    project_label.appendChild(project_input);
    this._project_input = project_input;
    filters.appendChild(project_label);
    const refresh_button = document.createElement("mj-button");
    refresh_button.classList.add("pyc-runs-list__button");
    refresh_button.setAttribute("type", "button");
    refresh_button.setAttribute("data-role", "refresh");
    refresh_button.textContent = "Refresh";
    refresh_button.addEventListener("click", () => {
      void this._refresh();
    });
    filters.appendChild(refresh_button);
    const export_link = document.createElement("a");
    export_link.classList.add("pyc-runs-list__export-link");
    export_link.setAttribute("data-role", "export-csv");
    export_link.setAttribute("download", "");
    export_link.textContent = "Download CSV";
    filters.appendChild(export_link);
    this._export_link = export_link;
    this._sync_export_link();
    const refresh_stamp = document.createElement("span");
    refresh_stamp.classList.add("pyc-runs-list__stamp");
    refresh_stamp.setAttribute("data-role", "refresh-stamp");
    refresh_stamp.hidden = true;
    filters.appendChild(refresh_stamp);
    this._refresh_stamp = refresh_stamp;
    root.appendChild(filters);
    const projects_notice = document.createElement("p");
    projects_notice.classList.add("pyc-runs-list__notice");
    projects_notice.setAttribute("data-role", "projects-error-notice");
    projects_notice.textContent = "Couldn't load projects \u2014 you can still filter by project id.";
    projects_notice.hidden = true;
    root.appendChild(projects_notice);
    this._projects_notice = projects_notice;
    const table_region = document.createElement("div");
    table_region.classList.add("pyc-runs-list__table-region");
    table_region.setAttribute("data-role", "table-region");
    root.appendChild(table_region);
    this._table_region = table_region;
    const pager = document.createElement("mj-pagination");
    pager.classList.add("pyc-runs-list__pager");
    pager.setAttribute("data-role", "pager");
    pager.setAttribute("page", String(this._state.page));
    pager.setAttribute("page-size", String(this._state.perPage));
    pager.setAttribute("total-items", String(this._state.total));
    pager.addEventListener("mj-pagination-change", (event) => {
      this._state.page = event.detail.page;
      void this._refresh();
    });
    root.appendChild(pager);
    this._pager = pager;
    this._root = root;
    this.replaceChildren(root);
    return;
  }
  /**
   * Render the project-filter control from the loaded projects --
   * the ``mj-select`` picker when the collection loaded, or the
   * manual id input (plus, on a fetch *failure*, an inline notice
   * saying the picker degraded) when it did not.
   */
  _render_project_control() {
    if (this._project_select === null || this._project_input === null) {
      return;
    }
    const select_el = this._project_select;
    const input_el = this._project_input;
    if (this._projectsAvailable === true) {
      select_el.hidden = false;
      input_el.hidden = true;
      select_el.replaceChildren();
      const all_projects_option = document.createElement("mj-option");
      all_projects_option.setAttribute("value", "");
      all_projects_option.textContent = "All projects";
      select_el.appendChild(all_projects_option);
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
    }
    if (this._projects_notice !== null) {
      this._projects_notice.hidden = this._projects_errored === false;
    }
    return;
  }
  /**
   * Resolve a project id to its display name, falling back to the
   * short form of the id when the projects collection did not
   * load or does not know the id. Never returns an empty string.
   *
   * @param project_id The run's project UUID.
   *
   * @returns A human-readable project label.
   */
  _project_display_name(project_id) {
    if (typeof project_id !== "string" || project_id.length === 0) {
      const rtnval2 = "\u2014";
      return rtnval2;
    }
    const known = this._project_names[project_id];
    if (typeof known === "string" && known.length > 0) {
      const rtnval2 = known;
      return rtnval2;
    }
    const rtnval = short_run_id(project_id);
    return rtnval;
  }
  /**
   * Fetch the current page from the REST endpoint and re-render
   * the table region. Drives the loading / error / empty
   * states. Exposed so unit tests can await a fetch cycle.
   */
  async refresh() {
    await this._refresh();
    return;
  }
  async _refresh(options) {
    const background = options !== void 0 && options !== null && options.background === true;
    this._fetch_seq = this._fetch_seq + 1;
    const fetch_seq = this._fetch_seq;
    if (background === false) {
      mirror_to_query({
        project_id: this._state.projectFilter,
        state: this._state.stateFilter,
        page: this._state.page > 1 ? String(this._state.page) : ""
      });
      this._sync_export_link();
      this._state.loading = true;
      this._state.errored = false;
      this._state.errorStatus = 0;
      this._render_table_region();
    }
    const url = build_runs_query_url(this._state);
    let page = null;
    let error_status = 0;
    try {
      const response = await fetch(url, {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      if (response.ok === false) {
        error_status = response.status;
        throw new Error("runs fetch failed: HTTP " + String(response.status));
      }
      const body = await response.json();
      page = body;
    } catch (reason) {
      console.warn(
        "pychestrate.ui.runs.list_fetch_failed",
        { reason: String(reason) }
      );
      if (fetch_seq !== this._fetch_seq) {
        return;
      }
      if (error_status === 401 || error_status === 403) {
        this._stop_poll();
      }
      if (error_status === 401) {
        this._emit_session_expired_once();
      }
      if (background === true && error_status !== 401 && error_status !== 403) {
        return;
      }
      this._state.loading = false;
      this._state.errored = true;
      this._state.errorStatus = error_status;
      this._render_table_region();
      return;
    }
    if (fetch_seq !== this._fetch_seq) {
      return;
    }
    if (page === null || Array.isArray(page.items) === false) {
      if (background === true) {
        return;
      }
      this._state.loading = false;
      this._state.errored = true;
      this._state.errorStatus = 0;
      this._render_table_region();
      return;
    }
    this._runs = page.items;
    const meta = page.meta;
    if (meta !== void 0 && meta !== null) {
      if (typeof meta.total === "number") {
        this._state.total = meta.total;
      }
      if (typeof meta.page === "number") {
        this._state.page = meta.page;
      }
      if (typeof meta.per_page === "number") {
        this._state.perPage = meta.per_page;
      }
    }
    this._state.loading = false;
    this._state.errored = false;
    this._state.errorStatus = 0;
    this._last_refreshed_at = /* @__PURE__ */ new Date();
    this._render_table_region();
    this._render_refresh_stamp();
    return;
  }
  /**
   * Dispatch the site shell's global session-expired event
   * exactly once so the shell shows its sign-in toast without
   * being re-triggered by every subsequent failed poll.
   */
  _emit_session_expired_once() {
    if (this._session_expired === true) {
      return;
    }
    this._session_expired = true;
    emit_session_expired();
    return;
  }
  /**
   * Start the live-poll loop. A no-op when polling is already
   * enabled or the tab is hidden.
   */
  _start_poll() {
    if (this._poll_enabled === true) {
      return;
    }
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
      return;
    }
    this._poll_enabled = true;
    this._schedule_poll();
    return;
  }
  _schedule_poll() {
    if (this._poll_timer !== null) {
      return;
    }
    const timer = setTimeout(() => {
      this._poll_timer = null;
      void this._poll_once();
    }, POLL_INTERVAL_MS);
    const handle = timer;
    if (typeof handle.unref === "function") {
      handle.unref();
    }
    this._poll_timer = timer;
    return;
  }
  /**
   * Run one poll cycle -- a background refresh that keeps the
   * current table on transient failures -- then reschedule while
   * polling is still enabled and the element is connected.
   * Exposed so unit tests can drive a poll cycle without waiting
   * on a real timer.
   */
  async pollOnce() {
    await this._poll_once();
    return;
  }
  async _poll_once() {
    await this._refresh({ background: true });
    if (this._poll_enabled === false) {
      return;
    }
    if (this.isConnected === false) {
      this._stop_poll();
      return;
    }
    this._schedule_poll();
    return;
  }
  /**
   * Stop the live-poll loop, clearing any pending timer.
   */
  _stop_poll() {
    this._poll_enabled = false;
    if (this._poll_timer !== null) {
      clearTimeout(this._poll_timer);
      this._poll_timer = null;
    }
    return;
  }
  /**
   * Pause the live-poll loop while the tab is hidden and resume
   * it (with an immediate background refresh) when the tab
   * becomes visible again.
   */
  _wire_visibility() {
    if (typeof document === "undefined") {
      return;
    }
    const handler = () => {
      if (document.visibilityState === "hidden") {
        this._stop_poll();
        return;
      }
      if (this._session_expired === true) {
        return;
      }
      this._start_poll();
      void this._refresh({ background: true });
    };
    document.addEventListener("visibilitychange", handler);
    this._visibility_handler = handler;
    return;
  }
  _unwire_visibility() {
    if (this._visibility_handler !== null && typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this._visibility_handler);
      this._visibility_handler = null;
    }
    return;
  }
  /**
   * Update the "as of HH:MM:SS" stamp next to the refresh button
   * from the last successful fetch time.
   */
  /* Point the CSV link at the list as filtered now. */
  _sync_export_link() {
    if (this._export_link === null) {
      return;
    }
    const params = new URLSearchParams();
    params.set("format", "csv");
    if (this._state.projectFilter.length > 0) {
      params.set("project_id", this._state.projectFilter);
    }
    if (this._state.stateFilter.length > 0) {
      params.set("state", this._state.stateFilter);
    }
    this._export_link.setAttribute("href", RUNS_API_PATH + "?" + params.toString());
    return;
  }
  _render_refresh_stamp() {
    if (this._refresh_stamp === null) {
      return;
    }
    if (this._last_refreshed_at === null) {
      this._refresh_stamp.hidden = true;
      return;
    }
    this._refresh_stamp.hidden = false;
    this._refresh_stamp.textContent = "as of " + format_clock_instant(this._last_refreshed_at);
    return;
  }
  /**
   * Re-render the table region from the current state + runs.
   */
  _render_table_region() {
    if (this._table_region === null) {
      return;
    }
    const region = this._table_region;
    if (this._state.loading === true) {
      const loading = document.createElement("p");
      loading.classList.add("pyc-runs-list__status");
      loading.setAttribute("data-role", "loading-state");
      loading.textContent = "Loading runs\u2026";
      region.replaceChildren(loading);
      this._render_pager();
      return;
    }
    if (this._state.errored === true) {
      const error = document.createElement("p");
      error.classList.add("pyc-runs-list__status", "pyc-runs-list__status--error");
      error.setAttribute("data-role", "error-state");
      const error_status = this._state.errorStatus;
      if (error_status === 401) {
        const expired_text = document.createElement("span");
        expired_text.textContent = "Your session has expired \u2014 sign in again. ";
        error.appendChild(expired_text);
        const login_link = document.createElement("a");
        login_link.style.color = "var(--pyc-color-accent-on-surface)";
        login_link.classList.add("pyc-runs-list__status-link");
        login_link.setAttribute("href", login_next_url());
        login_link.textContent = "Sign in";
        error.appendChild(login_link);
      } else if (error_status === 403) {
        error.textContent = "You don't have access to runs.";
      } else if (error_status === 404) {
        error.textContent = "The runs API endpoint was not found (HTTP 404).";
      } else if (error_status === 0) {
        error.textContent = "Couldn't reach the server. Check your connection and try refreshing.";
      } else {
        error.textContent = "Failed to load runs. Try refreshing.";
      }
      region.replaceChildren(error);
      this._render_pager();
      return;
    }
    if (this._runs.length === 0) {
      const empty = document.createElement("p");
      empty.classList.add("pyc-runs-list__status");
      empty.setAttribute("data-role", "empty-state");
      const filters_active = this._state.stateFilter.length > 0 || this._state.projectFilter.length > 0;
      if (filters_active === true) {
        empty.textContent = "No runs match the current filters.";
        const empty_actions = document.createElement("div");
        empty_actions.classList.add("pyc-runs-list__empty-actions");
        const clear_button = document.createElement("mj-button");
        clear_button.classList.add("pyc-runs-list__button");
        clear_button.setAttribute("type", "button");
        clear_button.setAttribute("data-role", "clear-filters");
        clear_button.textContent = "Clear filters";
        clear_button.addEventListener("click", () => {
          this._clear_filters();
        });
        empty_actions.appendChild(clear_button);
        region.replaceChildren(empty, empty_actions);
      } else {
        empty.textContent = "No runs yet. A run starts when you run tests from the Test catalog, start a pipeline or trigger a build.";
        const starts = document.createElement("div");
        starts.classList.add("pyc-runs-list__empty-actions");
        for (const [href, label, role] of [
          ["/test-catalog", "Open the Test catalog", "start-test-catalog"],
          ["/pipelines", "Open Pipelines", "start-pipelines"],
          ["/builds", "Open Builds", "start-builds"]
        ]) {
          const link = document.createElement("a");
          link.style.color = "var(--pyc-color-accent-on-surface)";
          link.classList.add("pyc-runs-list__run-link");
          link.setAttribute("href", href);
          link.setAttribute("data-role", role);
          link.textContent = label;
          starts.appendChild(link);
        }
        region.replaceChildren(empty, starts);
      }
      this._render_pager();
      return;
    }
    const table = this._build_table();
    if (this._state.total > this._state.perPage) {
      const sort_note = document.createElement("p");
      sort_note.classList.add("pyc-runs-list__sort-note");
      sort_note.setAttribute("data-role", "sort-scope-note");
      sort_note.textContent = "Sorting applies to this page only.";
      region.replaceChildren(table, sort_note);
    } else {
      region.replaceChildren(table);
    }
    this._render_pager();
    return;
  }
  /**
   * Reset both filters (and their controls) back to the
   * unfiltered view and refresh.
   */
  _clear_filters() {
    this._state.stateFilter = "";
    this._state.projectFilter = "";
    this._state.page = 1;
    if (this._state_select !== null) {
      this._state_select.value = "";
    }
    if (this._project_select !== null) {
      this._project_select.value = "";
    }
    if (this._project_input !== null) {
      this._project_input.value = "";
    }
    void this._refresh();
    return;
  }
  /**
   * Build the runs ``<table>`` from the current ``_runs`` list.
   */
  _build_table() {
    const table = document.createElement("mj-data-table");
    table.classList.add("pyc-runs-list__table");
    table.setAttribute("sortable", "");
    table.setAttribute("resizable", "");
    table.rowClass = "pyc-runs-list__row";
    table.rowAttrs = (run) => ({ "data-run-id": run.run_id });
    table.columns = [
      {
        // What ran comes first; the short id follows for anyone who must quote it.
        key: "job_name",
        label: "Job",
        width: "15rem",
        render: (run) => {
          const cell = document.createElement("span");
          const link = document.createElement("a");
          link.style.color = "var(--pyc-color-accent-on-surface)";
          link.classList.add("pyc-runs-list__run-link");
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
        width: "10rem",
        render: (run) => job_type_label(run.job_type)
      },
      {
        key: "project_id",
        label: "Project",
        width: "9rem",
        render: (run) => {
          const project = document.createElement("span");
          project.classList.add("pyc-runs-list__project");
          project.textContent = this._project_display_name(run.project_id);
          if (typeof run.project_id === "string" && run.project_id.length > 0) {
            project.title = run.project_id;
          }
          return project;
        }
      },
      {
        key: "state",
        label: "State",
        width: "7.5rem",
        render: (run) => {
          const badge = document.createElement("mj-chip");
          badge.classList.add("pyc-runs-list__badge");
          badge.setAttribute("data-tone", state_badge_tone(run.state));
          badge.textContent = state_label(run.state);
          return badge;
        }
      },
      {
        key: "triggered_by",
        label: "Triggered by",
        width: "9rem",
        render: (run) => typeof run.triggered_by === "string" && run.triggered_by.length > 0 ? run.triggered_by : "\u2014"
      },
      {
        key: "created_at",
        label: "Created",
        width: "11rem",
        render: (run) => format_timestamp(run.created_at)
      },
      {
        key: "duration",
        label: "Duration",
        width: "7rem",
        sortable: false,
        render: (run) => format_duration(run.started_at, run.completed_at, run.state === "running")
      }
    ];
    table.rows = this._runs;
    return table;
  }
  /**
   * Update the pager controls -- enabled state + the page
   * indicator label -- from the current state.
   */
  _render_pager() {
    if (this._pager === null || this._pager === void 0) {
      return;
    }
    this._pager.setAttribute("page", String(this._state.page));
    this._pager.setAttribute("page-size", String(this._state.perPage));
    this._pager.setAttribute("total-items", String(this._state.total));
    return;
  }
};

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/shared/confirm.js
function confirm_action(source, message, confirm_label, options) {
  const tone = options !== null && options !== void 0 && options.tone === "neutral" ? "neutral" : "danger";
  const type_to_confirm = options !== null && options !== void 0 && typeof options.type === "string" ? options.type.trim() : "";
  return new Promise((resolve) => {
    const request = new CustomEvent("pyc-confirm-request", {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail: { message, confirm_label, tone, type_to_confirm, resolve }
    });
    const answered_by_shell = source.dispatchEvent(request) === false;
    if (answered_by_shell === false) {
      resolve(window.confirm(message));
    }
  });
}

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/shared/page-title.js
var SECTION_TITLE_KEY = "pycSectionTitle";
var ENTITY_TITLE_KEY = "pycEntityTitle";
function set_entity_title(entity_label) {
  if (typeof entity_label !== "string" || entity_label.trim().length === 0) {
    return;
  }
  const root = document.documentElement;
  if (root.dataset[ENTITY_TITLE_KEY] === void 0 || document.title !== root.dataset[ENTITY_TITLE_KEY]) {
    root.dataset[SECTION_TITLE_KEY] = document.title;
  }
  const title = entity_label.trim() + " \xB7 " + root.dataset[SECTION_TITLE_KEY];
  root.dataset[ENTITY_TITLE_KEY] = title;
  document.title = title;
  return;
}

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/pyc-runs-bundle/run-detail-view.js
var TERMINAL_RUN_STATES = [
  "dispatch_failed",
  "cancelled",
  "completed",
  "failed"
];
var RUNS_API_PATH2 = "/api/v1/runs";
var UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function run_id_from_path(path) {
  if (typeof path !== "string" || path.length === 0) {
    const rtnval2 = "";
    return rtnval2;
  }
  const prefix = "/runs/";
  if (path.startsWith(prefix) === false) {
    const rtnval2 = "";
    return rtnval2;
  }
  let tail = path.slice(prefix.length);
  const slash_index = tail.indexOf("/");
  if (slash_index >= 0) {
    tail = tail.slice(0, slash_index);
  }
  const query_index = tail.indexOf("?");
  if (query_index >= 0) {
    tail = tail.slice(0, query_index);
  }
  const rtnval = tail;
  return rtnval;
}
function is_valid_run_id(run_id) {
  if (typeof run_id !== "string") {
    const rtnval2 = false;
    return rtnval2;
  }
  const rtnval = UUID_PATTERN.test(run_id);
  return rtnval;
}
function is_terminal_state(run_state) {
  const rtnval = TERMINAL_RUN_STATES.indexOf(run_state) >= 0;
  return rtnval;
}
function coerce_count(value) {
  if (typeof value === "number" && Number.isFinite(value) === true) {
    const rtnval2 = value;
    return rtnval2;
  }
  const rtnval = 0;
  return rtnval;
}
var WAITING_FOR_POD_STATES = ["pending", "dispatching", "dispatched", "dispatch_unconfirmed"];
function waiting_for_pod_message(run) {
  if (run === null || run === void 0 || WAITING_FOR_POD_STATES.includes(run.state) === false) {
    const rtnval2 = null;
    return rtnval2;
  }
  const client = run.assigned_client;
  if (client === null || client === void 0) {
    const rtnval2 = null;
    return rtnval2;
  }
  const pod = client.pod_name || "its pod";
  let text = "Waiting for pod " + pod + " to pick up this run.";
  let tone = "neutral";
  if (client.status === "REVOKED") {
    text += " Its client has been revoked, so the run will not start; cancel it and trigger it again.";
    tone = "warn";
  } else if (client.last_seen === null || client.last_seen === void 0 || client.last_seen === "") {
    text += " Its client has never checked in; the run starts once it connects.";
    tone = "warn";
  } else if (client.liveness_state !== "ALIVE") {
    const label = client.liveness_state === "LOST" ? "offline" : "not responding";
    text += " Its client is " + label + " (last heard from " + format_timestamp(client.last_seen) + "); the run starts when it reconnects.";
    tone = "warn";
  }
  const rtnval = { text, tone };
  return rtnval;
}
function progress_bar_tone(run) {
  const state = run !== null && run !== void 0 ? run.state : "";
  if (state === "failed" || state === "dispatch_failed") {
    const rtnval2 = "error";
    return rtnval2;
  }
  if (state === "cancelled") {
    const rtnval2 = "warn";
    return rtnval2;
  }
  if (state === "completed") {
    const rtnval2 = "ok";
    return rtnval2;
  }
  const rtnval = "active";
  return rtnval;
}
var NON_TEST_JOB_TYPE_PREFIXES = ["rpa-", "build-", "provision-"];
function is_test_run(run) {
  const job_type = run !== null && run !== void 0 && typeof run.job_type === "string" ? run.job_type : "";
  for (const prefix of NON_TEST_JOB_TYPE_PREFIXES) {
    if (job_type.startsWith(prefix) === true) {
      const rtnval2 = false;
      return rtnval2;
    }
  }
  const rtnval = true;
  return rtnval;
}
function has_test_counts(progress) {
  const counter_keys = [
    "tests_total",
    "tests_passed",
    "tests_failed",
    "tests_skipped",
    "tests_errored"
  ];
  for (const key of counter_keys) {
    if (typeof progress[key] === "number") {
      const rtnval2 = true;
      return rtnval2;
    }
  }
  const rtnval = false;
  return rtnval;
}
function progress_percent(progress) {
  if (progress.percent_complete !== null && progress.percent_complete !== void 0 && Number.isFinite(progress.percent_complete) === true) {
    const clamped = Math.max(0, Math.min(100, progress.percent_complete));
    return clamped;
  }
  const total = progress.tests_total;
  if (typeof total !== "number" || Number.isFinite(total) === false || total <= 0) {
    const rtnval2 = 0;
    return rtnval2;
  }
  const done = coerce_count(progress.tests_passed) + coerce_count(progress.tests_failed) + coerce_count(progress.tests_skipped) + coerce_count(progress.tests_errored);
  const ratio = done / total * 100;
  const rtnval = Math.max(0, Math.min(100, ratio));
  return rtnval;
}
function resolve_result_manifest(run) {
  if (run === null || typeof run !== "object") {
    const rtnval2 = null;
    return rtnval2;
  }
  const candidate_keys = ["result_manifest", "manifest"];
  for (const key of candidate_keys) {
    const value = run[key];
    if (value !== void 0 && value !== null && typeof value === "object") {
      const rtnval2 = value;
      return rtnval2;
    }
  }
  const rtnval = null;
  return rtnval;
}
function manifest_artifacts(manifest) {
  const rtnval = [];
  const html_path = manifest.html_summary_artifact_path;
  if (html_path !== null && html_path !== void 0 && html_path.length > 0) {
    rtnval.push({ label: "Test summary (HTML)", path: html_path });
  }
  const summary_path = manifest.summary_artifact_path;
  if (summary_path !== null && summary_path !== void 0 && summary_path.length > 0) {
    rtnval.push({ label: "Run summary (JSON)", path: summary_path });
  }
  const results_path = manifest.results_artifact_path;
  if (results_path !== null && results_path !== void 0 && results_path.length > 0) {
    rtnval.push({ label: "Consolidated results (JSON)", path: results_path });
  }
  const stream_path = manifest.results_stream_artifact_path;
  if (stream_path !== null && stream_path !== void 0 && stream_path.length > 0) {
    rtnval.push({ label: "Raw results stream", path: stream_path });
  }
  const files = manifest.files;
  if (Array.isArray(files) === true) {
    const known_paths = [];
    for (const entry of rtnval) {
      known_paths.push(entry.path);
    }
    for (const file_entry of files) {
      if (file_entry === null || typeof file_entry !== "object") {
        continue;
      }
      const relative_path = file_entry.relative_path;
      if (typeof relative_path !== "string" || relative_path.length === 0) {
        continue;
      }
      if (known_paths.indexOf(relative_path) >= 0) {
        continue;
      }
      const segments = relative_path.split("/");
      const file_name = segments[segments.length - 1];
      rtnval.push({ label: file_name, path: relative_path });
      known_paths.push(relative_path);
    }
  }
  return rtnval;
}
function artifact_url(run_id, artifact_path) {
  const encoded_run = encodeURIComponent(run_id);
  const segments = artifact_path.split("/");
  const encoded_segments = [];
  for (const segment of segments) {
    encoded_segments.push(encodeURIComponent(segment));
  }
  const encoded_path = encoded_segments.join("/");
  const rtnval = RUNS_API_PATH2 + "/" + encoded_run + "/artifacts/" + encoded_path;
  return rtnval;
}
var RESULTS_PAGE_SIZE = 50;
var RESULT_LABELS = { FAILED: "failed", ERRORED: "errored", PASSED: "passed", SKIPPED: "skipped", UNSET: "not run" };
var RESULT_ORDER = ["FAILED", "ERRORED", "PASSED", "SKIPPED", "UNSET"];
function result_tone(result) {
  if (result === "PASSED") {
    return "ok";
  }
  if (result === "SKIPPED" || result === "UNSET") {
    return "neutral";
  }
  return "error";
}
function results_summary_text(by_result) {
  const counts = by_result !== null && typeof by_result === "object" ? by_result : {};
  const keys = Object.keys(counts).filter((key) => Number(counts[key]) > 0);
  keys.sort((left, right) => {
    const a = RESULT_ORDER.indexOf(left);
    const b = RESULT_ORDER.indexOf(right);
    return (a < 0 ? -1 : a) - (b < 0 ? -1 : b);
  });
  const rtnval = keys.map((key) => String(counts[key]) + " " + (RESULT_LABELS[key] !== void 0 ? RESULT_LABELS[key] : key.toLowerCase())).join(" \xB7 ");
  return rtnval;
}
function count_problem_results(by_result) {
  let problems = 0;
  let quiet = 0;
  for (const key of Object.keys(by_result)) {
    const count = Number(by_result[key]);
    if (Number.isFinite(count) === false) {
      continue;
    }
    if (key === "PASSED" || key === "SKIPPED" || key === "UNSET") {
      quiet += count;
    } else {
      problems += count;
    }
  }
  return { problems, quiet };
}
function format_test_duration(seconds) {
  if (typeof seconds !== "number" || Number.isFinite(seconds) === false) {
    return "";
  }
  if (seconds < 1) {
    return String(Math.round(seconds * 1e3)) + " ms";
  }
  if (seconds < 60) {
    return Math.round(seconds * 100) / 100 + " s";
  }
  const whole = Math.round(seconds);
  return String(Math.floor(whole / 60)) + " min " + String(whole % 60) + " s";
}
var PycRunDetail = class extends HTMLElement {
  _run_id;
  _run;
  _loading;
  _errored;
  _error_status;
  _invalid_id;
  _terminal;
  _stream_status;
  _source;
  _root;
  _cancel_pending;
  _cancel_notice;
  _project_names;
  _latest_progress;
  _latest_manifest;
  _results;
  constructor() {
    super();
    this._run_id = "";
    this._run = null;
    this._loading = false;
    this._errored = false;
    this._error_status = 0;
    this._invalid_id = false;
    this._terminal = false;
    this._stream_status = "idle";
    this._source = null;
    this._root = null;
    this._cancel_pending = false;
    this._cancel_notice = null;
    this._project_names = {};
    this._latest_progress = null;
    this._latest_manifest = null;
    this._results = { items: [], by_result: {}, total: 0, page: 0, loading: false, loaded: false, error_status: 0, error_network: false, failed_only: false };
  }
  /**
   * Observed attributes -- ``run-id`` may be supplied explicitly
   * by a host; otherwise it is read from the path on mount.
   */
  static get observedAttributes() {
    const rtnval = ["run-id"];
    return rtnval;
  }
  /**
   * Diagnostic accessor used by unit tests to inspect the view's
   * runtime state without scraping the DOM.
   */
  get detailState() {
    const rtnval = {
      runId: this._run_id,
      loading: this._loading,
      errored: this._errored,
      errorStatus: this._error_status,
      invalidId: this._invalid_id,
      streamStatus: this._stream_status,
      terminal: this._terminal,
      cancelPending: this._cancel_pending
    };
    return rtnval;
  }
  /**
   * Lifecycle hook -- resolve the run id, render the chrome,
   * fetch the initial snapshot (plus the projects collection for
   * the project display name), and open the live stream.
   */
  connectedCallback() {
    const attr_id = this.getAttribute("run-id");
    if (attr_id !== null && attr_id.length > 0) {
      this._run_id = attr_id;
    } else {
      this._run_id = run_id_from_path(window.location.pathname);
    }
    this._render_chrome();
    void this._load();
    void this._load_projects();
    return;
  }
  /**
   * Fetch the projects collection once and build the
   * id -> display-name map for the summary's project field. A
   * failed fetch leaves the map empty -- the field falls back to
   * the short project id.
   */
  async _load_projects() {
    const projects = await fetch_projects();
    if (projects === null) {
      this._project_names = {};
      return;
    }
    this._project_names = project_display_map(projects);
    if (this._run !== null) {
      this._render_body();
    }
    return;
  }
  /**
   * Resolve a project id to its display name, falling back to the
   * short form of the id when the projects collection did not
   * load or does not know the id. Never returns an empty string.
   *
   * @param project_id The run's project UUID.
   *
   * @returns A human-readable project label.
   */
  _project_display_name(project_id) {
    if (typeof project_id !== "string" || project_id.length === 0) {
      const rtnval2 = "\u2014";
      return rtnval2;
    }
    const known = this._project_names[project_id];
    if (typeof known === "string" && known.length > 0) {
      const rtnval2 = known;
      return rtnval2;
    }
    const rtnval = short_run_id(project_id);
    return rtnval;
  }
  /**
   * Lifecycle hook -- close the live SSE connection so a
   * navigation away from the run never leaks a connection.
   */
  disconnectedCallback() {
    this._close_stream();
    return;
  }
  /**
   * Fetch the initial run snapshot then -- when the run is not
   * already terminal -- open the live event stream. Exposed so
   * unit tests can await a load cycle.
   */
  async load() {
    await this._load();
    return;
  }
  async _load() {
    if (is_valid_run_id(this._run_id) === false) {
      this._invalid_id = true;
      this._loading = false;
      this._errored = false;
      this._render_body();
      return;
    }
    this._loading = true;
    this._errored = false;
    this._error_status = 0;
    this._render_body();
    let run = null;
    let error_status = 0;
    try {
      const url = RUNS_API_PATH2 + "/" + encodeURIComponent(this._run_id);
      const response = await fetch(url, {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      if (response.ok === false) {
        error_status = response.status;
        throw new Error("run fetch failed: HTTP " + String(response.status));
      }
      const body = await response.json();
      run = body;
    } catch (reason) {
      console.warn(
        "pychestrate.ui.runs.detail_fetch_failed",
        { reason: String(reason) }
      );
      if (error_status === 401) {
        emit_session_expired();
      }
      this._loading = false;
      this._errored = true;
      this._error_status = error_status;
      this._render_body();
      return;
    }
    this._run = run;
    this._loading = false;
    this._errored = false;
    this._error_status = 0;
    this._terminal = is_terminal_state(run.state);
    this._render_body();
    if (this._terminal === false) {
      this._open_stream();
    } else {
      void this._maybe_load_results();
    }
    return;
  }
  // The per-test results exist once the run has finished and its result
  // tree has been read; a test run that has not finished shows none yet.
  async _maybe_load_results() {
    if (is_test_run(this._run) === false || this._terminal === false || this._results.loaded === true || this._results.loading === true) {
      return;
    }
    await this._load_results(true);
    return;
  }
  async _load_results(reset) {
    const state = this._results;
    if (state.loading === true) {
      return;
    }
    if (reset === true) {
      state.items = [];
      state.page = 0;
      state.total = 0;
    }
    state.error_status = 0;
    state.error_network = false;
    state.loading = true;
    this._render_results();
    const next_page = state.page + 1;
    const url = RUNS_API_PATH2 + "/" + encodeURIComponent(this._run_id) + "/results?per_page=" + String(RESULTS_PAGE_SIZE) + "&page=" + String(next_page) + (state.failed_only === true ? "&failed=true" : "");
    try {
      const response = await fetch(url, {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      if (response.ok === true) {
        const body = await response.json();
        const items = body !== null && Array.isArray(body.items) ? body.items : [];
        const meta = body !== null && body.meta !== null && typeof body.meta === "object" ? body.meta : {};
        state.items = state.items.concat(items);
        state.total = typeof meta.total === "number" ? meta.total : state.items.length;
        state.by_result = meta.by_result !== null && typeof meta.by_result === "object" ? meta.by_result : {};
        state.page = next_page;
      } else {
        state.error_status = response.status;
        if (response.status === 401) {
          emit_session_expired();
        }
      }
    } catch (reason) {
      state.error_status = 0;
      state.error_network = true;
      console.warn(
        "pychestrate.ui.runs.results_fetch_failed",
        { reason: String(reason) }
      );
    }
    state.loading = false;
    state.loaded = true;
    this._render_results();
    return;
  }
  /**
   * POST the cancel request for this run after an explicit
   * confirmation. Drives the pending state on the cancel button,
   * surfaces status-specific failure messages through the cancel
   * notice, and re-fetches the run on success (and on a 409 --
   * the run's state moved under us either way). Exposed so unit
   * tests can await a cancel cycle.
   */
  async requestCancel() {
    await this._request_cancel();
    return;
  }
  async _request_cancel() {
    if (this._cancel_pending === true) {
      return;
    }
    const confirmed = await confirm_action(
      this,
      "Cancel this run? A cancellation request will be sent to the orchestrator.",
      "Yes, cancel the run"
    );
    if (confirmed !== true) {
      return;
    }
    this._cancel_pending = true;
    this._cancel_notice = null;
    this._render_body();
    this._render_cancel_notice();
    const url = RUNS_API_PATH2 + "/" + encodeURIComponent(this._run_id) + "/cancel";
    let response = null;
    try {
      response = await fetch(url, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json"
        },
        body: "{}"
      });
    } catch (reason) {
      console.warn(
        "pychestrate.ui.runs.cancel_request_failed",
        { reason: String(reason) }
      );
      this._cancel_pending = false;
      this._cancel_notice = {
        tone: "error",
        message: "Couldn't reach the server to cancel this run. Try again."
      };
      this._render_body();
      this._render_cancel_notice();
      return;
    }
    if (response.ok === true) {
      this._cancel_pending = false;
      this._cancel_notice = {
        tone: "ok",
        message: "Cancellation requested."
      };
      this._render_cancel_notice();
      await this._load();
      return;
    }
    let message = "Failed to cancel this run (HTTP " + String(response.status) + ").";
    if (response.status === 401) {
      emit_session_expired();
      message = "Your session has expired \u2014 sign in again.";
    }
    if (response.status === 403) {
      message = "You do not have permission to cancel runs.";
    }
    if (response.status === 409) {
      message = "This run can no longer be cancelled.";
      let problem = null;
      try {
        problem = await response.json();
      } catch (reason) {
        problem = null;
      }
      if (problem !== null && typeof problem === "object") {
        if (typeof problem.detail === "string" && problem.detail.length > 0) {
          message = problem.detail;
        } else if (typeof problem.reason === "string" && problem.reason.length > 0) {
          message = problem.reason;
        }
      }
    }
    this._cancel_pending = false;
    this._cancel_notice = {
      tone: "error",
      message
    };
    this._render_body();
    this._render_cancel_notice();
    if (response.status === 409) {
      await this._load();
    }
    return;
  }
  /**
   * Open the ``EventSource`` against the run's SSE event stream
   * and wire its handlers. A no-op when a stream is already
   * open or ``EventSource`` is unavailable.
   */
  _open_stream() {
    if (this._source !== null) {
      return;
    }
    if (typeof EventSource === "undefined") {
      return;
    }
    const url = RUNS_API_PATH2 + "/" + encodeURIComponent(this._run_id) + "/events";
    this._stream_status = "connecting";
    this._render_stream_banner();
    const source = new EventSource(url, { withCredentials: true });
    this._source = source;
    source.onopen = () => {
      this._stream_status = "open";
      this._render_stream_banner();
    };
    source.onmessage = (event) => {
      this._handle_stream_message(event);
    };
    source.onerror = () => {
      if (this._terminal === true) {
        this._close_stream();
        this._stream_status = "closed";
      } else {
        this._stream_status = "reconnecting";
      }
      this._render_stream_banner();
    };
    return;
  }
  /**
   * Close the live ``EventSource`` if one is open.
   */
  _close_stream() {
    if (this._source !== null) {
      this._source.close();
      this._source = null;
    }
    return;
  }
  /**
   * Parse one SSE message frame and apply it. Exposed so unit
   * tests can feed events without a real ``EventSource``.
   *
   * @param event The ``MessageEvent`` delivered by the stream.
   */
  handleStreamMessage(event) {
    this._handle_stream_message(event);
    return;
  }
  _handle_stream_message(event) {
    let parsed = null;
    try {
      parsed = JSON.parse(String(event.data));
    } catch (reason) {
      console.warn(
        "pychestrate.ui.runs.detail_event_parse_failed",
        { reason: String(reason) }
      );
      return;
    }
    if (parsed === null || typeof parsed.event_type !== "string") {
      return;
    }
    this._apply_event(parsed);
    return;
  }
  _apply_event(run_event) {
    if (run_event.event_type === "heartbeat") {
      return;
    }
    if (run_event.event_type === "state_changed") {
      if (this._run !== null && typeof run_event.state === "string") {
        this._run.state = run_event.state;
        if (run_event.terminal_outcome !== void 0 && run_event.terminal_outcome !== null) {
          this._run.terminal_outcome = run_event.terminal_outcome;
        }
        this._terminal = is_terminal_state(run_event.state);
      }
      this._render_body();
      if (this._terminal === true) {
        this._close_stream();
        this._stream_status = "closed";
        this._render_stream_banner();
        void this._maybe_load_results();
      }
      return;
    }
    if (run_event.event_type === "progress") {
      if (run_event.progress !== void 0 && run_event.progress !== null) {
        this._latest_progress = run_event.progress;
        this._render_progress(run_event.progress);
      }
      return;
    }
    if (run_event.event_type === "result_manifest") {
      if (run_event.manifest !== void 0 && run_event.manifest !== null) {
        this._latest_manifest = run_event.manifest;
        this._render_artifacts(run_event.manifest);
      }
      return;
    }
    return;
  }
  /**
   * Build the persistent chrome -- heading + the body region
   * the data render replaces.
   */
  _render_chrome() {
    const root = document.createElement("section");
    root.classList.add("pyc-run-detail");
    root.setAttribute("role", "region");
    root.setAttribute("aria-label", "Run detail");
    const heading = document.createElement("h1");
    heading.classList.add("pyc-run-detail__heading");
    heading.textContent = "Run detail";
    root.appendChild(heading);
    const back = document.createElement("a");
    back.classList.add("pyc-run-detail__back-link");
    back.setAttribute("href", "/runs");
    back.setAttribute("data-role", "back-link");
    keep_list_state_on_back(back, "/runs");
    back.textContent = "Back to runs";
    root.appendChild(back);
    const banner = document.createElement("p");
    banner.classList.add("pyc-run-detail__banner");
    banner.setAttribute("data-role", "stream-banner");
    banner.setAttribute("role", "status");
    banner.hidden = true;
    root.appendChild(banner);
    const cancel_notice = document.createElement("p");
    cancel_notice.classList.add("pyc-run-detail__notice");
    cancel_notice.setAttribute("data-role", "cancel-notice");
    cancel_notice.setAttribute("role", "status");
    cancel_notice.hidden = true;
    root.appendChild(cancel_notice);
    const body = document.createElement("div");
    body.classList.add("pyc-run-detail__body");
    body.setAttribute("data-role", "body");
    root.appendChild(body);
    this._root = root;
    this.replaceChildren(root);
    return;
  }
  /**
   * Re-render the body region from the current run snapshot,
   * driving the loading / error / loaded states.
   */
  _render_body() {
    if (this._root === null) {
      return;
    }
    const body = this._root.querySelector('[data-role="body"]');
    if (body === null) {
      return;
    }
    if (this._loading === true) {
      const loading = document.createElement("p");
      loading.classList.add("pyc-run-detail__status");
      loading.setAttribute("data-role", "loading-state");
      loading.textContent = "Loading run\u2026";
      body.replaceChildren(loading);
      return;
    }
    if (this._invalid_id === true || this._errored === true && this._error_status === 404) {
      const missing = document.createElement("p");
      missing.classList.add("pyc-run-detail__status");
      missing.setAttribute("data-role", "not-found-state");
      const missing_text = document.createElement("span");
      missing_text.textContent = "No run with this id. ";
      missing.appendChild(missing_text);
      const runs_link = document.createElement("a");
      runs_link.classList.add("pyc-run-detail__status-link");
      runs_link.setAttribute("href", "/runs");
      runs_link.textContent = "Back to runs";
      missing.appendChild(runs_link);
      body.replaceChildren(missing);
      return;
    }
    if (this._errored === true || this._run === null) {
      const error = document.createElement("p");
      error.classList.add(
        "pyc-run-detail__status",
        "pyc-run-detail__status--error"
      );
      error.setAttribute("data-role", "error-state");
      const error_status = this._error_status;
      if (error_status === 401) {
        const expired_text = document.createElement("span");
        expired_text.textContent = "Your session has expired \u2014 sign in again. ";
        error.appendChild(expired_text);
        const login_link = document.createElement("a");
        login_link.classList.add("pyc-run-detail__status-link");
        login_link.setAttribute("href", login_next_url());
        login_link.textContent = "Sign in";
        error.appendChild(login_link);
      } else if (error_status === 403) {
        error.textContent = "You don't have access to runs.";
      } else if (error_status === 0) {
        error.textContent = "Couldn't reach the server. Check your connection and try refreshing.";
      } else {
        error.textContent = "Failed to load this run. Try refreshing.";
      }
      body.replaceChildren(error);
      return;
    }
    const fragment = document.createDocumentFragment();
    fragment.appendChild(this._build_summary(this._run));
    const progress_section = document.createElement("section");
    progress_section.classList.add("pyc-run-detail__progress");
    progress_section.setAttribute("data-role", "progress-section");
    progress_section.setAttribute("role", "region");
    progress_section.setAttribute("aria-label", "Progress");
    fragment.appendChild(progress_section);
    const results_section = document.createElement("section");
    results_section.classList.add("pyc-run-detail__results");
    results_section.setAttribute("data-role", "results-section");
    results_section.setAttribute("role", "region");
    results_section.setAttribute("aria-label", "Test results");
    fragment.appendChild(results_section);
    const artifacts_section = document.createElement("section");
    artifacts_section.classList.add("pyc-run-detail__artifacts");
    artifacts_section.setAttribute("data-role", "artifacts-section");
    artifacts_section.setAttribute("role", "region");
    artifacts_section.setAttribute("aria-label", "Artifacts");
    fragment.appendChild(artifacts_section);
    body.replaceChildren(fragment);
    this._render_results();
    let progress = this._latest_progress;
    if (progress === null) {
      const summary = this._run.progress_summary;
      if (summary !== void 0 && summary !== null) {
        progress = summary;
      }
    }
    if (progress !== null) {
      this._render_progress(progress);
    }
    let manifest = this._latest_manifest;
    if (manifest === null) {
      manifest = resolve_result_manifest(this._run);
    }
    if (manifest !== null) {
      this._render_artifacts(manifest);
    } else if (this._terminal === true) {
      this._render_artifacts_placeholder();
    }
    return;
  }
  _render_results() {
    if (this._root === null) {
      return;
    }
    const section = this._root.querySelector('[data-role="results-section"]');
    if (section === null) {
      return;
    }
    const state = this._results;
    if (is_test_run(this._run) === false || this._terminal === false || state.loaded === false && state.loading === false) {
      section.replaceChildren();
      return;
    }
    const heading = document.createElement("h2");
    heading.classList.add("pyc-run-detail__section-heading");
    heading.textContent = "Test results";
    section.replaceChildren(heading);
    if (state.error_status !== 0 || state.error_network === true) {
      const failed = document.createElement("p");
      failed.classList.add("pyc-run-detail__status", "pyc-run-detail__status--error");
      failed.setAttribute("data-role", "results-error");
      failed.textContent = state.error_status === 403 ? "You don't have access to test results." : "Couldn't load the test results.";
      section.appendChild(failed);
      return;
    }
    if (state.loading === true && state.items.length === 0) {
      const loading = document.createElement("p");
      loading.classList.add("pyc-run-detail__rollup");
      loading.setAttribute("data-role", "results-loading");
      loading.textContent = "Loading test results\u2026";
      section.appendChild(loading);
      return;
    }
    const counted = count_problem_results(state.by_result);
    if (counted.problems + counted.quiet === 0) {
      const none = document.createElement("p");
      none.classList.add("pyc-run-detail__rollup");
      none.setAttribute("data-role", "results-empty");
      none.textContent = "No individual test results were recorded for this run.";
      section.appendChild(none);
      return;
    }
    const summary = document.createElement("p");
    summary.classList.add("pyc-run-detail__rollup");
    summary.setAttribute("data-role", "results-summary");
    summary.textContent = results_summary_text(state.by_result);
    section.appendChild(summary);
    if (counted.problems > 0 && counted.quiet > 0) {
      const toggle = document.createElement("mj-button");
      toggle.classList.add("pyc-run-detail__results-toggle");
      toggle.setAttribute("type", "button");
      toggle.setAttribute("data-role", "results-filter");
      toggle.textContent = state.failed_only === true ? "Show all tests" : "Show failed tests only";
      toggle.addEventListener("click", () => {
        state.failed_only = state.failed_only === false;
        void this._load_results(true);
      });
      section.appendChild(toggle);
    }
    const list = document.createElement("ul");
    list.classList.add("pyc-run-detail__result-list");
    list.setAttribute("data-role", "results-list");
    let opened = false;
    for (const item of state.items) {
      const row = this._build_result_row(item, opened === false);
      if (item.problems.length > 0) {
        opened = true;
      }
      list.appendChild(row);
    }
    section.appendChild(list);
    if (state.items.length < state.total) {
      const more = document.createElement("mj-button");
      more.classList.add("pyc-run-detail__results-more");
      more.setAttribute("type", "button");
      more.setAttribute("data-role", "results-more");
      more.textContent = "Show more (" + String(state.total - state.items.length) + " left)";
      if (state.loading === true) {
        more.toggleAttribute("disabled", true);
      }
      more.addEventListener("click", () => {
        void this._load_results(false);
      });
      section.appendChild(more);
    }
    return;
  }
  // One test: a plain row when it left nothing to read, otherwise a
  // disclosure whose first failing test starts open.
  _build_result_row(item, open_first_problem) {
    const result = typeof item.result === "string" ? item.result : "UNSET";
    const problems = Array.isArray(item.problems) ? item.problems : [];
    const line = document.createElement(problems.length > 0 ? "summary" : "div");
    line.classList.add("pyc-run-detail__result-line");
    const chip = document.createElement("span");
    chip.classList.add("pyc-run-detail__result-chip");
    chip.setAttribute("data-tone", result_tone(result));
    chip.textContent = RESULT_LABELS[result] !== void 0 ? RESULT_LABELS[result] : result.toLowerCase();
    line.appendChild(chip);
    const name = document.createElement("span");
    name.classList.add("pyc-run-detail__result-name");
    name.textContent = String(item.test_name);
    line.appendChild(name);
    const took = format_test_duration(item.duration_seconds);
    if (took.length > 0) {
      const duration = document.createElement("span");
      duration.classList.add("pyc-run-detail__result-duration");
      duration.textContent = took;
      line.appendChild(duration);
    }
    const row = document.createElement("li");
    row.classList.add("pyc-run-detail__result");
    row.setAttribute("data-result", result);
    if (problems.length === 0) {
      row.appendChild(line);
      return row;
    }
    const details = document.createElement("details");
    details.classList.add("pyc-run-detail__result-details");
    details.setAttribute("data-role", "result-details");
    if (open_first_problem === true) {
      details.open = true;
    }
    details.appendChild(line);
    for (const problem of problems) {
      details.appendChild(this._build_problem(problem));
    }
    row.appendChild(details);
    return row;
  }
  _build_problem(problem) {
    const block = document.createElement("div");
    block.classList.add("pyc-run-detail__problem");
    block.setAttribute("data-kind", String(problem.kind));
    const message = document.createElement("pre");
    message.classList.add("pyc-run-detail__problem-message");
    message.setAttribute("data-role", "problem-message");
    const kind_word = problem.kind === "warning" ? "Warning" : problem.kind === "error" ? "Error" : "Failure";
    message.textContent = (String(problem.type).length > 0 ? String(problem.type) : kind_word) + (String(problem.message).length > 0 ? ": " + String(problem.message) : "");
    block.appendChild(message);
    const frames = Array.isArray(problem.frames) ? problem.frames : [];
    if (frames.length > 0) {
      const stack = document.createElement("details");
      stack.classList.add("pyc-run-detail__stack");
      const label = document.createElement("summary");
      label.textContent = "Stack (" + String(frames.length) + (frames.length === 1 ? " frame)" : " frames)");
      stack.appendChild(label);
      for (const frame of frames) {
        const where = document.createElement("div");
        where.classList.add("pyc-run-detail__frame-where");
        where.textContent = String(frame.file) + (typeof frame.line === "number" ? ":" + String(frame.line) : "") + (String(frame.scope).length > 0 ? " \xB7 " + String(frame.scope) : "");
        stack.appendChild(where);
        if (Array.isArray(frame.code) && frame.code.length > 0) {
          const code = document.createElement("pre");
          code.classList.add("pyc-run-detail__frame-code");
          code.textContent = frame.code.join("\n");
          stack.appendChild(code);
        }
      }
      block.appendChild(stack);
    }
    return block;
  }
  /**
   * Render the artifacts section for a terminal run whose
   * snapshot carries no result manifest -- the heading plus an
   * explicit "nothing recorded" note, so a finished run never
   * shows a silently empty pane.
   */
  _render_artifacts_placeholder() {
    if (this._root === null) {
      return;
    }
    const section = this._root.querySelector('[data-role="artifacts-section"]');
    if (section === null) {
      return;
    }
    const heading = document.createElement("h2");
    heading.classList.add("pyc-run-detail__section-heading");
    heading.textContent = "Artifacts";
    const empty = document.createElement("p");
    empty.classList.add("pyc-run-detail__artifact-empty");
    empty.setAttribute("data-role", "artifacts-empty");
    empty.textContent = "No artifacts recorded for this run.";
    section.replaceChildren(heading, empty);
    return;
  }
  /**
   * Update the cancel-outcome notice from ``_cancel_notice`` --
   * hidden when there is nothing to report.
   */
  _render_cancel_notice() {
    if (this._root === null) {
      return;
    }
    const notice = this._root.querySelector('[data-role="cancel-notice"]');
    if (notice === null || notice instanceof HTMLElement === false) {
      return;
    }
    const el = notice;
    if (this._cancel_notice === null) {
      el.hidden = true;
      el.textContent = "";
      return;
    }
    el.hidden = false;
    el.setAttribute("data-tone", this._cancel_notice.tone);
    el.textContent = this._cancel_notice.message;
    return;
  }
  /**
   * Build the run summary block -- identity, state badge,
   * dispatch attempt, timestamps, and terminal outcome.
   *
   * @param run The current run snapshot.
   *
   * @returns A populated summary section element.
   */
  _build_summary(run) {
    const section = document.createElement("section");
    section.classList.add("pyc-run-detail__summary");
    section.setAttribute("role", "region");
    section.setAttribute("aria-label", "Run summary");
    const id_row = document.createElement("div");
    id_row.classList.add("pyc-run-detail__id-row");
    const id_value = document.createElement("span");
    id_value.classList.add("pyc-run-detail__run-id");
    id_value.setAttribute("data-role", "run-id");
    id_value.textContent = short_run_id(run.run_id);
    set_entity_title(typeof run.job_name === "string" && run.job_name.trim().length > 0 ? run.job_name.trim() + " " + short_run_id(run.run_id) : "Run " + short_run_id(run.run_id));
    id_value.title = run.run_id;
    id_row.appendChild(id_value);
    const badge = document.createElement("mj-chip");
    badge.classList.add("pyc-run-detail__badge");
    badge.setAttribute("data-role", "state-badge");
    badge.setAttribute("data-tone", state_badge_tone(run.state));
    badge.textContent = state_label(run.state);
    id_row.appendChild(badge);
    if (is_terminal_state(run.state) === false) {
      const cancel_button = document.createElement("mj-button");
      cancel_button.classList.add("pyc-run-detail__cancel-button");
      cancel_button.setAttribute("type", "button");
      cancel_button.setAttribute("data-role", "cancel-button");
      if (this._cancel_pending === true) {
        cancel_button.textContent = "Cancelling\u2026";
        cancel_button.setAttribute("disabled", "");
      } else {
        cancel_button.textContent = "Cancel run";
      }
      cancel_button.addEventListener("click", () => {
        void this._request_cancel();
      });
      id_row.appendChild(cancel_button);
    }
    section.appendChild(id_row);
    const waiting = waiting_for_pod_message(run);
    if (waiting !== null) {
      const banner = document.createElement("p");
      banner.classList.add("pyc-run-detail__banner");
      banner.setAttribute("data-role", "waiting-for-pod");
      banner.setAttribute("data-tone", waiting.tone);
      banner.setAttribute("role", "status");
      banner.textContent = waiting.text;
      section.appendChild(banner);
    }
    const grid = document.createElement("dl");
    grid.classList.add("pyc-run-detail__grid");
    this._append_field(
      grid,
      "Project",
      this._project_display_name(run.project_id),
      run.project_id
    );
    const assigned = run.assigned_client;
    if (assigned !== null && assigned !== void 0 && typeof assigned.pod_name === "string" && assigned.pod_name.length > 0) {
      this._append_field(grid, "Pod", assigned.pod_name, run.pod_id);
    } else {
      this._append_field(grid, "Pod", run.pod_id);
    }
    this._append_field(grid, "Job type", run.job_type);
    const job_name = run.job_name;
    if (job_name !== void 0 && job_name !== null && job_name.length > 0) {
      this._append_field(grid, "Job name", job_name);
    }
    if (typeof run.triggered_by === "string" && run.triggered_by.length > 0) {
      this._append_field(grid, "Triggered by", run.triggered_by);
    }
    const attempt_field = document.createElement("div");
    attempt_field.classList.add("pyc-run-detail__field");
    const attempt_term = document.createElement("dt");
    attempt_term.textContent = "Dispatch attempt";
    const attempt_def = document.createElement("dd");
    attempt_def.setAttribute("data-role", "dispatch-attempt");
    const attempt = run.current_dispatch_attempt_id;
    if (attempt !== void 0 && attempt !== null && attempt.length > 0) {
      attempt_def.textContent = attempt;
    } else {
      attempt_def.textContent = "\u2014";
    }
    attempt_field.appendChild(attempt_term);
    attempt_field.appendChild(attempt_def);
    grid.appendChild(attempt_field);
    this._append_field(grid, "Created", format_timestamp(run.created_at));
    this._append_field(grid, "Dispatched", format_timestamp(run.dispatched_at));
    this._append_field(grid, "Started", format_timestamp(run.started_at));
    this._append_field(grid, "Completed", format_timestamp(run.completed_at));
    const outcome_field = document.createElement("div");
    outcome_field.classList.add("pyc-run-detail__field");
    const outcome_term = document.createElement("dt");
    outcome_term.textContent = "Terminal outcome";
    const outcome_def = document.createElement("dd");
    outcome_def.setAttribute("data-role", "terminal-outcome");
    const outcome = run.terminal_outcome;
    if (outcome !== void 0 && outcome !== null && outcome.length > 0) {
      outcome_def.textContent = outcome;
    } else {
      outcome_def.textContent = "\u2014";
    }
    outcome_field.appendChild(outcome_term);
    outcome_field.appendChild(outcome_def);
    grid.appendChild(outcome_field);
    const reason = run.outcome_reason;
    if (typeof reason === "string" && reason.length > 0) {
      this._append_field(grid, "Reason", reason);
      const reason_def = grid.lastElementChild.querySelector("dd");
      if (reason_def !== null) {
        reason_def.setAttribute("data-role", "outcome-reason");
        reason_def.classList.add("pyc-run-detail__outcome-reason");
      }
    }
    section.appendChild(grid);
    return section;
  }
  /**
   * Append one labelled field to a definition-list grid. Absent
   * values render as an em dash so a null field never shows as a
   * blank cell.
   *
   * @param grid The ``<dl>`` to append into.
   * @param label The field's display label.
   * @param value The field's display value.
   * @param title_value Optional hover title (e.g. the full UUID
   *                    behind a display name).
   */
  _append_field(grid, label, value, title_value) {
    const field = document.createElement("div");
    field.classList.add("pyc-run-detail__field");
    const term = document.createElement("dt");
    term.textContent = label;
    const def = document.createElement("dd");
    if (value === void 0 || value === null || String(value).length === 0) {
      def.textContent = "\u2014";
    } else {
      def.textContent = String(value);
    }
    if (typeof title_value === "string" && title_value.length > 0) {
      def.title = title_value;
    }
    field.appendChild(term);
    field.appendChild(def);
    grid.appendChild(field);
    return;
  }
  /**
   * Render the progress section from a ``ProgressSummary``
   * roll-up -- pass/fail/total counts plus a progress bar.
   *
   * @param progress A ``ProgressSummary`` payload.
   */
  _render_progress(progress) {
    if (this._root === null) {
      return;
    }
    const section = this._root.querySelector('[data-role="progress-section"]');
    if (section === null) {
      return;
    }
    const heading = document.createElement("h2");
    heading.classList.add("pyc-run-detail__section-heading");
    heading.textContent = "Progress";
    section.replaceChildren(heading);
    if (is_test_run(this._run) === true && has_test_counts(progress) === true) {
      const total = progress.tests_total;
      const counts = document.createElement("div");
      counts.classList.add("pyc-run-detail__counts");
      this._append_count(counts, "Passed", coerce_count(progress.tests_passed), "ok");
      this._append_count(counts, "Failed", coerce_count(progress.tests_failed), "error");
      this._append_count(counts, "Errored", coerce_count(progress.tests_errored), "error");
      this._append_count(counts, "Skipped", coerce_count(progress.tests_skipped), "warn");
      if (typeof total === "number") {
        this._append_count(counts, "Total", total, "neutral");
      }
      section.appendChild(counts);
    }
    const phase = progress.phase;
    const status_text = progress.status;
    const has_phase = typeof phase === "string" && phase.length > 0;
    const has_status = typeof status_text === "string" && status_text.length > 0;
    if (has_phase === true || has_status === true) {
      const phase_el = document.createElement("p");
      phase_el.classList.add("pyc-run-detail__progress-phase");
      phase_el.setAttribute("data-role", "progress-phase");
      const parts = [];
      if (has_phase === true) {
        parts.push("Phase: " + phase);
      }
      if (has_status === true) {
        parts.push("Status: " + status_text);
      }
      phase_el.textContent = parts.join(" \xB7 ");
      section.appendChild(phase_el);
    }
    const percent = progress_percent(progress);
    const bar = document.createElement("div");
    bar.classList.add("pyc-run-detail__bar");
    bar.setAttribute("data-role", "progress-bar");
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-valuemin", "0");
    bar.setAttribute("aria-valuemax", "100");
    bar.setAttribute("aria-valuenow", String(Math.round(percent)));
    bar.setAttribute("aria-label", "Run progress");
    bar.setAttribute("aria-valuetext", String(Math.round(percent)) + "% complete");
    const fill = document.createElement("div");
    fill.classList.add("pyc-run-detail__bar-fill");
    fill.setAttribute("data-tone", progress_bar_tone(this._run));
    fill.style.width = String(percent) + "%";
    bar.appendChild(fill);
    section.appendChild(bar);
    const notes = progress.notes;
    if (notes !== void 0 && notes !== null && notes.length > 0) {
      const notes_el = document.createElement("p");
      notes_el.classList.add("pyc-run-detail__progress-notes");
      notes_el.setAttribute("data-role", "progress-notes");
      notes_el.textContent = notes;
      section.appendChild(notes_el);
    }
    return;
  }
  /**
   * Append one labelled count chip to the progress counts row.
   *
   * @param container The counts container element.
   * @param label The count's display label.
   * @param value The numeric count.
   * @param tone Coarse tone driving the chip color.
   */
  _append_count(container, label, value, tone) {
    const chip = document.createElement("span");
    chip.classList.add("pyc-run-detail__count");
    chip.setAttribute("data-tone", tone);
    const count = document.createElement("strong");
    count.textContent = String(value);
    const caption = document.createElement("span");
    caption.textContent = label;
    chip.appendChild(count);
    chip.appendChild(caption);
    container.appendChild(chip);
    return;
  }
  /**
   * Render the artifacts section from a ``ResultManifest`` --
   * the pass/fail rollup plus a list of artifact links with the
   * HTML test summary surfaced first.
   *
   * @param manifest A ``ResultManifest`` payload.
   */
  _render_artifacts(manifest) {
    if (this._root === null) {
      return;
    }
    const section = this._root.querySelector('[data-role="artifacts-section"]');
    if (section === null) {
      return;
    }
    const heading = document.createElement("h2");
    heading.classList.add("pyc-run-detail__section-heading");
    heading.textContent = "Artifacts";
    const rollup = document.createElement("p");
    rollup.classList.add("pyc-run-detail__rollup");
    rollup.setAttribute("data-role", "artifacts-rollup");
    if (is_test_run(this._run) === true) {
      const passed = manifest.tests_passed;
      const failed = manifest.tests_failed;
      const passed_text = passed === void 0 || passed === null ? 0 : passed;
      const failed_text = failed === void 0 || failed === null ? 0 : failed;
      rollup.textContent = "Outcome " + manifest.terminal_outcome + " \xB7 " + String(passed_text) + " passed \xB7 " + String(failed_text) + " failed";
    } else {
      rollup.textContent = "Outcome " + manifest.terminal_outcome;
    }
    const list = document.createElement("ul");
    list.classList.add("pyc-run-detail__artifact-list");
    list.setAttribute("data-role", "artifact-list");
    const artifacts = manifest_artifacts(manifest);
    if (artifacts.length === 0) {
      const empty = document.createElement("li");
      empty.classList.add("pyc-run-detail__artifact-empty");
      empty.textContent = "No artifacts recorded for this run.";
      list.appendChild(empty);
    } else {
      for (const artifact of artifacts) {
        const item = document.createElement("li");
        item.classList.add("pyc-run-detail__artifact");
        const link = document.createElement("a");
        link.classList.add("pyc-run-detail__artifact-link");
        link.setAttribute(
          "href",
          artifact_url(this._run_id, artifact.path)
        );
        link.setAttribute("rel", "noopener noreferrer");
        link.textContent = artifact.label;
        if (artifact.path.endsWith("testsummary.html") === true) {
          link.setAttribute("data-role", "summary-link");
        }
        item.appendChild(link);
        const path_hint = document.createElement("span");
        path_hint.classList.add("pyc-run-detail__artifact-path");
        path_hint.textContent = artifact.path;
        item.appendChild(path_hint);
        list.appendChild(item);
      }
    }
    section.replaceChildren(heading, rollup, list);
    return;
  }
  /**
   * Update the consolidated stream-status banner. Shows a
   * reconnecting affordance while the stream is down and a
   * "live updates ended" note once a terminal run's stream
   * closes.
   */
  _render_stream_banner() {
    if (this._root === null) {
      return;
    }
    const banner = this._root.querySelector('[data-role="stream-banner"]');
    if (banner === null || banner instanceof HTMLElement === false) {
      return;
    }
    const el = banner;
    if (this._stream_status === "reconnecting") {
      el.hidden = false;
      el.setAttribute("data-tone", "warn");
      el.textContent = "Live updates interrupted \u2014 reconnecting\u2026";
      return;
    }
    if (this._stream_status === "closed" && this._terminal === true) {
      el.hidden = false;
      el.setAttribute("data-tone", "neutral");
      el.textContent = "Run finished \u2014 live updates ended.";
      return;
    }
    el.hidden = true;
    el.textContent = "";
    return;
  }
};

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/pyc-runs-bundle/work-queues-view.js
var WORK_QUEUES_API_PATH = "/api/v1/work-queues";
var POLL_INTERVAL_MS2 = 5e3;
function format_wait(seconds) {
  if (typeof seconds !== "number" || Number.isFinite(seconds) === false || seconds < 0) {
    const rtnval2 = "\u2014";
    return rtnval2;
  }
  if (seconds < 1) {
    const rtnval2 = "< 1s";
    return rtnval2;
  }
  const total = Math.round(seconds);
  if (total < 60) {
    const rtnval2 = String(total) + "s";
    return rtnval2;
  }
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  if (mins < 60) {
    const rtnval2 = String(mins) + "m " + String(secs) + "s";
    return rtnval2;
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
var PycWorkQueues = class extends HTMLElement {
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
    }, POLL_INTERVAL_MS2);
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
      const ts = parse_timestamp(data.generated_at) || /* @__PURE__ */ new Date();
      this._refresh_stamp.textContent = "as of " + format_clock_instant(ts) + " \xB7 auto-refresh 5s";
      this._refresh_stamp.hidden = false;
    }
    if (this._transport_badge !== null) {
      const status = summary.transport_status || "degraded";
      const name = summary.transport_name || "none";
      const label = status === "ok" ? "Dispatch queue: active (" + name + ")" : "Dispatch queue: degraded (not configured)";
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
        detail: summary.oldest_queued_wait_seconds !== null && summary.oldest_queued_wait_seconds !== void 0 ? "Oldest wait: " + format_wait(summary.oldest_queued_wait_seconds) : "No backlog",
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
};

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/pyc-runs-bundle/index.entry.js
var ORCHESTRATION_GROUP_ID = "orchestration";
var RUNS_READ_PERMISSION = "system:runs.read";
var RUNS_ROUTE = "/runs";
var WORK_QUEUES_ROUTE = "/work-queues";
var RUNS_LIST_TAG = "pyc-runs-list";
var RUN_DETAIL_TAG = "pyc-run-detail";
var WORK_QUEUES_TAG = "pyc-work-queues";
var RUNS_STYLESHEET_HREF = "/static/javascript/pyc-runs-bundle/pyc-runs-bundle.css";
function ensure_runs_stylesheet() {
  if (typeof document === "undefined") {
    return;
  }
  const selector = 'link[data-pyc-bundle="pyc-runs-bundle"]';
  if (document.head.querySelector(selector) !== null) {
    return;
  }
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = RUNS_STYLESHEET_HREF;
  link.setAttribute("data-pyc-bundle", "pyc-runs-bundle");
  document.head.appendChild(link);
  return;
}
var RUNS_ENTRY = {
  entryId: "orchestration.runs",
  label: "Runs",
  route: RUNS_ROUTE,
  requiredPermissions: [RUNS_READ_PERMISSION],
  group: ORCHESTRATION_GROUP_ID
};
function register_runs_sidebar(sidebar) {
  sidebar.registerGroup({
    groupId: ORCHESTRATION_GROUP_ID,
    label: "Orchestration",
    requiredPermissions: [RUNS_READ_PERMISSION]
  });
  sidebar.registerEntry(RUNS_ENTRY);
  return;
}
function define_runs_list_element() {
  if (typeof customElements === "undefined") {
    return;
  }
  if (customElements.get(RUNS_LIST_TAG) === void 0) {
    customElements.define(RUNS_LIST_TAG, PycRunsList);
  }
  if (customElements.get(RUN_DETAIL_TAG) === void 0) {
    customElements.define(RUN_DETAIL_TAG, PycRunDetail);
  }
  if (customElements.get(WORK_QUEUES_TAG) === void 0) {
    customElements.define(WORK_QUEUES_TAG, PycWorkQueues);
  }
  return;
}
function classify_runs_route(path) {
  if (typeof path !== "string") {
    const rtnval2 = "none";
    return rtnval2;
  }
  let working = path;
  const query_index = working.indexOf("?");
  if (query_index >= 0) {
    working = working.slice(0, query_index);
  }
  if (working === RUNS_ROUTE || working === RUNS_ROUTE + "/") {
    const rtnval2 = "list";
    return rtnval2;
  }
  if (working === WORK_QUEUES_ROUTE || working === WORK_QUEUES_ROUTE + "/") {
    const rtnval2 = "work-queues";
    return rtnval2;
  }
  const detail_id = run_id_from_path(working);
  if (detail_id.length > 0) {
    const rtnval2 = "detail";
    return rtnval2;
  }
  const rtnval = "none";
  return rtnval;
}
function mount_runs_view_if_active() {
  if (typeof document === "undefined") {
    return;
  }
  const route = classify_runs_route(window.location.pathname);
  if (route === "none") {
    return;
  }
  const main = document.querySelector("pyc-site-shell main.pyc-site-shell__main");
  if (main === null) {
    return;
  }
  let target_tag = RUNS_LIST_TAG;
  if (route === "detail") {
    target_tag = RUN_DETAIL_TAG;
  } else if (route === "work-queues") {
    target_tag = WORK_QUEUES_TAG;
  }
  const existing = main.querySelector(target_tag);
  if (existing !== null) {
    return;
  }
  define_runs_list_element();
  ensure_runs_stylesheet();
  const view = document.createElement(target_tag);
  main.replaceChildren(view);
  return;
}
function _register_against(handle) {
  mount_runs_view_if_active();
  return;
}
function _boot() {
  define_runs_list_element();
  const target = window;
  const handle = target.pychestrateShell;
  if (handle !== void 0 && handle.sidebar !== void 0) {
    _register_against(handle);
    return;
  }
  queueMicrotask(() => {
    const retry = target.pychestrateShell;
    if (retry !== void 0 && retry.sidebar !== void 0) {
      _register_against(retry);
      return;
    }
    console.warn(
      "pychestrate.ui.runs.bundle_no_shell_handle",
      {
        reason: "window.pychestrateShell missing after microtask retry"
      }
    );
  });
  return;
}
if (typeof window !== "undefined") {
  _boot();
}
export {
  PycRunDetail,
  PycRunsList,
  PycWorkQueues,
  artifact_url,
  classify_runs_route,
  define_runs_list_element,
  ensure_runs_stylesheet,
  is_terminal_state,
  is_valid_run_id,
  manifest_artifacts,
  mount_runs_view_if_active,
  progress_percent,
  register_runs_sidebar,
  run_id_from_path
};
