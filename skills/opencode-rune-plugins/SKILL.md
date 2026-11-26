---
name: opencode-rune-plugins
description: Scaffold OpenCode (Rune) desktop Luau plugins. Use when creating or editing a Rune plugin folder with plugin.toml, --!strict init.luau/app.luau, locales, .luaurc, --plugin-dir, or contract 1.x plugin APIs.
---

# OpenCode Rune Plugins

Pinned docs (contract 1.11, commit `987d4752ee0e9dbc289d30b0e92d97e3a8fd5e10`):
- [writing-a-plugin.md](https://github.com/anomalyco/opencode-rune/blob/987d4752ee0e9dbc289d30b0e92d97e3a8fd5e10/crates/opencode-plugin-spec/docs/writing-a-plugin.md)
- [api.md](https://github.com/anomalyco/opencode-rune/blob/987d4752ee0e9dbc289d30b0e92d97e3a8fd5e10/crates/opencode-plugin-spec/docs/api.md)
- [plugin.schema.json](https://github.com/anomalyco/opencode-rune/blob/987d4752ee0e9dbc289d30b0e92d97e3a8fd5e10/plugins/plugin.schema.json)
- [samples](https://github.com/anomalyco/opencode-rune/tree/987d4752ee0e9dbc289d30b0e92d97e3a8fd5e10/crates/opencode-plugin-spec/samples)

A Rune plugin is a **folder** of `--!strict` Luau and a `plugin.toml`. No compile step; saving a `.luau` file hot-reloads it in a development build or with `--plugin-hot`.

## Scaffold

Use the bundled generator (Bun). It refuses to overwrite existing generated files unless `--force`.

```bash
# In-repo plugin (plugins/<id>/)
bun skills/opencode-rune-plugins/scripts/new-plugin.ts my-plugin --dir plugins

# Standalone plugin folder
bun skills/opencode-rune-plugins/scripts/new-plugin.ts my-plugin --dir ~/opencode-plugins --luaurc --types ./types

# Richer scaffold
bun skills/opencode-rune-plugins/scripts/new-plugin.ts my-plugin --app --dialog --icon --luaurc --types ../types

# Inspect without writing
bun skills/opencode-rune-plugins/scripts/new-plugin.ts my-plugin --print
```

Options: `--title`, `--description`, `--version`, `--contract` (default `1.0`), `--dir`, `--schema`, `--types`, `--app`, `--dialog`, `--icon`, `--luaurc`, `--force`, `--print/--dry-run`, `--json`.

## Verify

```bash
bun skills/opencode-rune-plugins/scripts/verify-plugin.ts path/to/my-plugin
bun skills/opencode-rune-plugins/scripts/verify-plugin.ts path/to/my-plugin --strict
```

The verifier is a fast offline check: manifest, `--!strict`, require paths, service names, store declarations, color tokens, and locale keys. It does **not** replace the host checks:

```bash
# inside opencode-rune checkout
pwsh scripts/guardrails.ps1    # or scripts/guardrails.sh
# luau-lsp, selene, stylua over plugins/ and samples
```

If `luau-lsp`/`selene`/`stylua` are not installed, say so explicitly; do not claim they passed.

## Plugin shape

```
my-plugin/
  plugin.toml          # manifest; id/name/version/contract required
  init.luau            # window half: plugin.defineWindow(function(ctx) ... end)
  app.luau             # optional app half: plugin.defineApp(function(ctx) ... end)
  dialog.luau          # optional module
  format.luau          # optional module
  locales/en.json      # optional flat message catalog
  icons/icon.svg       # optional
  .luaurc              # optional; for luau-lsp in standalone folders
```

Manifest keys (only these are meaningful): `id`, `name`, `version`, `contract`, `description`, `entry` (default `init.luau`), `app`, `os`, `channels`, `authors`, `homepage`, `license`, `stores`, `settings_search`. Put `#:schema ../plugin.schema.json` on line 1 when the schema is nearby.

## Two halves

| Half | File | Runs | Use for |
|---|---|---|---|
| Window | `init.luau` / `entry` | once per window | panels, dialogs, settings, commands, keybinds, titlebar, toasts, popovers, layout |
| App | `app.luau` / `app` | once per process, before windows | shared state, processes/sockets/files, `Contracts:Provide`, `AddMenubarItem` |

`plugin.defineWindow` / `plugin.defineApp` return an opaque `PluginHalf`; return it from the entry module. `ctx.Disposing` fires on unload/reload/window close; the host disconnects connections and releases half-owned resources.

## Critical rules

- **No yield in render.** `render`, `view:Memo` build, `view:Each` key/version/build must not yield. Use `Server:Resource(...)` in renders; use `*Async` only in handlers, command `run`, signals, or `task.spawn`.
- **Memo version = everything drawn.** Include theme (`Theme:Current().id`), locale (`I18n:Locale().id`), session/props, and a `changed:Version()` signal for local mutable state.
- **State before signal.** Update state, then `changed:Fire()` / signal fire, so renders see new state.
- **Require paths.** From `init.luau`/`app.luau` use `@self/<module>`. From child modules require peers with `./<peer>`. `@self` from a child resolves under that child module's folder.
- **Stores.** Declare in `plugin.toml` `[[stores]]` with `name` and `scope = "global"|"session"`. Read with `Store:Value(name, default)` / `Store:SessionValue(sessionId, name, default)`.
- **I18n.** `I18n:T("key", args?)`, `I18n:Locale()`, `I18n:Has(key)`. Locale files are `locales/<tag>.json`, flat string maps; plural forms use `.zero/.one/.two/.few/.many/.other`.
- **Colors.** Use semantic tokens (`bg-base`, `text-strong`, `surface-1`, ...) or `ui.hex("#RRGGBB")`. String literals in color props are token names, not hex.
- **IDs.** Plugin id is lowercase kebab-case (`^[a-z][a-z0-9-]{0,63}$`). Commands publish as `<plugin>.<id>`. Contribution ids are namespaced by plugin.

## Load / trust / reload

```bash
opencode-desktop --plugin-dir /path/to/my-plugin
opencode-desktop --plugin-index
```

Installed folders: `<data>/plugins/<id>/`. Config override: `<config>/plugins-override/<id>/` replaces only that id. First load asks to trust file hashes; changed files re-prompt. `--plugin-hot` enables hot reload in dev; `--plugin-index` lists plugins and contributions.

## Read next

- [references/api-cheatsheet.md](references/api-cheatsheet.md) — services, ui constructors, key types/tokens/enums.
- [references/patterns.md](references/patterns.md) — panel/dialog/app-half/module patterns from samples.
- [references/troubleshooting.md](references/troubleshooting.md) — common failures and checks.
