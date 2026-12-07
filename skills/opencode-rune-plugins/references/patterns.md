# Patterns (contract 1.19)

CommonJS JavaScript (Psychoscript). Keep the conceptual checks; rename to
`view.Memo`, `changed.Version()`, `Theme.Current().id`, `ui.each`.

## Panel pattern

```js
const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");

module.exports = plugin.defineWindow((ctx) => {
  const Layout = ctx.GetService("Layout");
  const changed = ctx.CreateSignal();
  let title = "";

  ctx.AddCommand({
    id: "open",
    title: "My Plugin: Toggle panel",
    bind: "mod+shift+s",
    slash: { name: "stats" },
    run: () => Layout.TogglePanel("main"),
  });

  ctx.AddPanel({
    id: "main",
    title: "My Plugin",
    render: (view, props) => view.Memo(
      "panel",
      `${props.sessionId}:${changed.Version()}:${ui.Theme?.Current?.() ?? ""}`,
      () => ui.col({ w: "full", pad: 16, gap: 12, fill: "bg-base" }, [
        ui.text(title || "Hello", { size: 12, color: "text-weak" }),
      ])
    ),
  });
});
```

Checklist: CommonJS `require`/`module.exports`; memo version includes theme,
locale, session id, signal version, local state; state update before `Fire()`;
handler uses `view.Handler`; no yield in render; colors are token names or
`ui.hex("#RRGGBB")`.

## App half pattern

```js
const plugin = require("@opencode/plugin");

module.exports = plugin.defineApp((ctx) => {
  const App = ctx.GetService("App");
  const Contracts = ctx.GetService("Contracts");
  Contracts.Provide("my-plugin", { version: App.Version });
  ctx.AddMenubarItem({ id: "open", label: "My Plugin", run: () => {} });
  ctx.Disposing.Connect(() => { /* cleanup */ });
});
```

Use for: process-wide state, contracts, menubar, processes. App half has no
window UI services; keep it small; window halves consume contracts via
`Contracts.Use("my-plugin")`.

## Module pattern

```js
// format.js
module.exports = {
  int(n) { return String(Math.round(n)); },
};
```

```js
// init.js
const format = require("./format");
```

## Async work pattern

```js
const Server = ctx.GetService("Server");
const changed = ctx.CreateSignal();

Server.OnEvent("session.updated").Connect((event) => { changed.Fire(); });

function refresh(sessionId) {
  task.spawn(async () => {
    const res = await Server.RequestAsync("GET", `/api/session/${sessionId}`);
    if (res.ok) changed.Fire();
  });
}
```

Render callbacks must be synchronous; read cached data there via
`Server.Resource`. `task.delay` and `await task.wait` cost no CPU while waiting.

## State pattern

| State | Use |
|---|---|
| Saved with the app, shared by every window | `Store.Value` / `Store.SessionValue` (declare under `[[stores]]`) |
| Text the user types | `ctx.CreateEditor` with `ui.field` |
| Plain JS objects | Locals in setup; `ctx.BindHotState` carries them across hot reload |

## I18n pattern

```js
const I18n = ctx.GetService("I18n");
ui.text(I18n.T("stats.title"));
ui.text(I18n.T("calls", { count: calls.length }));
ui.text(I18n.Number(cost, { style: "currency" }));
```

Catalog per language in `locales/<id>.json`, flat objects with `{{name}}`
placeholders and CLDR plural forms (`key.one`, `key.other`).

## Long lists

Use `ui.virtualList` with 0-based indices (`0..count-1`), `renderRow`,
`rowKey`, `rowVersions`, `scrollToIndex`. Heavy views are native nodes:
`ui.terminalSurface`, `ui.browserSurface`, `ui.codeView`, `ui.diffView`,
`ui.fileTree`, `ui.markdown`, `ui.genUi`.<|end|>