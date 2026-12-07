
import { spawn } from "node:child_process";
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { Type } from "typebox";

const MAX_OUTPUT = 120_000;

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
      "Execute Odin CLI commands in the current project. Supports run, build, check, doc and other Odin subcommands.",

    promptSnippet:
      "Execute Odin CLI commands: run, build, check, doc and other subcommands.",

    promptGuidelines: [
      "Use odin for Odin compiler and toolchain operations instead of constructing shell commands.",
      "Pass the Odin subcommand in command and CLI arguments separately in args.",
      "Match the subcommand to intent: check = type-check/validate without a binary (default for verifying code); run = execute a program (needs a main procedure); build = produce an executable (requires a main entry point); test = run a test package; doc = generate documentation.",
      "check/run/build/test take a DIRECTORY (package) as the first argument; for a single self-contained file pass -file, otherwise they error.",
      "Use check, not build, to verify code. Never call build merely to confirm code compiles, and do not build again after tests or checks already pass.",
      "Inspect Odin command output and report compilation errors to the user."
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
      )
    }),

    async execute(toolCallId, params, signal, onUpdate, ctx) {
      const command = params.command.trim();
      const args = params.args ?? [];

      // Only accept a subcommand name, not a shell expression.
      if (!/^[a-z][a-z0-9_-]*$/i.test(command)) {
        throw new Error(`Invalid Odin subcommand: ${command}`);
      }

      if (signal?.aborted) {
        return {
          content: [{ type: "text", text: "Odin execution cancelled." }]
        };
      }

      const fullArgs = [command, ...args];

      onUpdate?.({
        content: [{
          type: "text",
          text: `Running: odin ${fullArgs.join(" ")}`
        }]
      });

      let stdout = "";
      let stderr = "";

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

      let abortHandler: (() => void) | undefined;

      const result = await new Promise<{
        code: number | null;
        error?: Error;
      }>((resolve) => {
        let spawnError: Error | undefined;

        child.once("error", (error) => {
          spawnError = error;
        });

        abortHandler = () => {
          child.kill("SIGTERM");
        };

        signal?.addEventListener("abort", abortHandler, {
          once: true
        });

        if (signal?.aborted) {
          child.kill("SIGTERM");
        }

        child.once("close", (code) => {
          if (abortHandler) {
            signal?.removeEventListener("abort", abortHandler);
          }

          resolve({
            code,
            error: spawnError
          });
        });
      });

      if (result.error) {
        throw result.error;
      }

      const status = signal?.aborted
        ? "Cancelled"
        : result.code === 0
          ? "Success"
          : `Failed (exit code ${result.code})`;

      const output = [
        `Command: odin ${fullArgs.join(" ")}`,
        `Working directory: ${ctx.cwd}`,
        `Status: ${status}`,
        "",
        "STDOUT:",
        stdout || "(empty)",
        "",
        "STDERR:",
        stderr || "(empty)"
      ].join("\n");

      return {
        content: [{
          type: "text",
          text: output
        }],
        details: {
          command,
          args,
          cwd: ctx.cwd,
          exitCode: result.code,
          cancelled: signal?.aborted ?? false
        }
      };
    }
  });
}
