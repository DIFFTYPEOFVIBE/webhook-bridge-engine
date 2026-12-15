import importlib
import os
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import pytest


@pytest.fixture
def runner_mod():
    """Import scripts.run_indexnow_cycle cleanly per test."""
    return importlib.import_module("scripts.run_indexnow_cycle")


def test_step_ordering_and_cli_arg_forwarding_on_healthy_run(monkeypatch, runner_mod):
    monkeypatch.delenv("PYTHONPATH", raising=False)
    if os.name == "nt":
        monkeypatch.setattr(runner_mod, "REPO_ROOT", Path("/app/webhook-bridge-engine"))

    calls = []

    def fake_run(cmd, cwd=None, env=None, check=False):
        calls.append({"cmd": list(cmd), "cwd": cwd, "env": env})
        return SimpleNamespace(returncode=0)

    with patch.object(runner_mod.subprocess, "run", side_effect=fake_run):
        exit_code = runner_mod.main(["--batch-size", "250", "--max-attempts", "3", "--dry-run"])

    assert exit_code == 0
    assert len(calls) == 3

    step_scripts = [calls[i]["cmd"][1] for i in range(3)]
    assert step_scripts == [
        str(runner_mod.REPO_ROOT / "scripts/submit_integration_indexnow.py"),
        str(runner_mod.REPO_ROOT / "scripts/retry_indexnow_failures.py"),
        str(runner_mod.REPO_ROOT / "scripts/check_indexnow_health.py"),
    ]

    assert calls[0]["cmd"][2:] == ["--batch-size", "250", "--dry-run"]
    assert calls[1]["cmd"][2:] == ["--max-attempts", "3", "--dry-run"]
    assert calls[2]["cmd"][2:] == []

    for call in calls:
        assert call["cwd"] == runner_mod.REPO_ROOT
        assert str(runner_mod.REPO_ROOT) in call["env"]["PYTHONPATH"].split(":")


def test_propagates_health_check_alert_and_error_exit_codes(monkeypatch, runner_mod):
    for expected_code in (1, 2):
        script_sequence = []

        def fake_run(cmd, cwd=None, env=None, check=False, code=expected_code):
            script_sequence.append(cmd[1].replace("\\", "/").rsplit("/", 1)[-1])
            if cmd[1].replace("\\", "/").endswith("check_indexnow_health.py"):
                return SimpleNamespace(returncode=code)
            return SimpleNamespace(returncode=0)

        with patch.object(runner_mod.subprocess, "run", side_effect=fake_run):
            exit_code = runner_mod.main([])

        assert exit_code == expected_code
        assert script_sequence == [
            "submit_integration_indexnow.py",
            "retry_indexnow_failures.py",
            "check_indexnow_health.py",
        ]


def test_stops_immediately_on_submit_failure_by_default(runner_mod):
    executed = []

    def fake_run(cmd, cwd=None, env=None, check=False):
        executed.append(cmd[1].replace("\\", "/").rsplit("/", 1)[-1])
        return SimpleNamespace(returncode=2)

    with patch.object(runner_mod.subprocess, "run", side_effect=fake_run):
        exit_code = runner_mod.main([])

    assert exit_code == 2
    assert executed == ["submit_integration_indexnow.py"]


def test_stops_immediately_on_retry_failure_by_default(runner_mod):
    executed = []

    def fake_run(cmd, cwd=None, env=None, check=False):
        name = cmd[1].replace("\\", "/").rsplit("/", 1)[-1]
        executed.append(name)
        return SimpleNamespace(returncode=1 if name == "retry_indexnow_failures.py" else 0)

    with patch.object(runner_mod.subprocess, "run", side_effect=fake_run):
        exit_code = runner_mod.main([])

    assert exit_code == 1
    assert executed == [
        "submit_integration_indexnow.py",
        "retry_indexnow_failures.py",
    ]


def test_continue_on_step_error_runs_remaining_steps_and_returns_first_error(runner_mod):
    executed = []

    def fake_run(cmd, cwd=None, env=None, check=False):
        name = cmd[1].replace("\\", "/").rsplit("/", 1)[-1]
        executed.append(name)
        if name == "submit_integration_indexnow.py":
            return SimpleNamespace(returncode=2)
        if name == "retry_indexnow_failures.py":
            return SimpleNamespace(returncode=1)
        return SimpleNamespace(returncode=0)

    with patch.object(runner_mod.subprocess, "run", side_effect=fake_run):
        exit_code = runner_mod.main(["--continue-on-step-error"])

    assert exit_code == 2
    assert executed == [
        "submit_integration_indexnow.py",
        "retry_indexnow_failures.py",
        "check_indexnow_health.py",
    ]
