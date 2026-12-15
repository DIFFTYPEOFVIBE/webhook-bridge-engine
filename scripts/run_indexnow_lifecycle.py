import argparse
import os
import subprocess
import sys


def run_step(args: list[str]) -> int:
    env = os.environ.copy()
    env["PYTHONPATH"] = "."
    completed = subprocess.run([sys.executable, *args], env=env, check=False)
    return completed.returncode


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run the full IndexNow lifecycle pipeline.")
    parser.add_argument(
        "--batch-size",
        type=int,
        default=500,
        help="Batch size for submit_integration_indexnow.py (default: 500)",
    )
    parser.add_argument(
        "--max-attempts",
        type=int,
        default=5,
        help="Max attempts for retry_indexnow_failures.py (default: 5)",
    )
    args = parser.parse_args(argv)

    submit_code = run_step(["scripts/submit_integration_indexnow.py", "--batch-size", str(args.batch_size)])
    if submit_code != 0:
        return submit_code

    retry_code = run_step(["scripts/retry_indexnow_failures.py", "--max-attempts", str(args.max_attempts)])
    if retry_code != 0:
        return retry_code

    return run_step(["scripts/check_indexnow_health.py"])


if __name__ == "__main__":
    raise SystemExit(main())
