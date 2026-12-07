---
name: opencode-v2-client
description: Connect to a running OpenCode server from your own code with @opencode/client. Use when building custom frontends, typed RPC consumers, or managing the local background service.
---

# OpenCode V2 JavaScript Client

Docs: https://opencode.ai/docs/build/client/,
https://opencode.ai/docs/build/client/effect/.

Written against CLI v2.4.5.

## Packages and imports

```bash
bun add @opencode/client
```

```ts
import { OpenCode } from "@opencode/client";
import { Service } from "@opencode/client/service";
```

For the Effect variant: `bun add @opencode/client effect@4.0.1` and
`import { AbsolutePath, Location, OpenCode } from "@opencode/client/effect"`.

## Promise API

```ts
const client = OpenCode.make({ baseUrl: "http://localhost:4096" });
const session = await client.session.create({ location: { directory: "/workspace" } });
await client.session.prompt({ sessionID: session.id, text: "Review the current changes" });
```

- Resource groups: `client.session.*`, `client.event.subscribe()`.
- Per-call final options `{ signal, headers }` (subscriptions excepted).
- Events are `AsyncIterable`, **live-only** (no replay, no automatic reconnect);
  `server.connected` is always emitted. Filter with the `types` option.
- A shared lazy connection is reused per client.

## Typed plugin RPC

```ts
import { Acme } from "opencode-acme-plugin/rpc";
const acme = client.rpc(Acme);
const result = await acme.search({ query: "hello" }, { location: { directory: "/workspace" } });
acme.events.on("updated", (event) => console.log(event.data));
const stream = acme.events.subscribe("updated");
```

Wire form: `POST /api/rpc/{rpcID}/{method}` with `{"input": ...}` → `{"output": ...}`.
See `opencode-v2-rpc` for contract design.

## Local service management

```ts
const endpoint = await Service.ensure(); // defaults to `opencode serve --service`
const found = await Service.discover();
await Service.stop();
const headers = Service.headers(endpoint);
```

`Service.ensure` options: `file`, `version` (exact or predicate), `command`,
`onStart`. Main entrypoints are browser-compatible.

## Effect variant

```ts
const program = Effect.gen(function* () {
  const client = yield* OpenCode.make({ baseUrl: "http://localhost:4096" });
  const session = yield* client.session.create({
    location: Location.Ref.make({ directory: AbsolutePath.make("/workspace") }),
  });
  yield* client.session.prompt({ sessionID: session.id, text: "Review the current changes" });
  return session;
});
await Effect.runPromise(program.pipe(Effect.provide(FetchHttpClient.layer)));
```

- Headers are configured via the supplied `HttpClient.HttpClient` and
  `HttpClient.mapRequest`.
- Native operations cancel via Effect interruption.
- RPC events are `Stream`s (not `on`) with a required `event.location` and type
  `rpc.acme.updated`.
- Service Effects live in `@opencode/client/effect/service` and need
  `@effect/platform-node@4.0.1` + `NodeFileSystem.layer`.

## Raw HTTP vs typed client

Raw routes and envelopes belong in `opencode-v2-api`. This skill covers the typed
JS client; use `opencode-v2-api` for `/api/*` route details.

## Related skills

`opencode-v2-api` (routes), `opencode-v2-serve` (exposure),
`opencode-v2-rpc` (plugin contracts), `opencode-v2-sdk` (embedded host).

Suggested next steps:
- Use `Service.ensure()` in desktop/CLI tools instead of spawning `opencode serve`.
- Prefer the Effect variant only if the rest of the app is Effect-based.