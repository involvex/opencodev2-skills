---
name: opencode-v2-plugins-effect
description: Build OpenCode V2 plugins with the Effect API (@opencode/plugin/effect). Use when writing Effect-native plugins, typed tools/hooks, durable background work, or provider/model/MCP transforms.
---

# OpenCode V2 Effect Plugins

Docs: https://opencode.ai/docs/build/plugins/effect/,
https://opencode.ai/docs/build/plugins/effect/rpc/.

Written against CLI v2.4.5.

## Packages and imports

```bash
bun add --peer @opencode/plugin effect@4.0.1
```

```ts
import { Plugin, Model, Provider } from "@opencode/plugin/effect";
import { Effect, Schema, Stream, Schedule } from "effect";
```

Publish with `effect` as a peer dependency `^4.0.1` and a dev dependency pinned
to `4.0.1`, plus `@opencode/plugin` as a dependency. The host redirects
`effect`, `effect/*`, and `@opencode/plugin` (including node_modules) to its own
runtime, so do not bundle effects. Effect 3 dependencies are unsupported; use
only public subpaths.

## Entry shape

```ts
export default Plugin.define({
  id: "example",
  effect: (ctx) => Effect.gen(function* () {
    yield* ctx.storage.set("loaded", true);
    yield* ctx.tool.transform((editor) =>
      editor.add({
        name: "greeting",
        input: Schema.Struct({ name: Schema.String }),
        execute: ({ name }) => Effect.succeed({ output: { greeting: `Hello ${name}!` } }),
      }));
    yield* ctx.session.hook("context", (event) =>
      Effect.sync(() => { event.system.push({ type: "text", text: "Be concise." }); }));
  }),
});
```

The effect must return `Effect<..., never, Scope>`; the scope closes on reload or
unload. Use `Effect.addFinalizer` / `Effect.forkScoped` for durable work.

## Context domains

`app`, `location`, `options`, `agent`, `aisdk`, `command`, `event`,
`experimental` (terminal.read, generate), `integration`, `mcp`, `model`,
`permission`, `plugin`, `provider`, `reference`, `rpc`, `session`, `shell`,
`skill`, `storage`, `tool`, `vcs`, `websearch`, `worktree`.

`ctx.generate` is deprecated → use `experimental.generate.text`.

## Transforms

Synchronous editor callbacks with scoped registration and `.reload()`:
- `agent`, `provider` (+ models), `model`, `command` (add-only),
  `integration` (+ methods/OAuth), `mcp` (`set`/`update`/`remove`/`disabled`),
  `plugin` (list), `reference`, `skill`, `tool` (`namespace`, `add`/`update`/
  `remove`, `codemode` options), `vcs` (provider + `init`), `websearch`
  (default `false` disables).

## Session, storage, events

- Session: list/create/get/remove, switchAgent/Model, prompt/generate/command/
  synthetic/compact/interrupt/update/move/wait/context, `instructions.entry.
  {put,list,remove}`, `form.{create,list,get,reply,cancel}`, cursor-paginated
  `list`; `generate` returns tokens + cost.
- Storage: `get`/`set`/`remove`/`scan` with a cursor (Effect JSON type).
- Events: `ctx.event.subscribe({ types })` returns a typed `Stream`; fork it in
  the plugin scope.

## Hooks

- Session: `context`, `compaction`, `generate`, `title`, `model.request`
  (providerID scoping), `http.request`, `http.response`,
  `experimental.ws.handshake/send/receive`, `retry` (`decision {retry, delay}`,
  attempt 1 = initial).
- Shell: `create.before`.
- Tool: `execute.before` (may return `Tool.Error` from `@opencode/plugin/effect`)
  and `execute.after`.

## RPC

See `opencode-v2-rpc` for `Rpc.define`, `ctx.rpc.register`, and event streams.

## Auto-loading and loading

Auto-loads from `.opencode/plugins/`. Published packages use the `plugins` config
object form with `options` (see `opencode-v2-plugins` / `opencode-v2-config`).

## Related skills

`opencode-v2-plugins` (Promise API), `opencode-v2-rpc`,
`opencode-v2-plugins-gui`, `opencode-v2-plugins-tui`, `opencode-v2-sdk`,
`opencode-v2-client`.

Suggested next steps:
- Reach for the Promise API (`opencode-v2-plugins`) unless you need Effect
  semantics; mixing both in one plugin is fine via `./rpc`.
- Pin `effect@4.0.1` exactly in devDependencies.