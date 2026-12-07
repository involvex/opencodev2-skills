---
name: opencode-v2-plugins-tui
description: Build OpenCode terminal UI plugins with @opencode/plugin/tui. Use when adding commands, routes, slots, Markdown renderers, or keymap layers to the TUI.
---

# OpenCode V2 TUI Plugins

Docs: https://opencode.ai/docs/build/plugins/cli/.

Written against CLI v2.4.5.

## Packages and imports

```ts
import { Plugin } from "@opencode/plugin/tui"; // resolved at runtime, no absolute path needed
```

TUI-only packages go in `cli.json`. A package configured in `opencode.json(c)`
that also ships `./tui` does **not** need a duplicate entry in `cli.json`;
OpenCode Desktop loads GUI parts of plugins listed in the global
`opencode.jsonc`.

## Entry shape

```ts
export default Plugin.define({
  id: "my-tui-plugin",
  // ...
});
```

## Context APIs

- `context.data.*` — reactive app data.
- `context.keymap.layer(() => ({ mode, priority, commands, bindings, target }))`
  — register keymap layers.
- `context.ui.router.register` / `context.ui.router.navigate` — routes.
- `context.ui.slot` (including `session.panel`) and
  `context.ui.panel.open` / `.close` / `.current`.
- `context.attention.notify` — attention notifications.
- `context.storage.store` / `context.storage.memory` — persisted and in-memory
  state.
- `usePlugin()` — access the plugin instance in components.
- `context.client.rpc(Acme)` — typed RPC to a server plugin (see
  `opencode-v2-rpc`).

## Markdown renderers

```ts
context.markdown.registerCodeBlockRenderer("acme", (_token, render) =>
  render.defaultRender()); // returns an unregister function

context.markdown.registerInlineMathRenderer((tex) => "π"); // returns one row of text or undefined
```

- Streamed code blocks render only after the closing fence.
- First contributor wins for a given language.
- `registerCodeBlockRenderer` replaces Mermaid for that language.
- `registerInlineMathRenderer` returns one row of text or `undefined`; the last
  plugin wins. `$$…$$` and `\[…\]` route to the `math` code-block renderer.

## OpenTUI notes

- 0.6 owner arg: `SyntaxStyle.fromStyles(..., context.renderer.nativeScene)`.
- `getLayoutNode()` was removed → use `getMaxWidth()` / `getLayout()` /
  `invalidateIntrinsicSize()`.
- TUI plugins require OpenTUI 0.7+ (0.8 in v2.2.3, 0.9.4 in v2.4.0).

## Related skills

`opencode-v2-plugins` (server part), `opencode-v2-plugins-gui`,
`opencode-v2-plugins-effect`, `opencode-v2-rpc`, `opencode-v2-client`.

Suggested next steps:
- Keep the TUI part thin; push state and logic into the server part or RPC.
- Test keymap layers and slots in a real terminal session.