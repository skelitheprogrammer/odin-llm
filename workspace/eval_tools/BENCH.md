# Benchmark harness — how to run

Everything lives under `workspace/` (gitignored artifacts under `workspace/bench/`).

## Single cell

```sh
cd workspace/eval_tools
python3 run_eval.py --eval 1 --config E --run 1 --timeout 600
python3 grade_eval.py --eval 1 --config E --run 1
```

- `--eval N` (1–20, defined in `evals/evals.json`)
- `--config A|B|C|D|E` (skill/tool exposure ladder)
- Provider/model defaults to `rustingstrata` + `Qwen4-35B-A3B-GSQ-RCO-IQ2_S`;
  override with `--provider` / `--model`. pi binary via `PI_BIN` env or PATH.

## Full matrix (20 evals × 5 configs)

```sh
cd workspace/eval_tools
for n in $(seq 1 20); do
  for c in A B C D E; do
    python3 run_eval.py --eval "$n" --config "$c" --run 1 --timeout 900 || true
    python3 grade_eval.py --eval "$n" --config "$c" --run 1 > "/dev/null" || true
  done
done
# results per cell: workspace/bench/runs/eval-<n>/<config>/run-1/{grading.json,timing.json,metrics.json,transcript.md}
```

Rough budget: measured cells took 18–67 s each on this CPU-backed router, so the
full matrix is on the order of 30–60 minutes of inference, plus grading.

## Caveats (do not omit when reporting)

1. **Quant naming**: the task brief names the model `Qwen4-*35B-A3B*GGUF`, but the
   router's `/v1/models` actually serves the **IQ2_S** variant
   (`Qwen4-35B-A3B-GSQ-RCO-IQ2_S`). All runs pin that exact id.
2. **Sampling is pinned** by `models.json` copied into each isolated agent dir
   (temperature 1.0, top_p 0.95, top_k, min_p 0). Results still vary run-to-run;
   anything below n≥3 is anecdotal, not statistical.
3. **Config A/E gaps**: evals 19–20 depend on `odin_decl` / docs tools that exist
   only in configs D/E — running them under A–C measures absence, not skill quality.
4. Raw streams (transcript.jsonl) are preserved in gitignored `workspace/bench/runs/`;
   never fabricate numbers — cite the JSON files.