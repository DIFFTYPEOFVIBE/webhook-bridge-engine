from unittest.mock import patch
from scripts import run_indexnow_lifecycle as lifecycle_mod


def test_lifecycle_all_steps_success():
    calls = []

    def mock_run_step(args):
        calls.append(args)
        return 0

    with patch.object(lifecycle_mod, "run_step", side_effect=mock_run_step):
        exit_code = lifecycle_mod.main([])

    assert exit_code == 0
    assert len(calls) == 3
    assert calls[0] == ["scripts/submit_integration_indexnow.py", "--batch-size", "500"]
    assert calls[1] == ["scripts/retry_indexnow_failures.py", "--max-attempts", "5"]
    assert calls[2] == ["scripts/check_indexnow_health.py"]


def test_lifecycle_submit_fails_early():
    calls = []

    def mock_run_step(args):
        calls.append(args)
        return 1

    with patch.object(lifecycle_mod, "run_step", side_effect=mock_run_step):
        exit_code = lifecycle_mod.main([])

    assert exit_code == 1
    assert len(calls) == 1
    assert "submit_integration_indexnow.py" in calls[0][0]


def test_lifecycle_retry_fails_early():
    calls = []

    def mock_run_step(args):
        calls.append(args)
        if "submit" in args[0]:
            return 0
        return 2

    with patch.object(lifecycle_mod, "run_step", side_effect=mock_run_step):
        exit_code = lifecycle_mod.main([])

    assert exit_code == 2
    assert len(calls) == 2
    assert "retry_indexnow_failures.py" in calls[1][0]


def test_lifecycle_health_alert_returns_code():
    calls = []

    def mock_run_step(args):
        calls.append(args)
        if "check_indexnow_health" in args[0]:
            return 1
        return 0

    with patch.object(lifecycle_mod, "run_step", side_effect=mock_run_step):
        exit_code = lifecycle_mod.main([])

    assert exit_code == 1
    assert len(calls) == 3


def test_lifecycle_custom_args():
    calls = []

    def mock_run_step(args):
        calls.append(args)
        return 0

    with patch.object(lifecycle_mod, "run_step", side_effect=mock_run_step):
        exit_code = lifecycle_mod.main(["--batch-size", "250", "--max-attempts", "8"])

    assert exit_code == 0
    assert calls[0] == ["scripts/submit_integration_indexnow.py", "--batch-size", "250"]
    assert calls[1] == ["scripts/retry_indexnow_failures.py", "--max-attempts", "8"]
