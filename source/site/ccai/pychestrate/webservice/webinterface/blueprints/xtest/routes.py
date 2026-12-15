"""
.. module:: xtest.routes
    :platform: Darwin, Linux, Unix, Windows
    :synopsis: Control-test routes under ``/xtest`` for exercising
               ``mj-*`` and Pychestrate UI controls with fixed
               no-backend JSON fixtures.

.. moduleauthor:: Code Craft AI LLC

Runtime enablement precedence (evaluated per request so an administrator
can toggle ``/xtest`` on or off in **Admin -> UI Profile** without
restarting the service):

1. SYSTEM-scope global variable ``ui.xtest.enabled`` (managed on
   ``/admin/ui-profile`` by principals with ``system:ui.profile.manage``)
2. Environment variable ``PYCHESTRATE_ENABLE_XTEST`` (``true``/``false``)
3. Runtime environment default: enabled in ``development``/``debug``,
   disabled in ``staging``/``production``.

When disabled, all ``/xtest`` routes respond with ``404 Not Found``.
"""

__author__ = "Code Craft AI LLC"
__copyright__ = "Copyright 2026, Code Craft AI LLC"
__credits__ = []
__version__ = "1.0.0"


import logging
import os

from typing import Any, Dict, Optional, Tuple

from ccai.webworks.routing.request import Request
from ccai.webworks.routing.response import HTMLResponse, JSONResponse, Response

from ccai.pychestrate.webservice.webinterface.blueprints.xtest.fixtures import (
    get_fixture_payload,
    list_fixture_names,
)
from ccai.pychestrate.webservice.webinterface.blueprints.xtest.testcomponents.rendering import (
    render_browse_page,
    render_chart_part_page,
    render_chart_type_page,
    render_charts_page,
    render_component_page,
    render_flows_studio_page,
    render_group_index,
    render_not_found,
)


_LOGGER = logging.getLogger("pychestrate.xtest")

XTEST_PREFIX = "/xtest"
XTEST_ENABLED_VARIABLE_NAME = "ui.xtest.enabled"
ENV_ENABLE_XTEST = "PYCHESTRATE_ENABLE_XTEST"
ENV_RUNTIME_ENVIRONMENT = "PYCHESTRATE_RUNTIME_ENVIRONMENT"

_DEV_ENVIRONMENTS = frozenset({"development", "dev", "debug"})
_TRUTHY = frozenset({"1", "true", "yes", "on"})
_FALSY = frozenset({"0", "false", "no", "off"})

XTEST_PAGES: Tuple[Dict[str, str], ...] = (
    {
        "slug": "browse",
        "path": "/xtest",
        "title": "Browse Components",
        "description": "Full codecraftai-webworks mj-* component catalog plus pyc-flow-* automation-flow components with live HTML/CSS/JS sandboxes.",
    },
    {
        "slug": "charts",
        "path": "/xtest/charts",
        "title": "Charts & Visualizations",
        "description": "All 139 <mj-chart> chart types, project/SCM charts, data visualizations, and chart parts.",
    },
    {
        "slug": "flows",
        "path": "/xtest/flows",
        "title": "Automation Flow Studio",
        "description": "Full-screen graphical automation-flow designer (<pyc-flow-designer>) with palette, DAG validation, simulation, and YAML/JSON export.",
    },
)


def _resolve_runtime_environment() -> str:
    """
        Resolve the active runtime environment string (lowercase).
    """
    env_val = os.environ.get(ENV_RUNTIME_ENVIRONMENT, "")
    if env_val is not None and len(env_val.strip()) > 0:
        rtnval = env_val.strip().lower()
        return rtnval
    try:
        from ccai.pychestrate.webservice.pychestrate_variables import (
            PychestrateVariables,
        )
        configured = PychestrateVariables.PYCHESTRATE_RUNTIME_ENVIRONMENT
        if isinstance(configured, str) and len(configured.strip()) > 0:
            rtnval = configured.strip().lower()
            return rtnval
    except Exception:
        pass
    rtnval = "development"
    return rtnval


def _parse_bool_value(value: Any) -> Optional[bool]:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        norm = value.strip().lower()
        if norm in _TRUTHY:
            return True
        if norm in _FALSY:
            return False
    return None


def _read_xtest_db_setting(*, db_session: Optional[Any] = None) -> Optional[bool]:
    """
        Read ``ui.xtest.enabled`` from :class:`SystemVariableStore`,
        opening a short-lived session from the global session factory
        when ``db_session`` is omitted.
    """
    session = db_session
    owned_session = False
    if session is None:
        try:
            from ccai.pychestrate.webservice.metadata import (
                SITE_SHARED_GLOBALS,
            )
            factory = SITE_SHARED_GLOBALS.DATABASE_SESSION_FACTORY
            if factory is None:
                return None
            session = factory()
            owned_session = True
        except Exception:
            return None

    try:
        from ccai.pychestrate.webservice.variables.system_store import (
            SystemVariableStore,
        )
        store = SystemVariableStore(session)
        raw = store.get_value(XTEST_ENABLED_VARIABLE_NAME, None)
        rtnval = _parse_bool_value(raw)
    except Exception:
        rtnval = None
    finally:
        if owned_session is True and session is not None:
            try:
                session.close()
            except Exception:
                pass
    return rtnval


def set_xtest_enabled(
        *,
        db_session: Any,
        enabled: bool,
        actor_id: Optional[str] = None
    ) -> bool:
    """
        Persist the administrator's ``ui.xtest.enabled`` setting in
        :class:`SystemVariableStore`.

        :param db_session: Active SQLAlchemy session.
        :param enabled: Desired boolean state.
        :param actor_id: Acting administrator's user UUID.

        :returns: The persisted boolean state.
    """
    from ccai.pychestrate.core.orm import VariableType
    from ccai.pychestrate.webservice.variables.system_store import (
        SystemVariableCreateRequest,
        SystemVariableStore,
        SystemVariableUpdateRequest,
    )

    desired = bool(enabled)
    store = SystemVariableStore(db_session)
    existing = store.get_variable(XTEST_ENABLED_VARIABLE_NAME)
    if existing is None:
        store.create_variable(
            SystemVariableCreateRequest(
                name=XTEST_ENABLED_VARIABLE_NAME,
                value=desired,
                var_type=VariableType.BOOLEAN,
                description="Enable the /xtest UI control-test harness and fixed JSON fixtures.",
                default_value=False,
            ),
            user_id=actor_id,
        )
    else:
        store.update_variable(
            XTEST_ENABLED_VARIABLE_NAME,
            SystemVariableUpdateRequest(value=desired),
            user_id=actor_id,
        )
    try:
        db_session.commit()
    except Exception:
        pass
    _LOGGER.info(
        "pychestrate.xtest.setting_changed enabled=%s actor=%s",
        desired,
        actor_id,
    )
    return desired


def resolve_xtest_status(
        *,
        db_session: Optional[Any] = None,
        runtime_environment: Optional[str] = None,
        check_database: bool = True
    ) -> Tuple[bool, str]:
    """
        Resolve ``(enabled, source)`` where ``source`` is one of
        ``"setting"``, ``"env"``, or ``"runtime_default"``.
    """
    if check_database is True:
        db_val = _read_xtest_db_setting(db_session=db_session)
        if db_val is not None:
            rtnval: Tuple[bool, str] = (db_val, "setting")
            return rtnval

    override = _parse_bool_value(os.environ.get(ENV_ENABLE_XTEST, ""))
    if override is not None:
        rtnval = (override, "env")
        return rtnval

    env_name = (
        runtime_environment.strip().lower()
        if isinstance(runtime_environment, str) and len(runtime_environment.strip()) > 0
        else _resolve_runtime_environment()
    )
    rtnval = (env_name in _DEV_ENVIRONMENTS, "runtime_default")
    return rtnval


def is_xtest_enabled(
        *,
        db_session: Optional[Any] = None,
        runtime_environment: Optional[str] = None,
        check_database: bool = True
    ) -> bool:
    """
        Whether the ``/xtest`` control-test surface is currently enabled.
    """
    enabled, _source = resolve_xtest_status(
        db_session=db_session,
        runtime_environment=runtime_environment,
        check_database=check_database,
    )
    return enabled


def _disabled_html_response() -> Response:
    rtnval: Response = HTMLResponse(
        content="<!doctype html><html lang='en'><head><meta charset='utf-8'><title>Not Found</title></head>"
                "<body><h1>404 Not Found</h1><p>The /xtest control harness is currently disabled.</p></body></html>",
        status_code=404,
    )
    return rtnval


def _disabled_json_response() -> Response:
    rtnval: Response = JSONResponse(
        content={
            "error": "xtest_disabled",
            "detail": "The /xtest control harness is currently disabled.",
        },
        status_code=404,
    )
    return rtnval


def _request_db_session(request: Request) -> Optional[Any]:
    return getattr(request, "db_session", None)


def _example_query_param(request: Request) -> Optional[str]:
    query_params = getattr(request, "query_params", None)
    if query_params is None:
        return None
    raw = query_params.get("example", None)
    if raw is None:
        return None
    cleaned = str(raw).strip()
    return cleaned if len(cleaned) > 0 else None


def handle_xtest_index(request: Request) -> Response:
    """
        ``GET /xtest`` -- interactive WebWorks ``mj-*`` and ``pyc-flow-*``
        component browser grouped by category.
    """
    if is_xtest_enabled(db_session=_request_db_session(request)) is False:
        return _disabled_html_response()
    rtnval: Response = HTMLResponse(content=render_browse_page(), status_code=200)
    return rtnval


def handle_xtest_charts(request: Request) -> Response:
    """
        ``GET /xtest/charts`` -- Charts & Visualizations landing page
        with all ``<mj-chart>`` chart types and chart parts.
    """
    if is_xtest_enabled(db_session=_request_db_session(request)) is False:
        return _disabled_html_response()
    rtnval: Response = HTMLResponse(content=render_charts_page(), status_code=200)
    return rtnval


def handle_xtest_flows(request: Request) -> Response:
    """
        ``GET /xtest/flows`` -- full-screen graphical Automation Flow
        Studio hosting ``<pyc-flow-designer>``.
    """
    if is_xtest_enabled(db_session=_request_db_session(request)) is False:
        return _disabled_html_response()
    rtnval: Response = HTMLResponse(content=render_flows_studio_page(), status_code=200)
    return rtnval


def handle_xtest_group(request: Request) -> Response:
    """
        ``GET /xtest/components/{group_key}`` -- index page for one component group.
    """
    if is_xtest_enabled(db_session=_request_db_session(request)) is False:
        return _disabled_html_response()
    group_key = str(request.path_params.get("group_key", "") or "").strip()
    document = render_group_index(group_key)
    if document is None:
        rtnval: Response = HTMLResponse(
            content=render_not_found("Unknown component group: {}".format(group_key)),
            status_code=404,
        )
        return rtnval
    rtnval = HTMLResponse(content=document, status_code=200)
    return rtnval


def handle_xtest_component(request: Request) -> Response:
    """
        ``GET /xtest/components/{group_key}/{tag}`` -- interactive component sandbox.
    """
    if is_xtest_enabled(db_session=_request_db_session(request)) is False:
        return _disabled_html_response()
    group_key = str(request.path_params.get("group_key", "") or "").strip()
    tag = str(request.path_params.get("tag", "") or "").strip()
    example_key = _example_query_param(request)
    document = render_component_page(group_key, tag, example_key=example_key)
    if document is None:
        rtnval: Response = HTMLResponse(
            content=render_not_found("Unknown component: {}/{}".format(group_key, tag)),
            status_code=404,
        )
        return rtnval
    rtnval = HTMLResponse(content=document, status_code=200)
    return rtnval


def handle_xtest_chart_type(request: Request) -> Response:
    """
        ``GET /xtest/chart-type/{type_key}`` -- interactive ``<mj-chart>`` type sandbox.
    """
    if is_xtest_enabled(db_session=_request_db_session(request)) is False:
        return _disabled_html_response()
    type_key = str(request.path_params.get("type_key", "") or "").strip()
    example_key = _example_query_param(request)
    document = render_chart_type_page(type_key, example_key=example_key)
    if document is None:
        rtnval: Response = HTMLResponse(
            content=render_not_found("Unknown chart type: {}".format(type_key)),
            status_code=404,
        )
        return rtnval
    rtnval = HTMLResponse(content=document, status_code=200)
    return rtnval


def handle_xtest_chart_part(request: Request) -> Response:
    """
        ``GET /xtest/chart-part/{tag}`` -- interactive chart part sandbox.
    """
    if is_xtest_enabled(db_session=_request_db_session(request)) is False:
        return _disabled_html_response()
    tag = str(request.path_params.get("tag", "") or "").strip()
    example_key = _example_query_param(request)
    document = render_chart_part_page(tag, example_key=example_key)
    if document is None:
        rtnval: Response = HTMLResponse(
            content=render_not_found("Unknown chart part: {}".format(tag)),
            status_code=404,
        )
        return rtnval
    rtnval = HTMLResponse(content=document, status_code=200)
    return rtnval


def handle_xtest_fixture(request: Request) -> Response:
    """
        ``GET /xtest/fixtures/{fixture_name}`` -- serve a fixed JSON
        fixture without touching any backend or database.
    """
    if is_xtest_enabled(db_session=_request_db_session(request)) is False:
        return _disabled_json_response()
    fixture_name = str(request.path_params.get("fixture_name", "") or "").strip()
    payload = get_fixture_payload(name=fixture_name)
    if payload is None:
        rtnval: Response = JSONResponse(
            content={
                "error": "unknown_fixture",
                "detail": "Unknown xtest fixture: {}".format(fixture_name),
                "available": list_fixture_names(),
            },
            status_code=404,
        )
        return rtnval
    rtnval = JSONResponse(content=payload, status_code=200)
    return rtnval


def register_xtest_routes(*, app: Any, force: bool = False) -> bool:
    """
        Attach ``/xtest`` control-test sandbox, Flow Studio, and fixture
        endpoints. Handlers enforce :func:`is_xtest_enabled` on every
        request so an administrator can toggle ``/xtest`` dynamically
        from Settings (``/admin/ui-profile``) without restarting the
        service.

        :param app: WebWorks application.
        :param force: Kept for caller compatibility.

        :returns: True.
    """
    _ = force
    app.attach_route(XTEST_PREFIX, methods=["GET"])(handle_xtest_index)
    app.attach_route(XTEST_PREFIX + "/", methods=["GET"])(handle_xtest_index)
    app.attach_route(XTEST_PREFIX + "/charts", methods=["GET"])(handle_xtest_charts)
    app.attach_route(XTEST_PREFIX + "/flows", methods=["GET"])(handle_xtest_flows)
    app.attach_route(
        XTEST_PREFIX + "/components/{group_key}", methods=["GET"],
    )(handle_xtest_group)
    app.attach_route(
        XTEST_PREFIX + "/components/{group_key}/{tag}", methods=["GET"],
    )(handle_xtest_component)
    app.attach_route(
        XTEST_PREFIX + "/chart-type/{type_key}", methods=["GET"],
    )(handle_xtest_chart_type)
    app.attach_route(
        XTEST_PREFIX + "/chart-part/{tag}", methods=["GET"],
    )(handle_xtest_chart_part)
    app.attach_route(
        XTEST_PREFIX + "/fixtures/{fixture_name}", methods=["GET"],
    )(handle_xtest_fixture)

    rtnval = True
    return rtnval


__all__ = [
    "XTEST_PREFIX",
    "XTEST_ENABLED_VARIABLE_NAME",
    "ENV_ENABLE_XTEST",
    "XTEST_PAGES",
    "_resolve_runtime_environment",
    "resolve_xtest_status",
    "is_xtest_enabled",
    "set_xtest_enabled",
    "handle_xtest_index",
    "handle_xtest_charts",
    "handle_xtest_flows",
    "handle_xtest_group",
    "handle_xtest_component",
    "handle_xtest_chart_type",
    "handle_xtest_chart_part",
    "handle_xtest_fixture",
    "register_xtest_routes",
]
