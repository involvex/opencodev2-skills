# Rune Plugin Troubleshooting

## Manifest / load

| Symptom | Check |
|---|---|
| Plugin not listed | `plugin.toml` exists, has `id/name/version/contract`, id matches folder name idiom; run `--plugin-index`. |
| Plugin ignored | `os` or `channels` excludes current platform/channel. |
| Schema warnings in editor | `#:schema` points to missing `plugin.schema.json`. In-repo: `../plugin.schema.json`. Standalone: copy schema or omit line. |
| Trust prompt keeps appearing | Plugin files changed; host re-hashes and re-asks. Normal after edits. |
| Changed file not reloading | Use dev build or `--plugin-hot`. Hot reload applies to `.luau` saves. |

## Luau/runtime

| Symptom | Check |
|---|---|
| `attempt to yield across metamethod/C-call boundary` or render hangs | Render, `view:Memo` build, `view:Each` key/version/build yielded. Move async work to handlers/tasks; use `Server:Resource` in render. |
| UI not updating | Memo version missing a drawn dependency (theme, locale, session id, signal version, local state). Add it to version string. |
| Stale state in handler after signal | Update state before `changed:Fire()`. |
| `require` fails | Entry files use `@self/<module>`; child modules use `./<peer>`. `@self` from a child resolves under that child folder. |
| `ctx:GetService` unknown/nil behavior | Service name typo or service unavailable in app half. Verify against api.md service table. |
| Hot reload loses state | Use `ctx:BindHotState(save, load)` with plain data only. Editors/signals are host-owned; recreate by creation order. |

## UI/layout

| Symptom | Check |
|---|---|
| Literal hex color ignored | Use `ui.hex("#RRGGBB")` or semantic token. String color props expect tokens like `text-strong`. |
| Unknown color token | Check token name against api.md semantic tokens. |
| Field not editable / loses focus oddly | Use `ctx:CreateEditor()` and pass `editor = ...` to `ui.field`; do not replace editor each render. |
| Dialog won't close/reset | Call `Dialog:Close()` in handlers; reset editors in `onDismiss`. |
| Panel not visible | `Layout:TogglePanel(id)` id matches `AddPanel({ id = ... })`; panel registered in window half. |

## I18n / stores / search

| Symptom | Check |
|---|---|
| `I18n:T` shows key | Missing in `locales/en.json` or key typo. Add key; keep en.json flat string map. |
| Plural not formatting | Use `.one/.other` (and other CLDR forms as needed) with `{{count}}`/args as expected by host; ensure `.other` fallback exists. |
| Store not discoverable | Add `[[stores]]` in `plugin.toml` with correct `scope`. |
| Settings search can't find row | Add `[[settings_search]]` or page `entries`; ids must match `ui.settingsRow` ids / setting ids. |

## Verification commands

```bash
# scaffold
bun skills/opencode-rune-plugins/scripts/new-plugin.ts my-plugin --dir plugins

# static checks (this skill)
bun skills/opencode-rune-plugins/scripts/verify-plugin.ts plugins/my-plugin --strict

# full opencode-rune checks (inside that repo, if tools installed)
pwsh scripts/guardrails.ps1
# or: luau-lsp analyze --defs plugins/opencode.d.luau --base-luaurc plugins/.luaurc --platform desktop --settings .luau-lsp.json --no-strict-dm-types --ignore "**/_Index/**" --formatter=gnu plugins crates/opencode-plugin-spec/samples
# selene plugins crates/opencode-plugin-spec/samples
# stylua --check --glob "**/*.luau" --glob "!**/*.d.luau" plugins crates/opencode-plugin-spec/samples
```

Report tool absence clearly: "luau-lsp/selene/stylua not installed; static verifier passed, host lint/type/format not run."
