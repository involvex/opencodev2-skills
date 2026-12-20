# Troubleshooting (contract 1.22)

| Symptom | Check |
|---|---|
| Plugin not listed | `plugin.toml` exists with `id`/`name`/`version`/`contract`; id matches folder idiom; run `--plugin-index`. |
| Plugin listed twice in the picker | `AddPanel` without `launcher: false` plus a same-titled `session.panel` menu item both register as launchers. Set `launcher: false` on the panel (like built-in terminal). |
| `attempt to yield across metamethod/C-call boundary` or render hangs | Render, `view.Memo` build, or `ui.each` key/version/build yielded. Move async work to handlers/tasks; use `Server.Resource` in render. |
| UI not updating | Memo version missing a drawn dependency (theme, locale, session id, signal version, local state). Add it to the version string. |
| `require` not found | CommonJS only: use `require("./foo")` or `require("@self/foo")`; no ESM `import`/`export`. |
| Unknown service name | Use the 1.22 service list; service names are case-sensitive. |
| Store not declared | `[[stores]]` entries document names; values still load regardless. |
| Color literal rejected | Use semantic token names or `ui.hex("#RRGGBB")`; raw `"#..."` strings are not valid color props. |
| Locale key missing | Flat string map; plural fallback is `key.other` then `key`. |
| Manifest invalid | id regex `^[a-z][a-z0-9-]{0,63}$`; version semver; contract `^\d+\.\d+$`. |
| Verification | Offline: `bun skills/opencode-rune-plugins/scripts/verify-plugin.ts <dir> --strict`. Host checks: `tsc --noEmit -p plugins/tsconfig.json` and `scripts/guardrails.sh` in the opencode checkout (`packages/desktop/`). If tools are missing, say so. |
| Trust/reload | First load asks to trust file hashes; changed files re-prompt. `--plugin-hot` enables hot reload; `--plugin-index` lists plugins/contributions. Saving a `.js` file reloads in place in dev builds. |

Suggested next steps:
- Run the verifier first, then host checks.
- Re-check require paths and service names against api-cheatsheet.md.