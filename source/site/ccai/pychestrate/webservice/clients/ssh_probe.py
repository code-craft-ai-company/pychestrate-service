"""
.. module:: clients.ssh_probe
    :platform: Darwin, Linux, Unix, Windows
    :synopsis: SSH & local host auto-detection for Fleet Clients and
               remote Bluetooth device discovery via a chosen client.

.. moduleauthor:: Code Craft AI LLC
"""

__author__ = "Code Craft AI LLC"
__copyright__ = "Copyright 2026, Code Craft AI LLC"
__credits__ = []
__version__ = "1.0.0"


import json
import logging
import os
import pty
import re
import select
import shutil
import subprocess
import time

from typing import Any, Dict, List, Optional, Tuple


_LOGGER = logging.getLogger("pychestrate.clients.ssh_probe")

_HOST_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:\-]{0,254}$")
_USER_PATTERN = re.compile(r"^[A-Za-z0-9_][A-Za-z0-9._\-@]{0,127}$")
_MAC_PATTERN = re.compile(r"^[0-9A-Fa-f]{2}(?::[0-9A-Fa-f]{2}){5}$")
_BT_DEVICE_LINE = re.compile(r"^Device\s+([0-9A-Fa-f]{2}(?::[0-9A-Fa-f]{2}){5})\s*(.*)$")
_HCITOOL_LINE = re.compile(r"^\s*([0-9A-Fa-f]{2}(?::[0-9A-Fa-f]{2}){5})\s+(.+)$")

DEFAULT_SSH_PORT = 22
DEFAULT_PROBE_TIMEOUT_SECONDS = 15
DEFAULT_BT_SCAN_SECONDS = 6
MIN_BT_SCAN_SECONDS = 2
MAX_BT_SCAN_SECONDS = 20


class SshProbeError(Exception):
    """
        Raised when SSH / local probing fails (unreachable host,
        authentication error, timeout, or invalid parameters).
    """


# POSIX shell probe script executed on the target host over stdin (`sh -s`).
# Produces simple `KEY=VALUE` lines for both Linux and macOS hosts.
_HOST_PROBE_SCRIPT = r"""
set +e
HN=$(hostname -f 2>/dev/null || hostname 2>/dev/null || uname -n 2>/dev/null)
UNAME_S=$(uname -s 2>/dev/null)
UNAME_R=$(uname -r 2>/dev/null)
UNAME_M=$(uname -m 2>/dev/null)

OS_PRETTY=""
OS_VER=""
if [ -r /etc/os-release ]; then
    OS_PRETTY=$(awk -F= '/^PRETTY_NAME=/{gsub(/^"|"$/, "", $2); print $2; exit}' /etc/os-release)
    OS_VER=$(awk -F= '/^VERSION_ID=/{gsub(/^"|"$/, "", $2); print $2; exit}' /etc/os-release)
elif command -v sw_vers >/dev/null 2>&1; then
    PN=$(sw_vers -productName 2>/dev/null)
    PV=$(sw_vers -productVersion 2>/dev/null)
    OS_PRETTY="$PN $PV"
    OS_VER="$PV"
fi
[ -z "$OS_PRETTY" ] && OS_PRETTY="$UNAME_S $UNAME_R"
[ -z "$OS_VER" ] && OS_VER="$UNAME_R"

CPU_MODEL=""
if [ -r /proc/cpuinfo ]; then
    CPU_MODEL=$(awk -F: '/model name|Hardware|Model/{gsub(/^[ \t]+/, "", $2); print $2; exit}' /proc/cpuinfo)
elif command -v sysctl >/dev/null 2>&1; then
    CPU_MODEL=$(sysctl -n machdep.cpu.brand_string 2>/dev/null || sysctl -n hw.model 2>/dev/null)
fi

CPU_CORES=$(nproc 2>/dev/null || getconf _NPROCESSORS_ONLN 2>/dev/null || sysctl -n hw.ncpu 2>/dev/null || echo 0)

MEM_MB=0
if [ -r /proc/meminfo ]; then
    MEM_KB=$(awk '/^MemTotal:/{print $2; exit}' /proc/meminfo)
    [ -n "$MEM_KB" ] && MEM_MB=$((MEM_KB / 1024))
elif command -v sysctl >/dev/null 2>&1; then
    MEM_B=$(sysctl -n hw.memsize 2>/dev/null)
    [ -n "$MEM_B" ] && MEM_MB=$((MEM_B / 1048576))
fi

DISK_GB=0
DISK_KB=$(df -k / 2>/dev/null | awk 'NR==2{print $2}')
[ -n "$DISK_KB" ] && DISK_GB=$((DISK_KB / 1048576))

IPS=""
if command -v hostname >/dev/null 2>&1; then
    IPS=$(hostname -I 2>/dev/null | tr ' ' ',' | sed 's/,$//')
fi
if [ -z "$IPS" ] && command -v ip >/dev/null 2>&1; then
    IPS=$(ip -o -4 addr show scope global 2>/dev/null | awk '{print $4}' | cut -d/ -f1 | paste -sd, -)
fi
if [ -z "$IPS" ] && command -v ifconfig >/dev/null 2>&1; then
    IPS=$(ifconfig 2>/dev/null | awk '/inet / && $2 !~ /^127\./{print $2}' | paste -sd, -)
fi

MACS=""
if [ -d /sys/class/net ]; then
    for f in /sys/class/net/*/address; do
        [ -r "$f" ] || continue
        iface=$(basename "$(dirname "$f")")
        [ "$iface" = "lo" ] && continue
        addr=$(cat "$f" 2>/dev/null)
        [ "$addr" = "00:00:00:00:00:00" ] && continue
        [ -n "$addr" ] && MACS="${MACS}${MACS:+,}${addr}"
    done
elif command -v ifconfig >/dev/null 2>&1; then
    MACS=$(ifconfig 2>/dev/null | awk '/ether /{print $2}' | paste -sd, -)
fi

BT_ADAPTERS=""
if command -v bluetoothctl >/dev/null 2>&1; then
    BT_ADAPTERS=$(bluetoothctl list 2>/dev/null | awk '/^Controller /{printf "%s (%s);", $3, $2}' | sed 's/;$//')
fi
if [ -z "$BT_ADAPTERS" ] && command -v hciconfig >/dev/null 2>&1; then
    BT_ADAPTERS=$(hciconfig 2>/dev/null | awk '/^hci[0-9]+:/{dev=$1; sub(/:$/,"",dev)} /BD Address:/{printf "%s (%s);", dev, $3}' | sed 's/;$//')
fi

printf "HOSTNAME=%s\n" "$HN"
printf "OS_UNAME=%s\n" "$UNAME_S"
printf "OS_PRETTY=%s\n" "$OS_PRETTY"
printf "OS_VERSION=%s\n" "$OS_VER"
printf "KERNEL=%s\n" "$UNAME_R"
printf "ARCH=%s\n" "$UNAME_M"
printf "CPU_MODEL=%s\n" "$CPU_MODEL"
printf "CPU_CORES=%s\n" "$CPU_CORES"
printf "MEM_MB=%s\n" "$MEM_MB"
printf "DISK_GB=%s\n" "$DISK_GB"
printf "IPS=%s\n" "$IPS"
printf "MACS=%s\n" "$MACS"
printf "BT_ADAPTERS=%s\n" "$BT_ADAPTERS"
"""


def _build_bluetooth_scan_script(scan_seconds: int) -> str:
    """
        Build a POSIX shell script that discovers nearby Bluetooth
        devices via ``bluetoothctl`` (with ``hcitool`` and macOS
        ``system_profiler`` fallbacks).
    """
    secs = max(MIN_BT_SCAN_SECONDS, min(MAX_BT_SCAN_SECONDS, int(scan_seconds)))
    return r"""
set +e
SCAN_SECS=""" + str(secs) + r"""
if command -v bluetoothctl >/dev/null 2>&1; then
    echo "===BT_TOOL:bluetoothctl==="
    echo "===BT_CONTROLLERS==="
    bluetoothctl list 2>&1
    echo "===BT_SCAN==="
    if command -v timeout >/dev/null 2>&1; then
        timeout "${SCAN_SECS}s" bluetoothctl --timeout "${SCAN_SECS}" scan on 2>&1 || true
    else
        bluetoothctl --timeout "${SCAN_SECS}" scan on 2>&1 || true
    fi
    echo "===BT_DEVICES==="
    DEVS=$(bluetoothctl devices 2>/dev/null)
    printf "%s\n" "$DEVS"
    echo "===BT_INFO==="
    printf "%s\n" "$DEVS" | awk '/^Device /{print $2}' | head -n 50 | while read -r mac; do
        [ -z "$mac" ] && continue
        echo "---INFO_START:$mac---"
        bluetoothctl info "$mac" 2>/dev/null
        echo "---INFO_END:$mac---"
    done
elif command -v hcitool >/dev/null 2>&1; then
    echo "===BT_TOOL:hcitool==="
    echo "===BT_CONTROLLERS==="
    hciconfig 2>&1
    echo "===BT_HCITOOL==="
    hcitool scan 2>&1
elif command -v system_profiler >/dev/null 2>&1; then
    echo "===BT_TOOL:macos==="
    system_profiler SPBluetoothDataType -json 2>/dev/null
else
    echo "===BT_TOOL:none==="
fi
"""


def normalize_os_family(raw_uname: str, raw_pretty: str = "") -> str:
    """
        Map raw ``uname -s`` / OS strings to ``OsKindAttribute``'s
        enum (``linux``, ``macos``, ``windows``, ``other``).
    """
    combined = (str(raw_uname or "") + " " + str(raw_pretty or "")).strip().lower()
    if "linux" in combined or "ubuntu" in combined or "debian" in combined or "rhel" in combined or "alpine" in combined:
        return "linux"
    if "darwin" in combined or "macos" in combined or "mac os" in combined:
        return "macos"
    if "win" in combined or "mingw" in combined or "cygwin" in combined:
        return "windows"
    return "other"


def normalize_cpu_arch(raw_arch: str) -> str:
    """
        Map raw ``uname -m`` strings to ``CpuArchAttribute``'s enum
        (``x86_64``, ``arm64``, ``riscv64``, ``other``).
    """
    norm = str(raw_arch or "").strip().lower()
    if norm in ("x86_64", "amd64", "x64"):
        return "x86_64"
    if norm in ("arm64", "aarch64"):
        return "arm64"
    if norm in ("riscv64",):
        return "riscv64"
    return "other"


def suggest_pod_name(hostname: str, fallback: str = "client-host") -> str:
    """
        Derive a clean pod-name slug from a host's short hostname.
    """
    short = str(hostname or "").strip().split(".", 1)[0].lower()
    slug = re.sub(r"[^a-z0-9._-]+", "-", short).strip("-.")
    if len(slug) == 0:
        slug = fallback
    return slug[:64]


def _safe_int(raw: Any, default: int = 0) -> int:
    try:
        return max(0, int(str(raw).strip()))
    except (TypeError, ValueError):
        return default


def parse_host_probe_output(stdout: str) -> Dict[str, Any]:
    """
        Parse the ``KEY=VALUE`` stdout of :data:`_HOST_PROBE_SCRIPT`
        into a structured host-info dictionary.
    """
    kv: Dict[str, str] = {}
    for line in (stdout or "").splitlines():
        if "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        if len(key) > 0:
            kv[key] = val.strip()

    hostname = kv.get("HOSTNAME", "").strip()
    os_uname = kv.get("OS_UNAME", "").strip()
    os_pretty = kv.get("OS_PRETTY", "").strip()
    os_ver_raw = kv.get("OS_VERSION", "").strip()
    kernel = kv.get("KERNEL", "").strip()
    arch_raw = kv.get("ARCH", "").strip()

    os_family = normalize_os_family(os_uname, os_pretty)
    os_version = (os_pretty or os_ver_raw or kernel or "unknown")[:128]
    cpu_arch = normalize_cpu_arch(arch_raw)
    cpu_cores = _safe_int(kv.get("CPU_CORES", "0"), 0)
    memory_mb = _safe_int(kv.get("MEM_MB", "0"), 0)
    disk_gb = _safe_int(kv.get("DISK_GB", "0"), 0)

    ips = [
        item.strip()
        for item in kv.get("IPS", "").split(",")
        if len(item.strip()) > 0
    ]
    macs = [
        item.strip().lower()
        for item in kv.get("MACS", "").split(",")
        if len(item.strip()) > 0
    ]
    bt_adapters = [
        item.strip()
        for item in kv.get("BT_ADAPTERS", "").split(";")
        if len(item.strip()) > 0
    ]

    suggested_concurrency = max(1, min(64, cpu_cores if cpu_cores > 0 else 4))

    rtnval: Dict[str, Any] = {
        "hostname": hostname,
        "suggested_pod_name": suggest_pod_name(hostname),
        "os": {
            "family": os_family,
            "version": os_version,
        },
        "os_pretty": os_pretty or os_version,
        "kernel": kernel,
        "cpu_arch": cpu_arch,
        "cpu_model": kv.get("CPU_MODEL", "").strip(),
        "cpu_cores": cpu_cores,
        "memory_mb": memory_mb,
        "disk_gb": disk_gb,
        "ip_addresses": ips,
        "mac_addresses": macs,
        "bluetooth_adapters": bt_adapters,
        "concurrency": {
            "max_runs": suggested_concurrency,
            "current_runs": 0,
        },
    }
    return rtnval


def _validate_ssh_params(
        *,
        host: str,
        port: int,
        username: str,
        key_path: Optional[str]
    ) -> Tuple[str, int, str, Optional[str]]:
    clean_host = str(host or "").strip()
    if len(clean_host) == 0 or _HOST_PATTERN.match(clean_host) is None:
        raise SshProbeError(
            "Invalid SSH host {!r}. Provide a valid hostname or IP address.".format(host)
        )

    try:
        clean_port = int(port)
    except (TypeError, ValueError):
        raise SshProbeError("SSH port must be an integer between 1 and 65535.")
    if clean_port < 1 or clean_port > 65535:
        raise SshProbeError("SSH port must be between 1 and 65535.")

    clean_user = str(username or "").strip()
    if len(clean_user) == 0 or _USER_PATTERN.match(clean_user) is None:
        raise SshProbeError(
            "Invalid SSH username {!r}. Provide a valid username.".format(username)
        )

    clean_key: Optional[str] = None
    if key_path is not None and len(str(key_path).strip()) > 0:
        candidate = os.path.expanduser(str(key_path).strip())
        if "\x00" in candidate:
            raise SshProbeError("Invalid SSH key path.")
        if os.path.isfile(candidate) is False:
            raise SshProbeError("SSH key file not found: {}".format(candidate))
        clean_key = candidate

    return clean_host, clean_port, clean_user, clean_key


def _run_ssh_with_password(
        *,
        cmd: List[str],
        script: str,
        password: str,
        timeout_seconds: int
    ) -> Tuple[int, str, str]:
    """
        Run an SSH command feeding a password over a pseudo-terminal so
        the password never appears in process arguments or logs.
    """
    master_fd, slave_fd = pty.openpty()
    # Embed the script base64-encoded so stdin stays cleanly on the PTY
    import base64
    b64 = base64.b64encode(script.encode("utf-8")).decode("ascii")
    remote_cmd = "echo {} | base64 -d | sh -s".format(b64)
    full_cmd = list(cmd) + [remote_cmd]

    proc = subprocess.Popen(
        full_cmd,
        stdin=slave_fd,
        stdout=slave_fd,
        stderr=slave_fd,
        close_fds=True,
    )
    os.close(slave_fd)

    chunks: List[bytes] = []
    sent_password = False
    deadline = time.monotonic() + float(timeout_seconds)
    try:
        while True:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                proc.kill()
                raise SshProbeError(
                    "SSH connection timed out after {} seconds.".format(timeout_seconds)
                )
            ready, _, _ = select.select([master_fd], [], [], min(0.25, remaining))
            if ready:
                try:
                    data = os.read(master_fd, 4096)
                except OSError:
                    break
                if not data:
                    break
                chunks.append(data)
                tail = b"".join(chunks[-4:]).decode("utf-8", errors="replace").lower()
                if sent_password is False and ("password:" in tail or "passphrase" in tail):
                    os.write(master_fd, (password + "\n").encode("utf-8"))
                    sent_password = True
                elif "are you sure you want to continue connecting" in tail:
                    os.write(master_fd, b"yes\n")
            elif proc.poll() is not None:
                break
        rc = proc.wait(timeout=3)
    finally:
        try:
            os.close(master_fd)
        except OSError:
            pass

    raw_out = b"".join(chunks).decode("utf-8", errors="replace").replace("\r\n", "\n")
    # Strip password prompt lines from captured output
    cleaned_lines = [
        ln for ln in raw_out.splitlines()
        if "password:" not in ln.lower()
    ]
    cleaned = "\n".join(cleaned_lines)
    return rc, cleaned, ""


def run_remote_or_local_script(
        *,
        script: str,
        mode: str = "ssh",
        host: str = "",
        port: int = DEFAULT_SSH_PORT,
        username: str = "",
        password: Optional[str] = None,
        key_path: Optional[str] = None,
        timeout_seconds: int = DEFAULT_PROBE_TIMEOUT_SECONDS
    ) -> str:
    """
        Execute a POSIX shell script either locally (``mode="local"``)
        or on a target host over SSH (``mode="ssh"``).

        :returns: Captured stdout text.
        :raises: SshProbeError on connection, auth, or timeout errors.
    """
    norm_mode = str(mode or "ssh").strip().lower()
    if norm_mode == "local":
        try:
            proc = subprocess.run(
                ["/bin/sh", "-s"],
                input=script,
                text=True,
                capture_output=True,
                timeout=timeout_seconds,
                check=False,
            )
        except subprocess.TimeoutExpired:
            raise SshProbeError(
                "Local host probe timed out after {} seconds.".format(timeout_seconds)
            ) from None
        except OSError as xcpt:
            raise SshProbeError("Local probe failed: {}".format(xcpt)) from None
        return proc.stdout

    ssh_bin = shutil.which("ssh")
    if ssh_bin is None:
        raise SshProbeError("OpenSSH client ('ssh') is not installed on this server.")

    clean_host, clean_port, clean_user, clean_key = _validate_ssh_params(
        host=host, port=port, username=username, key_path=key_path,
    )

    use_password = password is not None and len(str(password)) > 0
    cmd = [
        ssh_bin,
        "-o", "ConnectTimeout=8",
        "-o", "StrictHostKeyChecking=accept-new",
        "-o", "ServerAliveInterval=5",
        "-o", "NumberOfPasswordPrompts=1",
        "-p", str(clean_port),
    ]
    if use_password is False:
        cmd.extend(["-o", "BatchMode=yes"])
    if clean_key is not None:
        cmd.extend(["-i", clean_key])
    cmd.append("{}@{}".format(clean_user, clean_host))

    if use_password is True:
        rc, out, _err = _run_ssh_with_password(
            cmd=cmd,
            script=script,
            password=str(password),
            timeout_seconds=timeout_seconds,
        )
        if rc != 0:
            lower = out.lower()
            if "permission denied" in lower:
                raise SshProbeError(
                    "SSH authentication failed for {}@{}:{} (permission denied).".format(
                        clean_user, clean_host, clean_port
                    )
                )
            raise SshProbeError(
                "SSH command failed on {}@{}:{} (exit {}): {}".format(
                    clean_user, clean_host, clean_port, rc, out.strip()[-300:]
                )
            )
        return out

    cmd.append("sh -s")
    try:
        proc = subprocess.run(
            cmd,
            input=script,
            text=True,
            capture_output=True,
            timeout=timeout_seconds,
            check=False,
        )
    except subprocess.TimeoutExpired:
        raise SshProbeError(
            "SSH connection to {}@{}:{} timed out after {} seconds.".format(
                clean_user, clean_host, clean_port, timeout_seconds
            )
        ) from None
    except OSError as xcpt:
        raise SshProbeError("Failed to launch ssh: {}".format(xcpt)) from None

    if proc.returncode != 0:
        stderr = (proc.stderr or "").strip()
        if "permission denied" in stderr.lower():
            raise SshProbeError(
                "SSH key/agent authentication failed for {}@{}:{}. "
                "Provide a password, specify a key path, or authorize this server's SSH key on the client.".format(
                    clean_user, clean_host, clean_port
                )
            )
        raise SshProbeError(
            "SSH to {}@{}:{} failed (exit {}): {}".format(
                clean_user, clean_host, clean_port, proc.returncode,
                stderr[-300:] if len(stderr) > 0 else "connection failed",
            )
        )
    return proc.stdout


def probe_host_via_ssh(
        *,
        mode: str = "ssh",
        host: str = "",
        port: int = DEFAULT_SSH_PORT,
        username: str = "",
        password: Optional[str] = None,
        key_path: Optional[str] = None,
        timeout_seconds: int = DEFAULT_PROBE_TIMEOUT_SECONDS
    ) -> Dict[str, Any]:
    """
        Connect to a host (via SSH or locally) and capture its full OS,
        hardware, network, and Bluetooth adapter inventory.
    """
    stdout = run_remote_or_local_script(
        script=_HOST_PROBE_SCRIPT,
        mode=mode,
        host=host,
        port=port,
        username=username,
        password=password,
        key_path=key_path,
        timeout_seconds=timeout_seconds,
    )
    parsed = parse_host_probe_output(stdout)
    norm_mode = str(mode or "ssh").strip().lower()
    parsed["probe_mode"] = "local" if norm_mode == "local" else "ssh"
    parsed["ssh_host"] = host.strip() if norm_mode != "local" else (parsed["hostname"] or "localhost")
    parsed["ssh_port"] = int(port) if norm_mode != "local" else DEFAULT_SSH_PORT
    parsed["ssh_user"] = username.strip() if norm_mode != "local" else ""
    parsed["ssh_key_path"] = key_path.strip() if (key_path and norm_mode != "local") else ""
    return parsed


# ---------------------------------------------------------------------------
# Bluetooth discovery parsing & execution
# ---------------------------------------------------------------------------


def parse_bluetoothctl_info(info_text: str) -> Dict[str, Any]:
    """
        Parse the output of ``bluetoothctl info <MAC>`` into structured
        metadata (name, icon/type, rssi, paired, connected, trusted,
        manufacturer).
    """
    result: Dict[str, Any] = {
        "name": "",
        "alias": "",
        "device_type": "bluetooth",
        "rssi": None,
        "paired": False,
        "trusted": False,
        "connected": False,
        "manufacturer": "",
    }
    for raw_line in (info_text or "").splitlines():
        line = raw_line.strip()
        if ":" not in line:
            continue
        key, val = line.split(":", 1)
        key = key.strip().lower()
        val = val.strip()
        if key == "name" and len(val) > 0:
            result["name"] = val
        elif key == "alias" and len(val) > 0:
            result["alias"] = val
        elif key == "icon" and len(val) > 0:
            result["device_type"] = val
        elif key == "paired":
            result["paired"] = val.lower() == "yes"
        elif key == "trusted":
            result["trusted"] = val.lower() == "yes"
        elif key == "connected":
            result["connected"] = val.lower() == "yes"
        elif key == "rssi":
            # bluetoothctl prints e.g. "0xffffffc6 (-58)" or "-58"
            m = re.search(r"\((-?\d+)\)", val)
            if m:
                result["rssi"] = int(m.group(1))
            else:
                m2 = re.search(r"(-?\d+)", val)
                if m2:
                    result["rssi"] = int(m2.group(1))
        elif key == "manufacturerdata key" and len(result["manufacturer"]) == 0:
            result["manufacturer"] = val
    return result


def parse_bluetooth_scan_output(stdout: str) -> Tuple[List[Dict[str, Any]], List[str], List[str]]:
    """
        Parse the output of :func:`_build_bluetooth_scan_script`.

        :returns: ``(devices, adapters, warnings)``
    """
    text = stdout or ""
    devices_by_mac: Dict[str, Dict[str, Any]] = {}
    adapters: List[str] = []
    warnings: List[str] = []

    if "===BT_TOOL:none===" in text:
        warnings.append(
            "No Bluetooth CLI tool (bluetoothctl, hcitool, or system_profiler) was found on this client."
        )
        return [], adapters, warnings

    if "===BT_TOOL:macos===" in text:
        idx = text.find("===BT_TOOL:macos===") + len("===BT_TOOL:macos===")
        json_blob = text[idx:].strip()
        try:
            data = json.loads(json_blob) if json_blob else {}
            entries = data.get("SPBluetoothDataType", [])
            for entry in entries:
                ctrl = entry.get("controller_properties", {})
                if isinstance(ctrl, dict) and ctrl.get("controller_address"):
                    adapters.append(
                        "{} ({})".format(
                            ctrl.get("controller_chipset", "Apple Bluetooth"),
                            ctrl.get("controller_address"),
                        )
                    )
                for bucket_key, is_conn in (("device_connected", True), ("device_not_connected", False)):
                    for item in entry.get(bucket_key, []) or []:
                        if not isinstance(item, dict):
                            continue
                        for name, props in item.items():
                            if not isinstance(props, dict):
                                continue
                            mac = str(props.get("device_address", "")).strip().upper()
                            if _MAC_PATTERN.match(mac) is None:
                                continue
                            devices_by_mac[mac] = {
                                "mac_address": mac,
                                "name": str(name).strip() or mac,
                                "device_type": str(props.get("device_minorType", "bluetooth")).lower(),
                                "rssi": None,
                                "paired": True,
                                "trusted": True,
                                "connected": is_conn,
                                "manufacturer": str(props.get("device_vendorID", "")),
                            }
        except Exception as xcpt:
            warnings.append("Failed to parse macOS Bluetooth output: {}".format(xcpt))
        return list(devices_by_mac.values()), adapters, warnings

    if "===BT_TOOL:hcitool===" in text:
        in_scan = False
        for raw_line in text.splitlines():
            line = raw_line.strip()
            if line == "===BT_HCITOOL===":
                in_scan = True
                continue
            if not in_scan:
                continue
            if "device is not available" in line.lower() or "no such device" in line.lower():
                warnings.append(line)
                continue
            match = _HCITOOL_LINE.match(raw_line)
            if match:
                mac = match.group(1).upper()
                name = match.group(2).strip()
                devices_by_mac[mac] = {
                    "mac_address": mac,
                    "name": name or mac,
                    "device_type": "bluetooth",
                    "rssi": None,
                    "paired": False,
                    "trusted": False,
                    "connected": False,
                    "manufacturer": "",
                }
        return list(devices_by_mac.values()), adapters, warnings

    # Default: bluetoothctl output
    section = ""
    current_info_mac = ""
    info_buffers: Dict[str, List[str]] = {}

    for raw_line in text.splitlines():
        line = raw_line.strip()
        if line in ("===BT_CONTROLLERS===", "===BT_SCAN===", "===BT_DEVICES===", "===BT_INFO==="):
            section = line
            continue
        if section == "===BT_CONTROLLERS===":
            if line.startswith("Controller "):
                parts = line.split()
                if len(parts) >= 3:
                    adapters.append("{} ({})".format(" ".join(parts[2:]), parts[1]))
            elif "no default controller" in line.lower():
                warnings.append("No Bluetooth controller detected on this client.")
        elif section == "===BT_SCAN===":
            lower = line.lower()
            if "no default controller" in lower and not any("controller" in w.lower() for w in warnings):
                warnings.append("No Bluetooth controller available on this client.")
            elif "permission" in lower or "not authorized" in lower or "access denied" in lower:
                warnings.append(
                    "Bluetooth scan permission denied on client ({}). Ensure the SSH user is in the 'bluetooth' group.".format(line)
                )
            # Also catch newly discovered devices printed during scan
            cleaned = re.sub(r"\x1b\[[0-9;]*[A-Za-z]", "", line)
            cleaned = re.sub(r"^\[(?:NEW|CHG|DEL)\]\s*", "", cleaned).strip()
            m = _BT_DEVICE_LINE.match(cleaned)
            if m:
                mac = m.group(1).upper()
                name = m.group(2).strip()
                if mac not in devices_by_mac:
                    devices_by_mac[mac] = {
                        "mac_address": mac,
                        "name": name or mac,
                        "device_type": "bluetooth",
                        "rssi": None,
                        "paired": False,
                        "trusted": False,
                        "connected": False,
                        "manufacturer": "",
                    }
        elif section == "===BT_DEVICES===":
            m = _BT_DEVICE_LINE.match(line)
            if m:
                mac = m.group(1).upper()
                name = m.group(2).strip()
                devices_by_mac[mac] = {
                    "mac_address": mac,
                    "name": name or mac,
                    "device_type": "bluetooth",
                    "rssi": None,
                    "paired": False,
                    "trusted": False,
                    "connected": False,
                    "manufacturer": "",
                }
        elif section == "===BT_INFO===":
            if line.startswith("---INFO_START:") and line.endswith("---"):
                current_info_mac = line[len("---INFO_START:"):-3].strip().upper()
                info_buffers[current_info_mac] = []
            elif line.startswith("---INFO_END:"):
                current_info_mac = ""
            elif current_info_mac:
                info_buffers.setdefault(current_info_mac, []).append(raw_line)

    for mac, lines in info_buffers.items():
        if mac not in devices_by_mac:
            continue
        info = parse_bluetoothctl_info("\n".join(lines))
        entry = devices_by_mac[mac]
        if info["name"]:
            entry["name"] = info["name"]
        elif info["alias"] and entry["name"] == mac:
            entry["name"] = info["alias"]
        entry["device_type"] = info["device_type"]
        entry["rssi"] = info["rssi"]
        entry["paired"] = info["paired"]
        entry["trusted"] = info["trusted"]
        entry["connected"] = info["connected"]
        entry["manufacturer"] = info["manufacturer"]

    if len(adapters) == 0 and len(devices_by_mac) == 0 and len(warnings) == 0:
        warnings.append(
            "No Bluetooth adapters or nearby devices were detected on this client."
        )

    devices = sorted(
        devices_by_mac.values(),
        key=lambda d: (not d["connected"], not d["paired"], (d["name"] or d["mac_address"]).lower()),
    )
    return devices, adapters, warnings


def scan_bluetooth_via_client(
        *,
        mode: str = "ssh",
        host: str = "",
        port: int = DEFAULT_SSH_PORT,
        username: str = "",
        password: Optional[str] = None,
        key_path: Optional[str] = None,
        scan_seconds: int = DEFAULT_BT_SCAN_SECONDS
    ) -> Dict[str, Any]:
    """
        Run a Bluetooth discovery scan on a client (either via SSH or
        locally) and return discovered devices, adapters, and warnings.
    """
    secs = max(MIN_BT_SCAN_SECONDS, min(MAX_BT_SCAN_SECONDS, int(scan_seconds)))
    script = _build_bluetooth_scan_script(secs)
    stdout = run_remote_or_local_script(
        script=script,
        mode=mode,
        host=host,
        port=port,
        username=username,
        password=password,
        key_path=key_path,
        timeout_seconds=secs + 18,
    )
    devices, adapters, warnings = parse_bluetooth_scan_output(stdout)
    rtnval: Dict[str, Any] = {
        "scan_seconds": secs,
        "adapters": adapters,
        "devices": devices,
        "warnings": warnings,
    }
    return rtnval


__all__ = [
    "DEFAULT_BT_SCAN_SECONDS",
    "DEFAULT_SSH_PORT",
    "MAX_BT_SCAN_SECONDS",
    "MIN_BT_SCAN_SECONDS",
    "SshProbeError",
    "normalize_cpu_arch",
    "normalize_os_family",
    "parse_bluetooth_scan_output",
    "parse_bluetoothctl_info",
    "parse_host_probe_output",
    "probe_host_via_ssh",
    "run_remote_or_local_script",
    "scan_bluetooth_via_client",
    "suggest_pod_name",
]
