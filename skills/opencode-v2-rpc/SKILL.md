---
name: opencode-v2-rpc
description: Define typed RPC contracts between OpenCode plugin parts and clients. Use when exposing methods/events from a server plugin to TUI, GUI, or external clients.
---

# OpenCode V2 Plugin RPC

Docs: https://opencode.ai/docs/build/plugins/rpc/,
https://opencode.ai/docs/build/plugins/effect/rpc/,
https://opencode.ai/docs/build/client/.

Written against CLI v2.4.5.

## Export the contract

Export `./rpc` from the plugin package so consumers can import the contract
without loading the implementation:

```json
"exports": {
  ".": "./src/index.ts",
  "./rpc": "./src/rpc.ts"
}
```

## Define the contract

```ts
import { Rpc } from "@opencode/plugin/rpc";

export const Acme = Rpc.define({
  id: "acme",
  methods: {
    search: {
      input: { query: "string" },   // JSON Schema or a Standard Schema validator
      output: { text: "string" },
      errors: { not_found: { query: "string" } },
    },
  },
  events: {
    updated: { schema: { text: "string" } },
  },
});
```

- Schemas may be JSON Schema or any Standard Schema validator (Zod, Valibot,
  ArkType).
- `events: {}` is required when the contract has no events.
- Use an empty object schema for methods with no input/output.
- Names starting with `rpc.` are reserved.

## Server (Promise)

```ts
const registration = await ctx.rpc.register(Acme, {
  search: async (input, context) => {
    context.signal; // AbortSignal
    // context.error("not_found", "Result not found", { query: input.query });
    return { text: "..." };
  },
});
registration.events.emit("updated", { text: "..." });
```

Call locally with `ctx.rpc(Acme)`. Other parts/clients call via
`OpenCode.make({ baseUrl }).rpc(Acme)` (`@opencode/client`),
`context.client.rpc(Acme)` (TUI), or `ctx.client.rpc(Acme)` (GUI).

## Server (Effect)

```ts
yield* ctx.rpc.register(Acme, {
  search: ({ query }, ctx) => Effect.succeed({ text: "..." }),
});
// emit: registration.events.emit("updated", { text: "..." })
// subscribe: acme.events.subscribe("updated")  (Stream, scoped fiber)
```

`ctx.error(type, message, data)` raises a declared error. Run the client with
`FetchHttpClient.layer`.

## Events

- `acme.events.on("updated", (cb))` (Promise) or `acme.events.subscribe("updated")`
  (Effect Stream).
- Received event type is `rpc.acme.updated`, payload includes `data` and
  `location`.
- Events are live-only (no replay); external clients see every location.

## Wire form

`POST /api/rpc/{rpcID}/{method}` with `{"input": ...}` → `{"output": ...}`.
See `opencode-v2-api` for route details.

## Related skills

`opencode-v2-plugins`, `opencode-v2-plugins-effect`,
`opencode-v2-client`, `opencode-v2-sdk`, `opencode-v2-api`.

Suggested next steps:
- Put the contract in `src/rpc.ts` and export it as `./rpc`.
- Keep method handlers free of UI concerns; emit events for side effects.