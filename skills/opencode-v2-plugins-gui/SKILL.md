---
name: opencode-v2-plugins-gui
description: Build OpenCode Desktop GUI plugins with @opencode/plugin/gui. Use when adding panels, commands, settings pages, slots, IPC, icons, themes, code blocks, or Electron/main-process integrations for the desktop app.
---

# OpenCode V2 GUI Plugins (Desktop)

> Legacy Electron path. The Rust desktop (Rune) takes plain-JS plugins from a
> `gui/` folder (see `opencode-rune-plugins`); this skill covers the old
> Electron `gui-experimental` bundle only.

Docs: https://opencode.ai/docs/build/plugins/gui. GUI plugins are experimental
(`gui-experimental`). They can ship alongside server/TUI parts in one package.

Written against CLI v2.4.5.

## Package layout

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
  "dependencies": { "@opencode/plugin": "latest" },
  "devDependencies": {
    "vite": "^7.0.0",
    "vite-plugin-solid": "^2.11.0",
    "solid-js": "^1.9.0",
    "electron": "^X.Y.Z",
    "@types/node": "^X.Y.Z"
  }
}
```

Install dev deps with `bun add -d vite vite-plugin-solid solid-js electron @types/node`.

- GUI takes the plugin id from the server part's id, else the package name (or a
  local directory's name for a local dir without a name). Read as `ctx.id`.
- A package with a GUI part and no server part uses its package name as the id.
- Desktop loads only global `opencode.jsonc` (not `cli.json`).
- A TUI-only package listed in `cli.json` must also be listed in
  `opencode.jsonc` once it adds `./gui-experimental`.
- A plugin whose server part fails to load has no GUI.
- One bundle serves both processes; the app loads it from its own background
  server.

## Entry and two processes

```tsx
import { shell } from "electron";
import { Plugin } from "@opencode/plugin/gui";

export default Plugin.define({
  setup(ctx) {
    // Window: Solid, ctx.layout, ctx.add(Command, ...)
  },
  main(ctx) {
    // Main (Electron): Node/Electron, ctx.windows
    ctx.windows.on("open", () => shell.beep());
  },
});
```

- `setup` runs in every desktop window; `main` runs once in the Electron main
  process. Both evaluate the same file; placeholders exist for the other
  process' modules.
- `Plugin.define` is the same in both; window-only exports (`Command`,
  `bindPlugin`, `createKeyed`, `createLatest`) are `undefined` in main.
- The main SDK (`@opencode/plugin/gui`) exports the same `Plugin`, `Store`,
  `Ipc`, `Contract`, `Registry` for main-process code.
- Window `setup` **cannot be async** (Solid owner) — use `createKeyed`/
  `createLatest`. `main` **may be async** and may return/resolve cleanup.

## Definition

```ts
import { Schema } from "effect";
import { Plugin, Store } from "@opencode/plugin/gui";

export const definition = Plugin.define({
  os: ["macos", "linux"], // omit for all
  stores: {
    prefs: Store.global(Schema.Struct({ enabled: Schema.Boolean }), { enabled: true }),
  },
  i18n: {
    en: { title: "Acme", "command.open": "Open Acme" },
    de: { title: "Acme", "command.open": "Acme öffnen" },
  },
  icons: {
    logo: "..." // raw SVG string imported with ?raw
  },
  setup(ctx) { /* window */ },
  main(ctx) { /* main */ },
});
```

- `ctx.id` is prefixed on all ids created by the plugin.
- `os` restricts OS (plugin won't load if not matching).
- `stores` declared here, read as `ctx.stores.<key>`.
- `i18n` inline; English fills missing keys. `ctx.t(key, params)`,
  `ctx.plural(key, count)`; in window also reads app `common.*`. In main,
  missing returns the key.
- `icons`: `import logo from "./icons/logo.svg?raw"; icons: { logo }`;
  `ctx.icons.logo`; `ctx.ui.Icon name={...}`. Add `"vite/client"` to tsconfig
  `types`. SVG uses `currentColor`, 16px grid, `animate`/`animateTransform`,
  reduced-motion first frame. Stored name is `<plugin id>:<name>`.
- Can split: declare separately, type setups with `Plugin.Setup<typeof definition>`,
  `Plugin.MainSetup`. Types: `Plugin.Declarations`, `Plugin.Definition`,
  `Plugin.Cleanup`.

## Build (Vite preset)

```ts
import { defineConfig } from "vite";
import { gui } from "@opencode/plugin/gui/vite";

export default defineConfig({ plugins: [gui()] });
```

```bash
vite build        # or vite build --watch for dev
```

Preset:
- Compiles Solid JSX via `vite-plugin-solid`.
- Emits single CommonJS file, inlines dynamic `import()`.
- Externalizes app shared modules, Electron, Node built-ins; bundles rest.
- Fails on other `effect/*`, `solid-js/*`, `@opencode/*` not provided — import
  from the shared entry.

Options: `gui({ entry: "src/desktop.tsx", outFile: "dist/desktop.cjs" })`
(defaults: `src/gui.tsx` -> `dist/gui-experimental.cjs`).

### Shared modules

- Both: `effect`, `@opencode/plugin/gui`, `@opencode/plugin/gui/main`,
  `@opencode/plugin/rpc`, `@opencode/schema/rpc`, `@opencode/client`,
  `@opencode/client/effect`.
- Windows only: `solid-js`, `solid-js/web`, `solid-js/store`,
  `@opencode/client/solid`, `@opencode/plugin/gui/{file,review,browser}`.
- Main only: `electron`, Node built-ins.

## Context and APIs

Shared: `ctx.options`, `ctx.client` (server RPC), `ctx.app`
(`{name, version, channel, platform, packaged}`), `ctx.signal`, `ctx.icons`.
Registries/tokens: `ctx.add`, `ctx.list`, `ctx.provide`, `ctx.use`, `ctx.main`.
i18n: `ctx.t`, `ctx.plural`.
Host: `ctx.layout`, `ctx.sessions`, `ctx.screen`, `ctx.servers`, `ctx.storage`,
`ctx.dialogs`, `ctx.toast`, `ctx.attention`, `ctx.tabs`, `ctx.keybinds`,
`ctx.commands`, `ctx.links`, `ctx.embeds`, `ctx.ui`, `ctx.system`, `ctx.desktop`,
`ctx.locale`, `ctx.appearance`, `ctx.router`, `ctx.workspaces`.

In components use `usePlugin<typeof definition>()`. Wrap provided components with
`bindPlugin()` when passed to contracts.

Main process adds: `ctx.log.write`, `ctx.serverEndpoints` (`get(id)` with
`"sidecar"`), `ctx.cli`, `ctx.onCleanup`, `ctx.windows`,
`ctx.embeds.create(view, window)` with `<ctx.embeds.View id={embedId} visible
radius={8} />` and `ctx.embeds.capture`.

## Contracts, IPC, registries

### Contracts (window<->window)

```ts
import type { JSX } from "solid-js";
import { Contract } from "@opencode/plugin/gui";

export interface AcmeBadge { Badge(props:{label:string}): JSX.Element; count(): number }
export const AcmeBadge = Contract.define<AcmeBadge, "acme.badge">("acme.badge");
```

Provide: `ctx.provide(AcmeBadge, { Badge: bindPlugin((p)=>...), count: ()=>42 })`
(withdraw via returned cleanup). Consume: `const badge = ctx.use(AcmeBadge)`
returns accessor `() => Live<T>`; read
`live.status === "active" ? live.value... : fallback`.

Token/id rule: a plugin may provide only tokens whose id is its own id or
`<id>.<name>`; `ctx.provide` throws otherwise. `Live<T>` is
`{status:"pending"}` | `{status:"active", value, generation}` |
`{status:"inactive", reason:"disabled"|"failed"}`.

### IPC (main<->window)

```ts
import { Schema } from "effect";
import { Ipc } from "@opencode/plugin/gui";

export const KeepAwake = Ipc.define({
  id: "acme.awake",
  methods: {
    screenActive: { output: Schema.Boolean },
    setScreenActive: { input: Schema.Boolean },
  },
});
```

Main provides: `ctx.provide(KeepAwake, impl)`. Window calls:
`const awake = ctx.main(KeepAwake); await awake.setScreenActive(true)`. Others
can `ctx.use(KeepAwake)`. `ctx.main` throws for an `Ipc` outside your id.

### Registries (plugin-owned lists)

```ts
export const Exporter = Registry.define<Exporter>("acme.exporter");
ctx.add(Exporter, () => ({ id:"gist", title: ctx.t("exporter.gist"), run:(t)=>upload(t) }));
const exporters = () => ctx.list(Exporter);
```

## Window contributions

- **Command**: palette/shortcuts/`/` menu. `run` can return `false` to pass the
  key through. `bind`, `slash`, `enabled` reactive, `scope`/`editable`.
  Adds `keywords`, `section` (`general|session|navigation|model|terminal|prompt`),
  `slash.after`, `hidden`, `suggested`, `featured`.
- **Panel** (`region:"side"`): tabs, can move to bottom pane. `list` returns
  tabs (stable objects), `render(props:{tab,session,screen})`,
  `focus/enter/close/closed/restore/normalize`. `mobile`, `wide`, `transient`.
  Adds `width: number | "narrow"`, `ctx.layout.side.width(panel)` /
  `.resize(panel, width)`, `mobile.cached`, `pinned`, `draggable`, `closable`,
  `fallback`, `group`, `missing`, `hidden`, `file`, `tabbable`. Reopen closed
  tabs via `closed`/`restore`.
- **SettingsPage**: in Settings, or section on host page. `page: "general" |
  "servers"`, `section: "general"`, `SettingsLayout`/`SettingsSection`/
  `SettingsRow`, `entries` for search, `render({target})`, `renderActions`.
- **Slot**: `window.bottom`, `session.header`, `session.location.menu`,
  `session.panel.end`. `order` controls sorting.
- **MenuItem**: in `session.panel`, `server.add`, `server.row`. Can be primary
  launcher.
- **TitlebarItem**: pill button with hover label, `busy`/`pressed`.
- **ComposerPill**: status pill above composer per session (menu or click).
  `show(input)` returns view or `undefined`.
- **LinkHandler**: handle local/custom links by `match`/`open`/`exists`,
  `priority`. Link fields: `href`, `origin`, `exact`, `background`, `base`,
  `session`. Without `exists`, `ctx.links.exists` answers `false`.
- **Server**: contribute server connections (multi-process aware). `ready`,
  entries with `http`, `reconnect(signal)`, `connect`/`remove`, optional
  `row`/`cover`. States: `stopped|starting|auth|ready|failed|incompatible`;
  `ServerRow.health()` / `Indicator` / `Items()` / `remove()`.
- **Style**: inject CSS string (`ctx.add(Style, css)` with
  `import css from "./panel.css?inline"`).
- **CodeBlock**: `languages`, `render({code, language, session})`; streamed
  blocks render only after the closing fence; first contributor wins; replaces
  Mermaid.
- **CodeBlockAction**: `id`, `languages`, `icon`, `title`, `order`, `run`.
- **Theme**: JSON theme file (`name`, `id`, `light`/`dark` with `palette` or
  `seeds` plus `overrides`); keyed `<plugin id>:<theme id>`. The same format
  as the app's own theme files.
- **FileViewer**: `id`, `title`, `extensions`, `render`.

## Main process (`main(ctx)`)

Runs once in Electron main. Use for:
- Native menu items via main registries (e.g. `MenubarItem` from
  `@opencode/plugin/gui/main`).
- `WebContentsView` embeds.
- `Ipc` implementations with `ctx.provide(Ipc, impl)`.
- Node/Electron APIs, windows management via `ctx.windows`.
- Typed contracts exposed to windows.

Remember: in main, window-only exports are undefined; use the main SDK from
`@opencode/plugin/gui/main` for main-specific registries. After an `await`,
return if `ctx.signal` aborted.

## Development tips

- `vite build --watch` reloads GUI in every window and main process (server
  entry not restarted). Changing options reloads the plugin.
- Local dir with `name`+`exports` resolves `./gui-experimental`; else root
  `gui-experimental.cjs`/`.js`. Must be `.cjs` or `.js`.
- Plugin disabled in Settings > Extensions > Plugins; remove from
  `opencode.jsonc` or `opencode plugin remove`.
- If plugin id is reserved/nested/under the `opencode` namespace, GUI won't load.
- Keep module scope light; do expensive work in components, `createKeyed`,
  `createLatest`.
- For components passed across plugin boundaries, use `bindPlugin()` and annotate
  props.
- In panel `render`, don't destructure `props.session/tab` at top — read as
  getters (they update in place).
- Host APIs are safe before mount (defaults/queued writes).
- Installed package GUI changes only with its version; `opencode plugin update`
  replaces the GUI once the update finishes; the Reload button in
  Settings > Extensions > Plugins loads again after a failure.

## Quick checklist

- [ ] Add `./gui-experimental` export pointing to built `.cjs`
- [ ] Add `./rpc` export if the plugin exposes typed methods
- [ ] `vite.config.ts` uses `gui()` preset
- [ ] `src/gui.tsx` default-exports `Plugin.define({ setup?, main? })`
- [ ] Declare `os`, `stores`, `i18n`, `icons` as needed
- [ ] Use shared modules only as allowed; bundle others
- [ ] Put tokens in `contract.ts`, use `Contract`/`Ipc`/`Registry`
- [ ] For cross-plugin components use `bindPlugin()`
- [ ] Test in desktop app with local dir + watch

## Related skills

`opencode-v2-plugins` (Promise server API), `opencode-v2-plugins-tui`,
`opencode-v2-plugins-effect`, `opencode-v2-rpc`, `opencode-v2-client`,
`opencode-rune-plugins` (Rust desktop `gui/` plugins — prefer for new desktop UI).

Suggested next steps:
- Run `vite build --watch` against a local dir and verify in the desktop app.
- Add `./rpc` and a contract once the plugin exposes typed methods.