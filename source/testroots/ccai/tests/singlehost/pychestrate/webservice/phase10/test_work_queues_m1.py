"""
.. module:: test_work_queues_m1
    :platform: Darwin, Linux, Unix, Windows
    :synopsis: Unit tests for the live Work Queues REST endpoint
               (``GET /api/v1/work-queues``), nav manifest entry,
               and bundle registry wiring.

.. moduleauthor:: Code Craft AI LLC
"""

__author__ = "Code Craft AI LLC"
__copyright__ = "Copyright 2026, Code Craft AI LLC"
__credits__ = []
__version__ = "1.0.0"


import json
import uuid

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

from ccai import testbase
from ccai.testbase.mocking import create_module_patch

from ccai.pychestrate.webservice.jobs.cancel.models import (
    CancelRequest,
    CancelStatus,
)
from ccai.pychestrate.webservice.jobs.dispatch.models import (
    DispatchAttempt,
    DispatchAttemptStatus,
)
from ccai.pychestrate.webservice.jobs.run.state import repository as run_repo
from ccai.pychestrate.webservice.jobs.run.state.enums import RunState
from ccai.pychestrate.webservice.pods.models import (
    PodDefinition,
    PodRuntimeState,
    PodState,
)
from ccai.pychestrate.webservice.projects.models import Project
from ccai.pychestrate.webservice.runs.restapi.v1 import work_queues_routes
from ccai.pychestrate.webservice.webinterface.site_shell import (
    bundle_registry,
    nav_manifest,
)

from ccai.tests.singlehost.pychestrate.webservice.phase1.fixtures import (
    build_in_memory_session,
)


PROJECT_A = "00000000-0000-4000-8000-0000000001a1"
PROJECT_B = "00000000-0000-4000-8000-0000000001b2"
POD_A = "00000000-0000-4000-8000-0000000002a1"
POD_B = "00000000-0000-4000-8000-0000000002b2"
CLIENT_A = "00000000-0000-4000-8000-0000000003a1"


class _Query:
    def __init__(self, values: Dict[str, str]) -> None:
        self._values = values

    def get(self, key: str, default: Optional[str] = None) -> Optional[str]:
        return self._values.get(key, default)


class _Request:
    def __init__(
            self,
            *,
            db_session: Any,
            query: Optional[Dict[str, str]] = None,
            authenticated: bool = True
        ) -> None:
        self.path = "/api/v1/work-queues"
        self.path_params: Dict[str, Any] = {}
        self.query_params = _Query(query or {})
        self.db_session = db_session
        self.auth_principal = (
            type("Principal", (), {"user_id": "user-1"})()
            if authenticated
            else None
        )


class _Decision:
    def __init__(self, allowed: bool) -> None:
        self.allowed = allowed
        self.reason = ""


def _seed_queues():
    _engine, session = build_in_memory_session()
    now = datetime(2026, 12, 13, 12, 0, 0, tzinfo=timezone.utc)

    session.add(Project(
        project_id=PROJECT_A,
        slug="alpha",
        display_name="Alpha Project",
    ))
    session.add(Project(
        project_id=PROJECT_B,
        slug="beta",
        display_name="Beta Project",
    ))
    session.add(PodDefinition(
        pod_id=POD_A,
        project_id=PROJECT_A,
        pod_name="alpha-pod-1",
    ))
    session.add(PodRuntimeState(
        pod_id=POD_A,
        state=PodState.IN_USE,
    ))
    session.add(PodDefinition(
        pod_id=POD_B,
        project_id=PROJECT_B,
        pod_name="beta-pod-1",
    ))
    session.add(PodRuntimeState(
        pod_id=POD_B,
        state=PodState.READY,
    ))

    # 1. Queued run on POD_A (created 90s ago) with open TRANSMITTED dispatch attempt
    run_queued = str(uuid.uuid4())
    row_q = run_repo.create_run(
        db_session=session,
        run_id=run_queued,
        project_id=PROJECT_A,
        job_type="testbase",
        initial_state=RunState.PENDING,
    )
    row_q.entered_state_at = now - timedelta(seconds=90)
    session.add(DispatchAttempt(
        attempt_id=str(uuid.uuid4()),
        run_id=run_queued,
        project_id=PROJECT_A,
        client_id=CLIENT_A,
        pod_id=POD_A,
        envelope_id=str(uuid.uuid4()),
        status=DispatchAttemptStatus.TRANSMITTED,
        created_at=now - timedelta(seconds=90),
    ))

    # 2. Running run on POD_A
    run_running = str(uuid.uuid4())
    row_r = run_repo.create_run(
        db_session=session,
        run_id=run_running,
        project_id=PROJECT_A,
        job_type="testbase",
        initial_state=RunState.RUNNING,
    )
    row_r.entered_state_at = now - timedelta(seconds=30)
    session.add(DispatchAttempt(
        attempt_id=str(uuid.uuid4()),
        run_id=run_running,
        project_id=PROJECT_A,
        client_id=CLIENT_A,
        pod_id=POD_A,
        envelope_id=str(uuid.uuid4()),
        status=DispatchAttemptStatus.ACKED,
        created_at=now - timedelta(seconds=45),
    ))

    # 3. Terminal run on POD_A (must NOT appear in active_items)
    run_done = str(uuid.uuid4())
    run_repo.create_run(
        db_session=session,
        run_id=run_done,
        project_id=PROJECT_A,
        job_type="testbase",
        initial_state=RunState.COMPLETED,
    )

    # 4. Cancelling run on POD_B + open cancel request
    run_cancel = str(uuid.uuid4())
    row_c = run_repo.create_run(
        db_session=session,
        run_id=run_cancel,
        project_id=PROJECT_B,
        job_type="build-makefile",
        initial_state=RunState.CANCEL_REQUESTED,
    )
    row_c.entered_state_at = now - timedelta(seconds=15)
    session.add(DispatchAttempt(
        attempt_id=str(uuid.uuid4()),
        run_id=run_cancel,
        project_id=PROJECT_B,
        client_id=CLIENT_A,
        pod_id=POD_B,
        envelope_id=str(uuid.uuid4()),
        status=DispatchAttemptStatus.ACKED,
        created_at=now - timedelta(seconds=60),
    ))
    session.add(CancelRequest(
        request_id=str(uuid.uuid4()),
        run_id=run_cancel,
        project_id=PROJECT_B,
        client_id=CLIENT_A,
        reason="operator stop",
        status=CancelStatus.TRANSMITTED,
        requested_at=now - timedelta(seconds=15),
    ))

    session.commit()
    return (session, now)


def test_work_queues_snapshot_aggregates_runs_pods_and_cancels():
    """
    **Feature: live Work Queues view**
    **Property: build_work_queues_snapshot buckets non-terminal runs,
    excludes terminal runs, counts open dispatch attempts and cancel
    requests, and aggregates per-pod queue depth and oldest wait age.**
    """
    session, now = _seed_queues()

    snap = work_queues_routes.build_work_queues_snapshot(
        db_session=session, now=now,
    )
    summary = snap["summary"]
    testbase.assert_equal(summary["queued"], 1)
    testbase.assert_equal(summary["running"], 1)
    testbase.assert_equal(summary["stalled"], 0)
    testbase.assert_equal(summary["cancelling"], 1)
    testbase.assert_equal(summary["pending_dispatches"], 1)
    testbase.assert_equal(summary["pending_cancels"], 1)
    testbase.assert_equal(summary["oldest_queued_wait_seconds"], 90.0)
    testbase.assert_equal(len(snap["active_items"]), 3)
    testbase.assert_equal(len(snap["pod_queues"]), 2)
    testbase.assert_equal(len(snap["cancel_queue"]), 1)

    pods_by_id = {p["pod_id"]: p for p in snap["pod_queues"]}
    testbase.assert_equal(pods_by_id[POD_A]["queued_count"], 1)
    testbase.assert_equal(pods_by_id[POD_A]["running_count"], 1)
    testbase.assert_equal(pods_by_id[POD_A]["pending_dispatches_count"], 1)
    testbase.assert_equal(pods_by_id[POD_A]["oldest_wait_seconds"], 90.0)
    testbase.assert_equal(pods_by_id[POD_B]["cancelling_count"], 1)
    testbase.assert_equal(pods_by_id[POD_B]["pending_cancels_count"], 1)

    # Filtering by project_id scopes pods, active items, and cancels.
    filtered = work_queues_routes.build_work_queues_snapshot(
        db_session=session, project_id=PROJECT_B, now=now,
    )
    testbase.assert_equal(len(filtered["pod_queues"]), 1)
    testbase.assert_equal(filtered["pod_queues"][0]["pod_id"], POD_B)
    testbase.assert_equal(len(filtered["active_items"]), 1)
    testbase.assert_equal(len(filtered["cancel_queue"]), 1)
    return


def test_work_queues_route_enforces_auth_and_both_permissions():
    """
    **Feature: live Work Queues REST API**
    **Property: GET /api/v1/work-queues returns 401 when unauthenticated,
    403 when missing system:pods.read, and 200 when both runs.read and
    pods.read are allowed.**
    """
    session, _now = _seed_queues()

    unauth = work_queues_routes.handle_read_work_queues(
        _Request(db_session=session, authenticated=False),
    )
    testbase.assert_equal(unauth.status_code, 401)

    patch = create_module_patch(
        work_queues_routes.rbac_evaluator, "check_permission",
    )
    mock = patch.activate()
    try:
        # Allow system:runs.read only -> 403 on system:pods.read
        mock.configure(
            side_effect=lambda **kwargs: _Decision(
                kwargs.get("permission_key") == "system:runs.read"
            )
        )
        denied = work_queues_routes.handle_read_work_queues(
            _Request(db_session=session),
        )
        testbase.assert_equal(denied.status_code, 403)

        # Allow both -> 200 JSON payload
        mock.configure(side_effect=lambda **kwargs: _Decision(True))
        ok = work_queues_routes.handle_read_work_queues(
            _Request(db_session=session),
        )
        testbase.assert_equal(ok.status_code, 200)
        payload = json.loads(ok.body.decode("utf-8"))
        testbase.assert_equal(payload["summary"]["queued"], 1)
    finally:
        patch.deactivate()
    return


def test_work_queues_nav_and_bundle_registration():
    """
    **Feature: Work Queues sidebar and shell route**
    **Property: Orchestration -> Work Queues (/work-queues) requires
    system:runs.read + system:pods.read and maps cleanly to
    pyc-runs-bundle.**
    """
    manifest = nav_manifest.build_navigation_manifest(
        held_permissions=["system:runs.read", "system:pods.read"],
    )
    orch = [g for g in manifest["groups"] if g["group_id"] == "orchestration"][0]
    routes = [e["route"] for e in orch["entries"]]
    testbase.assert_true("/runs" in routes)
    testbase.assert_true("/work-queues" in routes)

    bundle_registry.reset_for_testing()
    bundle_registry.install_default_bundles()
    bundles = bundle_registry.bundles_for(path="/work-queues")
    testbase.assert_true("pyc-runs-bundle" in bundles)
    testbase.assert_true(
        bundle_registry.is_path_served_by_bundle(
            path="/work-queues", prefix="/work-queues",
        )
    )
    testbase.assert_false(
        bundle_registry.is_path_served_by_bundle(
            path="/work-queues/nonexistent", prefix="/work-queues",
        )
    )
    return
