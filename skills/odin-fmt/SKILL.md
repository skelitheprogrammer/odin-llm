---
name: odin-fmt
description: "core:fmt package — formatted output: printf/print/println/aprintf/bprintf with C-like verbs and Python-like syntax. Use for printing/formatting in Odin including logs/diagnostics."
---
# core:fmt

Formatted output. Verbs are derived from C but simpler; Python-like syntax works with `{i:v}`.

## Procedures
- `fmt.printf(format, args...)` — print to stdout, default newline handling is `printf`.
- `fmt.printfln(...)` / `append`-style `print` (no newline; print between values).
- `fmt.aprintf(fmt, args..., allocator := context.allocator, newline := false) -> string` — caller frees via `mem.delete_string`; `aprintfln` appends a newline.
- `fmt.bprintf(buf: []byte, fmt, args..., newline := false) -> string` — fills supplied buffer; `bprintfln` for newline.
- `fmt.caprint/caprintfln/caprintf/caprintfln -> cstring` — caller frees via `mem.delete_cstring`.
- `fmt.sbprintf(&sb, format, args...)` builds into `^strings.Builder`.
- `fmt.wprintf/wprintfln(w: io.Writer, ...)` — note `io.Writer` is the `Stream` struct; for `^os.File` use `fmt.fprintf/fprintfln(f, ...)`.

## Verbs
General: `%v`, `%#v` (expanded), `%w`/`%T` (odin syntax), `%%`, `{{`/`}}`.
Boolean `%t`. Integer `%b`/`%o`/`%d`/`%i`/`%z`/`%x`/`%X`/`%U` (U+1234).
Float `%e`/`%E`/`%f`/`%F`/`%g`/`%G`/`%h`/`%H`.
Bytes/strings `%s` (raw), `%q` (escaped string), `%x`/`%X` (hex).
Slices/arrays `%p` (address); pointer `%p` or `%b`/`%d`/`%o`/`%z`/`%x`/`%X` (integer). Enums: `%s` prints name.

Width/precision: decimal after verb (`%8f`), precision after `.` (`%.2f`); width measures Unicode code points.
Flags: `+`, `-` (left), `#` (alternate format), `' '` (space for elided sign), `0` (zero-pad).
Argument index: `[n]` before verb (`%[1]d`) or Python-like `{1:d}`.
Format error output: `%!(BAD ENUM VALUE)`, `%!(EXTRA ...)`, etc.

## Notes
- Widths measure Unicode runes (not bytes).
- Prefer `aprintf` for string results, `bprintf` for buffers, `printfln` for stdout.
