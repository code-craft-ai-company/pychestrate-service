"""
.. module:: resources.restapi.v1.devices_routes
    :platform: Darwin, Linux, Unix, Windows
    :synopsis: WebWorks REST routes for Fleet Devices and client-side
               Bluetooth device discovery (``/api/v1/devices/*``).

.. moduleauthor:: Code Craft AI LLC
"""

__author__ = "Code Craft AI LLC"
__copyright__ = "Copyright 2026, Code Craft AI LLC"
__credits__ = []
__version__ = "1.0.0"


import logging
import re
import uuid

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Set

from ccai.errors.exceptions import SemanticError
from ccai.webworks.routing.request import Request
from ccai.webworks.routing.response import JSONResponse, Response

from ccai.pychestrate.webservice.api.problem_json_webworks import (
    problem_response_for_http_status,
)
from ccai.pychestrate.webservice.clients.exceptions import ClientNotFoundError
from ccai.pychestrate.webservice.clients.registry.service import get_client
from ccai.pychestrate.webservice.clients.ssh_probe import (
    DEFAULT_BT_SCAN_SECONDS,
    DEFAULT_SSH_PORT,
    SshProbeError,
    scan_bluetooth_via_client,
)
from ccai.pychestrate.webservice.resources.inventory import (
    service as inventory_service,
)
from ccai.pychestrate.webservice.resources.inventory.errors import (
    ResourceIdentityConflictError,
)
from ccai.pychestrate.webservice.resources.inventory.kinds.device_kind import (
    DEVICE_ALLOWED_ATTRIBUTES,
    DEVICE_KIND,
)
from ccai.pychestrate.webservice.security.rbac import rbac_evaluator


DEVICES_PATH = "/devices"
RESOURCES_READ_PERMISSION_KEY = "system:resources.read"
RESOURCES_WRITE_PERMISSION_KEY = "system:resources.write"
CLIENTS_READ_PERMISSION_KEY = "system:clients.read"

_LOGGER = logging.getLogger("pychestrate.devices.routes")


class _ProblemAbort(Exception):
    def __init__(self, response: Response) -> None:
        super().__init__("problem abort")
        self.response: Response = response
        return


def _abort_problem(
        *,
        request: Request,
        status: int,
        detail: str,
        extensions: Optional[Dict[str, Any]] = None
    ) -> None:
    response = problem_response_for_http_status(
        status=status,
        detail=detail,
        instance=request.path,
        extensions=extensions,
    )
    raise _ProblemAbort(response)


def _require_session(request: Request) -> Any:
    db_session = getattr(request, "db_session", None)
    if db_session is None:
        _abort_problem(
            request=request,
            status=503,
            detail="Request-scoped db_session not configured.",
        )
    return db_session


def _require_permission(
        *,
        request: Request,
        db_session: Any,
        permission_key: str
    ) -> Any:
    principal = getattr(request, "auth_principal", None)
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
    return principal


def _decode_json_object(request: Request) -> Dict[str, Any]:
    try:
        payload = request.json()
    except Exception:
        payload = None
    if not isinstance(payload, dict):
        _abort_problem(
            request=request,
            status=400,
            detail="Request body must be a JSON object.",
        )
    return payload


def _slug_hostname(name: str, mac: str) -> str:
    mac_hex = re.sub(r"[^0-9a-fA-F]", "", str(mac or "")).lower()
    if len(mac_hex) > 0:
        return "bt-" + mac_hex
    cleaned = re.sub(r"[^a-z0-9-]+", "-", str(name or "").lower()).strip("-")
    return (cleaned or "device")[:64]


def _serialize_resource(view: Any) -> Dict[str, Any]:
    state_val = getattr(view.state, "value", str(view.state))
    return {
        "resource_id": str(view.resource_id),
        "project_id": str(view.project_id),
        "kind": view.kind,
        "display_name": view.display_name,
        "description": view.description,
        "identity_hash": view.identity_hash,
        "state": state_val,
        "tags": list(view.tags or ()),
        "attributes": dict(view.attributes or {}),
        "created_at": view.created_at.isoformat() if view.created_at is not None else None,
        "updated_at": view.updated_at.isoformat() if view.updated_at is not None else None,
    }


def handle_bluetooth_scan(request: Request) -> Response:
    """
        ``POST /api/v1/devices/bluetooth/scan`` — detect nearby
        Bluetooth devices using a specific Fleet Client (over SSH using
        the client's saved ``host_info`` or locally when ``mode="local"``).
    """
    try:
        db_session = _require_session(request)
        _require_permission(
            request=request,
            db_session=db_session,
            permission_key=RESOURCES_READ_PERMISSION_KEY,
        )
        _require_permission(
            request=request,
            db_session=db_session,
            permission_key=CLIENTS_READ_PERMISSION_KEY,
        )
        body = _decode_json_object(request)

        client_id = str(body.get("client_id", "") or "").strip()
        if len(client_id) == 0:
            _abort_problem(
                request=request,
                status=400,
                detail="Field 'client_id' is required to choose which client runs the Bluetooth scan.",
                extensions={"missing_fields": ["client_id"]},
            )

        try:
            client = get_client(db_session=db_session, client_id=client_id)
        except ClientNotFoundError as xcpt:
            _abort_problem(
                request=request,
                status=404,
                detail=str(xcpt),
                extensions={"client_id": client_id},
            )
            client = None

        raw_project_id = str(body.get("project_id", "") or client.project_id).strip()
        try:
            project_id = str(uuid.UUID(raw_project_id))
        except (TypeError, ValueError, AttributeError):
            project_id = str(client.project_id)

        host_info = client.attributes.get("host_info", {})
        if not isinstance(host_info, dict):
            host_info = {}

        mode = str(
            body.get("mode")
            or host_info.get("probe_mode")
            or ("local" if client.transport_name == "local" else "ssh")
        ).strip().lower()
        host = str(body.get("host") or host_info.get("ssh_host") or "").strip()
        port_raw = body.get("port") or host_info.get("ssh_port") or DEFAULT_SSH_PORT
        try:
            port = int(port_raw)
        except (TypeError, ValueError):
            port = DEFAULT_SSH_PORT
        username = str(body.get("username") or host_info.get("ssh_user") or "").strip()
        password = body.get("password", None)
        key_path = body.get("key_path") or host_info.get("ssh_key_path") or None

        scan_seconds_raw = body.get("scan_seconds", DEFAULT_BT_SCAN_SECONDS)
        try:
            scan_seconds = int(scan_seconds_raw)
        except (TypeError, ValueError):
            scan_seconds = DEFAULT_BT_SCAN_SECONDS

        if mode != "local" and (len(host) == 0 or len(username) == 0):
            _abort_problem(
                request=request,
                status=400,
                detail=(
                    "Client '{}' does not have SSH host/username configured. "
                    "Provide SSH host and username in the scan options, or re-probe the client via SSH first."
                ).format(client.pod_name),
                extensions={"client_id": client_id, "needs_ssh_credentials": True},
            )

        try:
            scan_result = scan_bluetooth_via_client(
                mode=mode,
                host=host,
                port=port,
                username=username,
                password=password,
                key_path=key_path,
                scan_seconds=scan_seconds,
            )
        except SshProbeError as xcpt:
            _abort_problem(
                request=request,
                status=502,
                detail=str(xcpt),
                extensions={"client_id": client_id, "host": host},
            )
            scan_result = {}

        # Mark any discovered MAC addresses already registered in this project
        existing_by_mac: Dict[str, str] = {}
        try:
            existing_resources = inventory_service.list_resources(
                db_session=db_session,
                project_id=project_id,
                kind=DEVICE_KIND,
                include_retired=False,
            )
            for res in existing_resources:
                attrs = res.attributes or {}
                for k in ("bluetooth_address", "mac_address"):
                    val = str(attrs.get(k, "") or "").strip().upper()
                    if len(val) > 0:
                        existing_by_mac[val] = str(res.resource_id)
        except Exception:
            pass

        enriched_devices: List[Dict[str, Any]] = []
        for dev in scan_result.get("devices", []):
            mac = str(dev.get("mac_address", "") or "").strip().upper()
            existing_id = existing_by_mac.get(mac, None)
            item = dict(dev)
            item["mac_address"] = mac
            item["client_id"] = str(client.client_id)
            item["client_pod_name"] = client.pod_name
            item["already_registered"] = existing_id is not None
            item["existing_resource_id"] = existing_id
            enriched_devices.append(item)

        payload = {
            "client_id": str(client.client_id),
            "pod_name": client.pod_name,
            "project_id": project_id,
            "mode": mode,
            "host": host if mode != "local" else (host_info.get("hostname") or "localhost"),
            "scan_seconds": scan_result.get("scan_seconds", scan_seconds),
            "adapters": scan_result.get("adapters", []),
            "devices": enriched_devices,
            "warnings": scan_result.get("warnings", []),
        }
        rtnval: Response = JSONResponse(content=payload, status_code=200)
    except _ProblemAbort as xcpt:
        rtnval = xcpt.response
    return rtnval


def handle_register_devices_batch(request: Request) -> Response:
    """
        ``POST /api/v1/devices/register-batch`` — register one or more
        (discovered Bluetooth or manually entered) devices as
        ``kind="device"`` resources in the selected project.
    """
    try:
        db_session = _require_session(request)
        principal = _require_permission(
            request=request,
            db_session=db_session,
            permission_key=RESOURCES_WRITE_PERMISSION_KEY,
        )
        body = _decode_json_object(request)

        raw_project_id = str(body.get("project_id", "") or "").strip()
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

        devices_raw = body.get("devices", [])
        if not isinstance(devices_raw, list) or len(devices_raw) == 0:
            _abort_problem(
                request=request,
                status=400,
                detail="Field 'devices' must be a non-empty list.",
            )

        client_id = str(body.get("client_id", "") or "").strip()
        client_pod_name = str(body.get("client_pod_name", "") or "").strip()
        now_iso = datetime.now(timezone.utc).isoformat()

        registered: List[Dict[str, Any]] = []
        skipped: List[Dict[str, Any]] = []
        errors: List[Dict[str, Any]] = []
        seen_identities: Set[str] = set()

        for entry in devices_raw:
            if not isinstance(entry, dict):
                continue
            mac = str(entry.get("mac_address") or entry.get("bluetooth_address") or "").strip().upper()
            display_name = str(entry.get("display_name") or entry.get("name") or mac or "").strip()
            if len(display_name) == 0:
                errors.append({"device": entry, "detail": "Device name or MAC address is required."})
                continue

            connection_type = str(entry.get("connection_type", "bluetooth") or "bluetooth").strip().lower()
            hostname = str(entry.get("hostname", "") or "").strip()
            if len(hostname) == 0:
                hostname = _slug_hostname(display_name, mac)

            dedupe_key = "{}:{}".format(hostname.lower(), mac.lower())
            if dedupe_key in seen_identities:
                continue
            seen_identities.add(dedupe_key)

            attrs: Dict[str, Any] = {
                "hostname": hostname,
                "connection_type": connection_type,
            }
            if len(mac) > 0:
                attrs["mac_address"] = mac
                if connection_type == "bluetooth":
                    attrs["bluetooth_address"] = mac

            optional_map = {
                "ipv4": entry.get("ipv4"),
                "ipv6": entry.get("ipv6"),
                "vendor": entry.get("vendor") or entry.get("manufacturer"),
                "model": entry.get("model"),
                "location": entry.get("location"),
                "notes": entry.get("notes"),
                "bluetooth_type": entry.get("bluetooth_type") or entry.get("device_type"),
                "rssi": entry.get("rssi"),
                "paired": entry.get("paired"),
                "connected": entry.get("connected"),
                "discovered_by_client_id": entry.get("discovered_by_client_id") or client_id,
                "discovered_by_pod_name": entry.get("discovered_by_pod_name") or client_pod_name,
                "discovered_at": entry.get("discovered_at") or (now_iso if client_id else None),
            }
            for k, v in optional_map.items():
                if k not in DEVICE_ALLOWED_ATTRIBUTES:
                    continue
                if v is None:
                    continue
                if isinstance(v, bool):
                    attrs[k] = "true" if v else "false"
                else:
                    s = str(v).strip()
                    if len(s) > 0:
                        attrs[k] = s

            tags_list: List[str] = []
            if connection_type == "bluetooth":
                tags_list.append("bluetooth")
            if attrs.get("bluetooth_type") and attrs["bluetooth_type"] != "bluetooth":
                tags_list.append(attrs["bluetooth_type"])
            if attrs.get("discovered_by_pod_name"):
                tags_list.append("client:" + attrs["discovered_by_pod_name"])
            raw_tags = entry.get("tags", [])
            if isinstance(raw_tags, list):
                for t in raw_tags:
                    if isinstance(t, str) and len(t.strip()) > 0:
                        tags_list.append(t.strip())
            tags = tuple(dict.fromkeys(tags_list))

            description = str(entry.get("description", "") or "").strip()
            if len(description) == 0 and connection_type == "bluetooth":
                if attrs.get("discovered_by_pod_name"):
                    description = "Bluetooth device discovered via client {}".format(
                        attrs["discovered_by_pod_name"]
                    )
                else:
                    description = "Bluetooth device"

            try:
                view = inventory_service.register_resource(
                    db_session=db_session,
                    project_id=project_id,
                    kind=DEVICE_KIND,
                    display_name=display_name,
                    attributes=attrs,
                    description=description,
                    tags=tags,
                    actor="user:{}".format(principal.user_id),
                )
                registered.append(_serialize_resource(view))
            except ResourceIdentityConflictError:
                skipped.append({
                    "display_name": display_name,
                    "mac_address": mac,
                    "reason": "already_registered",
                })
            except SemanticError as xcpt:
                errors.append({
                    "display_name": display_name,
                    "mac_address": mac,
                    "detail": str(xcpt).splitlines()[0],
                })

        status_code = 201 if len(registered) > 0 else 200
        rtnval: Response = JSONResponse(
            content={
                "registered": registered,
                "skipped": skipped,
                "errors": errors,
            },
            status_code=status_code,
        )
    except _ProblemAbort as xcpt:
        rtnval = xcpt.response
    return rtnval


def register_devices_routes(*, app: Any, version_prefix: str) -> None:
    """
        Attach Fleet Device & Bluetooth discovery routes under
        ``/api/v1/devices``.
    """
    base = version_prefix + DEVICES_PATH
    app.attach_route(
        base + "/bluetooth/scan", methods=["POST"],
    )(handle_bluetooth_scan)
    app.attach_route(
        base + "/register-batch", methods=["POST"],
    )(handle_register_devices_batch)
    _LOGGER.info("pychestrate.devices.routes registered: 2 routes under %s", base)
    return


__all__ = [
    "DEVICES_PATH",
    "handle_bluetooth_scan",
    "handle_register_devices_batch",
    "register_devices_routes",
]
