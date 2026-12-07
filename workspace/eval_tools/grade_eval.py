#!/usr/bin/env python3
"""Grade one eval run programmatically where possible; writes grading.json.

Usage: grade_eval.py --eval-dir <dir> --run-dir <dir>
Assertions that need judgment are marked "manual: true" for inline grading.
"""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29]


def odin(cmd: str, path: Path, timeout: int = 180):
    try:
        r = subprocess.run(
            ["odin"] + cmd.split() + [str(path)],
            capture_output=True, text=True, timeout=timeout,
        )
        return r.returncode, (r.stdout or "") + (r.stderr or "")
    except subprocess.TimeoutExpired:
        return 124, "TIMEOUT"


def is_subsequence(sub, seq):
    it = iter(seq)
    return all(x in it for x in sub)


def load_srcs(outputs: Path):
    srcs = sorted(outputs.glob("*.odin"))
    text = "\n".join(p.read_text(errors="replace") for p in srcs)
    return srcs, text


def grade_eval(eval_id: int, run_dir: Path):
    outputs = run_dir / "outputs"
    meta = json.loads((run_dir.parent.parent / "eval_metadata.json").read_text())
    assertions = meta["assertions"]
    srcs, text = load_srcs(outputs)
    results = []

    def add(text_a, passed, evidence, manual=False):
        results.append({"text": text_a, "passed": bool(passed),
                        "evidence": evidence, "manual": manual})

    if not srcs:
        for a in assertions:
            add(a, False, "No .odin files produced in outputs/", manual=True)
    elif eval_id == 1:
        rc, out = odin("run", outputs)
        ints = [int(x) for x in re.findall(r"\d+", out)]
        primes_ok = is_subsequence(PRIMES, ints)
        add(assertions[0], primes_ok,
            f"odin run stdout numbers: {ints[:30]}; expected primes {PRIMES} in order", manual=not primes_ok)
        add(assertions[1], rc == 0, f"odin run exit={rc}" + ("" if rc == 0 else f"; output: {out[:300]}"))
        fmt_line = next((l for l in text.splitlines() if "core:fmt" in l), "")
        add(assertions[2], bool(fmt_line), f"import line: {fmt_line.strip()!r}")
    elif eval_id == 2:
        rc, out = odin("test", outputs)
        add(assertions[0], "@(test)" in text,
            "found @(test) annotation" if "@(test)" in text else "no @(test) annotation found")
        # test proc signature: annotation line, then proc decl with param list
        sig_ok = False
        sig_ev = "no @(test)-annotated proc with a single ^testing.T param found"
        m = re.search(r"@\(test\)[^\n]*\n?[^\n]*::\s*proc[^\n]*\(([^\n]*)\)", text)
        if m:
            params = [p for p in m.group(1).split(",") if p.strip()]
            if len(params) == 1 and "^testing.T" in params[0]:
                sig_ok = True
                sig_ev = f"test proc param list: ({m.group(1).strip()})"
        add(assertions[1], sig_ok, sig_ev)
        # helper proc called by the test
        proc_names = re.findall(r"(\w+)\s*::\s*proc", text)
        test_m = re.search(r"@\(test\)[^\n]*\n?[^\n]*::\s*proc.*?\{(.*?)\}", text, re.S)
        helper_ok = False
        helper_ev = "could not identify a helper proc called by the test"
        if test_m and proc_names:
            body = test_m.group(1)
            helpers = [n for n in set(proc_names) if n not in ("main",) and n in body]
            if helpers:
                helper_ok = True
                helper_ev = f"test body calls: {helpers}"
        add(assertions[2], helper_ok, helper_ev, manual=not helper_ok)
        add(assertions[3], rc == 0, f"odin test exit={rc}" + ("" if rc == 0 else f"; output: {out[:300]}"))
    elif eval_id == 3:
        sn = "#shared_nil" in text
        add(assertions[0], sn, "found #shared_nil tag" if sn else "no #shared_nil tag found")
        rc_check, out_check = odin("check", outputs)
        add(assertions[1], rc_check == 0, f"odin check exit={rc_check}" + ("" if rc_check == 0 else f"; output: {out_check[:300]}"))
        rc_run, out_run = odin("run", outputs)
        add(assertions[2], rc_run == 0,
            f"odin run exit={rc_run} (self-verifying program; exit 0 confirms None-assign==nil and non-zero!=nil)"
            + ("" if rc_run == 0 else f"; output: {out_run[:300]}"))
    elif eval_id == 4:
        rc, out = odin("check", outputs)
        add(assertions[0], rc == 0, f"odin check exit={rc}" + ("" if rc == 0 else f"; output: {out[:300]}"))
        fi = "foreign import" in text
        sdl = "SDL3" in text or "SDL" in text
        add(assertions[1], fi and sdl,
            f"foreign import present={fi}; SDL reference present={sdl}")
        cc = re.search(r'default_calling_convention\s*=\s*"c"', text)
        lp = re.search(r'link_prefix\s*=\s*"SDL_"', text)
        add(assertions[2], bool(cc) and bool(lp),
            f"default_calling_convention={bool(cc)}, link_prefix=SDL_={bool(lp)}")
    else:
        raise SystemExit(f"unknown eval id {eval_id}")

    grading = {
        "expectations": results,
        "summary": {
            "passed": sum(1 for r in results if r["passed"]),
            "failed": sum(1 for r in results if not r["passed"]),
            "total": len(results),
            "pass_rate": round(sum(1 for r in results if r["passed"]) / max(len(results), 1), 3),
        },
    }
    timing_file = run_dir / "timing.json"
    if timing_file.exists():
        grading["timing"] = json.loads(timing_file.read_text())
    metrics_file = run_dir / "metrics.json"
    if metrics_file.exists():
        grading["execution_metrics"] = json.loads(metrics_file.read_text())
    # strip internal manual flag for the final file, but keep list for stdout
    out_file = {k: v for k, v in grading.items()}
    out_file["expectations"] = [
        {k: v for k, v in r.items() if k != "manual"} for r in results
    ]
    (run_dir / "grading.json").write_text(json.dumps(out_file, indent=2), encoding="utf-8")
    print(json.dumps(grading, indent=2))
    return 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--eval-dir", required=True, type=Path)
    ap.add_argument("--run-dir", required=True, type=Path)
    args = ap.parse_args()
    meta = json.loads((args.eval_dir / "eval_metadata.json").read_text())
    return grade_eval(meta["eval_id"], args.run_dir)


if __name__ == "__main__":
    sys.exit(main())