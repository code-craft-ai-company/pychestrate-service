"""
.. module:: test_xtest_routes_m1
    :platform: Darwin, Linux, Unix, Windows
    :synopsis: Unit tests for the ``/xtest`` control-test surface:
               runtime DB admin setting, environment gating, fixed JSON
               fixtures, and index/page rendering.

.. moduleauthor:: Code Craft AI LLC
"""

__author__ = "Code Craft AI LLC"
__copyright__ = "Copyright 2026, Code Craft AI LLC"
__credits__ = []
__version__ = "1.0.0"


import json
import os

from typing import Any, Callable, Dict, List, Optional, Tuple

from ccai import testbase

from ccai.pychestrate.webservice.hardening import security_headers
from ccai.pychestrate.webservice.variables import models as _variables_models  # noqa: F401
from ccai.pychestrate.webservice.webinterface.blueprints.config import (
    routes_variables,
)
from ccai.pychestrate.webservice.webinterface.blueprints.xtest import (
    fixtures as xtest_fixtures,
    routes as xtest_routes,
)
from ccai.pychestrate.webservice.webinterface.blueprints.xtest.testcomponents.catalog.groups import (
    GROUP_ORDER,
)
from ccai.pychestrate.webservice.webinterface.blueprints.xtest.testcomponents.rendering import (
    site_counts,
)

from ccai.tests.singlehost.pychestrate.webservice.phase1.fixtures import (
    build_in_memory_session,
)


class _StubApp:
    def __init__(self) -> None:
        self.routes: List[Tuple[str, List[str], Callable[..., Any]]] = []

    def attach_route(self, path: str, *, methods: List[str]):
        def _decorator(fn: Callable[..., Any]) -> Callable[..., Any]:
            self.routes.append((path, list(methods), fn))
            return fn
        return _decorator


class _StubRequest:
    def __init__(
            self,
            *,
            path: str,
            path_params: Dict[str, str],
            query_params: Optional[Dict[str, str]] = None,
            db_session: Optional[Any] = None
        ) -> None:
        self.path = path
        self.path_params = path_params
        self.query_params = query_params or {}
        self.db_session = db_session


def test_xtest_gating_respects_db_setting_env_override_and_runtime_default():
    """
    **Feature: /xtest control-test surface gating**
    **Property: Precedence is DB admin setting (ui.xtest.enabled) ->
    PYCHESTRATE_ENABLE_XTEST env var -> runtime default (enabled in
    development/debug, disabled in staging/production).**
    """
    _engine, session = build_in_memory_session()
    orig_enable = os.environ.pop(xtest_routes.ENV_ENABLE_XTEST, None)
    orig_env = os.environ.pop(xtest_routes.ENV_RUNTIME_ENVIRONMENT, None)
    try:
        # 1. Runtime defaults when neither DB nor env is set
        testbase.assert_equal(
            xtest_routes.resolve_xtest_status(
                db_session=session, runtime_environment="development",
            ),
            (True, "runtime_default"),
        )
        testbase.assert_equal(
            xtest_routes.resolve_xtest_status(
                db_session=session, runtime_environment="staging",
            ),
            (False, "runtime_default"),
        )
        testbase.assert_equal(
            xtest_routes.resolve_xtest_status(
                db_session=session, runtime_environment="production",
            ),
            (False, "runtime_default"),
        )

        # 2. Env var overrides runtime default
        os.environ[xtest_routes.ENV_ENABLE_XTEST] = "true"
        testbase.assert_equal(
            xtest_routes.resolve_xtest_status(
                db_session=session, runtime_environment="staging",
            ),
            (True, "env"),
        )

        # 3. Admin DB setting takes top precedence over env and runtime default
        admin_uuid = "00000000-0000-4000-8000-000000000001"
        xtest_routes.set_xtest_enabled(
            db_session=session, enabled=False, actor_id=admin_uuid,
        )
        testbase.assert_equal(
            xtest_routes.resolve_xtest_status(
                db_session=session, runtime_environment="staging",
            ),
            (False, "setting"),
        )
        xtest_routes.set_xtest_enabled(
            db_session=session, enabled=True, actor_id=admin_uuid,
        )
        testbase.assert_equal(
            xtest_routes.resolve_xtest_status(
                db_session=session, runtime_environment="production",
            ),
            (True, "setting"),
        )

        # Registered as a system-owned variable managed on UI Profile
        testbase.assert_true(
            xtest_routes.XTEST_ENABLED_VARIABLE_NAME
            in routes_variables.SYSTEM_OWNED_VARIABLES,
        )
    finally:
        if orig_enable is None:
            os.environ.pop(xtest_routes.ENV_ENABLE_XTEST, None)
        else:
            os.environ[xtest_routes.ENV_ENABLE_XTEST] = orig_enable
        if orig_env is None:
            os.environ.pop(xtest_routes.ENV_RUNTIME_ENVIRONMENT, None)
        else:
            os.environ[xtest_routes.ENV_RUNTIME_ENVIRONMENT] = orig_env
    return


def test_xtest_routes_return_404_when_disabled_and_200_when_enabled():
    """
    **Feature: /xtest full WebWorks catalog + Flow Studio dynamic toggle**
    **Property: All /xtest catalog, chart, Flow Studio, and fixture routes
    respond 404 while disabled and immediately respond 200 once an
    administrator enables ui.xtest.enabled.**
    """
    _engine, session = build_in_memory_session()
    orig_enable = os.environ.pop(xtest_routes.ENV_ENABLE_XTEST, None)
    orig_env = os.environ.get(xtest_routes.ENV_RUNTIME_ENVIRONMENT, None)
    try:
        os.environ[xtest_routes.ENV_RUNTIME_ENVIRONMENT] = "staging"
        app = _StubApp()
        xtest_routes.register_xtest_routes(app=app)
        handlers = {path: fn for path, _methods, fn in app.routes}

        # Disabled by default in staging -> 404 on every /xtest surface
        off_checks = [
            handlers["/xtest"](
                _StubRequest(path="/xtest", path_params={}, db_session=session),
            ),
            handlers["/xtest/charts"](
                _StubRequest(path="/xtest/charts", path_params={}, db_session=session),
            ),
            handlers["/xtest/flows"](
                _StubRequest(path="/xtest/flows", path_params={}, db_session=session),
            ),
            handlers["/xtest/components/{group_key}/{tag}"](
                _StubRequest(
                    path="/xtest/components/buttons/mj-button",
                    path_params={"group_key": "buttons", "tag": "mj-button"},
                    db_session=session,
                ),
            ),
            handlers["/xtest/chart-type/{type_key}"](
                _StubRequest(
                    path="/xtest/chart-type/bar",
                    path_params={"type_key": "bar"},
                    db_session=session,
                ),
            ),
            xtest_routes.handle_xtest_fixture(
                _StubRequest(
                    path="/xtest/fixtures/runs",
                    path_params={"fixture_name": "runs"},
                    db_session=session,
                ),
            ),
        ]
        for resp in off_checks:
            testbase.assert_equal(resp.status_code, 404)

        # Admin toggles ON in DB -> immediate 200 on every page & fixture
        xtest_routes.set_xtest_enabled(
            db_session=session,
            enabled=True,
            actor_id="00000000-0000-4000-8000-000000000001",
        )

        counts = site_counts()
        testbase.assert_true(counts["components"] >= 147)
        testbase.assert_equal(counts["groups"], 12)
        testbase.assert_true(counts["chart_types"] >= 139)
        testbase.assert_true(counts["chart_parts"] >= 3)

        # 1. Browse landing page (/xtest)
        idx_resp = handlers["/xtest"](
            _StubRequest(path="/xtest", path_params={}, db_session=session),
        )
        testbase.assert_equal(idx_resp.status_code, 200)
        idx_html = idx_resp.body.decode("utf-8")
        testbase.assert_true("/xtest/charts" in idx_html)
        testbase.assert_true("/xtest/flows" in idx_html)
        for group in GROUP_ORDER:
            testbase.assert_true(f'data-testid="group-{group.key}"' in idx_html)

        # 2. Charts landing page (/xtest/charts)
        charts_resp = handlers["/xtest/charts"](
            _StubRequest(path="/xtest/charts", path_params={}, db_session=session),
        )
        testbase.assert_equal(charts_resp.status_code, 200)
        charts_html = charts_resp.body.decode("utf-8")
        testbase.assert_true("/xtest/chart-type/bar" in charts_html)
        testbase.assert_true("/xtest/chart-part/mj-chart-title" in charts_html)

        # 3. Dedicated Automation Flow Studio (/xtest/flows)
        flows_resp = handlers["/xtest/flows"](
            _StubRequest(path="/xtest/flows", path_params={}, db_session=session),
        )
        testbase.assert_equal(flows_resp.status_code, 200)
        flows_html = flows_resp.body.decode("utf-8")
        testbase.assert_true("<pyc-flow-designer" in flows_html)
        testbase.assert_true("/static/javascript/xtest/flow-components.js" in flows_html)
        testbase.assert_true("Automation Flow Studio" in flows_html)

        # 4. Group index & component sandboxes (both mj-* and pyc-flow-*)
        for group_key, tag in (
            ("buttons", "mj-button"),
            ("data", "mj-data-table"),
            ("flows", "pyc-flow-designer"),
            ("flows", "pyc-flow-canvas"),
        ):
            grp_resp = handlers["/xtest/components/{group_key}"](
                _StubRequest(
                    path=f"/xtest/components/{group_key}",
                    path_params={"group_key": group_key},
                    db_session=session,
                ),
            )
            testbase.assert_equal(grp_resp.status_code, 200)
            comp_resp = handlers["/xtest/components/{group_key}/{tag}"](
                _StubRequest(
                    path=f"/xtest/components/{group_key}/{tag}",
                    path_params={"group_key": group_key, "tag": tag},
                    db_session=session,
                ),
            )
            testbase.assert_equal(comp_resp.status_code, 200)
            comp_html = comp_resp.body.decode("utf-8")
            testbase.assert_true(f"&lt;{tag}&gt;" in comp_html)
            testbase.assert_true("/mj/javascript/index.js" in comp_html)

        # 5. Chart type & chart part sandboxes
        bar_resp = handlers["/xtest/chart-type/{type_key}"](
            _StubRequest(
                path="/xtest/chart-type/bar",
                path_params={"type_key": "bar"},
                db_session=session,
            ),
        )
        testbase.assert_equal(bar_resp.status_code, 200)
        testbase.assert_true('type="bar"' in bar_resp.body.decode("utf-8"))

        part_resp = handlers["/xtest/chart-part/{tag}"](
            _StubRequest(
                path="/xtest/chart-part/mj-chart-title",
                path_params={"tag": "mj-chart-title"},
                db_session=session,
            ),
        )
        testbase.assert_equal(part_resp.status_code, 200)
        testbase.assert_true("mj-chart-title" in part_resp.body.decode("utf-8"))

        # 6. Unknown catalog items return styled 404
        for missing_resp in (
            handlers["/xtest/components/{group_key}"](
                _StubRequest(
                    path="/xtest/components/nope",
                    path_params={"group_key": "nope"},
                    db_session=session,
                ),
            ),
            handlers["/xtest/components/{group_key}/{tag}"](
                _StubRequest(
                    path="/xtest/components/buttons/mj-nope",
                    path_params={"group_key": "buttons", "tag": "mj-nope"},
                    db_session=session,
                ),
            ),
            handlers["/xtest/chart-type/{type_key}"](
                _StubRequest(
                    path="/xtest/chart-type/nope",
                    path_params={"type_key": "nope"},
                    db_session=session,
                ),
            ),
            handlers["/xtest/chart-part/{tag}"](
                _StubRequest(
                    path="/xtest/chart-part/mj-nope",
                    path_params={"tag": "mj-nope"},
                    db_session=session,
                ),
            ),
        ):
            testbase.assert_equal(missing_resp.status_code, 404)

        # 7. Fixed JSON fixtures continue to work
        for name in xtest_fixtures.list_fixture_names():
            fix_resp = xtest_routes.handle_xtest_fixture(
                _StubRequest(
                    path="/xtest/fixtures/" + name,
                    path_params={"fixture_name": name},
                    db_session=session,
                ),
            )
            testbase.assert_equal(fix_resp.status_code, 200)
            payload = json.loads(fix_resp.body.decode("utf-8"))
            testbase.assert_true(isinstance(payload, dict))

        missing = xtest_routes.handle_xtest_fixture(
            _StubRequest(
                path="/xtest/fixtures/does-not-exist",
                path_params={"fixture_name": "does-not-exist"},
                db_session=session,
            ),
        )
        testbase.assert_equal(missing.status_code, 404)
    finally:
        if orig_enable is not None:
            os.environ[xtest_routes.ENV_ENABLE_XTEST] = orig_enable
        if orig_env is None:
            os.environ.pop(xtest_routes.ENV_RUNTIME_ENVIRONMENT, None)
        else:
            os.environ[xtest_routes.ENV_RUNTIME_ENVIRONMENT] = orig_env
    return


def test_xtest_csp_is_scoped_only_to_xtest_paths():
    """
    **Feature: /xtest sandbox CSP isolation**
    **Property: /xtest HTML routes receive an inline-script/srcdoc-friendly
    sandbox CSP while regular application routes keep strict nonce-only
    script-src.**
    """
    xtest_headers = dict(security_headers.security_headers_for(
        path="/xtest/components/buttons/mj-button",
        existing={"content-type": "text/html; charset=utf-8"},
        nonce="test-nonce-123",
        is_https=True,
        hsts_enabled=False,
    ))
    xtest_csp = xtest_headers["Content-Security-Policy"]
    testbase.assert_true("script-src 'self' 'unsafe-inline'" in xtest_csp)
    testbase.assert_true("'nonce-" not in xtest_csp)
    testbase.assert_true("frame-src 'self' blob: data:" in xtest_csp)

    app_headers = dict(security_headers.security_headers_for(
        path="/projects",
        existing={"content-type": "text/html; charset=utf-8"},
        nonce="test-nonce-123",
        is_https=True,
        hsts_enabled=False,
    ))
    app_csp = app_headers["Content-Security-Policy"]
    testbase.assert_true("script-src 'self' 'nonce-test-nonce-123'" in app_csp)
    testbase.assert_true("'unsafe-inline'" not in app_csp.split("style-src")[0])
    return
