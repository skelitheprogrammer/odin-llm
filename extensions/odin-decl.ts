// odin-decl — declaration lookup via the vendored `odecl` tool (vendor/odecl,
// BSD-2-Clause). Exposes odecl's ls / show / apropos to the model so it can
// ground API questions in the real stdlib declarations instead of memory.
//
// The odecl binary is built from vendor/odecl into <repo>/.build/odecl by
// install.sh; this tool builds it lazily on first use if missing.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

const MAX_OUTPUT = 120_000;
const BUILD_TIMEOUT_SEC = 120;
const COMMAND_TIMEOUT_SEC = 60;

const EXT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = dirname(EXT_DIR);
const ODECL_BIN = join(REPO_ROOT, ".build", "odecl");
const ODECL_SRC = join(REPO_ROOT, "vendor", "odecl");

function appendOutput(current: string, chunk: Buffer): string {
  if (current.length >= MAX_OUTPUT) return current;
  const value = chunk.toString("utf8");
  const remaining = MAX_OUTPUT - current.length;
  if (value.length <= remaining) return current + value;
  return current + value.slice(0, remaining) + "\n...[output truncated]";
}

/** Run a command, collecting capped stdout/stderr, with a timeout and abort signal. */
function run(
  bin: string,
  args: string[],
  cwd: string,
  timeoutSec: number,
  signal?: AbortSignal
): Promise<{ stdout: string; stderr: string; code: number | null; timedOut: boolean }> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { cwd, stdio: ["ignore", "pipe", "pipe"], shell: false, windowsHide: true });
    let stdout = "";
    let stderr = "";
    let spawnError: Error | undefined;
    child.stdout.on("data", (c: Buffer) => { stdout = appendOutput(stdout, c); });
    child.stderr.on("data", (c: Buffer) => { stderr = appendOutput(stderr, c); });
    child.once("error", (e) => { spawnError = e; });

    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try { child.kill("SIGKILL"); } catch { /* gone */ }
    }, timeoutSec * 1000);

    const onAbort = () => { try { child.kill("SIGKILL"); } catch { /* gone */ } };
    signal?.addEventListener("abort", onAbort, { once: true });
    if (signal?.aborted) onAbort();

    child.once("close", (code) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      if (spawnError) {
        reject(spawnError);
        return;
      }
      resolve({ stdout, stderr, code, timedOut });
    });
  });
}

async function ensureBinary(signal?: AbortSignal): Promise<string | null> {
  if (existsSync(ODECL_BIN)) return ODECL_BIN;
  if (!existsSync(ODECL_SRC)) return null;
  // Lazy build so a fresh checkout works without install.sh having run.
  try {
    const res = await run("odin", ["build", ODECL_SRC, `-out:${ODECL_BIN}`], REPO_ROOT, BUILD_TIMEOUT_SEC, signal);
    if (res.code !== 0 || !existsSync(ODECL_BIN)) return null;
    return ODECL_BIN;
  } catch {
    return null; // odin not on PATH or build failed
  }
}

export default function odinDecl(pi: ExtensionAPI) {
  pi.registerTool({
    name: "odin_decl",
    label: "Odin Declarations",
    description:
      "Look up real Odin stdlib/project declarations via the odecl tool (parsed with core:odin/parser, authoritative). " +
      "action 'ls' lists packages (optional prefix filter, e.g. 'core:'); 'show' lists a package's top-level declarations " +
      "(optional identifier for detail on one declaration, e.g. show 'core:fmt' 'println'); 'apropos' searches declaration " +
      "names across packages by substring. Use this to verify API names/signatures instead of guessing.",
    promptSnippet:
      "Look up Odin stdlib declarations: odin_decl({ action: 'show', pkg: 'core:fmt' }) or apropos search.",
    promptGuidelines: [
      "Before writing code against an Odin package you are unsure of, use odin_decl to list its declarations (show <pkg>) or search names (apropos <term>)."
    ],
    parameters: Type.Object({
      action: Type.String({
        description: "One of: 'ls', 'show', 'apropos'."
      }),
      filter: Type.Optional(
        Type.String({
          description: "ls: package-name prefix filter, e.g. 'core:fmt'. apropos: name substring, e.g. 'printf'."
        })
      ),
      pkg: Type.Optional(
        Type.String({ description: "show: package to list, e.g. 'core:fmt' or 'core:math'." })
      ),
      ident: Type.Optional(
        Type.String({ description: "show: optional declaration name for detail (case-insensitive)." })
      ),
      projectOnly: Type.Optional(
        Type.Boolean({ description: "Restrict search to the project, excluding the stdlib (default false)." })
      )
    }),
    async execute(_toolCallId, params, signal, onUpdate, ctx) {
      const action = String(params.action ?? "").trim().toLowerCase();
      if (!["ls", "show", "apropos"].includes(action)) {
        throw new Error(`Invalid action "${params.action}". Use 'ls', 'show', or 'apropos'.`);
      }

      const bin = await ensureBinary(signal);
      if (!bin) {
        throw new Error(
          "The odecl declaration tool is unavailable: vendor/odecl is missing or `odin` is not on PATH. " +
          "Run install.sh (or: git submodule update --init vendor/odecl && odin build vendor/odecl -out:.build/odecl)."
        );
      }

      const args: string[] = [];
      if (params.projectOnly) args.push("-P");
      args.push(action);
      if (action === "ls" && params.filter) args.push(String(params.filter));
      if (action === "show") {
        if (!params.pkg) throw new Error("action 'show' requires `pkg` (e.g. 'core:fmt').");
        args.push(String(params.pkg));
        if (params.ident) args.push(String(params.ident));
      }
      if (action === "apropos") {
        if (!params.filter) throw new Error("action 'apropos' requires `filter` (name substring).");
        args.push(String(params.filter));
      }

      onUpdate?.({ content: [{ type: "text", text: `Running: odecl ${args.join(" ")}` }] });

      const res = await run(bin, args, ctx.cwd, COMMAND_TIMEOUT_SEC, signal);
      if (signal?.aborted) {
        return {
          content: [{ type: "text", text: "odin_decl cancelled." }],
          details: { action, cancelled: true }
        };
      }
      if (res.timedOut) {
        return {
          content: [{ type: "text", text: `odecl timed out after ${COMMAND_TIMEOUT_SEC}s.` }],
          details: { action, timedOut: true }
        };
      }
      if (res.code !== 0) {
        const detail = [res.stdout, res.stderr].filter(Boolean).join("\n").trim();
        throw new Error(
          `odecl ${action} failed (exit ${res.code}).${detail ? `\n${detail.slice(0, 2000)}` : ""}`
        );
      }

      const text = [res.stdout, res.stderr].filter((s) => s.trim().length > 0).join("\n").trim();
      return {
        content: [{ type: "text", text: text || "(no results)" }],
        details: { action, args, exitCode: res.code }
      };
    }
  });
}