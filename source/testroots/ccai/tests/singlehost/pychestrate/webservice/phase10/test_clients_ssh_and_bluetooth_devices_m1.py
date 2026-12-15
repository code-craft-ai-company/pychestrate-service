"""
.. module:: test_clients_ssh_and_bluetooth_devices_m1
    :platform: Darwin, Linux, Unix, Windows
    :synopsis: Unit tests for manual + SSH-detected Client creation,
               SSH host probing, Bluetooth device discovery via a
               specific Client, batch device registration, and Fleet
               Devices navigation/bundle wiring.

.. moduleauthor:: Code Craft AI LLC
"""

__author__ = "Code Craft AI LLC"
__copyright__ = "Copyright 2026, Code Craft AI LLC"
__credits__ = []
__version__ = "1.0.0"


import json

from typing import Any, Dict, Optional

from unittest.mock import patch

from ccai import testbase

from ccai.pychestrate.webservice.clients import registry as clients_registry
from ccai.pychestrate.webservice.clients import ssh_probe
from ccai.pychestrate.webservice.clients.restapi.v1 import clients_routes
from ccai.pychestrate.webservice.resources import inventory as resource_inventory
from ccai.pychestrate.webservice.resources.inventory.kinds.device_kind import (
    DeviceResourceKind,
)
from ccai.pychestrate.webservice.resources.restapi.v1 import devices_routes
from ccai.pychestrate.webservice.webinterface.site_shell import (
    bundle_registry,
    nav_manifest,
)

from ccai.tests.singlehost.pychestrate.webservice.phase1.fixtures import (
    build_in_memory_session,
)


PROJECT_ID = "00000000-0000-4000-8000-0000000007a1"
ADMIN_USER_ID = "00000000-0000-4000-8000-000000000001"


class _StubRequest:
    def __init__(
            self,
            *,
            path: str,
            db_session: Any,
            body: Optional[Dict[str, Any]] = None,
            path_params: Optional[Dict[str, str]] = None,
            query_params: Optional[Dict[str, str]] = None,
            authenticated: bool = True
        ) -> None:
        self.path = path
        self.db_session = db_session
        self._body = body
        self.path_params = path_params or {}
        self.query_params = query_params or {}
        self.auth_principal = (
            type("Principal", (), {"user_id": ADMIN_USER_ID})()
            if authenticated
            else None
        )
        self.actor_user_id = ADMIN_USER_ID if authenticated else None

    def json(self):
        return self._body


class _Decision:
    def __init__(self, allowed: bool) -> None:
        self.allowed = allowed
        self.reason = ""


def test_ssh_host_probe_and_bluetooth_parsers():
    """
    **Feature: SSH host detection & Bluetooth scan output parsers**
    **Property: Structured Linux/macOS host info and bluetoothctl/hcitool
    device discovery output parse deterministically.**
    """
    host_stdout = "\n".join([
        "HOSTNAME=lab-pi-01.local",
        "OS_UNAME=Linux",
        "OS_PRETTY=Ubuntu 24.04.2 LTS",
        "OS_VERSION=24.04",
        "KERNEL=6.8.0-45-generic",
        "ARCH=aarch64",
        "CPU_MODEL=ARM Cortex-A76",
        "CPU_CORES=4",
        "MEM_MB=8192",
        "DISK_GB=120",
        "IPS=192.168.1.44,100.64.0.9",
        "MACS=dc:a6:32:11:22:33",
        "BT_ADAPTERS=lab-pi-01 (DC:A6:32:11:22:34)",
    ])
    parsed = ssh_probe.parse_host_probe_output(host_stdout)
    testbase.assert_equal(parsed["hostname"], "lab-pi-01.local")
    testbase.assert_equal(parsed["suggested_pod_name"], "lab-pi-01")
    testbase.assert_equal(parsed["os"]["family"], "linux")
    testbase.assert_equal(parsed["os"]["version"], "Ubuntu 24.04.2 LTS")
    testbase.assert_equal(parsed["cpu_arch"], "arm64")
    testbase.assert_equal(parsed["cpu_cores"], 4)
    testbase.assert_equal(parsed["memory_mb"], 8192)
    testbase.assert_equal(parsed["disk_gb"], 120)
    testbase.assert_equal(parsed["ip_addresses"], ["192.168.1.44", "100.64.0.9"])
    testbase.assert_equal(parsed["bluetooth_adapters"], ["lab-pi-01 (DC:A6:32:11:22:34)"])
    testbase.assert_equal(parsed["concurrency"]["max_runs"], 4)

    bt_stdout = "\n".join([
        "===BT_TOOL:bluetoothctl===",
        "===BT_CONTROLLERS===",
        "Controller DC:A6:32:11:22:34 lab-pi-01 [default]",
        "===BT_SCAN===",
        "[NEW] Device AA:BB:CC:DD:EE:01 TempSensor-01",
        "===BT_DEVICES===",
        "Device AA:BB:CC:DD:EE:01 TempSensor-01",
        "Device 11:22:33:44:55:66 WH-1000XM5",
        "===BT_INFO===",
        "---INFO_START:11:22:33:44:55:66---",
        "Name: WH-1000XM5",
        "Icon: audio-headset",
        "Paired: yes",
        "Trusted: yes",
        "Connected: yes",
        "RSSI: 0xffffffc6 (-58)",
        "---INFO_END:11:22:33:44:55:66---",
        "---INFO_START:AA:BB:CC:DD:EE:01---",
        "Name: TempSensor-01",
        "Paired: no",
        "Connected: no",
        "RSSI: -72",
        "---INFO_END:AA:BB:CC:DD:EE:01---",
    ])
    devices, adapters, warnings = ssh_probe.parse_bluetooth_scan_output(bt_stdout)
    testbase.assert_equal(len(adapters), 1)
    testbase.assert_equal(len(warnings), 0)
    testbase.assert_equal(len(devices), 2)
    # Connected & paired device sorts first
    testbase.assert_equal(devices[0]["mac_address"], "11:22:33:44:55:66")
    testbase.assert_equal(devices[0]["name"], "WH-1000XM5")
    testbase.assert_equal(devices[0]["device_type"], "audio-headset")
    testbase.assert_equal(devices[0]["rssi"], -58)
    testbase.assert_true(devices[0]["connected"])
    testbase.assert_true(devices[0]["paired"])
    testbase.assert_equal(devices[1]["mac_address"], "AA:BB:CC:DD:EE:01")
    testbase.assert_equal(devices[1]["rssi"], -72)
    return


def test_create_client_probe_ssh_and_bluetooth_device_flow():
    """
    **Feature: Manual + SSH Client creation and Bluetooth device discovery**
    **Property: Operators can probe a host, register a client with
    host_info, scan Bluetooth devices using that specific client, and
    batch-register discovered devices into the project's inventory.**
    """
    clients_registry.register_builtin_extensions()
    resource_inventory.register_builtin_extensions()
    _engine, session = build_in_memory_session()

    allow_all = lambda **_kwargs: _Decision(True)
    with (
        patch.object(clients_routes.rbac_evaluator, "check_permission", side_effect=allow_all),
        patch.object(devices_routes.rbac_evaluator, "check_permission", side_effect=allow_all),
    ):
        # 1. Local probe-ssh returns live host info
        probe_resp = clients_routes.handle_probe_client_ssh(
            _StubRequest(
                path="/api/v1/clients/probe-ssh",
                db_session=session,
                body={"mode": "local"},
            )
        )
        testbase.assert_equal(probe_resp.status_code, 200)
        probe_data = json.loads(probe_resp.body.decode("utf-8"))
        testbase.assert_true(len(probe_data["hostname"]) > 0)
        testbase.assert_equal(probe_data["probe_mode"], "local")

        # 2. Create client with host_info + os + cpu_arch + concurrency
        create_resp = clients_routes.handle_create_client(
            _StubRequest(
                path="/api/v1/clients",
                db_session=session,
                body={
                    "project_id": PROJECT_ID,
                    "pod_name": "bt-scanner-node",
                    "transport_name": "ssh",
                    "os": {"family": "linux", "version": "Ubuntu 24.04 LTS"},
                    "cpu_arch": "x86_64",
                    "concurrency": {"max_runs": 4, "current_runs": 0},
                    "host_info": {
                        "hostname": "bt-scanner-node.local",
                        "ssh_host": "192.168.1.99",
                        "ssh_port": 22,
                        "ssh_user": "myron",
                        "probe_mode": "ssh",
                        "bluetooth_adapters": ["hci0 (00:11:22:33:44:55)"],
                    },
                },
            )
        )
        testbase.assert_equal(create_resp.status_code, 201)
        created = json.loads(create_resp.body.decode("utf-8"))
        client_id = created["client_id"]
        testbase.assert_equal(created["pod_name"], "bt-scanner-node")
        testbase.assert_equal(created["attributes"]["host_info"]["ssh_host"], "192.168.1.99")

        # Duplicate pod_name in same project returns 409
        dup_resp = clients_routes.handle_create_client(
            _StubRequest(
                path="/api/v1/clients",
                db_session=session,
                body={"project_id": PROJECT_ID, "pod_name": "bt-scanner-node"},
            )
        )
        testbase.assert_equal(dup_resp.status_code, 409)

        # 3. Scan Bluetooth via that specific client (mocked scanner)
        fake_scan_calls = []

        def _fake_bt_scan(**kwargs):
            fake_scan_calls.append(kwargs)
            return {
                "scan_seconds": 6,
                "adapters": ["hci0 (00:11:22:33:44:55)"],
                "devices": [
                    {
                        "mac_address": "AA:BB:CC:11:22:33",
                        "name": "Lab Beacon 1",
                        "device_type": "bluetooth",
                        "rssi": -61,
                        "paired": False,
                        "trusted": False,
                        "connected": False,
                        "manufacturer": "Nordic",
                    },
                ],
                "warnings": [],
            }

        with patch.object(devices_routes, "scan_bluetooth_via_client", side_effect=_fake_bt_scan):
            scan_resp = devices_routes.handle_bluetooth_scan(
                _StubRequest(
                    path="/api/v1/devices/bluetooth/scan",
                    db_session=session,
                    body={"client_id": client_id, "project_id": PROJECT_ID, "scan_seconds": 6},
                )
            )
            testbase.assert_equal(scan_resp.status_code, 200)
            scan_body = json.loads(scan_resp.body.decode("utf-8"))
            testbase.assert_equal(len(fake_scan_calls), 1)
            testbase.assert_equal(fake_scan_calls[0]["host"], "192.168.1.99")
            testbase.assert_equal(fake_scan_calls[0]["username"], "myron")
            testbase.assert_equal(len(scan_body["devices"]), 1)
            testbase.assert_equal(scan_body["devices"][0]["already_registered"], False)

            # 4. Register discovered Bluetooth device via register-batch
            batch_resp = devices_routes.handle_register_devices_batch(
                _StubRequest(
                    path="/api/v1/devices/register-batch",
                    db_session=session,
                    body={
                        "project_id": PROJECT_ID,
                        "client_id": client_id,
                        "client_pod_name": "bt-scanner-node",
                        "devices": [
                            {
                                "display_name": "Lab Beacon 1",
                                "mac_address": "AA:BB:CC:11:22:33",
                                "bluetooth_address": "AA:BB:CC:11:22:33",
                                "connection_type": "bluetooth",
                                "rssi": -61,
                                "vendor": "Nordic",
                            }
                        ],
                    },
                )
            )
            testbase.assert_equal(batch_resp.status_code, 201)
            batch_body = json.loads(batch_resp.body.decode("utf-8"))
            testbase.assert_equal(len(batch_body["registered"]), 1)
            reg_attrs = batch_body["registered"][0]["attributes"]
            testbase.assert_equal(reg_attrs["connection_type"], "bluetooth")
            testbase.assert_equal(reg_attrs["bluetooth_address"], "AA:BB:CC:11:22:33")
            testbase.assert_equal(reg_attrs["discovered_by_client_id"], client_id)

            # Re-scanning now marks the MAC as already_registered=True
            rescan_resp = devices_routes.handle_bluetooth_scan(
                _StubRequest(
                    path="/api/v1/devices/bluetooth/scan",
                    db_session=session,
                    body={"client_id": client_id, "project_id": PROJECT_ID},
                )
            )
            testbase.assert_equal(rescan_resp.status_code, 200)
            rescan_body = json.loads(rescan_resp.body.decode("utf-8"))
            testbase.assert_equal(rescan_body["devices"][0]["already_registered"], True)

            # Re-importing the same MAC skips cleanly instead of failing
            dup_batch = devices_routes.handle_register_devices_batch(
                _StubRequest(
                    path="/api/v1/devices/register-batch",
                    db_session=session,
                    body={
                        "project_id": PROJECT_ID,
                        "devices": [
                            {
                                "display_name": "Lab Beacon 1",
                                "mac_address": "AA:BB:CC:11:22:33",
                                "connection_type": "bluetooth",
                            }
                        ],
                    },
                )
            )
            testbase.assert_equal(dup_batch.status_code, 200)
            dup_body = json.loads(dup_batch.body.decode("utf-8"))
            testbase.assert_equal(len(dup_body["registered"]), 0)
            testbase.assert_equal(len(dup_body["skipped"]), 1)
    return


def test_devices_nav_and_bundle_registration():
    """
    **Feature: Fleet -> Devices sidebar entry & bundle routing**
    **Property: /devices appears under Fleet for users with
    system:resources.read and routes to pyc-pods-bundle.**
    """
    manifest = nav_manifest.build_navigation_manifest(
        held_permissions=["system:clients.read", "system:resources.read"],
    )
    fleet_groups = [g for g in manifest["groups"] if g["group_id"] == "fleet"]
    testbase.assert_equal(len(fleet_groups), 1)
    routes = [e["route"] for e in fleet_groups[0]["entries"]]
    testbase.assert_true("/clients" in routes)
    testbase.assert_true("/devices" in routes)

    bundle_registry.reset_for_testing()
    bundle_registry.install_default_bundles()
    testbase.assert_true("pyc-pods-bundle" in bundle_registry.bundles_for(path="/devices"))
    testbase.assert_true(
        bundle_registry.is_path_served_by_bundle(path="/devices", prefix="/devices")
    )

    # DeviceResourceKind accepts Bluetooth metadata while still requiring hostname
    normalized = DeviceResourceKind.normalize(attributes={
        "hostname": "bt-aabbcc112233",
        "mac_address": "AA:BB:CC:11:22:33",
        "connection_type": "bluetooth",
        "bluetooth_address": "AA:BB:CC:11:22:33",
        "discovered_by_pod_name": "bt-scanner-node",
    })
    testbase.assert_equal(normalized["connection_type"], "bluetooth")
    return
