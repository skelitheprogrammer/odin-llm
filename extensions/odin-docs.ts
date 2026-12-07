// odin-docs — Odin language overview tools backed by a locally generated cache.
//
// Adapted from vendor/pi.odin.lang.overview/index.ts (upstream has no LICENSE
// file; referenced by pattern with attribution, see README). The vendored
// index.ts resolves overview.md next to itself, which would write generated
// artifacts into the submodule checkout; this adapter keeps the cache in the
// repo's gitignored workspace/odin-docs/ instead and reuses the vendored
// convert.js (cheerio/turndown) for fetching + conversion.
//
// Tool surface (unchanged names for ecosystem compatibility):
//   odin_lang_overview_toc      — table of contents with hierarchical ids
//   odin_lang_overview_section  — read a section by id ("9.2", "11", "5.1.1")
//   odin_lang_overview_find     — locate sections matching a JS regex
//   /odin-fetch-overview        — (re)fetch and build the cache
//
// Offline behavior: tools read the cached files without any network access;
// a failed refresh never destroys an existing valid cache.
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Type } from "typebox";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const EXT_DIR = realpathSync(dirname(fileURLToPath(import.meta.url)));
const REPO_ROOT = dirname(EXT_DIR);
const DOCS_DIR = join(REPO_ROOT, "workspace", "odin-docs");
const DOC_PATH = join(DOCS_DIR, "overview.md");
const INDEX_PATH = join(DOCS_DIR, "overview.index.json");
const CONVERT_PATH = join(REPO_ROOT, "vendor", "pi.odin.lang.overview", "convert.js");
const OVERVIEW_URL = "https://odin-lang.org/docs/overview/";

interface Section {
  id: string;
  title: string;
  depth: number;
  startLine: number;
  endLine: number;
}

interface OverviewIndex {
  generatedAt: string;
  sourceFile: string;
  sourceMtime: number;
  lineCount: number;
  toc: { startLine: number; endLine: number };
  sections: Section[];
}

interface Cache {
  index: OverviewIndex;
  lines: string[];
  docMtime: number;
}

interface TextResult {
  content: { type: "text"; text: string }[];
  details: Record<string, unknown>;
  terminate?: boolean;
}

let cache: Cache | null = null;
const SNIPPET_MAX = 120;

const TOC_PREAMBLE = [
  "Table of contents for the Odin language overview.",
  "",
  "To read a section, call `odin_lang_overview_section` with a section id from the list above",
  '(e.g. "9.2", "11", or "5.1.1"). You may issue several `odin_lang_overview_section` calls in',
  'the same turn. Fetching a parent id (e.g. "9") returns that entire chapter; fetching a leaf',
  'id (e.g. "9.2") returns just that subsection. Use `odin_lang_overview_find` to locate sections',
  "that mention a term anywhere in their body (it accepts a JS regex).",
].join("\n");

const FATAL_MESSAGE =
  "The Odin language overview cache is not available: workspace/odin-docs/overview.md and/or " +
  "overview.index.json are missing or stale.\n\n" +
  "Stop, and ask the user to run /odin-fetch-overview (or re-run install.sh) to fetch & build " +
  "the cache, then continue. Do not attempt workarounds or alternative ways to answer.";

function sliceLines(lines: string[], startLine: number, endLine: number): string {
  return lines.slice(startLine - 1, endLine).join("\n");
}

function snippetOf(line: string): string {
  const t = line.trim();
  return t.length > SNIPPET_MAX ? t.slice(0, SNIPPET_MAX) + "\u2026" : t;
}

function fatalResult(): TextResult {
  return {
    content: [{ type: "text", text: FATAL_MESSAGE }],
    details: { fatal: true },
    terminate: true,
  };
}

function loadFresh(): Cache | null {
  if (!existsSync(INDEX_PATH) || !existsSync(DOC_PATH)) return null;
  let index: OverviewIndex;
  try {
    index = JSON.parse(readFileSync(INDEX_PATH, "utf8")) as OverviewIndex;
  } catch {
    return null;
  }
  if (!index || !Array.isArray(index.sections) || !index.toc) return null;
  const stat = statSync(DOC_PATH);
  if (index.sourceMtime && Math.abs(stat.mtimeMs - index.sourceMtime) > 1000) return null;
  const lines = readFileSync(DOC_PATH, "utf8").split("\n");
  return { index, lines, docMtime: stat.mtimeMs };
}

function getCache(): Cache | null {
  if (!existsSync(DOC_PATH)) return null;
  const docMtime = statSync(DOC_PATH).mtimeMs;
  if (cache && cache.docMtime === docMtime) return cache;
  cache = loadFresh();
  return cache;
}

export default function odinDocs(pi: ExtensionAPI) {
  pi.registerCommand("odin-fetch-overview", {
    description:
      "Fetch the Odin language overview from odin-lang.org and build the cache in " +
      "workspace/odin-docs/ (overview.md + overview.index.json). Optional arg: URL or local HTML file.",
    handler: async (args, ctx) => {
      const target = (args ?? "").trim() || OVERVIEW_URL;
      ctx.ui.notify("odin-fetch-overview: fetching & converting…", "info");
      try {
        const { convert } = await import(CONVERT_PATH);
        const res = await convert(target, DOC_PATH);
        cache = null;
        ctx.ui.notify(
          `odin-fetch-overview: built ${res.mdFile} + ${res.indexFile} ` +
            `(${res.sections} sections, ${res.bytes} bytes).`,
          "info",
        );
        pi.sendMessage(
          {
            customType: "odin-lang-overview",
            content:
              "The Odin language overview cache has been built. The odin_lang_overview_* tools are now usable; proceed with the user's request.",
            display: true,
          },
          { deliverAs: "nextTurn" }
        );
      } catch (e) {
        const msg = `odin-fetch-overview failed: ${(e as Error).message}. The odin_lang_overview_* tools remain unavailable (existing cache, if any, is preserved).`;
        ctx.ui.notify(`odin-fetch-overview failed: ${(e as Error).message}`, "error");
        pi.sendMessage({ customType: "odin-lang-overview", content: msg, display: true }, { deliverAs: "nextTurn" });
      }
    },
  });

  pi.on("session_start", (_event, ctx) => {
    if (ctx.hasUI && (!existsSync(DOC_PATH) || !existsSync(INDEX_PATH))) {
      ctx.ui.notify("odin-docs: overview cache not built — run /odin-fetch-overview to fetch it.", "info");
    }
  });

  pi.registerTool({
    name: "odin_lang_overview_toc",
    label: "Odin Overview TOC",
    description:
      "Return the table of contents of the Odin language overview document, with a short note on how to read individual sections. " +
      "Use this first to discover section ids, then call odin_lang_overview_section (one or more, in the same turn) to read the sections you need.",
    promptSnippet: "Return the Odin language overview table of contents",
    promptGuidelines: [
      "Use odin_lang_overview_toc to list the Odin overview's section ids before reading any section.",
    ],
    parameters: Type.Object({}),
    async execute(): Promise<TextResult> {
      const c = getCache();
      if (!c) return fatalResult();
      const tocText = sliceLines(c.lines, c.index.toc.startLine, c.index.toc.endLine);
      return {
        content: [{ type: "text", text: `${TOC_PREAMBLE}\n\n${tocText}\n` }],
        details: { sectionCount: c.index.sections.length },
      };
    },
  });

  pi.registerTool({
    name: "odin_lang_overview_section",
    label: "Odin Overview Section",
    description:
      'Read a section of the Odin language overview by its id, e.g. "9.2", "11", or "5.1.1". ' +
      'A parent id (e.g. "11") returns the entire chapter; a leaf id (e.g. "11.6") returns just that subsection. ' +
      "Issue multiple odin_lang_overview_section calls in one turn to read several sections at once.",
    promptSnippet: "Read a section of the Odin language overview by id",
    promptGuidelines: [
      "Use odin_lang_overview_section to read a specific Odin overview section by id (from the table of contents).",
    ],
    parameters: Type.Object({
      id: Type.String({
        description: 'Section id, e.g. "9.2", "11", or "5.1.1". Find valid ids with odin_lang_overview_toc.',
      }),
    }),
    async execute(_toolCallId, params): Promise<TextResult> {
      const c = getCache();
      if (!c) return fatalResult();
      const id = String(params.id ?? "").trim();
      if (!id) throw new Error("Missing required parameter `id`.");
      const section = c.index.sections.find((s) => s.id === id);
      if (!section) {
        throw new Error(
          `No section with id "${id}" in the Odin overview. Call odin_lang_overview_toc to see the valid section ids.`
        );
      }
      return {
        content: [{ type: "text", text: sliceLines(c.lines, section.startLine, section.endLine).replace(/\s+$/, "") }],
        details: { id: section.id, title: section.title, startLine: section.startLine, endLine: section.endLine },
      };
    },
  });

  pi.registerTool({
    name: "odin_lang_overview_find",
    label: "Odin Overview Find",
    description:
      "Find sections of the Odin language overview whose title or body matches a JavaScript regular expression. " +
      "Returns matching section ids, titles, per-section matching-line counts, and the first matching line (truncated). " +
      "Use odin_lang_overview_section to read matched sections.",
    promptSnippet: "Find Odin overview sections matching a JS regex (title or body)",
    promptGuidelines: [
      "Use odin_lang_overview_find to locate Odin overview sections that mention a term anywhere (query is a JS regex); then read them with odin_lang_overview_section.",
    ],
    parameters: Type.Object({
      query: Type.String({
        description: 'JS regular expression pattern, e.g. "context", "\\ballocator\\b", "#partial\\s+switch".',
      }),
      flags: Type.Optional(
        Type.String({ description: 'JS regex flags. Default "i". "g" is ignored. Examples: "", "i", "im".' })
      ),
      limit: Type.Optional(
        Type.Number({ description: "Maximum sections to return. Default 20, hard cap 50." })
      ),
    }),
    async execute(_toolCallId, params): Promise<TextResult> {
      const c = getCache();
      if (!c) return fatalResult();
      const pattern = String(params.query ?? "");
      if (!pattern) throw new Error("Missing required parameter `query`.");
      const userFlags = String(params.flags ?? "i").replace(/g/g, "");
      let re: RegExp;
      try {
        re = new RegExp(pattern, userFlags);
      } catch (e) {
        throw new Error(`Invalid regex /${pattern}/${userFlags}: ${(e as Error).message}.`);
      }
      const limit = Math.min(Math.max(1, Math.floor(Number(params.limit ?? 20)) || 20), 50);

      const matches: Array<{ id: string; title: string; count: number; snippet: string }> = [];
      for (const s of c.index.sections) {
        let count = 0;
        let snippet = "";
        for (let ln = s.startLine; ln <= s.endLine; ln++) {
          const line = c.lines[ln - 1];
          if (line === undefined) continue;
          re.lastIndex = 0;
          if (re.test(line)) {
            count++;
            if (!snippet) snippet = snippetOf(line);
          }
        }
        if (count > 0) matches.push({ id: s.id, title: s.title, count, snippet });
      }

      const total = matches.length;
      const shown = matches.slice(0, limit);
      const out: string[] = [
        `Searched section titles + bodies with /${pattern}/${userFlags || "(none)"} (${total} section${total === 1 ? "" : "s"} matched).`,
        "",
      ];
      if (shown.length === 0) {
        out.push("(no matches)");
      } else {
        for (const m of shown) {
          out.push(`- [${m.id}] ${m.title} — ${m.count} matching line${m.count === 1 ? "" : "s"}`);
          if (m.snippet) out.push(`    ${m.snippet}`);
        }
        if (total > shown.length) out.push("", `(Showing ${shown.length} of ${total}. Refine your query or raise \`limit\`.)`);
      }
      out.push("", "Call `odin_lang_overview_section` with one or more of these ids to read the full text.");
      return {
        content: [{ type: "text", text: out.join("\n") }],
        details: { total, shown: shown.length, ids: shown.map((m) => m.id) },
      };
    },
  });
}