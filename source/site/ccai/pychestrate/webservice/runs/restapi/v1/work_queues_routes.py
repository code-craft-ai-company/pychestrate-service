"""
.. module:: runs.restapi.v1.work_queues_routes
    :platform: Darwin, Linux, Unix, Windows
    :synopsis: Operator read endpoint for live orchestration work queues
               (``GET /api/v1/work-queues``).

.. moduleauthor:: Code Craft AI LLC

Surfaces the active job-dispatch queue from the live orchestrator tables:

* Non-terminal :class:`Run` rows bucketed into ``queued``, ``running``,
  ``stalled``, and ``cancelling``
* Pending / transmitted :class:`DispatchAttempt` rows awaiting pod pull
* Open :class:`CancelRequest` and queued :class:`DeferredCancel` rows
* Per-pod queue depth, runtime state, and oldest wait age across every
  active :class:`PodDefinition`
* Live dispatch transport status (``http-long-poll``) from
  :mod:`jobs.readiness`

Requires both ``system:runs.read`` and ``system:pods.read``.
"""

__author__ = "Code Craft AI LLC"
__copyright__ = "Copyright 2026, Code Craft AI LLC"
__credits__ = []
__version__ = "1.0.0"


from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from ccai.webworks.routing.request import Request
from ccai.webworks.routing.response import JSONResponse, Response

from ccai.pychestrate.webservice.jobs.cancel.models import (
    CancelRequest,
    CancelStatus,
)
from ccai.pychestrate.webservice.jobs.dispatch.models import (
    DispatchAttempt,
    DispatchAttemptStatus,
)
from ccai.pychestrate.webservice.jobs.offline.models import (
    DeferredCancel,
    DeferredCancelStatus,
)
from ccai.pychestrate.webservice.jobs.run.state.enums import (
    RunState,
    TERMINAL_STATES,
)
from ccai.pychestrate.webservice.jobs.run.state.models import Run
from ccai.pychestrate.webservice.pods.models import (
    PodDefinition,
    PodRuntimeState,
)
from ccai.pychestrate.webservice.projects.models import Project
from ccai.pychestrate.webservice.runs.restapi.v1.runs_routes import (
    RUNS_READ_PERMISSION_KEY,
    _ProblemAbort,
    _abort_problem,
    _enum_value_or_none,
    _iso_or_none,
    _load_envelope_job_fields,
    _load_latest_dispatch_attempt,
    _readable_job_name,
    _require_session,
    _resolve_auth_principal,
    _rpa_spec_name_for,
    _run_timing_block,
    _triggered_by_name,
)
from ccai.pychestrate.webservice.security.rbac import rbac_evaluator


WORK_QUEUES_PATH = "/work-queues"
PODS_READ_PERMISSION_KEY = "system:pods.read"

QUEUED_RUN_STATES = frozenset({
    RunState.PENDING,
    RunState.DISPATCHING,
    RunState.DISPATCHED,
    RunState.DISPATCH_UNCONFIRMED,
})

RUNNING_RUN_STATES = frozenset({
    RunState.RUNNING,
    RunState.COMPLETING,
})

STALLED_RUN_STATES = frozenset({
    RunState.PROGRESS_STALLED,
    RunState.NEEDS_INVESTIGATION,
})

CANCELLING_RUN_STATES = frozenset({
    RunState.CANCEL_REQUESTED,
    RunState.CANCELLING,
})

OPEN_DISPATCH_ATTEMPT_STATUSES = (
    DispatchAttemptStatus.PENDING,
    DispatchAttemptStatus.TRANSMITTED,
)

OPEN_CANCEL_REQUEST_STATUSES = (
    CancelStatus.PENDING,
    CancelStatus.TRANSMITTED,
    CancelStatus.QUEUED_OFFLINE,
)


def _require_work_queues_permissions(
        *,
        request: Request,
        db_session: Any
    ) -> None:
    """
        Require the caller to hold both ``system:runs.read`` and
        ``system:pods.read``.
    """
    principal = _resolve_auth_principal(request=request)
    if principal is None:
        _abort_problem(
            request=request,
            status=401,
            detail="Authentication required.",
        )

    now = datetime.now(timezone.utc)
    for perm_key in (RUNS_READ_PERMISSION_KEY, PODS_READ_PERMISSION_KEY):
        decision = rbac_evaluator.check_permission(
            db_session=db_session,
            principal=principal,
            permission_key=perm_key,
            now=now,
        )
        if decision.allowed is False:
            _abort_problem(
                request=request,
                status=403,
                detail="Permission denied: {}".format(perm_key),
                extensions={"required_permission": perm_key},
            )
    return


def _as_utc(value: Optional[datetime]) -> Optional[datetime]:
    """
        Normalize a datetime to timezone-aware UTC.
    """
    if value is None:
        rtnval: Optional[datetime] = None
        return rtnval
    if value.tzinfo is None:
        rtnval = value.replace(tzinfo=timezone.utc)
        return rtnval
    rtnval = value.astimezone(timezone.utc)
    return rtnval


def _parse_iso_datetime(value: Optional[str]) -> Optional[datetime]:
    """
        Parse an ISO-8601 timestamp string to UTC datetime, or None.
    """
    if not isinstance(value, str) or len(value) == 0:
        rtnval: Optional[datetime] = None
        return rtnval
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        rtnval = None
        return rtnval
    rtnval = _as_utc(parsed)
    return rtnval


def _elapsed_seconds(
        *,
        since: Optional[datetime],
        now: datetime
    ) -> Optional[float]:
    """
        Return non-negative elapsed seconds between ``since`` and ``now``.
    """
    start = _as_utc(since)
    if start is None:
        rtnval: Optional[float] = None
        return rtnval
    delta = (now - start).total_seconds()
    rtnval = round(max(0.0, delta), 1)
    return rtnval


def _queue_bucket_for_state(state: RunState) -> str:
    """
        Classify a non-terminal :class:`RunState` into a queue bucket.
    """
    if state in QUEUED_RUN_STATES:
        rtnval = "queued"
    elif state in RUNNING_RUN_STATES:
        rtnval = "running"
    elif state in STALLED_RUN_STATES:
        rtnval = "stalled"
    elif state in CANCELLING_RUN_STATES:
        rtnval = "cancelling"
    else:
        rtnval = "other"
    return rtnval


def _transport_summary() -> Tuple[str, Optional[str]]:
    """
        Inspect the active long-poll dispatch transport without mutating it.
    """
    try:
        from ccai.pychestrate.webservice.clients.restapi.v1 import (
            client_dispatch_routes,
        )
        transport = client_dispatch_routes.ACTIVE_LONG_POLL_TRANSPORT
    except Exception:
        transport = None
    if transport is None:
        rtnval: Tuple[str, Optional[str]] = ("degraded", None)
        return rtnval
    rtnval = ("ok", str(transport.transport_name()))
    return rtnval


def _load_project_names(db_session: Any) -> Dict[str, str]:
    """
        Map ``project_id`` strings to human-readable display names.
    """
    names: Dict[str, str] = {}
    try:
        rows = db_session.query(Project).all()
    except Exception:
        return names
    for row in rows:
        pid = str(row.project_id)
        display = str(getattr(row, "display_name", "") or "").strip()
        names[pid] = display if len(display) > 0 else pid
    return names


def _load_pod_records(
        *,
        db_session: Any,
        project_id: Optional[str],
        pod_id: Optional[str]
    ) -> Tuple[List[PodDefinition], Dict[str, str]]:
    """
        Load non-deleted :class:`PodDefinition` rows and their runtime state.
    """
    pods: List[PodDefinition] = []
    states: Dict[str, str] = {}
    try:
        query = db_session.query(PodDefinition).filter(
            PodDefinition.deleted_at.is_(None),
        )
        if project_id is not None and len(project_id) > 0:
            query = query.filter(PodDefinition.project_id == project_id)
        if pod_id is not None and len(pod_id) > 0:
            query = query.filter(PodDefinition.pod_id == pod_id)
        pods = query.order_by(PodDefinition.pod_name.asc()).all()

        state_rows = db_session.query(PodRuntimeState).all()
        for srow in state_rows:
            states[str(srow.pod_id)] = _enum_value_or_none(srow.state) or "defined"
    except Exception:
        return (pods, states)
    rtnval = (pods, states)
    return rtnval


def _load_open_dispatch_attempts(
        *,
        db_session: Any,
        project_id: Optional[str],
        pod_id: Optional[str]
    ) -> List[DispatchAttempt]:
    """
        Load pending or transmitted :class:`DispatchAttempt` rows awaiting
        pod claim/ack.
    """
    try:
        query = db_session.query(DispatchAttempt).filter(
            DispatchAttempt.status.in_(OPEN_DISPATCH_ATTEMPT_STATUSES),
        )
        if project_id is not None and len(project_id) > 0:
            query = query.filter(DispatchAttempt.project_id == project_id)
        if pod_id is not None and len(pod_id) > 0:
            query = query.filter(DispatchAttempt.pod_id == pod_id)
        rtnval: List[DispatchAttempt] = query.order_by(
            DispatchAttempt.created_at.asc(),
        ).all()
    except Exception:
        rtnval = []
    return rtnval


def _load_cancel_queue(
        *,
        db_session: Any,
        project_id: Optional[str],
        pod_id: Optional[str],
        project_names: Dict[str, str],
        pod_names: Dict[str, str],
        run_pod_map: Dict[str, Optional[str]],
        now: datetime
    ) -> List[Dict[str, Any]]:
    """
        Collect open :class:`CancelRequest` rows and queued
        :class:`DeferredCancel` rows waiting for pod delivery.
    """
    items: List[Dict[str, Any]] = []
    seen_cancel_ids = set()

    try:
        c_query = db_session.query(CancelRequest).filter(
            CancelRequest.status.in_(OPEN_CANCEL_REQUEST_STATUSES),
        )
        if project_id is not None and len(project_id) > 0:
            c_query = c_query.filter(CancelRequest.project_id == project_id)
        c_rows = c_query.order_by(CancelRequest.requested_at.asc()).all()
    except Exception:
        c_rows = []

    for crow in c_rows:
        rid = str(crow.run_id)
        pid = str(crow.project_id)
        resolved_pod_id = run_pod_map.get(rid, None)
        if resolved_pod_id is None:
            latest = _load_latest_dispatch_attempt(
                db_session=db_session, run_id=rid,
            )
            if latest is not None and latest.pod_id is not None:
                resolved_pod_id = str(latest.pod_id)
        if pod_id is not None and len(pod_id) > 0 and resolved_pod_id != pod_id:
            continue
        seen_cancel_ids.add(str(crow.request_id))
        items.append({
            "request_id": str(crow.request_id),
            "run_id": rid,
            "project_id": pid,
            "project_name": project_names.get(pid, pid),
            "pod_id": resolved_pod_id,
            "pod_name": pod_names.get(resolved_pod_id, resolved_pod_id) if resolved_pod_id else None,
            "client_id": str(crow.client_id) if crow.client_id is not None else None,
            "status": _enum_value_or_none(crow.status) or "pending",
            "kind": "cancel_request",
            "reason": str(crow.reason or ""),
            "requested_at": _iso_or_none(crow.requested_at),
            "wait_seconds": _elapsed_seconds(since=crow.requested_at, now=now),
        })

    try:
        d_query = db_session.query(DeferredCancel).filter(
            DeferredCancel.status == DeferredCancelStatus.QUEUED,
        )
        if project_id is not None and len(project_id) > 0:
            d_query = d_query.filter(DeferredCancel.project_id == project_id)
        if pod_id is not None and len(pod_id) > 0:
            d_query = d_query.filter(DeferredCancel.pod_id == pod_id)
        d_rows = d_query.order_by(DeferredCancel.queued_at.asc()).all()
    except Exception:
        d_rows = []

    for drow in d_rows:
        if str(drow.cancel_request_id) in seen_cancel_ids:
            continue
        pid = str(drow.project_id)
        dpod = str(drow.pod_id) if drow.pod_id is not None else None
        items.append({
            "request_id": str(drow.deferred_id),
            "run_id": str(drow.run_id),
            "project_id": pid,
            "project_name": project_names.get(pid, pid),
            "pod_id": dpod,
            "pod_name": pod_names.get(dpod, dpod) if dpod else None,
            "client_id": str(drow.client_id) if drow.client_id is not None else None,
            "status": _enum_value_or_none(drow.status) or "queued",
            "kind": "deferred_cancel",
            "reason": str(drow.reason or ""),
            "requested_at": _iso_or_none(drow.queued_at),
            "wait_seconds": _elapsed_seconds(since=drow.queued_at, now=now),
        })

    return items


def build_work_queues_snapshot(
        *,
        db_session: Any,
        project_id: Optional[str] = None,
        pod_id: Optional[str] = None,
        now: Optional[datetime] = None
    ) -> Dict[str, Any]:
    """
        Build the live work-queues snapshot dict from the database session.

        :param db_session: Active SQLAlchemy session.
        :param project_id: Optional project UUID filter.
        :param pod_id: Optional pod UUID filter.
        :param now: Optional reference timestamp (defaults to UTC now).

        :returns: Snapshot dict with ``summary``, ``pod_queues``,
                  ``active_items``, ``cancel_queue``, and ``generated_at``.
    """
    reference_now = _as_utc(now) if now is not None else datetime.now(timezone.utc)
    project_names = _load_project_names(db_session)
    pods, pod_states = _load_pod_records(
        db_session=db_session,
        project_id=project_id,
        pod_id=pod_id,
    )
    pod_names: Dict[str, str] = {
        str(pod.pod_id): str(pod.pod_name) for pod in pods
    }

    pod_buckets: Dict[str, Dict[str, Any]] = {}
    for pod in pods:
        pid_str = str(pod.pod_id)
        proj_str = str(pod.project_id)
        pod_buckets[pid_str] = {
            "pod_id": pid_str,
            "pod_name": str(pod.pod_name),
            "project_id": proj_str,
            "project_name": project_names.get(proj_str, proj_str),
            "pod_state": pod_states.get(pid_str, "defined"),
            "queued_count": 0,
            "running_count": 0,
            "stalled_count": 0,
            "cancelling_count": 0,
            "pending_dispatches_count": 0,
            "pending_cancels_count": 0,
            "oldest_queued_at": None,
            "oldest_wait_seconds": None,
            "_oldest_dt": None,
        }

    # Query all non-terminal runs.
    run_query = db_session.query(Run).filter(
        Run.state.notin_(tuple(TERMINAL_STATES)),
    )
    if project_id is not None and len(project_id) > 0:
        run_query = run_query.filter(Run.project_id == project_id)
    active_runs = run_query.order_by(Run.entered_state_at.asc()).all()

    active_items: List[Dict[str, Any]] = []
    run_pod_map: Dict[str, Optional[str]] = {}
    summary_counts = {
        "queued": 0,
        "running": 0,
        "stalled": 0,
        "cancelling": 0,
    }
    global_oldest_queued: Optional[datetime] = None

    for row in active_runs:
        rid = str(row.run_id)
        proj_str = str(row.project_id)
        latest_attempt = _load_latest_dispatch_attempt(
            db_session=db_session, run_id=rid,
        )
        resolved_pod_id: Optional[str] = None
        dispatch_status: Optional[str] = None
        job_id: Optional[str] = None
        job_name: Optional[str] = None

        if latest_attempt is not None:
            if latest_attempt.pod_id is not None:
                resolved_pod_id = str(latest_attempt.pod_id)
            dispatch_status = _enum_value_or_none(latest_attempt.status)
            if latest_attempt.envelope_id is not None:
                job_id, job_name = _load_envelope_job_fields(
                    db_session=db_session,
                    envelope_id=str(latest_attempt.envelope_id),
                )
        run_pod_map[rid] = resolved_pod_id

        if pod_id is not None and len(pod_id) > 0 and resolved_pod_id != pod_id:
            continue

        job_type = str(row.job_type or "")
        job_name = _readable_job_name(
            db_session=db_session,
            job_id=job_id,
            job_name=job_name,
        )
        job_name = _rpa_spec_name_for(
            db_session=db_session,
            run_id=rid,
            job_type=job_type,
            job_name=job_name,
        )
        timing = _run_timing_block(db_session=db_session, row=row)
        created_dt = _parse_iso_datetime(timing.get("created_at"))
        if created_dt is None:
            created_dt = _as_utc(row.entered_state_at)
        wait_seconds = _elapsed_seconds(since=created_dt, now=reference_now)

        bucket = _queue_bucket_for_state(row.state)
        if bucket in summary_counts:
            summary_counts[bucket] = summary_counts[bucket] + 1

        if bucket == "queued" and created_dt is not None:
            if global_oldest_queued is None or created_dt < global_oldest_queued:
                global_oldest_queued = created_dt

        if resolved_pod_id is not None:
            if resolved_pod_id not in pod_buckets:
                pod_buckets[resolved_pod_id] = {
                    "pod_id": resolved_pod_id,
                    "pod_name": pod_names.get(resolved_pod_id, resolved_pod_id),
                    "project_id": proj_str,
                    "project_name": project_names.get(proj_str, proj_str),
                    "pod_state": pod_states.get(resolved_pod_id, "unknown"),
                    "queued_count": 0,
                    "running_count": 0,
                    "stalled_count": 0,
                    "cancelling_count": 0,
                    "pending_dispatches_count": 0,
                    "pending_cancels_count": 0,
                    "oldest_queued_at": None,
                    "oldest_wait_seconds": None,
                    "_oldest_dt": None,
                }
            pb = pod_buckets[resolved_pod_id]
            if bucket == "queued":
                pb["queued_count"] = pb["queued_count"] + 1
                if created_dt is not None:
                    prev_dt = pb["_oldest_dt"]
                    if prev_dt is None or created_dt < prev_dt:
                        pb["_oldest_dt"] = created_dt
            elif bucket == "running":
                pb["running_count"] = pb["running_count"] + 1
            elif bucket == "stalled":
                pb["stalled_count"] = pb["stalled_count"] + 1
            elif bucket == "cancelling":
                pb["cancelling_count"] = pb["cancelling_count"] + 1

        active_items.append({
            "run_id": rid,
            "job_id": job_id,
            "job_name": job_name,
            "job_type": job_type,
            "project_id": proj_str,
            "project_name": project_names.get(proj_str, proj_str),
            "pod_id": resolved_pod_id,
            "pod_name": pod_names.get(resolved_pod_id, resolved_pod_id) if resolved_pod_id else None,
            "state": _enum_value_or_none(row.state) or "pending",
            "queue_bucket": bucket,
            "dispatch_status": dispatch_status,
            "entered_state_at": _iso_or_none(row.entered_state_at),
            "created_at": timing.get("created_at") or _iso_or_none(row.entered_state_at),
            "wait_seconds": wait_seconds,
            "triggered_by": _triggered_by_name(db_session=db_session, run_id=rid),
        })

    open_attempts = _load_open_dispatch_attempts(
        db_session=db_session,
        project_id=project_id,
        pod_id=pod_id,
    )
    for attempt in open_attempts:
        apod_id = str(attempt.pod_id) if attempt.pod_id is not None else None
        if apod_id is not None and apod_id in pod_buckets:
            pod_buckets[apod_id]["pending_dispatches_count"] = (
                pod_buckets[apod_id]["pending_dispatches_count"] + 1
            )

    cancel_queue = _load_cancel_queue(
        db_session=db_session,
        project_id=project_id,
        pod_id=pod_id,
        project_names=project_names,
        pod_names=pod_names,
        run_pod_map=run_pod_map,
        now=reference_now,
    )
    for citem in cancel_queue:
        cpod_id = citem.get("pod_id", None)
        if cpod_id is not None and cpod_id in pod_buckets:
            pod_buckets[cpod_id]["pending_cancels_count"] = (
                pod_buckets[cpod_id]["pending_cancels_count"] + 1
            )

    pod_queues: List[Dict[str, Any]] = []
    for pb in pod_buckets.values():
        oldest_dt = pb.pop("_oldest_dt", None)
        if oldest_dt is not None:
            pb["oldest_queued_at"] = oldest_dt.isoformat()
            pb["oldest_wait_seconds"] = _elapsed_seconds(
                since=oldest_dt, now=reference_now,
            )
        pod_queues.append(pb)

    pod_queues.sort(
        key=lambda item: (
            -(item["queued_count"] + item["running_count"] + item["stalled_count"] + item["cancelling_count"] + item["pending_cancels_count"]),
            str(item["pod_name"]).lower(),
        )
    )

    transport_status, transport_name = _transport_summary()
    rtnval: Dict[str, Any] = {
        "summary": {
            "queued": summary_counts["queued"],
            "running": summary_counts["running"],
            "stalled": summary_counts["stalled"],
            "cancelling": summary_counts["cancelling"],
            "pending_dispatches": len(open_attempts),
            "pending_cancels": len(cancel_queue),
            "oldest_queued_wait_seconds": _elapsed_seconds(
                since=global_oldest_queued, now=reference_now,
            ),
            "transport_status": transport_status,
            "transport_name": transport_name,
        },
        "pod_queues": pod_queues,
        "active_items": active_items,
        "cancel_queue": cancel_queue,
        "generated_at": reference_now.isoformat(),
    }
    return rtnval


def handle_read_work_queues(request: Request) -> Response:
    """
        ``GET /api/v1/work-queues`` -- live orchestration work queues snapshot.

        Query params: optional ``project_id`` and ``pod_id``.

        :param request: Incoming webworks request.

        :returns: JSON response (200) or RFC 7807 problem response.
    """
    try:
        db_session = _require_session(request=request)
        _require_work_queues_permissions(
            request=request, db_session=db_session,
        )
        project_id = request.query_params.get("project_id", None)
        pod_id = request.query_params.get("pod_id", None)
        body = build_work_queues_snapshot(
            db_session=db_session,
            project_id=project_id,
            pod_id=pod_id,
        )
        rtnval: Response = JSONResponse(content=body, status_code=200)
    except _ProblemAbort as xcpt:
        rtnval = xcpt.response
    return rtnval


def register_work_queues_routes(*, app: Any, version_prefix: str) -> None:
    """
        Attach ``GET /api/v1/work-queues`` to a webworks application.
    """
    app.attach_route(
        version_prefix + WORK_QUEUES_PATH, methods=["GET"],
    )(handle_read_work_queues)
    return


__all__ = [
    "WORK_QUEUES_PATH",
    "PODS_READ_PERMISSION_KEY",
    "QUEUED_RUN_STATES",
    "RUNNING_RUN_STATES",
    "STALLED_RUN_STATES",
    "CANCELLING_RUN_STATES",
    "build_work_queues_snapshot",
    "handle_read_work_queues",
    "register_work_queues_routes",
]
