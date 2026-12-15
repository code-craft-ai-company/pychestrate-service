"""
.. module:: xtest.fixtures
    :platform: Darwin, Linux, Unix, Windows
    :synopsis: Fixed no-backend JSON fixtures served under
               ``/xtest/fixtures/{name}``.

.. moduleauthor:: Code Craft AI LLC
"""

__author__ = "Code Craft AI LLC"
__copyright__ = "Copyright 2026, Code Craft AI LLC"
__credits__ = []
__version__ = "1.0.0"


import copy

from typing import Any, Dict, List, Optional


_FIXTURES: Dict[str, Dict[str, Any]] = {
    "runs": {
        "items": [
            {
                "run_id": "11111111-1111-4000-8000-000000000001",
                "job_name": "smoke_health_suite",
                "job_type": "testbase",
                "project_name": "Fixture Lab",
                "pod_name": "fixture-pod-01",
                "state": "completed",
                "triggered_by": "XTest Harness",
                "created_at": "2026-12-14T18:00:00Z",
                "duration": "12s",
            },
            {
                "run_id": "22222222-2222-4000-8000-000000000002",
                "job_name": "nightly_integration",
                "job_type": "testbase",
                "project_name": "Fixture Lab",
                "pod_name": "fixture-pod-01",
                "state": "running",
                "triggered_by": "Scheduler",
                "created_at": "2026-12-14T18:10:00Z",
                "duration": "48s",
            },
            {
                "run_id": "33333333-3333-4000-8000-000000000003",
                "job_name": "release_build_linux",
                "job_type": "build-makefile",
                "project_name": "Core Services",
                "pod_name": "fixture-pod-02",
                "state": "pending",
                "triggered_by": "Release Bot",
                "created_at": "2026-12-14T18:12:00Z",
                "duration": "\u2014",
            },
            {
                "run_id": "44444444-4444-4000-8000-000000000004",
                "job_name": "regression_matrix",
                "job_type": "testbase",
                "project_name": "Fixture Lab",
                "pod_name": "fixture-pod-02",
                "state": "failed",
                "triggered_by": "XTest Harness",
                "created_at": "2026-12-14T17:45:00Z",
                "duration": "1m 24s",
            },
            {
                "run_id": "55555555-5555-4000-8000-000000000005",
                "job_name": "long_soak_test",
                "job_type": "testbase",
                "project_name": "Core Services",
                "pod_name": "fixture-pod-01",
                "state": "cancelled",
                "triggered_by": "Operator",
                "created_at": "2026-12-14T17:15:00Z",
                "duration": "3m 05s",
            },
        ],
        "meta": {
            "page": 1,
            "per_page": 25,
            "total": 5,
        },
    },
    "metrics": {
        "summary": {
            "pass_rate": 92,
            "fail_rate": 8,
            "total_runs": 12,
            "avg_duration_seconds": 38.4,
        },
        "series": [
            {"label": "Run 1", "duration_seconds": 18, "failed": 0},
            {"label": "Run 2", "duration_seconds": 25, "failed": 0},
            {"label": "Run 3", "duration_seconds": 42, "failed": 0},
            {"label": "Run 4", "duration_seconds": 84, "failed": 2},
            {"label": "Run 5", "duration_seconds": 31, "failed": 0},
            {"label": "Run 6", "duration_seconds": 22, "failed": 0},
            {"label": "Run 7", "duration_seconds": 65, "failed": 1},
            {"label": "Run 8", "duration_seconds": 29, "failed": 0},
        ],
    },
    "options": {
        "projects": [
            {"value": "fixture-lab", "label": "Fixture Lab"},
            {"value": "core-services", "label": "Core Services"},
            {"value": "edge-fleet", "label": "Edge Fleet"},
        ],
        "states": [
            {"value": "pending", "label": "Pending"},
            {"value": "running", "label": "Running"},
            {"value": "completed", "label": "Completed"},
            {"value": "failed", "label": "Failed"},
            {"value": "cancelled", "label": "Cancelled"},
        ],
    },
}


def list_fixture_names() -> List[str]:
    """
        Return sorted names of available fixed JSON fixtures.
    """
    rtnval = sorted(_FIXTURES.keys())
    return rtnval


def get_fixture_payload(*, name: str) -> Optional[Dict[str, Any]]:
    """
        Return a deep copy of a fixed fixture payload, or ``None``.
    """
    payload = _FIXTURES.get(name, None)
    if payload is None:
        rtnval: Optional[Dict[str, Any]] = None
        return rtnval
    rtnval = copy.deepcopy(payload)
    return rtnval


__all__ = [
    "list_fixture_names",
    "get_fixture_payload",
]
