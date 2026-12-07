---
name: opencode-v2-plugins
description: Build or port OpenCode V2 plugins. Use when writing a new plugin, migrating a V1 plugin, or auto-starting companion processes like opencode serve.
---

# OpenCode V2 Plugins

Docs: https://opencode.ai/docs/build/plugins/,
https://opencode.ai/docs/build/plugins/server/,
https://opencode.ai/docs/build/plugins/migrate-v1/,
https://opencode.ai/docs/plugins/,
https://opencode.ai/docs/cli/plugins/.

Written against CLI v2.4.5. V1 plugin implementations DO NOT run in V2 —
porting is mandatory, not optional.

## Packages

```json
{ "dependencies": { "@opencode/plugin": "latest" } }
```

`@opencode/plugin` is the single dependency for every part (server, TUI, GUI, RPC).
`@opencode-ai/plugin` / `@opencode-ai/sdk` are V1. For external HTTP clients, use
`@opencode/client` (see `opencode-v2-client`).

## Parts

Each part is an export of the package. Every part's SDK comes from
`@opencode/plugin`.

```json
{
  "name": "opencode-acme-plugin",
  "version": "1.0.0",
  "type": "module",
  "exports": {
    ".": "./src/index.ts",
    "./server": "./src/server.ts",
    "./tui": "./src/tui.tsx",
    "./gui-experimental": "./dist/gui-experimental.cjs",
    "./rpc": "./src/rpc.ts"
  },
  "files": ["src", "dist"],
  "dependencies": { "@opencode/plugin": "latest" }
}
```

- **Server** (`.` or `./server`) runs in the OpenCode server with
  `@opencode/plugin`. It adds tools, hooks, integrations, commands, and agents.
  See `opencode-v2-plugins-effect` for the Effect API.
- **TUI** (`./tui`) runs in the terminal UI with `@opencode/plugin/tui`. See
  `opencode-v2-plugins-tui`.
- **GUI** (`./gui-experimental`) runs `setup` in every OpenCode Desktop window
  and `main` in the desktop app's main process, with `@opencode/plugin/gui`.
  See `opencode-v2-plugins-gui`.
- **RPC** (`./rpc`) is a typed contract that the server part implements and the
  other parts and clients call. See `opencode-v2-rpc`.

The plugin's `id` comes from its server part's `Plugin.define`. A package with a
GUI part and no server part takes its package name (or a local directory's name)
as its `id`. A TUI part declares its own `id`; a GUI part declares none and
takes the plugin's.

## Load

Plugins under `.opencode/plugins/` load automatically (direct `.ts`/`.js` files
and immediate package directories; `.opencode/plugin/` is also discovered for
migrated V1 plugins). Global plugins live in `~/.config/opencode/plugins/`. A
project-root `plugins/` folder next to `opencode.jsonc` is **not**
auto-discovered.

To load published packages or plugin directories from other locations, add them
to `plugins` in `opencode.json(c)`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": [
    "opencode-acme-plugin",
    "opencode-acme-plugin@1.2.0",
    "@acme/opencode-plugin",
    "./plugins/local",
    "../shared/plugin",
    "/absolute/path/plugin",
    "file:///home/me/plugins/local",
    {
      "package": "@acme/opencode-plugin",
      "options": {
        "agent": "reviewer",
        "strict": true
      }
    }
  ]
}
```

- One entry loads every part. The TUI loads the TUI parts of the plugins its
  server loads; OpenCode Desktop loads the GUI parts of the plugins in your
  global `opencode.jsonc`.
- A package with only a TUI part goes in `cli.json` instead.
- A local plugin directory with a `package.json` `name` and `exports` loads its
  parts through them, like a published package. Without them, it uses file names
  at its root: `server` (else `index`), `tui`, and `rpc` with a `.ts`, `.tsx`,
  or `.js` extension, and `gui-experimental.cjs` (or `.js`).
- Arrays merge low-to-high precedence: global config → project config →
  `.opencode/opencode.jsonc`.
- Enable/disable directives: `"*"` enables all, `"-id"` disables one,
  `"id"` or `"prefix.*"` re-enables. `plugin.use` policies can also disable
  plugins; the Console plugin and policy plugin cannot be disabled.
- See `opencode-v2-config` for `plugins` and `plugin.use` policy details.

## Entry shape

```ts
import { Plugin } from "@opencode/plugin";

export default Plugin.define({
  id: "my-plugin",
  setup(ctx) {
    const options = ctx.options; // plugin options object (narrow before use)
    // ...hooks/tools registration...
  },
});
```

V2 has no `client.app.log` / `client.config.get` inside setup. The plugin
context is essentially an OpenCode server client: use `ctx.<domain>` methods
(`ctx.session`, `ctx.agent`, `ctx.plugin`, `ctx.mcp`, …), process logging, and
`ctx.storage` for persisted state (`ctx.storage.set/get/remove/scan`).

## Server API and hooks

- Context domains include `app`, `location`, `options`, `agent`, `aisdk`,
  `command`, `event`, `integration`, `mcp`, `model`, `permission`, `plugin`,
  `provider`, `reference`, `rpc`, `session`, `shell`, `skill`, `storage`, `tool`,
  `vcs`, `websearch`, `worktree`.
- Tools: `ctx.tool.transform((editor) => { editor.namespace(...); editor.add(...);
  editor.update(...); editor.remove(...); editor.get(id); editor.list(); })`,
  synchronous callback, with `context.signal`, `freeform`, and
  `options.codemode` (object form since v2.4.0, replacing `options.pinned`).
  `registration.dispose()` unregisters; `ctx.tool.reload()` reloads.
- Hooks: `ctx.session.hook("prompt"|"context"|"compaction"|"generate"|"title"|
  "model.request"|"http.request"|"http.response"|"retry"|"fork"|
  "experimental.ws.*")`, `ctx.tool.hook("execute.before"/"execute.after")`,
  `ctx.shell.hook("create.before")`, `ctx.permission.hook("evaluate")`.
- Transforms: `ctx.command.transform`, `ctx.provider.transform`,
  `ctx.model.transform`, `ctx.mcp.transform`, `ctx.reference.transform`,
  `ctx.skill.transform`, `ctx.vcs.transform`, `ctx.worktree.transform`,
  `ctx.websearch.transform`.
- HTTP hooks: `await ctx.session.hook("http.request", (event) => { event.request.headers.set(...) })`;
  `await ctx.session.hook("http.response", (event) => { event.response = new Response(event.response.body, { status: event.response.status, headers: {...} }) })`;
  `event.kind` is `"primary"|"compaction"|"title"|"generate"`. A
  `session.http.request` hook may set `event.response` to answer model HTTP
  requests directly (custom gateways, mocks, interception).
- Events: `ctx.event.subscribe({ types: [...], signal })` returns an async
  iterable; plugins never receive `server.connected`; unknown event types warn.
- New since v2.4.x: `ctx.session.form.{create,list,get,reply,cancel}`,
  `ctx.session.instructions.entry.{put,list,remove}`, tool call IDs in
  hooks/traces, `ctx.experimental.automation.{create,list,delete}`,
  `ctx.generate` (deprecated → `experimental.generate.text`).

## V1 -> V2 porting checklist

- [ ] New entrypoint (`Plugin.define`), new package `@opencode/plugin`, `tsc --noEmit` clean
- [ ] Replace spawned `opencode web ...` with `opencode serve --hostname <h> --port <p>`
      (verify current flags against `/docs/cli/`)
- [ ] Drop reads of `server.*` from opencode.json (V2 ignores the key)
- [ ] Drop mDNS support (`serve` has no mDNS flags)
- [ ] Liveness probes: `serve` process check + `/api/info` (see `opencode-v2-api`)
- [ ] Detached children intentionally outlive OpenCode — document it; use the
      documented cleanup return / `registration.dispose()` / `ctx.signal` instead
      of asserting a no-op cleanup
- [ ] Migrate hooks per the guide: `chat.headers` -> `session.hook("model.request")`
      or `"http.request"`; `shell.env` -> `shell.hook("create.before")`;
      `experimental.session.compacting` -> `session.hook("compaction")`; `auth` ->
      `integration.transform`; `tool` map -> `tool.transform`
- [ ] Replace `ctx.catalog` with `ctx.provider.transform` + `ctx.model.transform`
- [ ] Local configured paths must be directories (e.g. `./plugin/local/index.ts`,
      not `./plugin/local.ts`); `.opencode/plugin/` and `.opencode/plugins/` are
      both discovered

Full migration guide: https://opencode.ai/docs/build/plugins/migrate-v1/.

## Publish and manage

- Export `./rpc` when other plugins and clients should import your RPC contract
  without loading your implementation (see `opencode-v2-rpc`).
- Build the GUI bundle before you publish and include it through `files`.
- Use versions compatible with the OpenCode release you target, and test the
  installed package, not only a workspace-linked copy. Publish a compatible
  update when you adopt a newer API contract.
- CLI management: `opencode plugin add|list|list --builtin|check|update|remove`.
  Version-following updates: `@latest`, ranges (`^`, `~`, `1.x`, `>=1.2.0 <2`),
  Git `#main`, `semver:`, `::path:`; bare names/tags pin. Local plugins and exact
  revisions are skipped by `check`/`update`. Version-following plugins auto-update
  on a 24h check (v2.4.0+).

## Related skills

`opencode-v2-plugins-gui`, `opencode-v2-plugins-tui`, `opencode-v2-plugins-effect`,
`opencode-v2-rpc`, `opencode-v2-sdk`, `opencode-v2-client`, `opencode-v2-api`,
`opencode-v2-config`.

Suggested next steps:
- Add a `./rpc` export and contract once the plugin exposes typed methods.
- Verify the installed package (not a workspace link) before publishing.