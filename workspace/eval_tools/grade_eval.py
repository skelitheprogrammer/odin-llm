#!/usr/bin/env python3
"""Generic grader for odin eval runs.

Reads eval_metadata.json (materialized from evals/evals.json by harness_common)
and evaluates each assertion's machine check against the run's outputs/.

Usage: grade_eval.py --eval N [--config A-E] [--run K]
Legacy: grade_eval.py --eval-dir <dir> --run-dir <dir>

Check types:
  compile                -> odin check <outputs>, exit 0 (stderr cached for stderr_contains)
  run                    -> odin run <outputs>, exit 0; optional stdout_contains /
                           stdout_numbers_in_order / stdout_min_numbers
  test                   -> odin test <outputs>, exit 0 (same stdout options)
  source_contains        -> literal substring in concatenated *.odin sources
  source_regex           -> regex match in sources
  not_source_contains    -> literal substring must NOT appear in sources
  stderr_contains        -> substring in odin check stderr
  transcript_contains    -> substring in run's transcript.md
  exists_output          -> outputs dir non-empty
  manual                 -> human judgment required (flagged manual: true)
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

import harness_common as hc

ODIN_TIMEOUT = 180


class OdinRunner:
    """Cached odin invocations per run dir."""

    def __init__(self, outputs: Path):
        self.outputs = outputs
        self.cache: dict[str, tuple[int, str, str]] = {}

    def run(self, subcmd: str) -> tuple[int, str, str]:
        key = subcmd
        if key not in self.cache:
            try:
                r = subprocess.run(
                    ["odin", subcmd, str(self.outputs)],
                    capture_output=True, text=True, timeout=ODIN_TIMEOUT,
                )
                self.cache[key] = (r.returncode, r.stdout or "", r.stderr or "")
            except subprocess.TimeoutExpired:
                self.cache[key] = (124, "", "TIMEOUT")
        return self.cache[key]


def is_subsequence(sub, seq) -> bool:
    it = iter(seq)
    return all(x in it for x in sub)


def load_srcs(outputs: Path):
    srcs = sorted(outputs.glob("*.odin"))
    text = "\n".join(p.read_text(errors="replace") for p in srcs)
    return srcs, text


def evaluate(meta: dict, run: Path) -> dict:
    outputs = run / "outputs"
    srcs, text = load_srcs(outputs)
    odin = OdinRunner(outputs)
    results = []

    def add(assertion: dict, passed, evidence, manual=False):
        results.append({
            "text": assertion["text"],
            "passed": bool(passed),
            "evidence": evidence,
            "manual": manual,
        })

    for assertion in meta["assertions"]:
        check = assertion.get("check", {})
        ctype = check.get("type", "manual")

        if ctype == "manual":
            add(assertion, False, "manual judgment required", manual=True)
        elif not srcs and ctype in ("compile", "run", "test", "source_contains",
                                    "source_regex", "not_source_contains", "stderr_contains"):
            add(assertion, False, "No .odin files produced in outputs/")
        elif ctype == "compile":
            rc, _out, err = odin.run("check")
            add(assertion, rc == 0, f"odin check exit={rc}" + ("" if rc == 0 else f"; output: {err[:300]}"))
        elif ctype in ("run", "test"):
            rc, out, err = odin.run(ctype)
            ok = rc == 0
            ev = f"odin {ctype} exit={rc}"
            if not ok:
                ev += f"; output: {(out + err)[:300]}"
            needles = check.get("stdout_contains")
            if needles:
                missing = [n for n in needles if n not in out]
                ok = ok and not missing
                ev += f"; stdout_contains missing={missing}" if missing else "; stdout_contains ok"
            ordered = check.get("stdout_numbers_in_order")
            if ordered:
                ints = [int(x) for x in re.findall(r"\d+", out)]
                seq_ok = is_subsequence(ordered, ints)
                ok = ok and seq_ok
                ev += f"; numbers={ints[:30]}; expected in order={ordered}"
            min_numbers = check.get("stdout_min_numbers")
            if min_numbers:
                count = len(re.findall(r"\d+", out))
                ok = ok and count >= min_numbers
                ev += f"; numeric tokens={count}, expected>={min_numbers}"
            add(assertion, ok, ev)
        elif ctype == "source_contains":
            found = check["pattern"] in text
            add(assertion, found, f"pattern {check['pattern']!r} {'found' if found else 'not found'} in sources")
        elif ctype == "source_regex":
            m = re.search(check["pattern"], text)
            add(assertion, bool(m), f"regex {check['pattern']!r} {'matched' if m else 'no match'}")
        elif ctype == "not_source_contains":
            found = check["pattern"] in text
            add(assertion, not found, f"pattern {check['pattern']!r} {'absent' if not found else 'PRESENT (violation)'}")
        elif ctype == "stderr_contains":
            _rc, _out, err = odin.run("check")
            found = check["pattern"] in err
            add(assertion, found, f"odin check stderr contains {check['pattern']!r}: {found}")
        elif ctype == "transcript_contains":
            tp = run / "transcript.md"
            found = tp.exists() and check["pattern"] in tp.read_text(errors="replace")
            add(assertion, found, f"transcript.md contains {check['pattern']!r}: {found}")
        elif ctype == "exists_output":
            exists = outputs.exists() and any(outputs.iterdir())
            add(assertion, exists, f"outputs dir non-empty: {exists}")
        else:
            add(assertion, False, f"unknown check type {ctype!r}")

    grading = {
        "eval_id": meta.get("eval_id"),
        "area": meta.get("area", ""),
        "expectations": results,
        "summary": {
            "passed": sum(1 for r in results if r["passed"]),
            "failed": sum(1 for r in results if not r["passed"]),
            "total": len(results),
            "manual": sum(1 for r in results if r["manual"]),
            "pass_rate": round(sum(1 for r in results if r["passed"]) / max(len(results), 1), 3),
        },
    }
    for fname, key in (("timing.json", "timing"), ("metrics.json", "execution_metrics")):
        f = run / fname
        if f.exists():
            grading[key] = json.loads(f.read_text())

    out_file = dict(grading)
    out_file["expectations"] = [{k: v for k, v in r.items() if k != "manual"} for r in results]
    (run / "grading.json").write_text(json.dumps(out_file, indent=2), encoding="utf-8")
    print(json.dumps(grading, indent=2))
    return 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--eval", type=int)
    ap.add_argument("--config", default="E")
    ap.add_argument("--run", type=int, default=1)
    ap.add_argument("--eval-dir", type=Path)
    ap.add_argument("--run-dir", type=Path)
    args = ap.parse_args()

    if args.eval_dir and args.run_dir:
        meta = json.loads((args.eval_dir / "eval_metadata.json").read_text())
        run = args.run_dir
    elif args.eval is not None:
        meta = hc.load_eval_meta(args.eval)
        run = hc.run_dir(args.eval, args.config, args.run)
        if not run.exists():
            raise SystemExit(f"run dir not found: {run}")
    else:
        raise SystemExit("provide --eval or both --eval-dir and --run-dir")
    return evaluate(meta, run)


if __name__ == "__main__":
    sys.exit(main())