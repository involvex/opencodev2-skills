---
name: opencode-v2-sdk
description: Embed OpenCode inside your own app with @opencode/sdk. Use when building an embedded agent host, custom agent product, in-memory router, or Cloudflare Durable Object integration.
---

# OpenCode V2 SDK (Embedded)

Docs: https://opencode.ai/docs/build/sdk/,
https://opencode.ai/docs/build/sdk/cloudflare/,
https://opencode.ai/docs/build/sdk/effect/.

Written against CLI v2.4.5.

## Packages and imports

```bash
bun add @opencode/sdk
```

```ts
import { OpenCode } from "@opencode/sdk";
import { Plugin } from "@opencode/plugin";
```

For the Effect variant: `bun add @opencode/sdk effect@4.0.1` and
`import { AbsolutePath, Location, OpenCode } from "@opencode/sdk/effect"`.

## Promise API

```ts
await using opencode = await OpenCode.create();
const session = await opencode.sessions.create({ location: { directory: "/workspace" } });
await opencode.sessions.prompt({ sessionID: session.id, text: "Review the current changes" });
for await (const event of opencode.events.subscribe()) console.log(event.type);
// later: await opencode.plugin(plugin)
```

- `OpenCode.create()` gives an explicitly owned host; exiting the scope (or
  `await opencode.close()`) releases the router, Location services, fibers, and
  plugin registrations.
- The host embeds an HTTP router **in memory**: no listener, no network hop.
- The full generated client is available, plus convenience aliases `sessions`
  and `events`.

## Worktrees

Worktrees require a `projectID` (use `session.projectID`):

```ts
await opencode.worktree.create({ projectID, name });
await opencode.worktree.refresh({ projectID });
await opencode.worktree.remove({ projectID, directory, force });
```

Custom worktree strategies are registered via the plugin worktree transform (see
`opencode-v2-plugins`).

## Effect variant

```ts
const program = Effect.scoped(Effect.gen(function* () {
  const opencode = yield* OpenCode.create();
  const session = yield* opencode.sessions.create({
    location: Location.Ref.make({ directory: AbsolutePath.make("/workspace") }),
  });
  yield* opencode.sessions.prompt({ sessionID: session.id, text: "Review the current changes" });
  return session;
}));
// service form: program.pipe(Effect.provide(OpenCode.layer()))
```

- Events are a `Stream`; fork long work with `Effect.forkScoped`.
- `yield* opencode.plugin(plugin)` registers a plugin inside the scoped host.

## Cloudflare (Durable Objects)

```ts
import { OpenCodeWorkerd } from "@opencode/sdk/workerd";
```

Wrangler config must include `"compatibility_flags": ["nodejs_compat"]`.

```ts
constructor(state: DurableObjectState) {
  this.opencode = state.blockConcurrencyWhile(() =>
    OpenCodeWorkerd.create({ storage: state.storage, config: { default_agent: "build" } }));
}
async fetch() { return Response.json(await (await this.opencode).server.info()); }
```

- Hold **one** host for the object lifetime via `state.blockConcurrencyWhile(...)`.
- Uses the object's SQLite and durable events for eviction recovery; replaces
  local fs/process services.
- A custom `fetch` option routes outbound HTTP (Console config, model, web
  fetch/search, well-known config, remote MCP).
- Code Mode agent code still uses `globalThis.fetch`.
- Correctness cannot depend on `close()` because eviction may skip cleanup.

## Related skills

`opencode-v2-client` (network client), `opencode-v2-plugins` (server plugins),
`opencode-v2-plugins-effect`, `opencode-v2-config` (host config).

Suggested next steps:
- Choose Promise vs Effect based on the rest of your app's stack.
- For Cloudflare, verify `nodejs_compat` and storage wiring before adding plugins.