from unittest.mock import patch
from scripts import run_indexnow_lifecycle as lifecycle_mod


def test_lifecycle_all_steps_success():
    calls = []

    def mock_run_script(script_path, extra_args, env):
        calls.append((script_path, extra_args))
        return 0

    with patch.object(lifecycle_mod, "_run_script", side_effect=mock_run_script):
        exit_code = lifecycle_mod.main([])

    assert exit_code == 0
    assert len(calls) == 3
    assert calls[0] == ("scripts/submit_integration_indexnow.py", ["--batch-size", "500"])
    assert calls[1] == ("scripts/retry_indexnow_failures.py", ["--max-attempts", "5"])
    assert calls[2] == ("scripts/check_indexnow_health.py", [])


def test_lifecycle_dry_run_flag():
    calls = []

    def mock_run_script(script_path, extra_args, env):
        calls.append((script_path, extra_args))
        return 0

    with patch.object(lifecycle_mod, "_run_script", side_effect=mock_run_script):
        exit_code = lifecycle_mod.main(["--dry-run"])

    assert exit_code == 0
    assert "--dry-run" in calls[0][1]
    assert "--dry-run" in calls[1][1]


def test_lifecycle_continue_on_step_error():
    calls = []

    def mock_run_script(script_path, extra_args, env):
        calls.append((script_path, extra_args))
        if "submit" in script_path:
            return 3
        return 0

    with patch.object(lifecycle_mod, "_run_script", side_effect=mock_run_script):
        exit_code = lifecycle_mod.main(["--continue-on-step-error"])

    assert exit_code == 3
    assert len(calls) == 3


def test_lifecycle_submit_fails_early_without_continue():
    calls = []

    def mock_run_script(script_path, extra_args, env):
        calls.append((script_path, extra_args))
        return 1

    with patch.object(lifecycle_mod, "_run_script", side_effect=mock_run_script):
        exit_code = lifecycle_mod.main([])

    assert exit_code == 1
    assert len(calls) == 1


def test_lifecycle_retry_fails_early():
    calls = []

    def mock_run_script(script_path, extra_args, env):
        calls.append((script_path, extra_args))
        if "submit" in script_path:
            return 0
        return 2

    with patch.object(lifecycle_mod, "_run_script", side_effect=mock_run_script):
        exit_code = lifecycle_mod.main([])

    assert exit_code == 2
    assert len(calls) == 2


def test_lifecycle_health_alert_returns_code():
    calls = []

    def mock_run_script(script_path, extra_args, env):
        calls.append((script_path, extra_args))
        if "check_indexnow_health" in script_path:
            return 1
        return 0

    with patch.object(lifecycle_mod, "_run_script", side_effect=mock_run_script):
        exit_code = lifecycle_mod.main([])

    assert exit_code == 1
    assert len(calls) == 3


def test_lifecycle_custom_args():
    calls = []

    def mock_run_script(script_path, extra_args, env):
        calls.append((script_path, extra_args))
        return 0

    with patch.object(lifecycle_mod, "_run_script", side_effect=mock_run_script):
        exit_code = lifecycle_mod.main(["--batch-size", "250", "--max-attempts", "8"])

    assert exit_code == 0
    assert calls[0][1] == ["--batch-size", "250"]
    assert calls[1][1] == ["--max-attempts", "8"]


def test_build_env():
    env = lifecycle_mod._build_env()
    assert "PYTHONPATH" in env
    assert str(lifecycle_mod.REPO_ROOT) in env["PYTHONPATH"]
def test_run_indexnow_cycle_alias():
    from scripts import run_indexnow_cycle
    assert hasattr(run_indexnow_cycle, "main")


