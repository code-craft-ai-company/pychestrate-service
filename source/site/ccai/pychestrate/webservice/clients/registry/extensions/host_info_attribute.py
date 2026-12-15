"""
.. module:: clients.registry.extensions.host_info_attribute
    :platform: Darwin, Linux, Unix, Windows
    :synopsis: ``host_info`` client attribute — hardware, networking,
               SSH connection details, and Bluetooth adapters captured
               manually or via SSH host detection.

.. moduleauthor:: Code Craft AI LLC
"""

__author__ = "Code Craft AI LLC"
__copyright__ = "Copyright 2026, Code Craft AI LLC"
__credits__ = []
__version__ = "1.0.0"


from ccai.pychestrate.webservice.clients.registry.extensions.client_attribute_extension import (
    ClientAttributeExtension,
)


class HostInfoAttribute(ClientAttributeExtension):
    """
        Stores host metadata captured manually or via SSH probing,
        including SSH coordinates used for subsequent re-probes and
        Bluetooth device discovery via this client.
    """

    resource_extension_name: str = "client_attribute_extension"
    attribute_kind_name: str = "host_info"
    display_label: str = "Host & SSH Info"
    searchable: bool = True
    value_schema: dict = {
        "type": "object",
        "properties": {
            "hostname": {"type": "string", "maxLength": 255},
            "ssh_host": {"type": "string", "maxLength": 255},
            "ssh_port": {"type": "integer", "minimum": 1, "maximum": 65535},
            "ssh_user": {"type": "string", "maxLength": 128},
            "ssh_key_path": {"type": "string", "maxLength": 512},
            "probe_mode": {"enum": ["ssh", "local", "manual"]},
            "os_pretty": {"type": "string", "maxLength": 255},
            "kernel": {"type": "string", "maxLength": 255},
            "cpu_model": {"type": "string", "maxLength": 255},
            "cpu_cores": {"type": "integer", "minimum": 0, "maximum": 4096},
            "memory_mb": {"type": "integer", "minimum": 0, "maximum": 1073741824},
            "disk_gb": {"type": "integer", "minimum": 0, "maximum": 1073741824},
            "notes": {"type": "string", "maxLength": 2048},
        },
        "additionalProperties": True,
    }
