---
name: opencode-rune-plugins
description: Scaffold OpenCode (Rune) desktop plugins. Use when creating or editing a Rune plugin folder with plugin.toml, CommonJS init.js/app.js, locales, or contract 1.x plugin APIs.
---

# OpenCode Rune Plugins

Pinned docs (contract 1.22, commit `242d0cba90122855e33fcce70f108d32556b506c`):
- [writing-a-plugin.md](https://github.com/anomalyco/opencode/blob/242d0cba90122855e33fcce70f108d32556b506c/packages/desktop/crates/opencode-plugin-spec/docs/writing-a-plugin.md)
- [api.md](https://github.com/anomalyco/opencode/blob/242d0cba90122855e33fcce70f108d32556b506c/packages/desktop/crates/opencode-plugin-spec/docs/api.md)
- [plugin.schema.json](https://github.com/anomalyco/opencode/blob/242d0cba90122855e33fcce70f108d32556b506c/packages/desktop/plugins/plugin.schema.json)

Upstream moved from `anomalyco/opencode-rune` to
[`anomalyco/opencode`](https://github.com/anomalyco/opencode) (`dev` branch,
`packages/desktop/`). Old `opencode-rune` links are stale.

A Rune plugin is a folder of CommonJS JavaScript (Psychoscript) and a `plugin.toml`.
There is nothing to compile: the app loads the source directly, and saving a file
reloads the plugin in place. The full API is in the reference; every name below
links into it.

## Scaffold

Use the bundled generator (Bun). It refuses to overwrite existing generated files
unless `--force`.

```bash
# In-repo plugin (packages/desktop/plugins/<id>/)
bun skills/opencode-rune-plugins/scripts/new-plugin.ts my-plugin --dir packages/desktop/plugins

# Standalone plugin folder
bun skills/opencode-rune-plugins/scripts/new-plugin.ts my-plugin --dir ~/opencode-plugins

# Richer scaffold
bun skills/opencode-rune-plugins/scripts/new-plugin.ts my-plugin --app --dialog --icon

# Inspect without writing
bun skills/opencode-rune-plugins/scripts/new-plugin.ts my-plugin --print
```

Options: `--title`, `--description`, `--version`, `--contract` (default `1.22`),
`--dir`, `--schema`, `--app`, `--dialog`, `--icon`, `--module`, `--force`,
`--print/--dry-run`, `--json`.

## Verify

```bash
bun skills/opencode-rune-plugins/scripts/verify-plugin.ts path/to/my-plugin
bun skills/opencode-rune-plugins/scripts/verify-plugin.ts path/to/my-plugin --strict
```

The verifier is a fast offline check: manifest, CommonJS shape, require paths,
service names, contribution names, store declarations, color tokens, locale keys,
and memo versions. It does **not** replace the host checks:

```bash
# inside opencode checkout (packages/desktop/)
pwsh scripts/guardrails.ps1    # or scripts/guardrails.sh
# tsc --noEmit -p plugins/tsconfig.json  (allowJs + checkJs against plugins/opencode.d.ts)
```

If `tsc`/guardrails are not available, say so explicitly; do not claim they passed.

## Plugin shape

```
my-plugin/
  plugin.toml          # manifest; id/name/version/contract required
  init.js              # window half (default entry)
  app.js               # optional app half
  format.js            # optional module
  locales/en.json      # optional flat message catalog
  icons/icon.svg       # optional
```

Manifest keys (only these are meaningful): `id`, `name`, `version`, `contract`,
`description`, `entry` (default `init.js`), `app`, `os` (`windows`/`macos`/
`linux`/`web`), `channels` (`local`/`dev`/`beta`/`prod`), `authors`,
`homepage`, `license`, `stores`, `settings_search`. Put `#:schema ../plugin.schema.json`
on line 1 when the schema is nearby.

## Two halves

| Half | File | Runs | Use for |
|---|---|---|---|
| Window | `init.js` / `entry` | once per window | panels, dialogs, settings, commands, keybinds, titlebar, toasts, popovers, layout |
| App | `app.js` / `app` | once per process, before windows | shared state, processes/sockets/files, `Contracts.Provide`, `AddMenubarItem` |

`plugin.defineWindow` / `plugin.defineApp` return an opaque `PluginHalf`; return it
from the entry module. `ctx.Disposing` fires on unload/reload/window close; the
host disconnects connections and releases half-owned resources.

```js
const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");

module.exports = plugin.defineWindow((ctx) => {
  const Server = ctx.GetService("Server");
  const I18n = ctx.GetService("I18n");
  // ...contributions...
});
```

## Critical rules

- **CommonJS only.** Psychoscript uses `require("./foo")` / `require("@self/foo")`
  and `module.exports = ...`. Do not use ESM `import`/`export` syntax; guardrails
  reject it.
- **No yield in render.** `render`, `view.Memo` build, and `ui.each` key/version/
  build must not yield. Use `Server.Resource(...)` in renders; use `*Async` only in
  handlers, command `run`, signals, or `task.spawn`.
- **Memo version = everything drawn.** Include theme (`Theme.Current().id`),
  locale (`I18n.Locale().id`), session/props, and a `changed.Version()` signal for
  local mutable state.
- **State before signal.** Update state, then `changed.Fire()`, so renders see new
  state.
- **Require paths.** From `init.js`/`app.js` use `require("./format")` or
  `require("@self/format")`; from child modules require peers with `require("./peer")`.
- **Stores.** Declare in `plugin.toml` `[[stores]]` with `name` and
  `scope = "global"|"session"`. Create with `Store.Value(name, default)` /
  `Store.SessionValue(name, default)`; session id moves to `.Get(sessionId)` /
  `.Set(sessionId, value)`. Declaration documents them; values load before setup
  regardless.
- **I18n.** `I18n.T("key", args?)`, `I18n.Locale()`, `I18n.Has(key)`. Locale
  files are `locales/<tag>.json`, flat string maps with `{{name}}` placeholders;
  plural forms use CLDR categories (`key.one`, `key.other`, with `key.other`
  fallback).
- **Colors.** Use semantic tokens (`bg-base`, `text-strong`, `surface-1`, …) or
  `ui.hex("#RRGGBB")`. String literals in color props are token names, not hex.
  Markdown tokens (`markdown-heading`, `markdown-strong`, `markdown-emph`,
  `markdown-quote`, `markdown-code`) are available with fallbacks.
- **IDs.** Plugin id is lowercase kebab-case (`^[a-z][a-z0-9-]{0,63}$`).
  Commands publish as `<plugin>.<id>`. Contribution ids are namespaced by plugin.
- **Trust & capabilities.** Third-party installed and package plugins are
  default-deny: declare privileged APIs in `plugin.toml`
  (`capabilities = ["network", ...]`); undeclared privileged calls fail closed.
  Built-in admin APIs stay reserved for built-in plugins.
- **Plugin options.** `ctx.options` exposes the user's configured options for
  the plugin from `opencode.json` as a frozen read-only object (or `{}`).
- **No duplicate launcher rows.** A panel plus a same-titled `session.panel`
  menu item lists the plugin twice in the + / new-tab picker. Set
  `launcher: false` on `AddPanel` (like built-in terminal) so the menu item
  is the single launcher row.

## Versioning

Contract is `MAJOR.MINOR`. Minor versions only add optional props, tokens (with
1.0 fallback), services, methods, signals, contributions, and enum values. A
plugin targeting 1.0 runs unchanged on every 1.x host. If a plugin targets a
newer minor than the host, the host loads it and logs one warning. Unknown
optional keys log one warning per key and fall back, never throw. Deprecated
names keep working through all 1.x; removal only in 2.0.

## Load / trust / reload

```bash
opencode-desktop --plugin-dir /path/to/my-plugin
opencode-desktop --plugin-index
```

Installed folders: `<data>/plugins/<id>/`. Config override:
`<config>/plugins-override/<id>/` replaces only that id. First load asks to trust
file hashes; changed files re-prompt. `--plugin-hot` enables hot reload in dev;
`--plugin-index` lists plugins and contributions. Saving a `.js` file reloads
the plugin in place in a development build, or in any build started with
`--plugin-hot`.

## Read next

- [references/api-cheatsheet.md](references/api-cheatsheet.md) — services, ui
  constructors, key types/tokens/enums.
- [references/patterns.md](references/patterns.md) — panel/dialog/app-half/module
  patterns from samples.
- [references/troubleshooting.md](references/troubleshooting.md) — common
  failures and checks.

Suggested next steps:
- Scaffold with `bun skills/opencode-rune-plugins/scripts/new-plugin.ts <id>`.
- Run the verifier, then `tsc --noEmit -p plugins/tsconfig.json` and
  `scripts/guardrails.sh` in the opencode checkout (`packages/desktop/`).