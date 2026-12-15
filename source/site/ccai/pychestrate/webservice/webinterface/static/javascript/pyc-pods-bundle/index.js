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

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/shared/empty-state.js
function build_empty_state({ class_name, message, next_step, link, inline, role }) {
  const paragraph = document.createElement(inline === true ? "span" : "p");
  if (typeof class_name === "string" && class_name.length > 0) {
    paragraph.classList.add(class_name);
  }
  paragraph.setAttribute("data-role", "empty-state");
  if (typeof role === "string" && role.length > 0) {
    paragraph.setAttribute("role", role);
  }
  const words = [message];
  if (typeof next_step === "string" && next_step.length > 0) {
    words.push(next_step);
  }
  paragraph.appendChild(document.createTextNode(words.join(" ")));
  if (link !== void 0 && link !== null) {
    paragraph.appendChild(document.createTextNode(" "));
    const anchor = document.createElement("a");
    if (typeof link.class_name === "string" && link.class_name.length > 0) {
      anchor.classList.add(link.class_name);
    }
    anchor.setAttribute("href", link.href);
    anchor.setAttribute("data-role", "empty-state-link");
    anchor.textContent = link.label;
    paragraph.appendChild(anchor);
  }
  return paragraph;
}
function show_no_projects(region, { link_class_name }) {
  region.replaceChildren(
    build_empty_state({
      inline: true,
      message: "No projects exist yet.",
      next_step: "This page works inside a project, so create one first.",
      link: { href: "/projects/create", label: "Create a project", class_name: link_class_name }
    })
  );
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

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/pyc-pods-bundle/pods-list-view.js
var DEFAULT_PER_PAGE = 25;
var PROJECTS_API_PATH = "/api/v1/projects";
var PROJECTS_LIST_URL = PROJECTS_API_PATH + "?per_page=500";
function build_pod_definitions_url(project_id) {
  const rtnval = PROJECTS_API_PATH + "/" + encodeURIComponent(project_id) + "/pod-definitions";
  return rtnval;
}
function build_pod_definition_url(project_id, pod_id) {
  const rtnval = build_pod_definitions_url(project_id) + "/" + encodeURIComponent(pod_id);
  return rtnval;
}
function short_id(pod_id) {
  if (typeof pod_id !== "string" || pod_id.length === 0) {
    const rtnval2 = "";
    return rtnval2;
  }
  const dash_index = pod_id.indexOf("-");
  if (dash_index <= 0) {
    const rtnval2 = pod_id;
    return rtnval2;
  }
  const rtnval = pod_id.slice(0, dash_index);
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
function format_clock_time(date) {
  const rtnval = format_clock_instant(date);
  return rtnval;
}
function member_count(spec) {
  if (spec === null || spec === void 0) {
    const rtnval2 = 0;
    return rtnval2;
  }
  const members = spec["members"];
  if (Array.isArray(members) === true) {
    const rtnval2 = members.length;
    return rtnval2;
  }
  const rtnval = 0;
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
function announce_session_expired() {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(
    new CustomEvent("pyc-session-401", {
      bubbles: false,
      detail: {}
    })
  );
  return;
}
function pods_load_message_for_status(status) {
  if (status === 401) {
    const rtnval2 = "Your session has expired \u2014 sign in again to continue.";
    return rtnval2;
  }
  if (status === 403) {
    const rtnval2 = "You don't have access to pods.";
    return rtnval2;
  }
  if (status === 404) {
    const rtnval2 = "This project was not found \u2014 it may have been removed.";
    return rtnval2;
  }
  if (status === 0) {
    const rtnval2 = "Couldn't reach the service \u2014 check your connection and retry.";
    return rtnval2;
  }
  const rtnval = "Failed to load pods (HTTP " + String(status) + "). Try refreshing.";
  return rtnval;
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
async function load_projects() {
  let status = 0;
  let ok = false;
  let projects = [];
  try {
    const response = await fetch(PROJECTS_LIST_URL, {
      method: "GET",
      credentials: "same-origin",
      headers: { Accept: "application/json" }
    });
    status = response.status;
    ok = response.ok;
    if (ok === true) {
      const body = await response.json();
      projects = extract_projects(body);
    }
  } catch (reason) {
    console.warn(
      "pychestrate.ui.fleet.projects_fetch_failed",
      { reason: String(reason) }
    );
  }
  if (status === 401) {
    announce_session_expired();
  }
  const rtnval = { ok, status, projects };
  return rtnval;
}
function project_display_map(projects) {
  const rtnval = {};
  if (Array.isArray(projects) === false) {
    return rtnval;
  }
  for (const project of projects) {
    if (project === null || typeof project !== "object") {
      continue;
    }
    if (typeof project.project_id !== "string" || project.project_id.length === 0) {
      continue;
    }
    rtnval[project.project_id] = project.display_name;
  }
  return rtnval;
}
var PycPodsList = class extends HTMLElement {
  _pager;
  _state;
  _pods;
  _projects;
  _projectsAvailable;
  _projectsNoticeKind;
  _root;
  _table_region;
  _projects_notice_region;
  _stamp_region;
  constructor() {
    super();
    this._state = {
      projectFilter: "",
      page: page_from_query(),
      perPage: DEFAULT_PER_PAGE,
      total: 0,
      loading: false,
      errored: false,
      errorStatus: 0,
      needsProject: true
    };
    this._pods = [];
    this._projects = [];
    this._projectsAvailable = false;
    this._projectsNoticeKind = "";
    this._root = null;
    this._table_region = null;
    this._projects_notice_region = null;
    this._stamp_region = null;
    this._pager = null;
  }
  /**
   * Diagnostic accessor used by unit tests to inspect the
   * filter + pagination state without scraping the DOM.
   */
  get listState() {
    const rtnval = {
      projectFilter: this._state.projectFilter,
      page: this._state.page,
      perPage: this._state.perPage,
      total: this._state.total,
      loading: this._state.loading,
      errored: this._state.errored,
      errorStatus: this._state.errorStatus,
      needsProject: this._state.needsProject
    };
    return rtnval;
  }
  /**
   * Lifecycle hook -- render the static chrome, then load the
   * projects collection to drive the project picker. A project
   * supplied via ``?project_id=`` seeds the selection.
   */
  connectedCallback() {
    const seeded = this._project_from_search();
    if (seeded.length > 0) {
      this._state.projectFilter = seeded;
    }
    this._render_chrome();
    void this._load_projects();
    return;
  }
  /**
   * Read a ``project_id`` from the current location's query
   * string so a deep link can seed the pods list.
   *
   * @returns The project id, or ``""`` when none is present.
   */
  _project_from_search() {
    if (typeof window === "undefined") {
      const rtnval2 = "";
      return rtnval2;
    }
    const params = new URLSearchParams(window.location.search);
    const value = params.get("project_id");
    if (value === null) {
      const rtnval2 = "";
      return rtnval2;
    }
    const rtnval = value.trim();
    return rtnval;
  }
  _render_chrome() {
    const root = document.createElement("section");
    root.classList.add("pyc-pods-list");
    const heading = document.createElement("h1");
    heading.classList.add("pyc-pods-list__heading");
    heading.textContent = "Pods";
    root.appendChild(heading);
    const subtitle = document.createElement("p");
    subtitle.classList.add("pyc-pods-list__subtitle");
    subtitle.textContent = "Pod definitions are project-scoped. Pick a project to list its pods.";
    root.appendChild(subtitle);
    const legend = document.createElement("p");
    legend.classList.add("pyc-pods-list__legend");
    legend.setAttribute("data-role", "fleet-legend");
    legend.textContent = "A pod is a project-scoped definition of a group of test-target members (the machines and services the spec declares). A client is the enrolled runtime that registers to back a pod.";
    root.appendChild(legend);
    const filters = document.createElement("div");
    filters.classList.add("pyc-pods-list__filters");
    const project_label = document.createElement("label");
    project_label.classList.add("pyc-pods-list__filter");
    project_label.textContent = "Project";
    const project_select = document.createElement("mj-select");
    project_select.classList.add("pyc-pods-list__select");
    project_select.setAttribute("data-role", "project-select");
    project_select.hidden = true;
    project_select.addEventListener("change", () => {
      this._state.projectFilter = project_select.value;
      this._state.page = 1;
      void this._refresh();
    });
    project_label.appendChild(project_select);
    const project_input = document.createElement("mj-text-field");
    project_input.classList.add("pyc-pods-list__input");
    project_input.setAttribute("type", "text");
    project_input.setAttribute("placeholder", "project id");
    project_input.setAttribute("data-role", "project-filter");
    project_input.hidden = true;
    if (this._state.projectFilter.length > 0) {
      project_input.value = this._state.projectFilter;
    }
    project_input.addEventListener("change", () => {
      this._state.projectFilter = project_input.value.trim();
      this._state.page = 1;
      if (this._state.projectFilter.length > 0) {
        void this._refresh();
      } else {
        this._state.needsProject = true;
        this._pods = [];
        this._state.total = 0;
        this._render_table_region();
      }
    });
    project_label.appendChild(project_input);
    filters.appendChild(project_label);
    const refresh_button = document.createElement("mj-button");
    refresh_button.classList.add("pyc-pods-list__button");
    refresh_button.setAttribute("type", "button");
    refresh_button.setAttribute("data-role", "refresh");
    refresh_button.textContent = "Refresh";
    refresh_button.addEventListener("click", () => {
      if (this._state.projectFilter.length > 0) {
        void this._refresh();
      }
    });
    filters.appendChild(refresh_button);
    const stamp = document.createElement("span");
    stamp.classList.add("pyc-pods-list__stamp");
    stamp.setAttribute("data-role", "last-updated");
    filters.appendChild(stamp);
    this._stamp_region = stamp;
    root.appendChild(filters);
    const projects_notice = document.createElement("p");
    projects_notice.classList.add("pyc-pods-list__projects-notice");
    projects_notice.setAttribute("data-role", "projects-notice");
    projects_notice.hidden = true;
    root.appendChild(projects_notice);
    this._projects_notice_region = projects_notice;
    const table_region = document.createElement("div");
    table_region.classList.add("pyc-pods-list__table-region");
    table_region.setAttribute("data-role", "table-region");
    root.appendChild(table_region);
    this._table_region = table_region;
    const pager = document.createElement("mj-pagination");
    pager.classList.add("pyc-pods-list__pager");
    pager.setAttribute("data-role", "pager");
    pager.setAttribute("page", String(this._state.page));
    pager.setAttribute("page-size", String(this._state.perPage));
    pager.setAttribute("total-items", String(this._state.total));
    pager.addEventListener("mj-pagination-change", (event) => {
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
      if (this._state.projectFilter.length === 0) {
        this._state.projectFilter = outcome.projects[0].project_id;
      }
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
    this._render_projects_notice();
    if (this._state.projectFilter.length > 0) {
      await this._refresh();
    } else {
      this._render_table_region();
    }
    return;
  }
  /**
   * Render the projects-load notice -- explains why the project
   * picker degraded to the manual id input (no projects exist
   * yet, no permission to list them, or a failed fetch with a
   * retry control).
   */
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
      region.classList.remove("pyc-pods-list__projects-notice--error");
      show_no_projects(region, {});
      return;
    }
    if (this._projectsNoticeKind === "forbidden") {
      region.classList.add("pyc-pods-list__projects-notice--error");
      region.textContent = "You don't have permission to list projects \u2014 enter a project id directly.";
      return;
    }
    region.classList.add("pyc-pods-list__projects-notice--error");
    const message = document.createElement("span");
    message.textContent = "Couldn't load projects.";
    const retry = document.createElement("mj-button");
    retry.classList.add("pyc-pods-list__button");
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
   * Render the project picker or, when no projects collection is
   * available, swap to the manual text input. A seeded project id
   * that is not in the collection is kept as an extra option so a
   * deep link never silently changes projects.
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
      let seeded_known = false;
      for (const project of this._projects) {
        const option = document.createElement("mj-option");
        option.setAttribute("value", project.project_id);
        option.textContent = project.display_name;
        if (project.project_id === this._state.projectFilter) {
          seeded_known = true;
        }
        select_el.appendChild(option);
      }
      if (seeded_known === false && this._state.projectFilter.length > 0) {
        const extra = document.createElement("mj-option");
        extra.setAttribute("value", this._state.projectFilter);
        extra.textContent = this._state.projectFilter;
        select_el.appendChild(extra);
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
   * Fetch the project's pod definitions and re-render the table
   * region. Exposed so unit tests can await a fetch cycle.
   */
  async refresh() {
    await this._refresh();
    return;
  }
  async _refresh() {
    if (this._state.projectFilter.length === 0) {
      this._state.needsProject = true;
      this._render_table_region();
      return;
    }
    mirror_to_query({
      project_id: this._state.projectFilter,
      page: this._state.page > 1 ? String(this._state.page) : ""
    });
    this._state.needsProject = false;
    this._state.loading = true;
    this._state.errored = false;
    this._state.errorStatus = 0;
    this._render_table_region();
    const url = build_pod_definitions_url(this._state.projectFilter);
    let pods = null;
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
        pods = body;
      }
    } catch (reason) {
      console.warn(
        "pychestrate.ui.pods.list_fetch_failed",
        { reason: String(reason) }
      );
    }
    if (status === 401) {
      announce_session_expired();
    }
    if (pods === null || Array.isArray(pods) === false) {
      this._state.loading = false;
      this._state.errored = true;
      this._state.errorStatus = status;
      this._render_table_region();
      return;
    }
    this._pods = pods;
    this._state.total = pods.length;
    const max_page = Math.max(
      1,
      Math.ceil(pods.length / this._state.perPage)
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
    this._stamp_region.textContent = "as of " + format_clock_time(/* @__PURE__ */ new Date());
    return;
  }
  _page_slice() {
    const start = (this._state.page - 1) * this._state.perPage;
    const end = start + this._state.perPage;
    const rtnval = this._pods.slice(start, end);
    return rtnval;
  }
  _render_table_region() {
    if (this._table_region === null) {
      return;
    }
    const region = this._table_region;
    if (this._state.needsProject === true) {
      if (this._projectsNoticeKind === "empty") {
        region.replaceChildren();
        this._render_pager();
        return;
      }
      const prompt = document.createElement("p");
      prompt.classList.add("pyc-pods-list__status");
      prompt.setAttribute("data-role", "needs-project");
      prompt.textContent = "Pick a project above to list its pods.";
      region.replaceChildren(prompt);
      this._render_pager();
      return;
    }
    if (this._state.loading === true) {
      const loading = document.createElement("p");
      loading.classList.add("pyc-pods-list__status");
      loading.setAttribute("data-role", "loading-state");
      loading.textContent = "Loading pods\u2026";
      region.replaceChildren(loading);
      this._render_pager();
      return;
    }
    if (this._state.errored === true) {
      const error = document.createElement("p");
      error.classList.add(
        "pyc-pods-list__status",
        "pyc-pods-list__status--error"
      );
      error.setAttribute("data-role", "error-state");
      const message = document.createElement("span");
      message.textContent = pods_load_message_for_status(
        this._state.errorStatus
      );
      error.appendChild(message);
      const retry = document.createElement("mj-button");
      retry.classList.add("pyc-pods-list__button");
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
    if (this._pods.length === 0) {
      const empty = build_empty_state({ class_name: "pyc-pods-list__status", message: "No pods in this project yet.", next_step: "A pod appears when a client enrolls with an enrollment token for it.", link: { href: "/admin/enrollment-tokens", label: "Mint an enrollment token" } });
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
    const table = document.createElement("mj-data-table");
    table.classList.add("pyc-pods-list__table");
    table.setAttribute("sortable", "");
    table.setAttribute("resizable", "");
    table.rowClass = "pyc-pods-list__row";
    table.rowAttrs = (pod) => ({ "data-pod-id": pod.pod_id });
    table.columns = [
      {
        key: "pod_id",
        label: "Pod",
        width: "12rem",
        render: (pod) => {
          const link = document.createElement("a");
          link.style.color = "var(--pyc-color-accent-on-surface)";
          link.classList.add("pyc-pods-list__pod-link");
          const href = "/pods/" + pod.pod_id + "?project_id=" + encodeURIComponent(pod.project_id);
          link.setAttribute("href", href);
          link.textContent = short_id(pod.pod_id);
          link.title = pod.pod_id;
          return link;
        }
      },
      {
        key: "pod_name",
        label: "Name",
        width: "16rem",
        render: (pod) => pod.pod_name !== null && pod.pod_name.length > 0 ? pod.pod_name : "\u2014"
      },
      {
        key: "current_version",
        label: "Version",
        width: "8rem",
        render: (pod) => "v" + String(pod.current_version)
      },
      {
        key: "members",
        label: "Members",
        width: "8rem",
        sortable: false,
        render: (pod) => String(member_count(pod.spec))
      },
      {
        key: "created_at",
        label: "Created",
        width: "14rem",
        render: (pod) => format_timestamp(pod.created_at)
      }
    ];
    table.rows = this._page_slice();
    return table;
  }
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

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/shared/permissions.js
var PERMISSIONS_URL = "/api/v1/me/permissions";
var held = null;
function held_permissions() {
  if (held !== null) {
    return held;
  }
  held = (async () => {
    try {
      const response = await fetch(PERMISSIONS_URL, {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      if (response.ok !== true) {
        return null;
      }
      const body = await response.json();
      if (body === null || typeof body !== "object" || Array.isArray(body.permissions) === false) {
        return null;
      }
      return new Set(body.permissions.filter((key) => typeof key === "string"));
    } catch (reason) {
      return null;
    }
  })();
  return held;
}
async function may(permission_key) {
  const keys = await held_permissions();
  return keys === null ? true : keys.has(permission_key);
}
function hide_unless_may(element, permission_key) {
  void may(permission_key).then((allowed) => {
    if (allowed === false) {
      element.hidden = true;
    }
  });
}

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/shared/admin-contact.js
function with_access_request(message) {
  if (typeof message !== "string" || message.startsWith("You do not have permission") === false) {
    return message;
  }
  if (/administrator|contact/i.test(message) === true) {
    return message;
  }
  const sentence = access_request_sentence();
  return sentence.length > 0 ? message + " " + sentence : message;
}
function access_request_sentence() {
  if (typeof document === "undefined") {
    return "";
  }
  const shell = document.querySelector("pyc-site-shell");
  const contact = shell === null ? "" : (shell.getAttribute("admin-contact") || "").trim();
  return contact.length > 0 ? "To ask for access, contact " + contact + "." : "";
}

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/shared/toast.js
var DEFAULT_AUTO_DISMISS_MS = 8e3;
function show_toast(region, message, tone, options) {
  if (region === null || region === void 0) {
    return null;
  }
  const settings = options !== null && typeof options === "object" ? options : {};
  const prefix = typeof settings.class_prefix === "string" ? settings.class_prefix : "pyc";
  if (region.getAttribute("role") === null) {
    region.setAttribute("role", "status");
  }
  if (region.getAttribute("aria-live") === null) {
    region.setAttribute("aria-live", "polite");
  }
  const toast = document.createElement("div");
  toast.classList.add(prefix + "__toast");
  toast.setAttribute("data-role", typeof settings.data_role === "string" ? settings.data_role : "toast");
  toast.setAttribute("data-tone", tone);
  toast.setAttribute("role", tone === "error" ? "alert" : "status");
  const text = document.createElement("span");
  text.classList.add(prefix + "__toast-message");
  text.textContent = with_access_request(message);
  toast.appendChild(text);
  const link = settings.link !== null && typeof settings.link === "object" ? settings.link : null;
  if (link !== null) {
    const anchor = document.createElement("a");
    anchor.classList.add(prefix + "__toast-link");
    anchor.setAttribute("href", link.href);
    if (typeof link.data_role === "string") {
      anchor.setAttribute("data-role", link.data_role);
    }
    anchor.textContent = link.text;
    toast.appendChild(anchor);
  }
  const dismiss = document.createElement("mj-button");
  dismiss.classList.add(prefix + "__toast-dismiss");
  dismiss.setAttribute("type", "button");
  dismiss.setAttribute("aria-label", typeof settings.dismiss_label === "string" ? settings.dismiss_label : "Dismiss");
  dismiss.textContent = "\xD7";
  dismiss.addEventListener("click", () => {
    toast.remove();
  });
  toast.appendChild(dismiss);
  region.replaceChildren(toast);
  const delay = typeof settings.auto_dismiss_ms === "number" ? settings.auto_dismiss_ms : DEFAULT_AUTO_DISMISS_MS;
  if (tone !== "error" && link === null && delay > 0) {
    window.setTimeout(() => {
      if (toast.parentNode === region) {
        toast.remove();
      }
    }, delay);
  }
  return toast;
}

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/shared/run-labels.js
function state_label(state) {
  if (typeof state !== "string" || state.length === 0) {
    return "\u2014";
  }
  const words = state.replace(/[_-]+/g, " ");
  return /^[A-Z0-9 ]+$/.test(words) ? words.toLowerCase() : words;
}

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
function label_from_button(button, fallback) {
  const text = button !== null && button !== void 0 && typeof button.textContent === "string" ? button.textContent.replace(/\s+/g, " ").trim() : "";
  return text.length > 0 && text.length <= 40 ? text : fallback;
}

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/shared/problem-detail.js
var REASON_PHRASES = [
  "bad request",
  "unauthorized",
  "unauthenticated",
  "authentication required.",
  "forbidden",
  "not found",
  "method not allowed",
  "conflict",
  "unprocessable entity",
  "validation failed",
  "internal server error",
  "service unavailable",
  "error"
];
function problem_detail_of_body(body) {
  if (body !== null && typeof body === "object" && typeof body.detail === "string") {
    const line = body.detail.split(/\r?\n/).map((part) => part.trim()).filter((part) => part.length > 0).join(" ");
    if (line.length > 0 && REASON_PHRASES.indexOf(line.toLowerCase()) < 0) {
      return line;
    }
  }
  return "";
}
async function read_problem_detail(response) {
  if (response.ok === true) {
    return "";
  }
  try {
    return problem_detail_of_body(await response.json());
  } catch (error) {
    return "";
  }
}
function message_with_detail(prefix, detail, generic) {
  if (typeof detail === "string" && detail.length > 0) {
    return prefix + ": " + detail;
  }
  return generic;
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

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/pyc-pods-bundle/pod-detail-view.js
var POD_STATES = [
  "DEFINED",
  "PROVISIONING",
  "READY",
  "IN_USE",
  "DRAINING",
  "RELEASED",
  "CLIENT_LOST",
  "FAILED"
];
var TRANSIENT_POD_STATES = [
  "PROVISIONING"
];
var TERMINAL_POD_STATES = [
  "RELEASED"
];
var DRAINABLE_POD_STATES = [
  "READY",
  "IN_USE"
];
var RETIRABLE_POD_STATES = [
  "DRAINING",
  "FAILED"
];
var POLL_INTERVAL_TRANSIENT_MS = 5e3;
var POLL_INTERVAL_SETTLED_MS = 15e3;
var UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function pod_id_from_path(path) {
  if (typeof path !== "string" || path.length === 0) {
    const rtnval2 = "";
    return rtnval2;
  }
  const prefix = "/pods/";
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
function project_id_from_search(search) {
  if (typeof search !== "string" || search.length === 0) {
    const rtnval2 = "";
    return rtnval2;
  }
  const params = new URLSearchParams(search);
  const value = params.get("project_id");
  if (value === null) {
    const rtnval2 = "";
    return rtnval2;
  }
  const rtnval = value.trim();
  return rtnval;
}
function is_valid_pod_id(pod_id) {
  if (typeof pod_id !== "string") {
    const rtnval2 = false;
    return rtnval2;
  }
  const rtnval = UUID_PATTERN.test(pod_id);
  return rtnval;
}
function is_transient_pod_state(state) {
  const rtnval = TRANSIENT_POD_STATES.indexOf(state) >= 0;
  return rtnval;
}
function is_terminal_pod_state(state) {
  const rtnval = TERMINAL_POD_STATES.indexOf(state) >= 0;
  return rtnval;
}
function pod_state_tone(state) {
  if (state === "READY" || state === "IN_USE") {
    const rtnval2 = "ok";
    return rtnval2;
  }
  if (state === "FAILED" || state === "CLIENT_LOST") {
    const rtnval2 = "error";
    return rtnval2;
  }
  if (state === "PROVISIONING" || state === "DRAINING") {
    const rtnval2 = "warn";
    return rtnval2;
  }
  const rtnval = "neutral";
  return rtnval;
}
function build_pod_state_url(project_id, pod_id) {
  const rtnval = "/api/v1/projects/" + encodeURIComponent(project_id) + "/pods/" + encodeURIComponent(pod_id) + "/state";
  return rtnval;
}
function build_pod_state_history_url(project_id, pod_id) {
  const rtnval = build_pod_state_url(project_id, pod_id) + "/history";
  return rtnval;
}
function build_pod_transitions_url(project_id, pod_id) {
  const rtnval = build_pod_state_url(project_id, pod_id) + "/transitions";
  return rtnval;
}
function build_pod_registration_url(project_id, pod_id) {
  const rtnval = "/api/v1/projects/" + encodeURIComponent(project_id) + "/pods/" + encodeURIComponent(pod_id) + "/registration";
  return rtnval;
}
function build_pod_registrations_url(project_id, pod_id) {
  const rtnval = "/api/v1/projects/" + encodeURIComponent(project_id) + "/pods/" + encodeURIComponent(pod_id) + "/registrations";
  return rtnval;
}
function detail_load_message_for_status(status) {
  if (status === 401) {
    const rtnval2 = "Your session has expired \u2014 sign in again to continue.";
    return rtnval2;
  }
  if (status === 403) {
    const rtnval2 = "You don't have access to pods.";
    return rtnval2;
  }
  if (status === 404) {
    const rtnval2 = "No pod with this id in this project.";
    return rtnval2;
  }
  if (status === 0) {
    const rtnval2 = "Couldn't reach the service \u2014 check your connection and retry.";
    return rtnval2;
  }
  const rtnval = "Failed to load this pod (HTTP " + String(status) + "). Try refreshing.";
  return rtnval;
}
function runtime_section_message_for_status(status, what) {
  if (status === 401) {
    const rtnval2 = "Your session has expired \u2014 sign in again to continue.";
    return rtnval2;
  }
  if (status === 403) {
    const rtnval2 = "You don't have access to " + what + ".";
    return rtnval2;
  }
  if (status === 0) {
    const rtnval2 = "Couldn't load " + what + " \u2014 check your connection and retry.";
    return rtnval2;
  }
  const rtnval = "Failed to load " + what + " (HTTP " + String(status) + ").";
  return rtnval;
}
function transition_message_for_status(status, event_kind) {
  if (status === 200) {
    if (event_kind === "drain") {
      const rtnval22 = "Drain started \u2014 the pod is now draining.";
      return rtnval22;
    }
    const rtnval2 = "Pod retired \u2014 its registration is released.";
    return rtnval2;
  }
  if (status === 400) {
    const rtnval2 = "The transition request was rejected (HTTP 400).";
    return rtnval2;
  }
  if (status === 401) {
    const rtnval2 = "Your session has expired \u2014 sign in again to continue.";
    return rtnval2;
  }
  if (status === 403) {
    const rtnval2 = "You do not have permission to change pod state.";
    return rtnval2;
  }
  if (status === 404) {
    const rtnval2 = "This pod's runtime state was not found.";
    return rtnval2;
  }
  if (status === 409) {
    const rtnval2 = "That action is not allowed from the pod's current state.";
    return rtnval2;
  }
  if (status === 0) {
    const rtnval2 = "Couldn't reach the service \u2014 check your connection and retry.";
    return rtnval2;
  }
  const rtnval = "Failed to apply the transition (HTTP " + String(status) + ").";
  return rtnval;
}
var PycPodDetail = class extends HTMLElement {
  _pod_id;
  _project_id;
  _definition;
  _definition_status;
  _state_row;
  _registration;
  _registration_history;
  _state_history;
  _runtime_status;
  _project_names;
  _loading;
  _errored;
  _transient;
  _draining;
  _poll_status;
  _poll_timer;
  _root;
  _toast_region;
  _stamp_region;
  _on_visibility_change;
  constructor() {
    super();
    this._pod_id = "";
    this._project_id = "";
    this._definition = null;
    this._definition_status = 0;
    this._state_row = null;
    this._registration = null;
    this._registration_404_history_len = null;
    this._registration_history = [];
    this._state_history = [];
    this._runtime_status = {
      state: 0,
      registration: 0,
      registrations: 0,
      stateHistory: 0
    };
    this._project_names = null;
    this._loading = false;
    this._errored = false;
    this._transient = false;
    this._draining = false;
    this._poll_status = "idle";
    this._poll_timer = null;
    this._root = null;
    this._toast_region = null;
    this._stamp_region = null;
    this._on_visibility_change = () => {
      this._handle_visibility_change();
    };
  }
  /**
   * Observed attributes -- ``pod-id`` / ``project-id`` may be
   * supplied explicitly by a host; otherwise they are read from
   * the path / query string on mount.
   */
  static get observedAttributes() {
    const rtnval = ["pod-id", "project-id"];
    return rtnval;
  }
  /**
   * Diagnostic accessor used by unit tests to inspect the view's
   * runtime state without scraping the DOM.
   */
  get detailState() {
    const rtnval = {
      podId: this._pod_id,
      projectId: this._project_id,
      loading: this._loading,
      errored: this._errored,
      pollStatus: this._poll_status,
      transient: this._transient,
      runtimeStatus: {
        state: this._runtime_status.state,
        registration: this._runtime_status.registration,
        registrations: this._runtime_status.registrations,
        stateHistory: this._runtime_status.stateHistory
      }
    };
    return rtnval;
  }
  /**
   * Lifecycle hook -- resolve the pod + project ids, render the
   * chrome, and fetch the initial snapshot.
   */
  connectedCallback() {
    const attr_pod = this.getAttribute("pod-id");
    if (attr_pod !== null && attr_pod.length > 0) {
      this._pod_id = attr_pod;
    } else {
      this._pod_id = pod_id_from_path(window.location.pathname);
    }
    const attr_project = this.getAttribute("project-id");
    if (attr_project !== null && attr_project.length > 0) {
      this._project_id = attr_project;
    } else {
      this._project_id = project_id_from_search(window.location.search);
    }
    this._render_chrome();
    void this._load();
    if (typeof document !== "undefined") {
      document.addEventListener(
        "visibilitychange",
        this._on_visibility_change
      );
    }
    return;
  }
  /**
   * Lifecycle hook -- stop the live-poll timer and drop the
   * visibility listener so a navigation away never leaks either.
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
  /**
   * Fetch the pod snapshot then start the live-poll loop when
   * the pod is not in a terminal state. Exposed so unit tests can
   * await a load cycle.
   */
  async load() {
    await this._load();
    return;
  }
  async _load() {
    if (is_valid_pod_id(this._pod_id) === false) {
      this._loading = false;
      this._errored = true;
      this._definition_status = 0;
      this._render_body();
      return;
    }
    if (this._project_id.length === 0) {
      this._loading = false;
      this._errored = true;
      this._definition_status = 0;
      this._render_body();
      return;
    }
    this._loading = true;
    this._errored = false;
    this._render_body();
    const definition_env = await this._fetch_json(
      build_pod_definition_url(this._project_id, this._pod_id),
      "definition_fetch_failed"
    );
    this._definition_status = definition_env.status;
    if (definition_env.ok === false || definition_env.body === null) {
      this._loading = false;
      this._errored = true;
      this._render_body();
      return;
    }
    this._definition = definition_env.body;
    if (this._project_names === null) {
      const projects_outcome = await load_projects();
      if (projects_outcome.ok === true) {
        this._project_names = project_display_map(
          projects_outcome.projects
        );
      } else {
        this._project_names = {};
      }
    }
    await this._refresh_runtime();
    this._loading = false;
    this._errored = false;
    this._render_stamp();
    this._render_body();
    this._update_poll_state();
    return;
  }
  /**
   * Re-fetch the live state, registration and history rows in
   * parallel. Shared by the initial load and each poll cycle.
   * Each fetch's HTTP status is tracked so the sections can
   * render an honest error state instead of a fake empty one.
   */
  async _refresh_runtime(options) {
    const is_poll = options !== void 0 && options !== null && options.isPoll === true;
    const state_promise = this._fetch_json(
      build_pod_state_url(this._project_id, this._pod_id),
      "state_fetch_failed"
    );
    const registrations_promise = this._fetch_json(
      build_pod_registrations_url(this._project_id, this._pod_id),
      "registrations_fetch_failed"
    );
    const state_history_promise = this._fetch_json(
      build_pod_state_history_url(this._project_id, this._pod_id),
      "state_history_fetch_failed"
    );
    const skip_reg_poll = is_poll === true && this._registration === null && this._registration_404_history_len !== null;
    const registration_promise = skip_reg_poll === true ? Promise.resolve(null) : this._fetch_json(
      build_pod_registration_url(this._project_id, this._pod_id),
      "registration_fetch_failed"
    );
    const envelopes = await Promise.all([
      state_promise,
      registration_promise,
      registrations_promise,
      state_history_promise
    ]);
    const state_env = envelopes[0];
    let registration_env = envelopes[1];
    const registrations_env = envelopes[2];
    const state_history_env = envelopes[3];
    this._runtime_status.state = state_env.status;
    if (state_env.ok === true && state_env.body !== null) {
      this._state_row = state_env.body;
      this._transient = is_transient_pod_state(state_env.body.state);
      this._draining = state_env.body.state === "DRAINING";
    } else {
      this._state_row = null;
      this._transient = false;
    }
    this._runtime_status.registrations = registrations_env.status;
    if (registrations_env.ok === true && Array.isArray(registrations_env.body) === true) {
      this._registration_history = registrations_env.body;
    } else {
      this._registration_history = [];
    }
    if (registration_env === null) {
      if (this._registration_history.length !== this._registration_404_history_len) {
        registration_env = await this._fetch_json(
          build_pod_registration_url(this._project_id, this._pod_id),
          "registration_fetch_failed"
        );
      } else {
        registration_env = { ok: false, status: 404, body: null };
      }
    }
    this._runtime_status.registration = registration_env.status;
    if (registration_env.ok === true) {
      this._registration = registration_env.body;
      this._registration_404_history_len = null;
    } else {
      this._registration = null;
      this._registration_404_history_len = registration_env.status === 404 ? this._registration_history.length : null;
    }
    this._runtime_status.stateHistory = state_history_env.status;
    if (state_history_env.ok === true && Array.isArray(state_history_env.body) === true) {
      this._state_history = state_history_env.body;
    } else {
      this._state_history = [];
    }
    return;
  }
  /**
   * Fetch a JSON document. Never throws -- a network error yields
   * ``{ok: false, status: 0, body: null}``. A 401 announces the
   * shared ``pyc-session-401`` event so the shell can surface the
   * expired session.
   *
   * @param url Relative URL to GET.
   * @param failure_tag A log tag for diagnostic warnings.
   *
   * @returns ``{ok, status, body}``.
   */
  async _fetch_json(url, failure_tag) {
    let status = 0;
    let ok = false;
    let body = null;
    try {
      const response = await fetch(url, {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      status = response.status;
      ok = response.ok;
      if (ok === true) {
        body = await response.json();
      }
    } catch (reason) {
      console.warn(
        "pychestrate.ui.pods." + failure_tag,
        { reason: String(reason) }
      );
    }
    if (status === 401) {
      announce_session_expired();
    }
    const rtnval = { ok, status, body };
    return rtnval;
  }
  /**
   * POST an operator lifecycle event (``drain`` / ``deregister``)
   * to the pod. Exposed so unit tests can drive a transition
   * without a button.
   *
   * @param event_kind The lifecycle event to apply.
   *
   * @returns ``{ok, status, message}``.
   */
  async applyTransition(event_kind) {
    let status = 0;
    let detail = "";
    try {
      const response = await fetch(
        build_pod_transitions_url(this._project_id, this._pod_id),
        {
          method: "POST",
          credentials: "same-origin",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ event_kind })
        }
      );
      status = response.status;
      detail = await read_problem_detail(response);
    } catch (reason) {
      console.warn(
        "pychestrate.ui.pods.transition_failed",
        { reason: String(reason), event_kind }
      );
    }
    if (status === 401) {
      announce_session_expired();
    }
    const ok = status === 200;
    const rtnval = {
      ok,
      status,
      message: message_with_detail("Pod not updated", detail, transition_message_for_status(status, event_kind))
    };
    return rtnval;
  }
  async _on_transition(event_kind, confirm_text, button) {
    const confirmed = await confirm_action(this, confirm_text, label_from_button(button, "Continue"));
    if (confirmed !== true) {
      button.toggleAttribute("disabled", false);
      return;
    }
    const outcome = await this.applyTransition(event_kind);
    button.toggleAttribute("disabled", false);
    this._show_toast(outcome.message, outcome.ok === true ? "ok" : "error");
    if (outcome.ok === true) {
      await this._refresh_runtime();
      this._render_stamp();
      this._render_body();
      this._update_poll_state();
    }
    return;
  }
  /**
   * Start / stop the poll loop from the current pod state. The
   * view polls in every non-terminal state (transient states at
   * 5s, settled ones at 15s) and also while the state is
   * unavailable so a transient fetch failure recovers on its own.
   * Only a terminal (RELEASED) pod stops the loop.
   */
  _update_poll_state() {
    if (this._definition === null) {
      this._stop_poll();
      this._poll_status = "stopped";
      this._render_poll_banner();
      return;
    }
    const state_known = this._state_row !== null;
    if (state_known === true && is_terminal_pod_state(this._state_row.state) === true) {
      this._stop_poll();
      this._poll_status = "stopped";
      this._render_poll_banner();
      return;
    }
    this._poll_status = "polling";
    this._render_poll_banner();
    if (this._poll_timer === null) {
      this._schedule_poll();
    }
    return;
  }
  _poll_interval_ms() {
    if (this._transient === true) {
      const rtnval2 = POLL_INTERVAL_TRANSIENT_MS;
      return rtnval2;
    }
    const rtnval = POLL_INTERVAL_SETTLED_MS;
    return rtnval;
  }
  _schedule_poll() {
    const timer = setTimeout(() => {
      this._poll_timer = null;
      void this._poll_once();
    }, this._poll_interval_ms());
    const handle = timer;
    if (typeof handle.unref === "function") {
      handle.unref();
    }
    this._poll_timer = timer;
    return;
  }
  /**
   * Run one poll cycle -- re-fetch runtime rows, re-render, and
   * either reschedule (still live) or stop (now terminal).
   * Exposed so unit tests can drive a poll cycle without waiting
   * on a real timer.
   */
  async pollOnce() {
    await this._poll_once();
    return;
  }
  async _poll_once() {
    if (typeof document !== "undefined" && document.hidden === true) {
      return;
    }
    await this._refresh_runtime({ isPoll: true });
    this._render_stamp();
    this._render_body();
    this._update_poll_state();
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
    if (this._poll_timer === null && this._poll_status === "polling") {
      void this._poll_once();
    }
    return;
  }
  _render_chrome() {
    const root = document.createElement("section");
    root.classList.add("pyc-pod-detail");
    root.setAttribute("role", "region");
    root.setAttribute("aria-label", "Pod detail");
    const heading = document.createElement("h1");
    heading.classList.add("pyc-pod-detail__heading");
    heading.textContent = "Pod detail";
    root.appendChild(heading);
    const toolbar = document.createElement("div");
    toolbar.classList.add("pyc-pod-detail__toolbar");
    const back = document.createElement("a");
    back.classList.add("pyc-pod-detail__back-link");
    let back_href = "/pods";
    if (this._project_id.length > 0) {
      back_href = "/pods?project_id=" + encodeURIComponent(this._project_id);
    }
    back.setAttribute("href", back_href);
    back.setAttribute("data-role", "back-link");
    keep_list_state_on_back(back, "/pods");
    back.textContent = "Back to pods";
    toolbar.appendChild(back);
    const refresh_button = document.createElement("mj-button");
    refresh_button.classList.add("pyc-pod-detail__button");
    refresh_button.setAttribute("type", "button");
    refresh_button.setAttribute("data-role", "refresh");
    refresh_button.textContent = "Refresh";
    refresh_button.addEventListener("click", () => {
      void this._load();
    });
    toolbar.appendChild(refresh_button);
    const stamp = document.createElement("span");
    stamp.classList.add("pyc-pod-detail__stamp");
    stamp.setAttribute("data-role", "last-updated");
    toolbar.appendChild(stamp);
    this._stamp_region = stamp;
    root.appendChild(toolbar);
    const banner = document.createElement("p");
    banner.classList.add("pyc-pod-detail__banner");
    banner.setAttribute("data-role", "poll-banner");
    banner.setAttribute("role", "status");
    banner.hidden = true;
    root.appendChild(banner);
    const toast_region = document.createElement("div");
    toast_region.classList.add("pyc-pod-detail__toast-region");
    toast_region.setAttribute("data-role", "toast-region");
    root.appendChild(toast_region);
    this._toast_region = toast_region;
    const body = document.createElement("div");
    body.classList.add("pyc-pod-detail__body");
    body.setAttribute("data-role", "body");
    root.appendChild(body);
    this._root = root;
    this.replaceChildren(root);
    return;
  }
  _render_stamp() {
    if (this._stamp_region === null) {
      return;
    }
    this._stamp_region.textContent = "as of " + format_clock_time(/* @__PURE__ */ new Date());
    return;
  }
  /**
   * Resolve the definition-load error message from how the load
   * failed -- a malformed id and a missing project id are caller
   * mistakes, the rest map from the HTTP status.
   */
  _load_error_message() {
    if (is_valid_pod_id(this._pod_id) === false) {
      const rtnval2 = "No pod with this id.";
      return rtnval2;
    }
    if (this._project_id.length === 0) {
      const rtnval2 = "A project id is required \u2014 open this pod from the pods list.";
      return rtnval2;
    }
    const rtnval = detail_load_message_for_status(this._definition_status);
    return rtnval;
  }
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
      loading.classList.add("pyc-pod-detail__status");
      loading.setAttribute("data-role", "loading-state");
      loading.textContent = "Loading pod\u2026";
      body.replaceChildren(loading);
      return;
    }
    if (this._errored === true || this._definition === null) {
      const error = document.createElement("p");
      error.classList.add(
        "pyc-pod-detail__status",
        "pyc-pod-detail__status--error"
      );
      error.setAttribute("data-role", "error-state");
      const message = document.createElement("span");
      message.textContent = this._load_error_message();
      error.appendChild(message);
      if (is_valid_pod_id(this._pod_id) === true && this._project_id.length > 0) {
        const retry = document.createElement("mj-button");
        retry.classList.add("pyc-pod-detail__button");
        retry.setAttribute("type", "button");
        retry.setAttribute("data-role", "error-retry");
        retry.textContent = "Retry";
        retry.addEventListener("click", () => {
          void this._load();
        });
        error.appendChild(retry);
      }
      body.replaceChildren(error);
      return;
    }
    const fragment = document.createDocumentFragment();
    fragment.appendChild(this._build_summary(this._definition));
    fragment.appendChild(this._build_members(this._definition));
    fragment.appendChild(this._build_registration());
    fragment.appendChild(this._build_registration_history());
    fragment.appendChild(this._build_state_history());
    body.replaceChildren(fragment);
    return;
  }
  /**
   * Resolve a project's display name from the cached projects
   * map, falling back to the raw id.
   */
  _project_display_name(project_id) {
    if (this._project_names !== null) {
      const display = this._project_names[project_id];
      if (typeof display === "string" && display.length > 0) {
        const rtnval2 = display;
        return rtnval2;
      }
    }
    const rtnval = project_id;
    return rtnval;
  }
  _build_summary(definition) {
    const section = document.createElement("section");
    section.classList.add("pyc-pod-detail__summary");
    section.setAttribute("role", "region");
    section.setAttribute("aria-label", "Pod summary");
    const id_row = document.createElement("div");
    id_row.classList.add("pyc-pod-detail__id-row");
    const id_value = document.createElement("span");
    id_value.classList.add("pyc-pod-detail__pod-id");
    id_value.setAttribute("data-role", "pod-id");
    id_value.textContent = short_id(definition.pod_id);
    set_entity_title("Pod " + (typeof definition.pod_name === "string" && definition.pod_name.trim().length > 0 ? definition.pod_name.trim() : short_id(definition.pod_id)));
    id_value.title = definition.pod_id;
    id_row.appendChild(id_value);
    const badge = document.createElement("mj-chip");
    badge.classList.add("pyc-pod-detail__badge");
    badge.setAttribute("data-role", "state-badge");
    const awaiting_client = this._state_row === null && this._runtime_status.state === 404;
    if (this._state_row !== null) {
      badge.setAttribute("data-tone", pod_state_tone(this._state_row.state));
      badge.textContent = state_label(this._state_row.state);
    } else if (awaiting_client === true) {
      badge.setAttribute("data-tone", "neutral");
      badge.textContent = "Declared";
      badge.title = "Waiting for a client to enroll on this pod.";
    } else {
      badge.setAttribute("data-tone", "neutral");
      badge.textContent = "State unavailable";
      badge.title = runtime_section_message_for_status(
        this._runtime_status.state,
        "the pod state"
      );
    }
    id_row.appendChild(badge);
    id_row.appendChild(this._build_actions());
    section.appendChild(id_row);
    if (awaiting_client === true) {
      const waiting = document.createElement("p");
      waiting.classList.add("pyc-pod-detail__status", "pyc-pod-detail__status--inline");
      waiting.setAttribute("data-role", "state-awaiting-client");
      waiting.textContent = "Declared \u2014 waiting for a client. Mint an enrollment token for this pod name and enroll a machine to bring it online.";
      section.appendChild(waiting);
    } else if (this._state_row === null) {
      const state_error = document.createElement("p");
      state_error.classList.add(
        "pyc-pod-detail__status",
        "pyc-pod-detail__status--error",
        "pyc-pod-detail__status--inline"
      );
      state_error.setAttribute("data-role", "state-error");
      state_error.textContent = runtime_section_message_for_status(
        this._runtime_status.state,
        "the pod state"
      );
      section.appendChild(state_error);
    }
    const grid = document.createElement("dl");
    grid.classList.add("pyc-pod-detail__grid");
    this._append_field(grid, "Pod id", definition.pod_id);
    this._append_field(grid, "Pod name", definition.pod_name);
    this._append_field(
      grid,
      "Project",
      this._project_display_name(definition.project_id),
      definition.project_id
    );
    this._append_field(
      grid,
      "Version",
      "v" + String(definition.current_version)
    );
    this._append_field(
      grid,
      "Members",
      String(member_count(definition.spec))
    );
    this._append_field(
      grid,
      "Created",
      format_timestamp(definition.created_at)
    );
    if (definition.spec_hash !== null && definition.spec_hash !== void 0 && definition.spec_hash.length > 0) {
      this._append_field(grid, "Spec hash", definition.spec_hash);
    }
    if (this._state_row !== null) {
      this._append_field(
        grid,
        "Last transition",
        format_timestamp(this._state_row.last_transition_at)
      );
      const event = this._state_row.last_transition_event;
      if (event !== null && event !== void 0 && event.length > 0) {
        this._append_field(grid, "Last event", event);
      }
    }
    section.appendChild(grid);
    return section;
  }
  /**
   * Build the operator action buttons. Drain is legal from READY
   * / IN_USE, retire (deregister) from DRAINING / FAILED --
   * mirroring the server's transition table so an always-illegal
   * click never leaves the page.
   */
  _build_actions() {
    const actions = document.createElement("span");
    actions.classList.add("pyc-pod-detail__actions");
    actions.setAttribute("data-role", "pod-actions");
    const state_known = this._state_row !== null;
    const current_state = state_known === true ? this._state_row.state : "";
    const drain_button = document.createElement("mj-button");
    drain_button.classList.add("pyc-pod-detail__button");
    drain_button.setAttribute("type", "button");
    drain_button.setAttribute("data-role", "drain-action");
    drain_button.textContent = "Drain";
    hide_unless_may(drain_button, "system:pods.write");
    const drain_allowed = DRAINABLE_POD_STATES.indexOf(current_state) >= 0;
    if (drain_allowed === false) {
      drain_button.toggleAttribute("disabled", true);
      drain_button.title = state_known === true ? "Drain is only available while the pod is ready or in use." : "The pod state is unavailable \u2014 actions are disabled.";
    } else {
      drain_button.addEventListener("click", () => {
        drain_button.toggleAttribute("disabled", true);
        const confirm_text = "Drain pod " + short_id(this._pod_id) + "? The pod stops accepting new work, finishes what is in flight, and moves to draining.";
        void this._on_transition("drain", confirm_text, drain_button);
      });
    }
    actions.appendChild(drain_button);
    const retire_button = document.createElement("mj-button");
    retire_button.classList.add("pyc-pod-detail__button");
    retire_button.setAttribute("type", "button");
    retire_button.setAttribute("data-role", "retire-action");
    retire_button.textContent = "Retire";
    hide_unless_may(retire_button, "system:pods.write");
    const retire_allowed = RETIRABLE_POD_STATES.indexOf(current_state) >= 0;
    if (retire_allowed === false) {
      retire_button.toggleAttribute("disabled", true);
      retire_button.title = state_known === true ? "Retire is only available while the pod is draining or failed." : "The pod state is unavailable \u2014 actions are disabled.";
    } else {
      retire_button.addEventListener("click", () => {
        retire_button.toggleAttribute("disabled", true);
        const confirm_text = "Retire pod " + short_id(this._pod_id) + "? Its registration is released and the pod moves to released \u2014 it must be re-provisioned before it can serve work again.";
        void this._on_transition("deregister", confirm_text, retire_button);
      });
    }
    actions.appendChild(retire_button);
    return actions;
  }
  _build_members(definition) {
    const section = document.createElement("section");
    section.classList.add("pyc-pod-detail__members");
    section.setAttribute("data-role", "members-section");
    section.setAttribute("role", "region");
    section.setAttribute("aria-label", "Pod members");
    const heading = document.createElement("h2");
    heading.classList.add("pyc-pod-detail__section-heading");
    heading.textContent = "Members";
    section.appendChild(heading);
    const list = document.createElement("ul");
    list.classList.add("pyc-pod-detail__member-list");
    const spec = definition.spec;
    let members = [];
    if (spec !== null && spec !== void 0) {
      const raw = spec["members"];
      if (Array.isArray(raw) === true) {
        members = raw;
      }
    }
    if (members.length === 0) {
      const empty = document.createElement("li");
      empty.classList.add("pyc-pod-detail__member-empty");
      empty.textContent = "This pod definition declares no members.";
      list.appendChild(empty);
    } else {
      for (const member of members) {
        const item = document.createElement("li");
        item.classList.add("pyc-pod-detail__member-entry");
        item.textContent = this._member_label(member);
        list.appendChild(item);
      }
    }
    section.appendChild(list);
    return section;
  }
  /**
   * Derive a display label for one pod-spec member entry. A
   * member is typically an object carrying a ``name`` / ``kind``;
   * fall back to a JSON rendering when the shape is unexpected.
   *
   * @param member One entry from the spec's ``members`` array.
   *
   * @returns A human-readable label.
   */
  _member_label(member) {
    if (member !== null && typeof member === "object") {
      const record = member;
      const name = record["name"];
      const kind = record["kind"];
      const name_str = typeof name === "string" ? name : "";
      const kind_str = typeof kind === "string" ? kind : "";
      if (name_str.length > 0 && kind_str.length > 0) {
        const rtnval2 = name_str + " (" + kind_str + ")";
        return rtnval2;
      }
      if (name_str.length > 0) {
        const rtnval2 = name_str;
        return rtnval2;
      }
      if (kind_str.length > 0) {
        const rtnval2 = kind_str;
        return rtnval2;
      }
    }
    if (typeof member === "string") {
      const rtnval2 = member;
      return rtnval2;
    }
    const rtnval = JSON.stringify(member);
    return rtnval;
  }
  /**
   * Build one section-level error paragraph for a failed runtime
   * fetch -- used instead of the section's empty state so a
   * failure never masquerades as "no data".
   */
  _build_section_error(role, status, what) {
    const error = document.createElement("p");
    error.classList.add(
      "pyc-pod-detail__status",
      "pyc-pod-detail__status--error"
    );
    error.setAttribute("data-role", role);
    error.textContent = runtime_section_message_for_status(status, what);
    const rtnval = error;
    return rtnval;
  }
  _build_registration() {
    const section = document.createElement("section");
    section.classList.add("pyc-pod-detail__registration");
    section.setAttribute("data-role", "registration-section");
    section.setAttribute("role", "region");
    section.setAttribute("aria-label", "Registered client");
    const heading = document.createElement("h2");
    heading.classList.add("pyc-pod-detail__section-heading");
    heading.textContent = "Registered client";
    section.appendChild(heading);
    if (this._registration === null) {
      if (this._runtime_status.registration === 404) {
        const empty = document.createElement("p");
        empty.classList.add("pyc-pod-detail__status");
        empty.setAttribute("data-role", "registration-empty");
        empty.textContent = "No active registration for this pod.";
        section.appendChild(empty);
      } else {
        section.appendChild(
          this._build_section_error(
            "registration-error",
            this._runtime_status.registration,
            "the registration"
          )
        );
      }
      return section;
    }
    const grid = document.createElement("dl");
    grid.classList.add("pyc-pod-detail__grid");
    const client_id = this._registration.client_id;
    if (client_id !== null && client_id !== void 0 && client_id.length > 0) {
      const field = document.createElement("div");
      field.classList.add("pyc-pod-detail__field");
      const term = document.createElement("dt");
      term.textContent = "Client";
      const def = document.createElement("dd");
      const link = document.createElement("a");
      link.classList.add("pyc-pod-detail__client-link");
      link.setAttribute("href", "/clients/" + client_id);
      link.textContent = short_id(client_id);
      link.title = client_id;
      def.appendChild(link);
      field.appendChild(term);
      field.appendChild(def);
      grid.appendChild(field);
    } else {
      this._append_field(grid, "Client", "\u2014");
    }
    this._append_field(grid, "Registration state", state_label(this._registration.state));
    this._append_field(
      grid,
      "Definition version",
      "v" + String(this._registration.pod_definition_version)
    );
    this._append_field(
      grid,
      "Registered",
      format_timestamp(this._registration.registered_at)
    );
    section.appendChild(grid);
    return section;
  }
  _build_registration_history() {
    const section = document.createElement("section");
    section.classList.add("pyc-pod-detail__registration-history");
    section.setAttribute("data-role", "registration-history-section");
    section.setAttribute("role", "region");
    section.setAttribute("aria-label", "Registration history");
    const heading = document.createElement("h2");
    heading.classList.add("pyc-pod-detail__section-heading");
    heading.textContent = "Registration history";
    section.appendChild(heading);
    if (this._runtime_status.registrations !== 200) {
      section.appendChild(
        this._build_section_error(
          "registration-history-error",
          this._runtime_status.registrations,
          "the registration history"
        )
      );
      return section;
    }
    if (this._registration_history.length === 0) {
      const empty = document.createElement("p");
      empty.classList.add("pyc-pod-detail__status");
      empty.setAttribute("data-role", "registration-history-empty");
      empty.textContent = "No registration history for this pod.";
      section.appendChild(empty);
      return section;
    }
    const list = document.createElement("ul");
    list.classList.add("pyc-pod-detail__history-list");
    for (const row of this._registration_history) {
      const item = document.createElement("li");
      item.classList.add("pyc-pod-detail__history-entry");
      const summary = state_label(row.state) + " \xB7 v" + String(row.pod_definition_version) + " \xB7 " + format_timestamp(row.registered_at);
      item.textContent = summary;
      if (row.deregister_reason !== null && row.deregister_reason !== void 0 && row.deregister_reason.length > 0) {
        const reason = document.createElement("span");
        reason.classList.add("pyc-pod-detail__history-reason");
        reason.textContent = " \u2014 " + row.deregister_reason;
        item.appendChild(reason);
      }
      list.appendChild(item);
    }
    section.appendChild(list);
    return section;
  }
  _build_state_history() {
    const section = document.createElement("section");
    section.classList.add("pyc-pod-detail__state-history");
    section.setAttribute("data-role", "state-history-section");
    section.setAttribute("role", "region");
    section.setAttribute("aria-label", "Lifecycle history");
    const heading = document.createElement("h2");
    heading.classList.add("pyc-pod-detail__section-heading");
    heading.textContent = "Lifecycle history";
    section.appendChild(heading);
    if (this._runtime_status.stateHistory !== 200) {
      section.appendChild(
        this._build_section_error(
          "state-history-error",
          this._runtime_status.stateHistory,
          "the lifecycle history"
        )
      );
      return section;
    }
    if (this._state_history.length === 0) {
      const empty = document.createElement("p");
      empty.classList.add("pyc-pod-detail__status");
      empty.setAttribute("data-role", "state-history-empty");
      empty.textContent = "No lifecycle transitions recorded.";
      section.appendChild(empty);
      return section;
    }
    const list = document.createElement("ul");
    list.classList.add("pyc-pod-detail__history-list");
    for (const row of this._state_history) {
      const item = document.createElement("li");
      item.classList.add("pyc-pod-detail__history-entry");
      const from_label = row.from_state !== null && row.from_state !== void 0 ? state_label(row.from_state) : "\u2205";
      const summary = from_label + " \u2192 " + state_label(row.to_state) + " \xB7 " + format_timestamp(row.applied_at);
      item.textContent = summary;
      if (row.event_kind !== null && row.event_kind !== void 0 && row.event_kind.length > 0) {
        const event = document.createElement("span");
        event.classList.add("pyc-pod-detail__history-event");
        event.textContent = " (" + row.event_kind + ")";
        item.appendChild(event);
      }
      list.appendChild(item);
    }
    section.appendChild(list);
    return section;
  }
  _append_field(grid, label, value, title) {
    const field = document.createElement("div");
    field.classList.add("pyc-pod-detail__field");
    const term = document.createElement("dt");
    term.textContent = label;
    const def = document.createElement("dd");
    if (typeof value === "string" && value.length > 0) {
      def.textContent = value;
    } else {
      def.textContent = "\u2014";
    }
    if (typeof title === "string" && title.length > 0) {
      def.title = title;
    }
    field.appendChild(term);
    field.appendChild(def);
    grid.appendChild(field);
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
    show_toast(this._toast_region, message, tone, { class_prefix: "pyc-pod-detail" });
    return;
  }
  _render_poll_banner() {
    if (this._root === null) {
      return;
    }
    const banner = this._root.querySelector('[data-role="poll-banner"]');
    if (banner instanceof HTMLElement === false) {
      return;
    }
    const el = banner;
    if (this._poll_status === "polling") {
      el.hidden = false;
      el.setAttribute("data-tone", "neutral");
      if (this._transient === true) {
        el.textContent = "Pod is mid-transition \u2014 refreshing every 5 seconds.";
      } else if (this._draining === true) {
        el.textContent = "Pod is draining: it takes no new work. Retire it when its jobs have finished. Refreshing every 15 seconds.";
      } else {
        el.textContent = "Live view \u2014 refreshing every 15 seconds.";
      }
      return;
    }
    el.hidden = true;
    el.textContent = "";
    return;
  }
};

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/pyc-pods-bundle/clients-list-view.js
var CLIENT_STATUSES = [
  "ACTIVE",
  "SUSPENDED",
  "REVOKED"
];
var LIVENESS_STATES = [
  "ALIVE",
  "DEGRADED",
  "LOST"
];
var DEFAULT_PER_PAGE2 = 25;
var CLIENTS_API_PATH = "/api/v1/clients";
var CLIENTS_POLL_INTERVAL_MS = 15e3;
var CAPABILITY_TAG_DISPLAY_LIMIT = 6;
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
function short_id2(client_id) {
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
function format_timestamp2(value) {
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
var LIVENESS_LABELS = { ALIVE: "Alive", DEGRADED: "Stale", LOST: "Lost" };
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
function has_next_page2(state) {
  const consumed = state.page * state.perPage;
  const rtnval = consumed < state.total;
  return rtnval;
}
function has_previous_page2(state) {
  const rtnval = state.page > 1;
  return rtnval;
}
function clients_load_message_for_status(status) {
  if (status === 401) {
    const rtnval2 = "Your session has expired \u2014 sign in again to continue.";
    return rtnval2;
  }
  if (status === 403) {
    const rtnval2 = "You don't have access to clients.";
    return rtnval2;
  }
  if (status === 0) {
    const rtnval2 = "Couldn't reach the service \u2014 check your connection and retry.";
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
    const rtnval2 = "Your session has expired \u2014 sign in again to continue.";
    return rtnval2;
  }
  if (status === 403) {
    const rtnval2 = "You do not have permission to revoke clients.";
    return rtnval2;
  }
  if (status === 404) {
    const rtnval2 = "No client with this id \u2014 it may already be gone.";
    return rtnval2;
  }
  if (status === 0) {
    const rtnval2 = "Couldn't reach the service \u2014 check your connection and retry.";
    return rtnval2;
  }
  const rtnval = "Failed to revoke client (HTTP " + String(status) + ").";
  return rtnval;
}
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
var PycClientsList = class extends HTMLElement {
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
      perPage: DEFAULT_PER_PAGE2,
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
      opt.textContent = "\u2014 No projects loaded \u2014";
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
    for (const [v, l] of [["", "\u2014"], ["linux", "Linux"], ["macos", "macOS"], ["windows", "Windows"], ["other", "Other"]]) {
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
    for (const [v, l] of [["", "\u2014"], ["x86_64", "x86_64"], ["arm64", "arm64"], ["riscv64", "riscv64"], ["other", "other"]]) {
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
    f.probeStatus.textContent = apiMode === "local" ? "Probing local host\u2026" : "Connecting via SSH and detecting host info\u2026";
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
    f.probeStatus.textContent = "Detected host information \u2014 review below and click Save Client.";
    f.probeStatus.dataset.tone = "ok";
    const memGb = d.memory_mb ? (d.memory_mb / 1024).toFixed(1) + " GB RAM" : "";
    const cpuSummary = [d.cpu_cores ? String(d.cpu_cores) + " cores" : "", d.cpu_model || ""].filter(Boolean).join(" \xB7 ");
    const diskSummary = d.disk_gb ? String(d.disk_gb) + " GB disk" : "";
    const btSummary = Array.isArray(d.bluetooth_adapters) && d.bluetooth_adapters.length > 0 ? "Bluetooth: " + d.bluetooth_adapters.join(", ") : "No Bluetooth adapters detected";
    const summaryParts = [
      d.os_pretty || "",
      d.kernel ? "Kernel " + d.kernel : "",
      cpuSummary,
      memGb,
      diskSummary,
      btSummary
    ].filter(Boolean);
    f.detectedSummary.textContent = summaryParts.join("  \u2022  ");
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
    const probe_mode = this._add_detected_extra.probe_mode || (modeVal === "local" ? "local" : f.sshHostInput.value.trim() ? "ssh" : "manual");
    const ips = f.ipsInput.value.split(",").map((s) => s.trim()).filter(Boolean);
    const bt_adapters = f.btAdaptersInput.value.split(/[;,]/).map((s) => s.trim()).filter(Boolean);
    const host_info = {
      hostname: f.hostnameInput.value.trim(),
      ssh_host: probe_mode === "local" ? f.hostnameInput.value.trim() || "localhost" : f.sshHostInput.value.trim(),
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
      region.textContent = "No projects exist yet \u2014 showing clients across all projects.";
      return;
    }
    if (this._projectsNoticeKind === "forbidden") {
      region.classList.add("pyc-clients-list__projects-notice--error");
      region.textContent = "You don't have permission to list projects \u2014 enter a project id directly to filter.";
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
    this._stamp_region.textContent = "as of " + format_clock_time(/* @__PURE__ */ new Date());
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
      loading.textContent = "Loading clients\u2026";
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
          link.textContent = short_id2(client.client_id);
          link.title = client.client_id;
          return link;
        }
      },
      {
        key: "pod_name",
        label: "Pod",
        width: "12rem",
        render: (client) => client.pod_name !== null && client.pod_name.length > 0 ? client.pod_name : "\u2014"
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
        render: (client) => format_timestamp2(client.last_seen)
      },
      {
        key: "last_agent_version",
        label: "Runtime version",
        width: "10rem",
        render: (client) => client.last_agent_version !== null && client.last_agent_version !== void 0 && client.last_agent_version.length > 0 ? client.last_agent_version : "\u2014"
      },
      {
        key: "capabilities",
        label: "Capabilities",
        width: "16rem",
        sortable: false,
        render: (client) => {
          const tags = capability_tags(client.attributes);
          if (tags.length === 0) {
            const rtnval2 = document.createTextNode("\u2014");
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
    const confirmed = await confirm_action(this, "Revoke client " + short_id2(client.client_id) + "? The client's certificate is revoked and the pod it backs stops receiving work. This cannot be undone from this UI.", "Revoke client");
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
    if (this._pager === null || this._pager === void 0) {
      return;
    }
    this._pager.setAttribute("page", String(this._state.page));
    this._pager.setAttribute("page-size", String(this._state.perPage));
    this._pager.setAttribute("total-items", String(this._state.total));
    return;
  }
};

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/pyc-pods-bundle/client-detail-view.js
var CLIENT_POLL_INTERVAL_MS = 15e3;
var UUID_PATTERN2 = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function client_id_from_path(path) {
  if (typeof path !== "string" || path.length === 0) {
    const rtnval2 = "";
    return rtnval2;
  }
  const prefix = "/clients/";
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
function is_valid_client_id(client_id) {
  if (typeof client_id !== "string") {
    const rtnval2 = false;
    return rtnval2;
  }
  const rtnval = UUID_PATTERN2.test(client_id);
  return rtnval;
}
function client_detail_message_for_status(status) {
  if (status === 404) {
    const rtnval2 = "No client with this id.";
    return rtnval2;
  }
  if (status === 401) {
    const rtnval2 = "Your session has expired \u2014 sign in again to continue.";
    return rtnval2;
  }
  if (status === 403) {
    const rtnval2 = "You don't have access to clients.";
    return rtnval2;
  }
  if (status === 0) {
    const rtnval2 = "Couldn't reach the service \u2014 check your connection and retry.";
    return rtnval2;
  }
  const rtnval = "Failed to load this client (HTTP " + String(status) + "). Try refreshing.";
  return rtnval;
}
var PycClientDetail = class extends HTMLElement {
  _client_id;
  _client;
  _capabilities;
  _client_status;
  _pod_link;
  _project_names;
  _loading;
  _errored;
  _root;
  _toast_region;
  _stamp_region;
  _poll_timer;
  _on_visibility_change;
  constructor() {
    super();
    this._client_id = "";
    this._client = null;
    this._capabilities = [];
    this._client_status = 0;
    this._pod_link = null;
    this._project_names = null;
    this._loading = false;
    this._errored = false;
    this._root = null;
    this._toast_region = null;
    this._stamp_region = null;
    this._poll_timer = null;
    this._on_visibility_change = () => {
      this._handle_visibility_change();
    };
  }
  /**
   * Observed attributes -- ``client-id`` may be supplied
   * explicitly by a host; otherwise it is read from the path on
   * mount.
   */
  static get observedAttributes() {
    const rtnval = ["client-id"];
    return rtnval;
  }
  /**
   * Diagnostic accessor used by unit tests to inspect the view's
   * runtime state without scraping the DOM.
   */
  get detailState() {
    const rtnval = {
      clientId: this._client_id,
      loading: this._loading,
      errored: this._errored,
      errorStatus: this._client_status,
      polling: this._poll_timer !== null
    };
    return rtnval;
  }
  /**
   * Lifecycle hook -- resolve the client id, render the chrome,
   * fetch the snapshot, and start the liveness poll loop.
   */
  connectedCallback() {
    const attr_id = this.getAttribute("client-id");
    if (attr_id !== null && attr_id.length > 0) {
      this._client_id = attr_id;
    } else {
      this._client_id = client_id_from_path(window.location.pathname);
    }
    this._render_chrome();
    void this._load(false);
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
    if (is_valid_client_id(this._client_id) === false) {
      return;
    }
    this._schedule_poll();
    return;
  }
  _schedule_poll() {
    const timer = setTimeout(() => {
      this._poll_timer = null;
      void this._poll_once();
    }, CLIENT_POLL_INTERVAL_MS);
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
      return;
    }
    await this._load(true);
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
    if (this._poll_timer === null && is_valid_client_id(this._client_id) === true) {
      void this._load(true);
      this._schedule_poll();
    }
    return;
  }
  /**
   * Fetch the client snapshot. Exposed so unit tests can await a
   * load cycle.
   */
  async load() {
    await this._load(false);
    return;
  }
  /**
   * Load / reload the client snapshot.
   *
   * @param silent When true (poll cycles), skip the intermediate
   *               loading state so the page does not flicker
   *               every poll interval.
   */
  async _load(silent) {
    if (is_valid_client_id(this._client_id) === false) {
      this._loading = false;
      this._errored = true;
      this._client_status = 404;
      this._render_body();
      return;
    }
    if (silent !== true) {
      this._loading = true;
      this._errored = false;
      this._render_body();
    }
    const envelope = await this._fetch_client();
    this._client_status = envelope.status;
    if (envelope.ok === false || envelope.body === null) {
      this._loading = false;
      this._errored = true;
      this._render_body();
      return;
    }
    this._client = envelope.body;
    this._update_back_link();
    this._capabilities = await this._fetch_capabilities();
    if (this._project_names === null) {
      const projects_outcome = await load_projects();
      if (projects_outcome.ok === true) {
        this._project_names = project_display_map(
          projects_outcome.projects
        );
      } else {
        this._project_names = {};
      }
    }
    await this._resolve_pod_link();
    this._loading = false;
    this._errored = false;
    this._render_stamp();
    this._render_body();
    return;
  }
  /**
   * Point "Back to clients" at the client's own project once it is known, so a page opened without
   * coming from the list (a bookmark, a message) still returns to that project's clients.
   */
  _update_back_link() {
    if (this._root === null || this._client === null || typeof this._client.project_id !== "string" || this._client.project_id.length === 0) {
      return;
    }
    const back = this._root.querySelector('[data-role="back-link"]');
    if (back !== null) {
      back.setAttribute("href", "/clients?project_id=" + encodeURIComponent(this._client.project_id));
    }
    return;
  }
  async _fetch_client() {
    const url = build_client_detail_url(this._client_id);
    let status = 0;
    let ok = false;
    let body = null;
    try {
      const response = await fetch(url, {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      status = response.status;
      ok = response.ok;
      if (ok === true) {
        body = await response.json();
      }
    } catch (reason) {
      console.warn(
        "pychestrate.ui.clients.detail_fetch_failed",
        { reason: String(reason) }
      );
    }
    if (status === 401) {
      announce_session_expired();
    }
    const rtnval = { ok, status, body };
    return rtnval;
  }
  /**
   * Fetch the capabilities the pod advertised
   * (``GET /api/v1/clients/{id}/capabilities``). They live apart from
   * the operator-set attributes on the client record. A failed fetch
   * yields an empty list rather than blocking the client view.
   */
  async _fetch_capabilities() {
    let rtnval = [];
    try {
      const response = await fetch(
        build_client_capabilities_url(this._client_id),
        {
          method: "GET",
          credentials: "same-origin",
          headers: { Accept: "application/json" }
        }
      );
      if (response.ok === true) {
        const body = await response.json();
        if (Array.isArray(body) === true) {
          rtnval = body;
        }
      }
    } catch (reason) {
      console.warn(
        "pychestrate.ui.clients.capabilities_fetch_failed",
        { reason: String(reason) }
      );
    }
    return rtnval;
  }
  /**
   * Resolve the enrolled pod's detail-page link. The client
   * record carries the pod *name*, but the pod detail route needs
   * the pod definition's UUID -- look it up in the project's
   * pod-definitions collection. A failed lookup leaves the pod
   * rendered as plain text rather than a dead link.
   */
  async _resolve_pod_link() {
    this._pod_link = null;
    if (this._client === null) {
      return;
    }
    const pod_name = this._client.pod_name;
    const project_id = this._client.project_id;
    if (typeof pod_name !== "string" || pod_name.length === 0) {
      return;
    }
    if (typeof project_id !== "string" || project_id.length === 0) {
      return;
    }
    let definitions = null;
    try {
      const response = await fetch(build_pod_definitions_url(project_id), {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      if (response.ok === true) {
        definitions = await response.json();
      }
    } catch (reason) {
      console.warn(
        "pychestrate.ui.clients.pod_link_resolution_failed",
        { reason: String(reason) }
      );
    }
    if (definitions === null || Array.isArray(definitions) === false) {
      return;
    }
    for (const definition of definitions) {
      if (definition === null || typeof definition !== "object") {
        continue;
      }
      if (definition.pod_name === pod_name && typeof definition.pod_id === "string" && definition.pod_id.length > 0) {
        this._pod_link = "/pods/" + definition.pod_id + "?project_id=" + encodeURIComponent(project_id);
        return;
      }
    }
    return;
  }
  _render_chrome() {
    const root = document.createElement("section");
    root.classList.add("pyc-client-detail");
    root.setAttribute("role", "region");
    root.setAttribute("aria-label", "Client detail");
    const heading = document.createElement("h1");
    heading.classList.add("pyc-client-detail__heading");
    heading.textContent = "Client detail";
    root.appendChild(heading);
    const toolbar = document.createElement("div");
    toolbar.classList.add("pyc-client-detail__toolbar");
    const back = document.createElement("a");
    back.classList.add("pyc-client-detail__back-link");
    back.setAttribute("href", "/clients");
    back.setAttribute("data-role", "back-link");
    keep_list_state_on_back(back, "/clients");
    back.textContent = "Back to clients";
    toolbar.appendChild(back);
    const refresh_button = document.createElement("mj-button");
    refresh_button.classList.add("pyc-client-detail__button");
    refresh_button.setAttribute("type", "button");
    refresh_button.setAttribute("data-role", "refresh");
    refresh_button.textContent = "Refresh";
    refresh_button.addEventListener("click", () => {
      void this._load(false);
    });
    toolbar.appendChild(refresh_button);
    const stamp = document.createElement("span");
    stamp.classList.add("pyc-client-detail__stamp");
    stamp.setAttribute("data-role", "last-updated");
    toolbar.appendChild(stamp);
    this._stamp_region = stamp;
    root.appendChild(toolbar);
    const toast_region = document.createElement("div");
    toast_region.classList.add("pyc-client-detail__toast-region");
    toast_region.setAttribute("data-role", "toast-region");
    root.appendChild(toast_region);
    this._toast_region = toast_region;
    const body = document.createElement("div");
    body.classList.add("pyc-client-detail__body");
    body.setAttribute("data-role", "body");
    root.appendChild(body);
    this._root = root;
    this.replaceChildren(root);
    return;
  }
  _render_stamp() {
    if (this._stamp_region === null) {
      return;
    }
    this._stamp_region.textContent = "as of " + format_clock_time(/* @__PURE__ */ new Date());
    return;
  }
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
      loading.classList.add("pyc-client-detail__status");
      loading.setAttribute("data-role", "loading-state");
      loading.textContent = "Loading client\u2026";
      body.replaceChildren(loading);
      return;
    }
    if (this._errored === true || this._client === null) {
      const error = document.createElement("p");
      error.classList.add(
        "pyc-client-detail__status",
        "pyc-client-detail__status--error"
      );
      error.setAttribute("data-role", "error-state");
      const message = document.createElement("span");
      message.textContent = client_detail_message_for_status(
        this._client_status
      );
      error.appendChild(message);
      const retriable = is_valid_client_id(this._client_id) === true && this._client_status !== 404;
      if (retriable === true) {
        const retry = document.createElement("mj-button");
        retry.classList.add("pyc-client-detail__button");
        retry.setAttribute("type", "button");
        retry.setAttribute("data-role", "error-retry");
        retry.textContent = "Retry";
        retry.addEventListener("click", () => {
          void this._load(false);
        });
        error.appendChild(retry);
      }
      body.replaceChildren(error);
      return;
    }
    const fragment = document.createDocumentFragment();
    fragment.appendChild(this._build_summary(this._client));
    const host_section = this._build_host_info(this._client);
    if (host_section !== null) {
      fragment.appendChild(host_section);
    }
    fragment.appendChild(this._build_heartbeat(this._client));
    fragment.appendChild(this._build_capabilities(this._client));
    body.replaceChildren(fragment);
    return;
  }
  _build_host_info(client) {
    const attrs = client && client.attributes ? client.attributes : {};
    const host = attrs && typeof attrs.host_info === "object" && attrs.host_info !== null ? attrs.host_info : null;
    if (host === null) {
      return null;
    }
    const section = document.createElement("section");
    section.classList.add("pyc-client-detail__host");
    section.setAttribute("data-role", "host-info-section");
    section.setAttribute("role", "region");
    section.setAttribute("aria-label", "Host and hardware");
    const heading = document.createElement("h2");
    heading.classList.add("pyc-client-detail__section-heading");
    heading.textContent = "Host & hardware";
    section.appendChild(heading);
    const grid = document.createElement("dl");
    grid.classList.add("pyc-client-detail__grid");
    this._append_field(grid, "Hostname", host.hostname || "");
    const sshTarget = host.probe_mode === "local" ? "Local host (this server)" : host.ssh_host ? (host.ssh_user ? host.ssh_user + "@" : "") + host.ssh_host + ":" + String(host.ssh_port || 22) : "";
    this._append_field(grid, "SSH connection", sshTarget);
    const osLabel = host.os_pretty || (attrs.os && attrs.os.family ? attrs.os.family + " " + (attrs.os.version || "") : "");
    this._append_field(grid, "Operating system", osLabel);
    this._append_field(grid, "Kernel", host.kernel || "");
    this._append_field(grid, "CPU architecture", typeof attrs.cpu_arch === "string" ? attrs.cpu_arch : "");
    const cpuText = [host.cpu_cores ? String(host.cpu_cores) + " cores" : "", host.cpu_model || ""].filter(Boolean).join(" \u2014 ");
    this._append_field(grid, "CPU", cpuText);
    this._append_field(grid, "Memory", host.memory_mb ? (host.memory_mb / 1024).toFixed(1) + " GB (" + String(host.memory_mb) + " MB)" : "");
    this._append_field(grid, "Root disk", host.disk_gb ? String(host.disk_gb) + " GB" : "");
    this._append_field(grid, "IP addresses", Array.isArray(host.ip_addresses) ? host.ip_addresses.join(", ") : "");
    this._append_field(grid, "MAC addresses", Array.isArray(host.mac_addresses) ? host.mac_addresses.join(", ") : "");
    this._append_field(grid, "Bluetooth adapters", Array.isArray(host.bluetooth_adapters) && host.bluetooth_adapters.length > 0 ? host.bluetooth_adapters.join("; ") : "None detected");
    if (host.notes) {
      this._append_field(grid, "Notes", host.notes);
    }
    section.appendChild(grid);
    return section;
  }
  /**
   * Resolve a project's display name from the cached projects
   * map, falling back to the raw id.
   */
  _project_display_name(project_id) {
    if (this._project_names !== null) {
      const display = this._project_names[project_id];
      if (typeof display === "string" && display.length > 0) {
        const rtnval2 = display;
        return rtnval2;
      }
    }
    const rtnval = project_id;
    return rtnval;
  }
  _build_summary(client) {
    const section = document.createElement("section");
    section.classList.add("pyc-client-detail__summary");
    section.setAttribute("role", "region");
    section.setAttribute("aria-label", "Client summary");
    const id_row = document.createElement("div");
    id_row.classList.add("pyc-client-detail__id-row");
    const id_value = document.createElement("span");
    id_value.classList.add("pyc-client-detail__client-id");
    id_value.setAttribute("data-role", "client-id");
    id_value.textContent = short_id2(client.client_id);
    set_entity_title("Client " + short_id2(client.client_id));
    id_value.title = client.client_id;
    id_row.appendChild(id_value);
    const status_badge = document.createElement("mj-chip");
    status_badge.classList.add("pyc-client-detail__badge");
    status_badge.setAttribute("data-role", "status-badge");
    status_badge.setAttribute("data-tone", status_tone(client.status));
    status_badge.textContent = state_label(client.status);
    id_row.appendChild(status_badge);
    const liveness_badge = document.createElement("mj-chip");
    liveness_badge.classList.add("pyc-client-detail__badge");
    liveness_badge.setAttribute("data-role", "liveness-badge");
    const liveness = client_liveness_display(client);
    liveness_badge.setAttribute("data-tone", liveness.tone);
    liveness_badge.textContent = liveness.label;
    id_row.appendChild(liveness_badge);
    id_row.appendChild(this._build_actions(client));
    section.appendChild(id_row);
    const grid = document.createElement("dl");
    grid.classList.add("pyc-client-detail__grid");
    this._append_field(grid, "Client id", client.client_id);
    this._append_field(
      grid,
      "Project",
      this._project_display_name(client.project_id),
      client.project_id
    );
    this._append_pod_field(grid, client);
    this._append_field(
      grid,
      "Enrolled",
      format_timestamp2(client.enrolled_at)
    );
    this._append_field(grid, "Transport", client.transport_name);
    this._append_field(
      grid,
      "Runtime version",
      client.last_agent_version
    );
    section.appendChild(grid);
    return section;
  }
  /**
   * Build the operator action buttons for the client -- a single
   * Revoke action, disabled once the client is already revoked.
   */
  _build_actions(client) {
    const actions = document.createElement("span");
    actions.classList.add("pyc-client-detail__actions");
    actions.setAttribute("data-role", "client-actions");
    const bt_button = document.createElement("mj-button");
    bt_button.classList.add("pyc-client-detail__button");
    bt_button.setAttribute("type", "button");
    bt_button.setAttribute("variant", "secondary");
    bt_button.setAttribute("data-role", "scan-bluetooth-action");
    bt_button.textContent = "Scan Bluetooth";
    bt_button.addEventListener("click", () => {
      window.location.href = "/devices?client_id=" + encodeURIComponent(client.client_id) + "&project_id=" + encodeURIComponent(client.project_id) + "&scan=1";
    });
    actions.appendChild(bt_button);
    const host = client.attributes && client.attributes.host_info ? client.attributes.host_info : null;
    if (host && (host.probe_mode === "local" || host.ssh_host)) {
      const reprobe_button = document.createElement("mj-button");
      reprobe_button.classList.add("pyc-client-detail__button");
      reprobe_button.setAttribute("type", "button");
      reprobe_button.setAttribute("variant", "secondary");
      reprobe_button.setAttribute("data-role", "reprobe-ssh-action");
      reprobe_button.textContent = "Re-probe SSH";
      hide_unless_may(reprobe_button, "system:clients.write");
      reprobe_button.addEventListener("click", () => {
        reprobe_button.toggleAttribute("disabled", true);
        void this._on_reprobe(reprobe_button);
      });
      actions.appendChild(reprobe_button);
    }
    const revoke_button = document.createElement("mj-button");
    revoke_button.classList.add("pyc-client-detail__button");
    revoke_button.setAttribute("type", "button");
    revoke_button.setAttribute("variant", "danger");
    revoke_button.setAttribute("data-role", "revoke-action");
    revoke_button.textContent = "Revoke";
    hide_unless_may(revoke_button, "system:clients.write");
    if (client.status === "REVOKED") {
      revoke_button.toggleAttribute("disabled", true);
      revoke_button.title = "This client is already revoked.";
    } else {
      revoke_button.addEventListener("click", () => {
        revoke_button.toggleAttribute("disabled", true);
        void this._on_revoke(revoke_button);
      });
    }
    actions.appendChild(revoke_button);
    return actions;
  }
  async _on_reprobe(button) {
    let status = 0;
    let detail = "";
    try {
      const response = await fetch(build_client_detail_url(this._client_id) + "/probe-ssh", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({})
      });
      status = response.status;
      if (response.ok === false) {
        detail = await read_problem_detail(response);
      }
    } catch (reason) {
      detail = String(reason);
    }
    button.toggleAttribute("disabled", false);
    if (status === 401) {
      announce_session_expired();
    }
    if (status === 200) {
      this._show_toast("Host info refreshed from client.", "ok");
      await this._load(true);
    } else {
      this._show_toast(message_with_detail("Re-probe failed", detail, "Could not re-probe client (HTTP " + String(status) + ")."), "error");
    }
    return;
  }
  async _on_revoke(button) {
    const confirmed = await confirm_action(this, "Revoke client " + short_id2(this._client_id) + "? The client's certificate is revoked and the pod it backs stops receiving work. This cannot be undone from this UI.", "Revoke client");
    if (confirmed !== true) {
      button.toggleAttribute("disabled", false);
      return;
    }
    const outcome = await perform_client_revoke(this._client_id);
    button.toggleAttribute("disabled", false);
    this._show_toast(outcome.message, outcome.ok === true ? "ok" : "error");
    if (outcome.ok === true) {
      await this._load(true);
    }
    return;
  }
  /**
   * Append the single "Enrolled pod" field. The data model is one
   * pod per client (``pod_name`` is a scalar); the field links to
   * the pod's detail page when the pod id could be resolved.
   */
  _append_pod_field(grid, client) {
    const field = document.createElement("div");
    field.classList.add("pyc-client-detail__field");
    const term = document.createElement("dt");
    term.textContent = "Enrolled pod";
    const def = document.createElement("dd");
    const pod_name = client.pod_name;
    if (typeof pod_name === "string" && pod_name.length > 0) {
      if (this._pod_link !== null) {
        const link = document.createElement("a");
        link.classList.add("pyc-client-detail__pod-link");
        link.setAttribute("href", this._pod_link);
        link.setAttribute("data-role", "enrolled-pod-link");
        link.textContent = pod_name;
        def.appendChild(link);
      } else {
        def.textContent = pod_name;
      }
    } else {
      def.textContent = "\u2014";
      def.title = "This client is not enrolled under a pod.";
    }
    field.appendChild(term);
    field.appendChild(def);
    grid.appendChild(field);
    return;
  }
  _build_heartbeat(client) {
    const section = document.createElement("section");
    section.classList.add("pyc-client-detail__heartbeat");
    section.setAttribute("data-role", "heartbeat-section");
    section.setAttribute("role", "region");
    section.setAttribute("aria-label", "Heartbeat");
    const heading = document.createElement("h2");
    heading.classList.add("pyc-client-detail__section-heading");
    heading.textContent = "Heartbeat";
    section.appendChild(heading);
    const grid = document.createElement("dl");
    grid.classList.add("pyc-client-detail__grid");
    this._append_field(
      grid,
      "Last heartbeat",
      format_timestamp2(client.last_seen)
    );
    this._append_field(
      grid,
      "Degraded since",
      format_timestamp2(client.degraded_at)
    );
    section.appendChild(grid);
    const note = document.createElement("p");
    note.classList.add("pyc-client-detail__note");
    note.textContent = "Full heartbeat history is not exposed by the operator REST surface \u2014 showing the latest cadence markers only.";
    section.appendChild(note);
    return section;
  }
  /**
   * Build the "Capabilities & attributes" section: the capabilities
   * the pod advertised -- shown as the tags dispatch matches a job
   * type's required capabilities against -- and the attributes
   * operators set on the client.
   */
  _build_capabilities(client) {
    const section = document.createElement("section");
    section.classList.add("pyc-client-detail__capabilities");
    section.setAttribute("data-role", "capabilities-section");
    section.setAttribute("role", "region");
    section.setAttribute("aria-label", "Capabilities");
    const heading = document.createElement("h2");
    heading.classList.add("pyc-client-detail__section-heading");
    heading.textContent = "Capabilities & attributes";
    section.appendChild(heading);
    const advertised = advertised_capability_tags(this._capabilities);
    const attributes = capability_tags(client.attributes);
    if (advertised.length === 0 && attributes.length === 0) {
      const empty = document.createElement("p");
      empty.classList.add("pyc-client-detail__status");
      empty.setAttribute("data-role", "capabilities-empty");
      empty.textContent = "No capabilities reported for this client.";
      section.appendChild(empty);
      return section;
    }
    if (advertised.length > 0) {
      let caption = "Advertised by the pod";
      const updated_at = latest_capability_update(this._capabilities);
      if (updated_at.length > 0) {
        caption = caption + " (last update " + format_timestamp2(updated_at) + ")";
      }
      section.appendChild(
        this._build_tag_group("advertised-capabilities", caption, advertised)
      );
    }
    if (attributes.length > 0) {
      section.appendChild(
        this._build_tag_group("attribute-tags", "Attributes set by operators", attributes)
      );
    }
    return section;
  }
  _build_tag_group(role, caption, tags) {
    const group = document.createElement("div");
    group.setAttribute("data-role", role);
    const label = document.createElement("p");
    label.classList.add("pyc-client-detail__note");
    label.textContent = caption;
    group.appendChild(label);
    const tag_list = document.createElement("div");
    tag_list.classList.add("pyc-client-detail__tag-list");
    for (const tag of tags) {
      const chip = document.createElement("mj-chip");
      chip.classList.add("pyc-client-detail__tag");
      chip.textContent = tag;
      tag_list.appendChild(chip);
    }
    group.appendChild(tag_list);
    return group;
  }
  _append_field(grid, label, value, title) {
    const field = document.createElement("div");
    field.classList.add("pyc-client-detail__field");
    const term = document.createElement("dt");
    term.textContent = label;
    const def = document.createElement("dd");
    if (typeof value === "string" && value.length > 0) {
      def.textContent = value;
    } else {
      def.textContent = "\u2014";
    }
    if (typeof title === "string" && title.length > 0) {
      def.title = title;
    }
    field.appendChild(term);
    field.appendChild(def);
    grid.appendChild(field);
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
    show_toast(this._toast_region, message, tone, { class_prefix: "pyc-client-detail" });
    return;
  }
};

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/pyc-pods-bundle/devices-list-view.js
var RESOURCES_API_PATH = "/api/v1/resources";
var CLIENTS_API_PATH2 = "/api/v1/clients";
var BT_SCAN_API_PATH = "/api/v1/devices/bluetooth/scan";
var DEVICES_BATCH_API_PATH = "/api/v1/devices/register-batch";
var CONNECTION_TYPES = [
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
  const ct = String(attrs && attrs.connection_type || "").toLowerCase();
  if (ct === "bluetooth" || attrs && attrs.bluetooth_address) return "Bluetooth";
  if (ct === "wifi") return "Wi-Fi";
  if (ct === "ethernet") return "Ethernet";
  if (ct === "usb") return "USB";
  if (ct === "serial") return "Serial";
  return ct ? ct : "Device";
}
function is_bluetooth_device(resource) {
  const attrs = resource && resource.attributes || {};
  return String(attrs.connection_type || "").toLowerCase() === "bluetooth" || Boolean(attrs.bluetooth_address);
}
var PycDevicesList = class extends HTMLElement {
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
    this._selectedMacs = /* @__PURE__ */ new Set();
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
      const response = await fetch(CLIENTS_API_PATH2, {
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
    searchInput.placeholder = "Name, MAC, vendor, client\u2026";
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
        opt.textContent = "No active clients \u2014 add a client in Fleet \u2192 Clients first";
        sel.appendChild(opt);
      } else {
        for (const c of activeClients) {
          const opt = document.createElement("option");
          opt.value = c.client_id;
          const host = c.attributes && c.attributes.host_info ? c.attributes.host_info : {};
          const where = host.probe_mode === "local" ? "local host" : host.ssh_host ? (host.ssh_user ? host.ssh_user + "@" : "") + host.ssh_host : "no SSH configured";
          const btCount = Array.isArray(host.bluetooth_adapters) ? host.bluetooth_adapters.length : 0;
          const btTag = btCount > 0 ? " \xB7 " + String(btCount) + " BT adapter" + (btCount === 1 ? "" : "s") : "";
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
      noneOpt.textContent = "\u2014 None \u2014";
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
      f.clientHint.textContent = "Add a client in Fleet \u2192 Clients first so Pychestrate knows which host should scan for Bluetooth devices.";
      return;
    }
    const host = client.attributes && client.attributes.host_info || {};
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
    const overrideDetails = document.createElement("details");
    overrideDetails.classList.add("pyc-fleet-panel__details");
    const overrideSummary = document.createElement("summary");
    overrideSummary.textContent = "SSH connection override (optional \u2014 e.g. one-time password or custom host)";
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
    f.scanStatus.textContent = "Scanning for Bluetooth devices via client (" + String(scan_seconds) + "s)\u2026";
    f.scanStatus.dataset.tone = "";
    f.resultsRegion.hidden = true;
    const payload = {
      client_id,
      project_id: this._state.projectId || void 0,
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
    this._selectedMacs = /* @__PURE__ */ new Set();
    for (const dev of body.devices || []) {
      if (dev.already_registered !== true && dev.mac_address) {
        this._selectedMacs.add(dev.mac_address);
      }
    }
    const foundCount = (body.devices || []).length;
    f.scanStatus.textContent = "Scan complete on " + body.pod_name + " \u2014 found " + String(foundCount) + " Bluetooth device" + (foundCount === 1 ? "" : "s") + ".";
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
      tdRssi.textContent = typeof dev.rssi === "number" ? String(dev.rssi) + " dBm" : "\u2014";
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
      const mac = String(reg.attributes && (reg.attributes.bluetooth_address || reg.attributes.mac_address) || "").toUpperCase();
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
      this._stamp_region.textContent = "as of " + format_clock_time(/* @__PURE__ */ new Date());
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
      p.textContent = "Loading devices\u2026";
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
          return attrs.bluetooth_address || attrs.mac_address || attrs.ipv4 || attrs.hostname || "\u2014";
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
          return parts.length > 0 ? parts.join(" \xB7 ") : "\u2014";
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
          return attrs.discovered_by_pod_name || "\u2014";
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
        body: JSON.stringify({ state: "retired", reason: "Retired from Fleet \u2192 Devices" })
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
};

// source/site/ccai/pychestrate/webservice/webinterface/static/javascript/pyc-pods-bundle/index.entry.js
var PODS_ROUTE = "/pods";
var CLIENTS_ROUTE = "/clients";
var DEVICES_ROUTE = "/devices";
var PODS_LIST_TAG = "pyc-pods-list";
var POD_DETAIL_TAG = "pyc-pod-detail";
var CLIENTS_LIST_TAG = "pyc-clients-list";
var CLIENT_DETAIL_TAG = "pyc-client-detail";
var DEVICES_LIST_TAG = "pyc-devices-list";
var PODS_STYLESHEET_HREF = "/static/javascript/pyc-pods-bundle/pyc-pods-bundle.css";
function ensure_pods_stylesheet() {
  if (typeof document === "undefined") {
    return;
  }
  const selector = 'link[data-pyc-bundle="pyc-pods-bundle"]';
  if (document.head.querySelector(selector) !== null) {
    return;
  }
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = PODS_STYLESHEET_HREF;
  link.setAttribute("data-pyc-bundle", "pyc-pods-bundle");
  document.head.appendChild(link);
  return;
}
function define_pods_elements() {
  if (typeof customElements === "undefined") {
    return;
  }
  if (customElements.get(PODS_LIST_TAG) === void 0) {
    customElements.define(PODS_LIST_TAG, PycPodsList);
  }
  if (customElements.get(POD_DETAIL_TAG) === void 0) {
    customElements.define(POD_DETAIL_TAG, PycPodDetail);
  }
  if (customElements.get(CLIENTS_LIST_TAG) === void 0) {
    customElements.define(CLIENTS_LIST_TAG, PycClientsList);
  }
  if (customElements.get(CLIENT_DETAIL_TAG) === void 0) {
    customElements.define(CLIENT_DETAIL_TAG, PycClientDetail);
  }
  if (customElements.get(DEVICES_LIST_TAG) === void 0) {
    customElements.define(DEVICES_LIST_TAG, PycDevicesList);
  }
  return;
}
function classify_pods_route(path) {
  if (typeof path !== "string") {
    const rtnval2 = "none";
    return rtnval2;
  }
  let working = path;
  const query_index = working.indexOf("?");
  if (query_index >= 0) {
    working = working.slice(0, query_index);
  }
  if (working === PODS_ROUTE || working === PODS_ROUTE + "/") {
    const rtnval2 = "pods-list";
    return rtnval2;
  }
  if (working === CLIENTS_ROUTE || working === CLIENTS_ROUTE + "/") {
    const rtnval2 = "clients-list";
    return rtnval2;
  }
  if (working === DEVICES_ROUTE || working === DEVICES_ROUTE + "/") {
    const rtnval2 = "devices-list";
    return rtnval2;
  }
  const pod_id = pod_id_from_path(working);
  if (pod_id.length > 0) {
    const rtnval2 = "pod-detail";
    return rtnval2;
  }
  const client_id = client_id_from_path(working);
  if (client_id.length > 0) {
    const rtnval2 = "client-detail";
    return rtnval2;
  }
  const rtnval = "none";
  return rtnval;
}
function tag_for_pods_route(route) {
  if (route === "pods-list") {
    const rtnval2 = PODS_LIST_TAG;
    return rtnval2;
  }
  if (route === "pod-detail") {
    const rtnval2 = POD_DETAIL_TAG;
    return rtnval2;
  }
  if (route === "clients-list") {
    const rtnval2 = CLIENTS_LIST_TAG;
    return rtnval2;
  }
  if (route === "client-detail") {
    const rtnval2 = CLIENT_DETAIL_TAG;
    return rtnval2;
  }
  if (route === "devices-list") {
    const rtnval2 = DEVICES_LIST_TAG;
    return rtnval2;
  }
  const rtnval = "";
  return rtnval;
}
function mount_pods_view_if_active() {
  if (typeof document === "undefined") {
    return;
  }
  const route = classify_pods_route(window.location.pathname);
  if (route === "none") {
    return;
  }
  const target_tag = tag_for_pods_route(route);
  if (target_tag.length === 0) {
    return;
  }
  const main = document.querySelector(
    "pyc-site-shell main.pyc-site-shell__main"
  );
  if (main === null) {
    return;
  }
  const existing = main.querySelector(target_tag);
  if (existing !== null) {
    return;
  }
  define_pods_elements();
  ensure_pods_stylesheet();
  const view = document.createElement(target_tag);
  main.replaceChildren(view);
  return;
}
function _boot() {
  define_pods_elements();
  const target = window;
  const handle = target.pychestrateShell;
  if (handle !== void 0 && handle.sidebar !== void 0) {
    mount_pods_view_if_active();
    return;
  }
  let registered = false;
  const try_register = () => {
    if (registered === true) {
      return true;
    }
    const current = target.pychestrateShell;
    if (current !== void 0 && current.sidebar !== void 0) {
      registered = true;
      mount_pods_view_if_active();
      return true;
    }
    return false;
  };
  queueMicrotask(() => {
    try_register();
  });
  if (typeof window.addEventListener === "function") {
    const on_shell_ready = () => {
      if (try_register() === true) {
        window.removeEventListener(
          "pyc-site-shell-ready",
          on_shell_ready
        );
      }
    };
    window.addEventListener("pyc-site-shell-ready", on_shell_ready);
  }
  return;
}
if (typeof window !== "undefined") {
  _boot();
}
export {
  CLIENT_STATUSES,
  LIVENESS_STATES,
  POD_STATES,
  PycClientDetail,
  PycClientsList,
  PycDevicesList,
  PycPodDetail,
  PycPodsList,
  TERMINAL_POD_STATES,
  TRANSIENT_POD_STATES,
  advertised_capability_tags,
  announce_session_expired,
  build_client_capabilities_url,
  build_client_detail_url,
  build_client_revoke_url,
  build_clients_query_url,
  build_pod_definition_url,
  build_pod_definitions_url,
  build_pod_registration_url,
  build_pod_registrations_url,
  build_pod_state_history_url,
  build_pod_state_url,
  build_pod_transitions_url,
  capability_tags,
  classify_pods_route,
  client_detail_message_for_status,
  format_timestamp2 as client_format_timestamp,
  client_id_from_path,
  short_id2 as client_short_id,
  has_next_page2 as clients_has_next_page,
  has_previous_page2 as clients_has_previous_page,
  clients_load_message_for_status,
  connection_label,
  define_pods_elements,
  detail_load_message_for_status,
  device_state_tone,
  ensure_pods_stylesheet,
  extract_projects,
  format_clock_time,
  is_bluetooth_device,
  is_terminal_pod_state,
  is_transient_pod_state,
  is_valid_client_id,
  is_valid_pod_id,
  latest_capability_update,
  liveness_tone,
  load_projects,
  member_count,
  mount_pods_view_if_active,
  perform_client_revoke,
  format_timestamp as pod_format_timestamp,
  pod_id_from_path,
  short_id as pod_short_id,
  pod_state_tone,
  has_next_page as pods_has_next_page,
  has_previous_page as pods_has_previous_page,
  pods_load_message_for_status,
  project_display_map,
  project_id_from_search,
  revoke_message_for_status,
  runtime_section_message_for_status,
  status_tone,
  tag_for_pods_route,
  transition_message_for_status
};
