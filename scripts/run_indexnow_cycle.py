#!/usr/bin/env python3
"""Run IndexNow submission, failure retry, and health check in sequence (alias for lifecycle runner)."""
import sys
from scripts.run_indexnow_lifecycle import main

if __name__ == "__main__":
    raise SystemExit(main())
