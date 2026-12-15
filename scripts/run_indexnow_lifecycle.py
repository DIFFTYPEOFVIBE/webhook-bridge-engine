import argparse
import os
import subprocess
import sys
from pathlib import Path


REPO_ROOT = Path(__file__).resolve().parent.parent


def _load_dotenv_if_present(env_path: Path) -> None:
    """Auto-load .env file if it exists so users don't need shell-specific export commands."""
    if not env_path.is_file():
        return
    try:
        from dotenv import load_dotenv
        load_dotenv(dotenv_path=env_path, override=False)
    except ImportError:
        try:
            with open(env_path, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if not line or line.startswith("#") or "=" not in line:
                        continue
                    k, v = line.split("=", 1)
                    k = k.strip()
                    v = v.strip().strip("'\"")
                    if k and k not in os.environ:
                        os.environ[k] = v
        except Exception:
            pass


def _build_env() -> dict[str, str]:
    _load_dotenv_if_present(REPO_ROOT / ".env")
    env = os.environ.copy()
    existing_pp = env.get("PYTHONPATH", "").strip()
    root_str = str(REPO_ROOT)
    env["PYTHONPATH"] = f"{root_str}{os.pathsep}{existing_pp}" if existing_pp else root_str
    return env



def _run_script(script_rel_path: str, extra_args: list[str], env: dict[str, str]) -> int:
    script_path = REPO_ROOT / script_rel_path
    cmd = [sys.executable, str(script_path), *extra_args]
    print(f"[indexnow-cycle] Running: {' '.join(cmd)}", file=sys.stderr, flush=True)
    completed = subprocess.run(cmd, cwd=REPO_ROOT, env=env, check=False)
    return completed.returncode


def run_step(args: list[str]) -> int:
    """Convenience wrapper for backward compatibility."""
    return _run_script(args[0], args[1:], _build_env())


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Run IndexNow submission, failure retry, and health check in sequence."
    )
    parser.add_argument(
        "--batch-size",
        type=int,
        default=500,
        help="Batch size passed to scripts/submit_integration_indexnow.py (default: 500).",
    )
    parser.add_argument(
        "--max-attempts",
        type=int,
        default=5,
        help="Max retry attempts passed to scripts/retry_indexnow_failures.py (default: 5).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Forward --dry-run to submit and retry scripts if supported.",
    )
    parser.add_argument(
        "--continue-on-step-error",
        action="store_true",
        help="Run subsequent steps even if submit or retry exits non-zero; return the first non-zero code if all succeed.",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    env = _build_env()

    submit_args = ["--batch-size", str(args.batch_size)]
    retry_args = ["--max-attempts", str(args.max_attempts)]
    if args.dry_run:
        submit_args.append("--dry-run")
        retry_args.append("--dry-run")

    first_error_code: int | None = None

    submit_code = _run_script("scripts/submit_integration_indexnow.py", submit_args, env)
    if submit_code != 0:
        if not args.continue_on_step_error:
            return submit_code
        first_error_code = first_error_code or submit_code

    retry_code = _run_script("scripts/retry_indexnow_failures.py", retry_args, env)
    if retry_code != 0:
        if not args.continue_on_step_error:
            return retry_code
        first_error_code = first_error_code or retry_code

    health_code = _run_script("scripts/check_indexnow_health.py", [], env)
    if health_code != 0:
        return health_code

    return first_error_code if first_error_code is not None else 0


if __name__ == "__main__":
    raise SystemExit(main())
