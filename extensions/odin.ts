import { spawn } from "node:child_process";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

const MAX_OUTPUT = 120_000;
const DEFAULT_TIMEOUT_SEC = 180;
const MAX_TIMEOUT_SEC = 1800;
const KILL_GRACE_MS = 5_000;

function appendOutput(current: string, chunk: Buffer): string {
  if (current.length >= MAX_OUTPUT) return current;

  const value = chunk.toString("utf8");
  const remaining = MAX_OUTPUT - current.length;

  if (value.length <= remaining) {
    return current + value;
  }

  return current + value.slice(0, remaining) + "\n...[output truncated]";
}

export default function (pi: ExtensionAPI) {
  pi.registerTool({
    name: "odin",
    label: "Odin",
    description:
      "Execute Odin CLI commands in the current project. Supports run, build, check, test, doc and other Odin subcommands. Reports exit code and elapsed time; long-running commands can be given an explicit timeout.",

    promptSnippet:
      "Execute Odin CLI commands: run, build, check, test, doc and other subcommands.",

    promptGuidelines: [
      "Use odin for Odin compiler and toolchain operations instead of constructing shell commands.",
      "Pass the Odin subcommand in command and CLI arguments separately in args.",
      "Match the subcommand to intent: check = type-check/validate without a binary (default for verifying code); run = execute a program (needs a main procedure); build = produce an executable (requires a main entry point); test = run a test package; doc = generate documentation.",
      "check/run/build/test take a DIRECTORY (package) as the first argument; for a single self-contained file pass -file, otherwise they error.",
      "Use check, not build, to verify code. Never call build merely to confirm code compiles, and do not build again after tests or checks already pass.",
      "Inspect Odin command output and report compilation errors to the user.",
      "Long compilations or test suites may exceed the default timeout; pass timeoutSec when a command is expected to run longer."
    ],

    parameters: Type.Object({
      command: Type.String({
        description: "Odin subcommand, for example run, build, check or doc."
      }),
      args: Type.Optional(
        Type.Array(
          Type.String({
            description: "Individual CLI argument or flag."
          })
        )
      ),
      timeoutSec: Type.Optional(
        Type.Number({
          description:
            `Kill the command after this many seconds. Default ${DEFAULT_TIMEOUT_SEC}, maximum ${MAX_TIMEOUT_SEC}.`
        })
      )
    }),

    async execute(toolCallId, params, signal, onUpdate, ctx) {
      const command = params.command.trim();
      const args = params.args ?? [];

      // Only accept a subcommand name, not a shell expression.
      if (!/^[a-z][a-z0-9_-]*$/i.test(command)) {
        throw new Error(`Invalid Odin subcommand: ${command}`);
      }

      const timeoutSec = Math.min(
        Math.max(1, Math.floor(Number(params.timeoutSec ?? DEFAULT_TIMEOUT_SEC)) || DEFAULT_TIMEOUT_SEC),
        MAX_TIMEOUT_SEC
      );

      if (signal?.aborted) {
        return {
          content: [{ type: "text", text: "Odin execution cancelled before start." }],
          details: { command, args, cwd: ctx.cwd, cancelled: true, exitCode: null, durationMs: 0 }
        };
      }

      const fullArgs = [command, ...args];

      onUpdate?.({
        content: [{
          type: "text",
          text: `Running: odin ${fullArgs.join(" ")} (timeout ${timeoutSec}s)`
        }]
      });

      let stdout = "";
      let stderr = "";
      const startedAt = Date.now();

      // shell:false means arguments are passed directly to Odin.
      const child = spawn("odin", fullArgs, {
        cwd: ctx.cwd,
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
        shell: false
      });

      child.stdout.on("data", (chunk: Buffer) => {
        stdout = appendOutput(stdout, chunk);
      });

      child.stderr.on("data", (chunk: Buffer) => {
        stderr = appendOutput(stderr, chunk);
      });

      let spawnError: Error | undefined;
      child.once("error", (error) => {
        spawnError = error;
      });

      // Terminate helper: SIGTERM first, SIGKILL if the process lingers.
      const terminate = (sig: NodeJS.Signals = "SIGTERM") => {
        try {
          child.kill(sig);
        } catch {
          /* already dead */
        }
        if (sig === "SIGTERM") {
          setTimeout(() => {
            try {
              child.kill("SIGKILL");
            } catch {
              /* already dead */
            }
          }, KILL_GRACE_MS).unref?.();
        }
      };

      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        terminate();
      }, timeoutSec * 1000);

      let abortHandler: (() => void) | undefined;
      abortHandler = () => terminate();
      signal?.addEventListener("abort", abortHandler, { once: true });
      if (signal?.aborted) terminate();

      const closeInfo = await new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => {
        child.once("close", (code, sig) => resolve({ code, signal: sig }));
      });

      clearTimeout(timer);
      if (abortHandler) {
        signal?.removeEventListener("abort", abortHandler);
      }

      const durationMs = Date.now() - startedAt;

      if (spawnError) {
        const friendly =
          (spawnError as NodeJS.ErrnoException).code === "ENOENT"
            ? "The `odin` binary was not found on PATH. Install Odin or fix your PATH, then retry."
            : `Failed to start odin: ${spawnError.message}`;
        throw new Error(friendly);
      }

      let status: string;
      if (timedOut) {
        status = `Timed out after ${timeoutSec}s (process terminated)`;
      } else if (signal?.aborted) {
        status = "Cancelled";
      } else if (closeInfo.code === 0) {
        status = "Success";
      } else if (closeInfo.code === null) {
        status = `Terminated by signal ${closeInfo.signal ?? "?"}`;
      } else {
        status = `Failed (exit code ${closeInfo.code})`;
      }

      const output = [
        `Command: odin ${fullArgs.join(" ")}`,
        `Working directory: ${ctx.cwd}`,
        `Status: ${status}`,
        `Elapsed: ${(durationMs / 1000).toFixed(1)}s`,
        "",
        "STDOUT:",
        stdout || "(empty)",
        "",
        "STDERR:",
        stderr || "(empty)"
      ].join("\n");

      return {
        content: [{ type: "text", text: output }],
        details: {
          command,
          args,
          cwd: ctx.cwd,
          exitCode: closeInfo.code,
          signal: closeInfo.signal,
          cancelled: signal?.aborted ?? false,
          timedOut,
          timeoutSec,
          durationMs
        }
      };
    }
  });
}