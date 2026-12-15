"""
.. module:: clients.restapi.v1.clients_routes
    :platform: Darwin, Linux, Unix, Windows
    :synopsis: WebWorks-native REST routes for /api/v1/clients.

.. moduleauthor:: Code Craft AI LLC

The production webservice runs on ``ccai.webworks`` (see
:mod:`app_pychestrate_main`). This module provides the
webworks-native ``clients`` controller.

Four routes:

* ``GET  /api/v1/clients``
  — list with optional ``project_id`` / ``status`` /
  ``liveness_state`` filters.
* ``GET  /api/v1/clients/{client_id}``
  — single client view.
* ``POST /api/v1/clients/{client_id}/revoke``
  — admin revoke (with documented reason + optional note).
* ``PUT  /api/v1/clients/{client_id}/attributes``
  — admin attribute batch upsert with optimistic concurrency
  via ``expected_revision_token``.

The agents port (#125) registers ``/api/v1/clients:inventory``
and ``/api/v1/clients/{client_id}/capabilities``; those do not
overlap with this module's routes — the colon-action
``clients:inventory`` segment is a different literal from
``clients``, and ``capabilities`` is a different fixed last
segment than ``revoke`` / ``attributes``.

All four routes are operator/admin facing and enforce RBAC:
reads require ``system:clients.read``; revoke and attribute
updates require ``system:clients.write``. The client-facing
enrollment/redeem flow lives in :mod:`enrollment_routes` and is
not gated by these keys.

Error responses are RFC 7807 problem documents per the convention
in :mod:`api.problem_json_webworks`.
"""

__author__ = "Code Craft AI LLC"
__copyright__ = "Copyright 2026, Code Craft AI LLC"
__credits__ = []
__version__ = "1.0.0"


import uuid

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from ccai.errors.exceptions import SemanticError
from ccai.webworks.routing.request import Request
from ccai.webworks.routing.response import JSONResponse, Response

from ccai.pychestrate.webservice.api.problem_json_webworks import (
    problem_response_for_http_status,
)
from ccai.pychestrate.webservice.clients.enrollment.service import (
    revoke_client,
)
from ccai.pychestrate.webservice.clients.enums import (
    ClientStatus,
    LivenessState,
    RevocationReason,
)
from ccai.pychestrate.webservice.clients.exceptions import (
    ClientAlreadyExistsError,
    ClientNotFoundError,
    InvalidAttributeValueError,
    UnknownAttributeKindError,
)
from ccai.pychestrate.webservice.clients.registry.service import (
    AttributeUpdate,
    ClientView,
    get_client,
    list_clients,
    register_client,
    update_attributes,
)
from ccai.pychestrate.webservice.clients.ssh_probe import (
    DEFAULT_SSH_PORT,
    SshProbeError,
    probe_host_via_ssh,
)
from ccai.pychestrate.webservice.security.rbac import rbac_evaluator


CLIENTS_PATH = "/clients"

CLIENTS_READ_PERMISSION_KEY = "system:clients.read"
CLIENTS_WRITE_PERMISSION_KEY = "system:clients.write"


class _ProblemAbort(Exception):
    """
        Internal control-flow exception. Carries a webworks problem
        response so nested helpers can signal an error condition once
        and the handler can convert it to a return at the boundary.
    """

    def __init__(self, response: Response) -> None:
        super().__init__("problem abort")
        self.response: Response = response
        return


def _abort_problem(
        *,
        request: Request,
        status: int,
        detail: str,
        extensions: Optional[dict] = None
    ) -> None:
    """
        Build a problem response and raise :class:`_ProblemAbort`.

        :param request: Incoming webworks request.
        :param status: HTTP status code.
        :param detail: Occurrence-specific explanation.
        :param extensions: Optional extension members.

        :returns: Never returns.
    """
    response = problem_response_for_http_status(
        status=status,
        detail=detail,
        instance=request.path,
        extensions=extensions,
    )
    raise _ProblemAbort(response)


def _resolve_db_session(request: Request) -> Optional[Any]:
    rtnval = getattr(request, "db_session", None)
    return rtnval


def _resolve_actor_user_id(request: Request) -> Optional[str]:
    rtnval = getattr(request, "actor_user_id", None)
    return rtnval


def _require_session(request: Request) -> Any:
    """
        Resolve the request-scoped db session or abort 503.
    """
    db_session = _resolve_db_session(request=request)
    if db_session is None:
        _abort_problem(
            request=request,
            status=503,
            detail="Request-scoped db_session not configured",
        )
    rtnval = db_session
    return rtnval


def _resolve_auth_principal(request: Request) -> Optional[Any]:
    """
        Return the ``AuthPrincipal`` attached by the session
        middleware, or ``None`` when the request is anonymous.

        :param request: Incoming webworks request.

        :returns: AuthPrincipal or None.
    """
    rtnval = getattr(request, "auth_principal", None)
    return rtnval


def _require_permission(
        *,
        request: Request,
        db_session: Any,
        permission_key: str
    ) -> Any:
    """
        Require the calling principal to hold ``permission_key``.

        :param request: Incoming webworks request.
        :param db_session: Active SQLAlchemy session.
        :param permission_key: Required ``system:*`` permission key.

        :returns: The :class:`AuthPrincipal`.
    """
    principal = _resolve_auth_principal(request=request)
    if principal is None:
        _abort_problem(
            request=request,
            status=401,
            detail="Authentication required.",
        )

    now = datetime.now(timezone.utc)
    decision = rbac_evaluator.check_permission(
        db_session=db_session,
        principal=principal,
        permission_key=permission_key,
        now=now,
    )
    if decision.allowed is False:
        _abort_problem(
            request=request,
            status=403,
            detail="Permission denied: {}".format(permission_key),
            extensions={"required_permission": permission_key},
        )
    rtnval = principal
    return rtnval


def _decode_json_or_abort(*, request: Request) -> dict:
    """
        Decode the request body as JSON, aborting 400 on missing /
        non-dict.
    """
    try:
        payload = request.json()
    except Exception:
        payload = None

    if payload is None:
        _abort_problem(
            request=request, status=400, detail="Request body must be JSON"
        )
    if not isinstance(payload, dict):
        _abort_problem(
            request=request,
            status=400,
            detail="Request body must be a JSON object",
        )

    rtnval = payload
    return rtnval


def _parse_client_status_or_abort(
        *, request: Request, raw: Optional[str]
    ) -> Optional[ClientStatus]:
    """
        Coerce a ``status`` query string to a :class:`ClientStatus`.
        Empty / None returns None (no filter). Unknown raises
        400 problem+json with the raw value carried as the
        ``requested_status`` extension key.

        :param request: Incoming webworks request.
        :param raw: Raw query value or None.

        :returns: :class:`ClientStatus` or None.
    """
    if raw is None or len(raw) == 0:
        return None
    try:
        rtnval = ClientStatus(raw)
    except ValueError:
        _abort_problem(
            request=request,
            status=400,
            detail="Unknown status: {}".format(raw),
            extensions={"requested_status": raw},
        )
    return rtnval


def _parse_liveness_state_or_abort(
        *, request: Request, raw: Optional[str]
    ) -> Optional[LivenessState]:
    """
        Coerce a ``liveness_state`` query string. Same shape as
        :func:`_parse_client_status_or_abort`.

        :param request: Incoming webworks request.
        :param raw: Raw query value or None.

        :returns: :class:`LivenessState` or None.
    """
    if raw is None or len(raw) == 0:
        return None
    try:
        rtnval = LivenessState(raw)
    except ValueError:
        _abort_problem(
            request=request,
            status=400,
            detail="Unknown liveness_state: {}".format(raw),
            extensions={"requested_liveness_state": raw},
        )
    return rtnval


def _parse_revocation_reason(*, raw: str) -> RevocationReason:
    """
        Coerce a ``reason`` body string to
        :class:`RevocationReason`. Raises :class:`SemanticError`
        rather than aborting so the caller chooses how to map it.

        :param raw: Raw value.

        :returns: :class:`RevocationReason`.
        :raises: SemanticError on unknown values.
    """
    try:
        rtnval = RevocationReason(raw)
    except ValueError:
        raise SemanticError("Unknown revocation reason: {}".format(raw))
    return rtnval


def _view_to_dict(view: ClientView) -> dict:
    """
        Render a :class:`ClientView` as the REST response dict.

        :param view: View object from the registry service.

        :returns: JSON-friendly dict.
    """
    rtnval = {
        "client_id": view.client_id,
        "project_id": view.project_id,
        "pod_name": view.pod_name,
        "status": view.status.value,
        "liveness_state": view.liveness_state.value,
        "enrolled_at": view.enrolled_at_iso,
        "last_seen": view.last_seen_iso,
        "last_agent_version": view.last_agent_version,
        "transport_name": view.transport_name,
        "degraded_at": view.degraded_at_iso,
        "revision_token": view.revision_token,
        "attributes": dict(view.attributes),
    }
    return rtnval


def _build_attribute_updates_or_abort(
        *,
        request: Request,
        client_id: str,
        raw_updates: Any
    ) -> List[AttributeUpdate]:
    """
        Validate the ``updates`` array and build a list of
        :class:`AttributeUpdate`. Aborts 400 with the client_id as
        an extension member on any shape error.

        :param request: Incoming webworks request.
        :param client_id: The client id (for error context).
        :param raw_updates: The ``updates`` field from the body.

        :returns: List of :class:`AttributeUpdate`.
        :raises: :class:`_ProblemAbort` on shape errors.
    """
    if isinstance(raw_updates, list) is False:
        _abort_problem(
            request=request,
            status=400,
            detail="'updates' must be a list of {kind, value} objects",
            extensions={"client_id": client_id},
        )

    rtnval: List[AttributeUpdate] = []
    for item in raw_updates:
        if isinstance(item, dict) is False:
            _abort_problem(
                request=request,
                status=400,
                detail="Each update must be an object",
                extensions={"client_id": client_id},
            )
        kind = item.get("kind", "")
        if isinstance(kind, str) is False or len(kind) == 0:
            _abort_problem(
                request=request,
                status=400,
                detail="Each update must include a non-empty 'kind'",
                extensions={"client_id": client_id},
            )
        rtnval.append(
            AttributeUpdate(kind=kind, value=item.get("value", None))
        )

    return rtnval


# ---------------------------------------------------------------------------
# Handlers
# ---------------------------------------------------------------------------


def handle_list_clients(request: Request) -> Response:
    """
        ``GET /api/v1/clients`` — list clients with optional
        ``project_id`` / ``status`` / ``liveness_state`` filters.

        :param request: Incoming webworks request.

        :returns: JSON response (200) carrying a list of view
                  dicts, or problem response on failure.
    """
    try:
        db_session = _require_session(request=request)
        _require_permission(
            request=request,
            db_session=db_session,
            permission_key=CLIENTS_READ_PERMISSION_KEY,
        )
        project_id = request.query_params.get("project_id", None)
        status = _parse_client_status_or_abort(
            request=request,
            raw=request.query_params.get("status", ""),
        )
        liveness_state = _parse_liveness_state_or_abort(
            request=request,
            raw=request.query_params.get("liveness_state", ""),
        )

        views = list_clients(
            db_session=db_session,
            project_id=project_id,
            status=status,
            liveness_state=liveness_state,
        )
        body = [_view_to_dict(view) for view in views]
        rtnval: Response = JSONResponse(content=body, status_code=200)
    except _ProblemAbort as xcpt:
        rtnval = xcpt.response

    return rtnval


def handle_read_client(request: Request) -> Response:
    """
        ``GET /api/v1/clients/{client_id}`` — single client view.

        :param request: Incoming webworks request.

        :returns: JSON response (200) with the view dict, or
                  problem response on failure.
    """
    client_id = request.path_params.get("client_id", "")
    try:
        db_session = _require_session(request=request)
        _require_permission(
            request=request,
            db_session=db_session,
            permission_key=CLIENTS_READ_PERMISSION_KEY,
        )

        try:
            view = get_client(db_session=db_session, client_id=client_id)
        except ClientNotFoundError as xcpt:
            _abort_problem(
                request=request,
                status=404,
                detail=str(xcpt),
                extensions={"client_id": client_id},
            )

        body = _view_to_dict(view)
        rtnval: Response = JSONResponse(content=body, status_code=200)
    except _ProblemAbort as xcpt:
        rtnval = xcpt.response

    return rtnval


def handle_revoke_client(request: Request) -> Response:
    """
        ``POST /api/v1/clients/{client_id}/revoke`` — admin
        revoke. Returns ``{client_id, status: "revoked"}``.

        :param request: Incoming webworks request.

        :returns: JSON response (200), or problem response.
    """
    client_id = request.path_params.get("client_id", "")
    try:
        payload = _decode_json_or_abort(request=request)
        db_session = _require_session(request=request)
        _require_permission(
            request=request,
            db_session=db_session,
            permission_key=CLIENTS_WRITE_PERMISSION_KEY,
        )
        actor = _resolve_actor_user_id(request=request)

        try:
            reason = _parse_revocation_reason(
                raw=payload.get("reason", "")
            )
        except SemanticError as xcpt:
            _abort_problem(
                request=request,
                status=400,
                detail=str(xcpt),
                extensions={"client_id": client_id},
            )

        try:
            revoke_client(
                db_session=db_session,
                client_id=client_id,
                reason=reason,
                revoked_by=actor,
                note=payload.get("note", ""),
            )
        except ClientNotFoundError as xcpt:
            _abort_problem(
                request=request,
                status=404,
                detail=str(xcpt),
                extensions={"client_id": client_id},
            )

        body = {"client_id": client_id, "status": "revoked"}
        rtnval: Response = JSONResponse(content=body, status_code=200)
    except _ProblemAbort as xcpt:
        rtnval = xcpt.response

    return rtnval


def handle_update_client_attributes(request: Request) -> Response:
    """
        ``PUT /api/v1/clients/{client_id}/attributes`` — admin
        attribute batch upsert with optional optimistic concurrency.

        :param request: Incoming webworks request.

        :returns: JSON response (200) with
                  ``{client_id, kinds_written}``, or problem
                  response on failure.
    """
    client_id = request.path_params.get("client_id", "")
    try:
        payload = _decode_json_or_abort(request=request)
        db_session = _require_session(request=request)
        _require_permission(
            request=request,
            db_session=db_session,
            permission_key=CLIENTS_WRITE_PERMISSION_KEY,
        )

        updates = _build_attribute_updates_or_abort(
            request=request,
            client_id=client_id,
            raw_updates=payload.get("updates", []),
        )
        expected_token = payload.get("expected_revision_token", None)

        try:
            written = update_attributes(
                db_session=db_session,
                client_id=client_id,
                updates=updates,
                expected_revision_token=expected_token,
            )
        except ClientNotFoundError as xcpt:
            _abort_problem(
                request=request,
                status=404,
                detail=str(xcpt),
                extensions={"client_id": client_id},
            )
        except UnknownAttributeKindError as xcpt:
            _abort_problem(
                request=request,
                status=400,
                detail=str(xcpt),
                extensions={"client_id": client_id},
            )
        except InvalidAttributeValueError as xcpt:
            _abort_problem(
                request=request,
                status=400,
                detail=str(xcpt),
                extensions={"client_id": client_id},
            )

        body = {"client_id": client_id, "kinds_written": list(written)}
        rtnval: Response = JSONResponse(content=body, status_code=200)
    except _ProblemAbort as xcpt:
        rtnval = xcpt.response

    return rtnval


def _build_initial_attribute_updates(payload: Dict[str, Any]) -> List[AttributeUpdate]:
    """
        Extract optional typed attributes (``os``, ``cpu_arch``,
        ``concurrency``, ``host_info``) from a client create payload.
    """
    updates: List[AttributeUpdate] = []
    if isinstance(payload.get("os"), dict) and payload["os"].get("family") and payload["os"].get("version"):
        updates.append(AttributeUpdate(
            kind="os",
            value={
                "family": str(payload["os"]["family"]).strip().lower(),
                "version": str(payload["os"]["version"]).strip()[:128],
            },
        ))
    cpu_arch = payload.get("cpu_arch")
    if isinstance(cpu_arch, str) and len(cpu_arch.strip()) > 0:
        updates.append(AttributeUpdate(kind="cpu_arch", value=cpu_arch.strip().lower()))
    if isinstance(payload.get("concurrency"), dict):
        try:
            max_runs = int(payload["concurrency"].get("max_runs", 4))
            current_runs = int(payload["concurrency"].get("current_runs", 0))
            updates.append(AttributeUpdate(
                kind="concurrency",
                value={"max_runs": max(0, max_runs), "current_runs": max(0, current_runs)},
            ))
        except (TypeError, ValueError):
            pass
    if isinstance(payload.get("host_info"), dict) and len(payload["host_info"]) > 0:
        cleaned_host = dict(payload["host_info"])
        # Never persist passwords in host_info
        cleaned_host.pop("ssh_password", None)
        cleaned_host.pop("password", None)
        updates.append(AttributeUpdate(kind="host_info", value=cleaned_host))
    return updates


def handle_create_client(request: Request) -> Response:
    """
        ``POST /api/v1/clients`` — operator-initiated registration of a
        client (either entered manually or populated from SSH probing).

        :param request: Incoming webworks request.

        :returns: JSON response (201) with the created client view dict.
    """
    try:
        payload = _decode_json_or_abort(request=request)
        db_session = _require_session(request=request)
        _require_permission(
            request=request,
            db_session=db_session,
            permission_key=CLIENTS_WRITE_PERMISSION_KEY,
        )

        raw_project_id = str(payload.get("project_id", "") or "").strip()
        if len(raw_project_id) == 0:
            _abort_problem(
                request=request,
                status=400,
                detail="Field 'project_id' is required.",
                extensions={"missing_fields": ["project_id"]},
            )
        try:
            project_id = str(uuid.UUID(raw_project_id))
        except (TypeError, ValueError, AttributeError):
            _abort_problem(
                request=request,
                status=400,
                detail="Field 'project_id' must be a valid UUID.",
                extensions={"invalid_fields": ["project_id"]},
            )
            project_id = ""

        pod_name = str(payload.get("pod_name", "") or "").strip()
        if len(pod_name) == 0 or len(pod_name) > 128:
            _abort_problem(
                request=request,
                status=400,
                detail="Field 'pod_name' is required (1-128 characters).",
                extensions={"invalid_fields": ["pod_name"]},
            )

        host_info = payload.get("host_info") if isinstance(payload.get("host_info"), dict) else {}
        default_transport = "local" if host_info.get("probe_mode") == "local" else (
            "ssh" if host_info.get("ssh_host") else "manual"
        )
        transport_name = str(payload.get("transport_name", "") or "").strip() or default_transport
        agent_version = str(payload.get("agent_version", "") or "").strip() or None

        attr_updates = _build_initial_attribute_updates(payload)

        try:
            client = register_client(
                db_session=db_session,
                project_id=project_id,
                pod_name=pod_name,
                bearer_token_hash=None,
                agent_version=agent_version,
                transport_name=transport_name,
                commit=len(attr_updates) == 0,
            )
        except ClientAlreadyExistsError as xcpt:
            _abort_problem(
                request=request,
                status=409,
                detail=str(xcpt).splitlines()[0],
                extensions={"project_id": project_id, "pod_name": pod_name},
            )
            client = None

        if len(attr_updates) > 0:
            try:
                update_attributes(
                    db_session=db_session,
                    client_id=str(client.client_id),
                    updates=attr_updates,
                )
            except (UnknownAttributeKindError, InvalidAttributeValueError) as xcpt:
                try:
                    db_session.rollback()
                except Exception:
                    pass
                _abort_problem(
                    request=request,
                    status=400,
                    detail=str(xcpt),
                )

        view = get_client(db_session=db_session, client_id=str(client.client_id))
        rtnval: Response = JSONResponse(content=_view_to_dict(view), status_code=201)
    except _ProblemAbort as xcpt:
        rtnval = xcpt.response
    return rtnval


def handle_probe_client_ssh(request: Request) -> Response:
    """
        ``POST /api/v1/clients/probe-ssh`` — connect to a target host
        over SSH (or probe the local host when ``mode="local"``) and
        return detected OS, hardware, networking, and Bluetooth adapter
        details to populate the Add Client form.
    """
    try:
        payload = _decode_json_or_abort(request=request)
        db_session = _require_session(request=request)
        _require_permission(
            request=request,
            db_session=db_session,
            permission_key=CLIENTS_WRITE_PERMISSION_KEY,
        )

        mode = str(payload.get("mode", "ssh") or "ssh").strip().lower()
        host = str(payload.get("host", "") or "").strip()
        port_raw = payload.get("port", DEFAULT_SSH_PORT)
        try:
            port = int(port_raw) if port_raw not in (None, "") else DEFAULT_SSH_PORT
        except (TypeError, ValueError):
            _abort_problem(
                request=request, status=400, detail="SSH port must be an integer.",
            )
            port = DEFAULT_SSH_PORT
        username = str(payload.get("username", "") or "").strip()
        password = payload.get("password", None)
        key_path = payload.get("key_path", None)

        try:
            detected = probe_host_via_ssh(
                mode=mode,
                host=host,
                port=port,
                username=username,
                password=password,
                key_path=key_path,
            )
        except SshProbeError as xcpt:
            _abort_problem(
                request=request,
                status=502,
                detail=str(xcpt),
                extensions={"mode": mode, "host": host},
            )
            detected = {}

        rtnval: Response = JSONResponse(content=detected, status_code=200)
    except _ProblemAbort as xcpt:
        rtnval = xcpt.response
    return rtnval


def handle_reprobe_client_ssh(request: Request) -> Response:
    """
        ``POST /api/v1/clients/{client_id}/probe-ssh`` — re-probe an
        existing client over SSH (or locally) and refresh its ``os``,
        ``cpu_arch``, ``concurrency``, and ``host_info`` attributes.
    """
    client_id = request.path_params.get("client_id", "")
    try:
        try:
            payload = request.json() or {}
        except Exception:
            payload = {}
        if not isinstance(payload, dict):
            payload = {}

        db_session = _require_session(request=request)
        _require_permission(
            request=request,
            db_session=db_session,
            permission_key=CLIENTS_WRITE_PERMISSION_KEY,
        )

        try:
            existing = get_client(db_session=db_session, client_id=client_id)
        except ClientNotFoundError as xcpt:
            _abort_problem(
                request=request,
                status=404,
                detail=str(xcpt),
                extensions={"client_id": client_id},
            )
            existing = None

        saved_host_info = existing.attributes.get("host_info", {})
        if not isinstance(saved_host_info, dict):
            saved_host_info = {}

        mode = str(
            payload.get("mode") or saved_host_info.get("probe_mode") or (
                "local" if existing.transport_name == "local" else "ssh"
            )
        ).strip().lower()
        host = str(payload.get("host") or saved_host_info.get("ssh_host") or "").strip()
        port_raw = payload.get("port") or saved_host_info.get("ssh_port") or DEFAULT_SSH_PORT
        port = int(port_raw)
        username = str(payload.get("username") or saved_host_info.get("ssh_user") or "").strip()
        password = payload.get("password", None)
        key_path = payload.get("key_path") or saved_host_info.get("ssh_key_path") or None

        try:
            detected = probe_host_via_ssh(
                mode=mode,
                host=host,
                port=port,
                username=username,
                password=password,
                key_path=key_path,
            )
        except SshProbeError as xcpt:
            _abort_problem(
                request=request,
                status=502,
                detail=str(xcpt),
                extensions={"client_id": client_id, "host": host},
            )
            detected = {}

        merged_host_info = dict(saved_host_info)
        merged_host_info.update({
            "hostname": detected.get("hostname", ""),
            "ssh_host": detected.get("ssh_host", host),
            "ssh_port": detected.get("ssh_port", port),
            "ssh_user": detected.get("ssh_user", username),
            "ssh_key_path": detected.get("ssh_key_path", key_path or ""),
            "probe_mode": detected.get("probe_mode", mode),
            "os_pretty": detected.get("os_pretty", ""),
            "kernel": detected.get("kernel", ""),
            "cpu_model": detected.get("cpu_model", ""),
            "cpu_cores": detected.get("cpu_cores", 0),
            "memory_mb": detected.get("memory_mb", 0),
            "disk_gb": detected.get("disk_gb", 0),
            "ip_addresses": detected.get("ip_addresses", []),
            "mac_addresses": detected.get("mac_addresses", []),
            "bluetooth_adapters": detected.get("bluetooth_adapters", []),
        })

        updates = [
            AttributeUpdate(kind="os", value=detected["os"]),
            AttributeUpdate(kind="cpu_arch", value=detected["cpu_arch"]),
            AttributeUpdate(kind="host_info", value=merged_host_info),
        ]
        if "concurrency" not in existing.attributes:
            updates.append(AttributeUpdate(kind="concurrency", value=detected["concurrency"]))

        update_attributes(
            db_session=db_session,
            client_id=client_id,
            updates=updates,
        )
        refreshed = get_client(db_session=db_session, client_id=client_id)
        rtnval: Response = JSONResponse(
            content={"client": _view_to_dict(refreshed), "probe": detected},
            status_code=200,
        )
    except _ProblemAbort as xcpt:
        rtnval = xcpt.response
    return rtnval


# ---------------------------------------------------------------------------
# Registration
# ---------------------------------------------------------------------------


def register_clients_routes(*, app: Any, version_prefix: str) -> None:
    """
        Attach the clients-admin routes to a webworks application.

        :param app: WebWorks application built by
                    ``establish_webapp_persona``.
        :param version_prefix: Versioned API prefix.

        :returns: None.
    """
    base = version_prefix + CLIENTS_PATH

    app.attach_route(base, methods=["GET"])(handle_list_clients)
    app.attach_route(base, methods=["POST"])(handle_create_client)
    app.attach_route(
        base + "/probe-ssh", methods=["POST"]
    )(handle_probe_client_ssh)
    app.attach_route(
        base + "/{client_id}", methods=["GET"]
    )(handle_read_client)
    app.attach_route(
        base + "/{client_id}/probe-ssh", methods=["POST"]
    )(handle_reprobe_client_ssh)
    app.attach_route(
        base + "/{client_id}/revoke", methods=["POST"]
    )(handle_revoke_client)
    app.attach_route(
        base + "/{client_id}/attributes", methods=["PUT"]
    )(handle_update_client_attributes)

    return


__all__ = [
    "CLIENTS_PATH",
    "CLIENTS_READ_PERMISSION_KEY",
    "CLIENTS_WRITE_PERMISSION_KEY",
    "register_clients_routes",
    "handle_list_clients",
    "handle_create_client",
    "handle_probe_client_ssh",
    "handle_read_client",
    "handle_reprobe_client_ssh",
    "handle_revoke_client",
    "handle_update_client_attributes",
]
