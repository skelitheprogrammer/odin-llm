#!/usr/bin/env python3
"""Run one headless pi eval session; capture transcript.md, timing.json, metrics.json.

Benchmark configs (skill/tool exposure ladder):
  A  bare compiler        : odin tool only, no skills
  B  original skills      : odin tool + pre-change skill snapshot (git main), native discovery
  C  improved skills      : odin tool + current skills/, native discovery
  D  improved + loader    : odin tool + skilled-labour loader (compact prompt, load_skill)
  E  full system          : odin + odin_decl + odin_docs + loader, improved skills

Usage: run_eval.py --eval N [--config A-E] [--run K] [--timeout S]
       [--pi PATH] [--provider NAME] [--model ID]

Isolation: PI_CODING_AGENT_DIR=workspace/bench/agents/<config> (models.json copied from the
user agent dir so provider registration and Qwen4 samplingParams are pinned identically);
cwd = run dir so project context files and repo skills/ never leak into the session.
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import harness_common as hc

CONFIG_EXTENSIONS = {
    "A": ["odin.ts"],
    "B": ["odin.ts"],
    "C": ["odin.ts"],
    "D": ["odin.ts", "../vendor/skilled-labour/index.ts"],
    "E": ["odin.ts", "odin-decl.ts", "odin-docs.ts", "../vendor/skilled-labour/index.ts"],
}
# Configs whose agent dir carries skills (native discovery or loader source).
CONFIG_SKILLS = {"B": "main", "C": "repo", "D": "repo", "E": "repo"}


def snapshot_skills(config: str) -> None:
    """Populate agents/<config>/skills from the git snapshot ('main') or repo working tree."""
    ad = hc.agent_dir(config)
    skills_dir = ad / "skills"
    if skills_dir.exists():
        shutil.rmtree(skills_dir)
    skills_dir.mkdir(parents=True)
    source = CONFIG_SKILLS[config]
    if source == "main":
        # Extract skills/ from the main branch (original pre-change snapshot).
        tar = subprocess.run(
            ["git", "-C", str(hc.REPO_ROOT), "archive", "main", "--", "skills"],
            capture_output=True,
        )
        if tar.returncode != 0:
            raise SystemExit(f"git archive main failed: {tar.stderr.decode()[:200]}")
        proc = subprocess.run(["tar", "-x", "-C", str(ad)], input=tar.stdout)
        if proc.returncode != 0:
            raise SystemExit("tar extract failed")
    else:
        repo_skills = hc.REPO_ROOT / "skills"
        for child in repo_skills.iterdir():
            dst = skills_dir / child.name
            if child.is_dir():
                shutil.copytree(child, dst)
            else:
                shutil.copy2(child, dst)


def build_prompt(meta: dict, outputs_dir: Path, config: str) -> str:
    skills_note = ""
    if config in CONFIG_SKILLS:
        skills_note = (
            "Odin language skills are available in this environment; consult the relevant "
            "ones before writing code.\n"
        )
    return (
        "You are solving an Odin programming task.\n"
        + skills_note
        + f"\nTask: {meta['prompt']}\n\n"
        f"Save every file you create into: {outputs_dir}\n"
        f"The main source file must be {outputs_dir / 'main.odin'} (other files only if needed).\n\n"
        "Verification rules (the odin CLI takes a DIRECTORY argument, not a file):\n"
        f"- Programs: verify with `odin run {outputs_dir}`\n"
        f"- Test packages: verify with `odin test {outputs_dir}`\n"
        f"- Non-runnable/library files: verify with `odin check {outputs_dir}`\n"
        "If verification fails, fix the code and re-verify until it passes.\n\n"
        "Finish by replying with a short summary: files created and the exact verification "
        "commands with their results."
    )


def parse_jsonl(path: Path):
    usage_total = 0
    messages = []
    aborted = None
    for line in path.read_text(errors="replace").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            ev = json.loads(line)
        except json.JSONDecodeError:
            continue
        t = ev.get("type")
        if t == "message_update":
            u = ev.get("usage") or {}
            tt = u.get("totalTokens") or 0
            if tt:
                usage_total = max(usage_total, tt)
        elif t == "agent_end":
            messages = ev.get("messages") or []
        elif t == "agent_settled":
            aborted = ev.get("aborted")
    return usage_total, messages, aborted


def block_text(block) -> str:
    if isinstance(block, str):
        return block
    if not isinstance(block, dict):
        return str(block)
    for key in ("text", "content"):
        v = block.get(key)
        if isinstance(v, str):
            return v
        if isinstance(v, list):
            return " ".join(
                c.get("text", "") if isinstance(c, dict) else str(c) for c in v
            )
    return ""


def write_transcript(messages, prompt: str, out: Path) -> int:
    lines = ["# Transcript\n", f"## Prompt\n\n{prompt}\n"]
    tool_calls = 0
    for m in messages:
        role = m.get("role", "?") if isinstance(m, dict) else "?"
        lines.append(f"\n## {role}\n")
        content = (m.get("content") if isinstance(m, dict) else None) or []
        if isinstance(content, str):
            content = [{"type": "text", "text": content}]
        for block in content:
            if not isinstance(block, dict):
                txt = block_text(block).strip()
                if txt:
                    lines.append(txt + "\n")
                continue
            btype = block.get("type", "")
            if btype == "thinking":
                continue  # skip reasoning for brevity
            if "name" in block and ("arguments" in block or "input" in block):
                tool_calls += 1
                args = block.get("arguments") or block.get("input") or {}
                s = json.dumps(args, ensure_ascii=False)[:400]
                lines.append(f"**Tool call: {block.get('name')}** — {s}\n")
                continue
            if btype == "toolResult" or "toolCallId" in block:
                s = block_text(block)[:800]
                lines.append(f"**Tool result**: {s}\n")
                continue
            txt = block_text(block).strip()
            if txt:
                lines.append(txt + "\n")
    out.write_text("\n".join(lines), encoding="utf-8")
    return tool_calls


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--eval", type=int, required=True)
    ap.add_argument("--config", required=True, choices=sorted(CONFIG_EXTENSIONS))
    ap.add_argument("--run", type=int, default=1)
    ap.add_argument("--timeout", type=int, default=900)
    ap.add_argument("--pi", default=None)
    ap.add_argument("--provider", default=hc.DEFAULT_PROVIDER)
    ap.add_argument("--model", default=hc.DEFAULT_MODEL)
    args = ap.parse_args()

    meta = hc.load_eval_meta(args.eval)
    pi_bin = args.pi or hc.resolve_pi()

    # Isolated agent dir + pinned models.json (provider registration + sampling).
    ad = hc.agent_dir(args.config)
    hc.agent_models_json(args.config)
    if args.config in CONFIG_SKILLS:
        snapshot_skills(args.config)

    run_dir = hc.run_dir(args.eval, args.config, args.run)
    outputs = run_dir / "outputs"
    outputs.mkdir(parents=True, exist_ok=True)
    session_dir = run_dir / "session"
    session_dir.mkdir(parents=True, exist_ok=True)

    prompt = build_prompt(meta, outputs, args.config)
    (run_dir / "prompt.txt").write_text(prompt, encoding="utf-8")

    extensions_dir = hc.REPO_ROOT / "extensions"
    ext_args: list[str] = []
    for name in CONFIG_EXTENSIONS[args.config]:
        ext_args += ["-e", str((extensions_dir / name).resolve())]

    env = dict(os.environ)
    env["PI_CODING_AGENT_DIR"] = str(ad)

    jsonl_path = run_dir / "transcript.jsonl"
    start = time.time()
    iso_start = datetime.now(timezone.utc).isoformat()
    timed_out = False
    rc = None
    cmd = [
        pi_bin, "-p", prompt,
        "--mode", "json",
        "--session-dir", str(session_dir),
        "--provider", args.provider,
        "--model", args.model,
        "--thinking", "off",
        *ext_args,
    ]
    (run_dir / "command.txt").write_text(" ".join(cmd) + "\n", encoding="utf-8")
    try:
        with open(jsonl_path, "wb") as f:
            proc = subprocess.run(cmd, stdout=f, stderr=f, cwd=str(run_dir), timeout=args.timeout, env=env)
        rc = proc.returncode
    except subprocess.TimeoutExpired:
        timed_out = True
    end = time.time()
    iso_end = datetime.now(timezone.utc).isoformat()
    duration = end - start

    if jsonl_path.exists():
        usage_total, messages, aborted = parse_jsonl(jsonl_path)
    else:
        usage_total, messages, aborted = 0, [], None
    tool_calls = write_transcript(messages, prompt, run_dir / "transcript.md")

    timing = {
        "config": args.config,
        "eval_id": args.eval,
        "run": args.run,
        "provider": args.provider,
        "model": args.model,
        "total_tokens": usage_total,
        "duration_ms": int(duration * 1000),
        "total_duration_seconds": round(duration, 1),
        "executor_start": iso_start,
        "executor_end": iso_end,
        "executor_duration_seconds": round(duration, 1),
        "returncode": rc,
        "timed_out": timed_out,
        "aborted": aborted,
    }
    (run_dir / "timing.json").write_text(json.dumps(timing, indent=2), encoding="utf-8")

    files = sorted(p.name for p in outputs.iterdir())
    output_chars = sum(p.stat().st_size for p in outputs.iterdir() if p.is_file())
    transcript_chars = (run_dir / "transcript.md").stat().st_size
    errors = (run_dir / "transcript.md").read_text(errors="replace").count("Error:")
    metrics = {
        "tool_calls": {"total": tool_calls},
        "total_tool_calls": tool_calls,
        "total_steps": len(messages),
        "files_created": files,
        "errors_encountered": errors,
        "output_chars": output_chars,
        "transcript_chars": transcript_chars,
    }
    (run_dir / "metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")

    print(json.dumps({
        "run_dir": str(run_dir),
        "config": args.config,
        "rc": rc,
        "timed_out": timed_out,
        "tokens": usage_total,
        "duration_s": round(duration, 1),
        "files": files,
        "tool_calls": tool_calls,
    }, indent=2))
    return 0 if rc == 0 and not timed_out else 1


if __name__ == "__main__":
    sys.exit(main())