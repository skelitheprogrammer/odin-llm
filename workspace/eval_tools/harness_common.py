#!/usr/bin/env python3
"""Shared helpers for the odin eval harness (run_eval.py / grade_eval.py)."""
from __future__ import annotations

import json
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
EVALS_SOURCE = REPO_ROOT / "evals" / "evals.json"
BENCH_ROOT = REPO_ROOT / "workspace" / "bench"
AGENTS_ROOT = BENCH_ROOT / "agents"
RUNS_ROOT = BENCH_ROOT / "runs"

DEFAULT_MODEL = "Qwen4-35B-A3B-GSQ-RCO-IQ2_S"
DEFAULT_PROVIDER = "rustingstrata"


def eval_dir(eval_id: int) -> Path:
    return RUNS_ROOT / f"eval-{eval_id}"


def run_dir(eval_id: int, config: str, run: int) -> Path:
    return eval_dir(eval_id) / config / f"run-{run}"


def load_eval_meta(eval_id: int) -> dict:
    """Materialize eval_metadata.json from evals/evals.json (source of truth)."""
    data = json.loads(EVALS_SOURCE.read_text(encoding="utf-8"))
    for ev in data["evals"]:
        if ev["id"] == eval_id:
            meta = {
                "eval_id": ev["id"],
                "area": ev.get("area", ""),
                "prompt": ev["prompt"],
                "expected_output": ev.get("expected_output", ""),
                "assertions": ev["assertions"],
            }
            d = eval_dir(eval_id)
            d.mkdir(parents=True, exist_ok=True)
            (d / "eval_metadata.json").write_text(
                json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8"
            )
            return meta
    raise SystemExit(f"unknown eval id {eval_id}")


def agent_dir(config: str) -> Path:
    return AGENTS_ROOT / config


def agent_models_json(config: str) -> Path:
    """Copy the user's models.json into the isolated agent dir so provider
    registration + pinned samplingParams for Qwen4 apply identically per config."""
    import os

    user_agent = Path(os.environ.get("PI_CODING_AGENT_DIR", str(Path.home() / ".pi" / "agent")))
    src = user_agent / "models.json"
    dst = agent_dir(config) / "models.json"
    agent_dir(config).mkdir(parents=True, exist_ok=True)
    if src.exists():
        dst.write_text(src.read_text(encoding="utf-8"), encoding="utf-8")
    return dst


def resolve_pi() -> str:
    import os
    import shutil

    if os.environ.get("PI_BIN"):
        return os.environ["PI_BIN"]
    found = shutil.which("pi")
    if found:
        return found
    fallback = Path.home() / ".pi" / "agent" / "bin" / "pi"
    if fallback.exists():
        return str(fallback)
    raise SystemExit("pi binary not found (set PI_BIN or put pi on PATH)")