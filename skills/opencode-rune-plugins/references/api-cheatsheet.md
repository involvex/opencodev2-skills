# API cheatsheet (contract 1.19)

Pinned to `anomalyco/opencode-rune@f52088d164309f2898473f490c4baec637c50bca`
(contract 1.19). Distilled index; read the full
[api.md](https://github.com/anomalyco/opencode-rune/blob/f52088d164309f2898473f490c4baec637c50bca/crates/opencode-plugin-spec/docs/api.md)
for complete prop tables.

## Modules

- `require("@opencode/plugin")` → `.contract`, `.defineWindow(setup)`, `.defineApp(setup)`.
- `require("@opencode/ui")` → every `ui.*` constructor plus `.hex(color)` and
  `.each(items, key, version, build)`.
- `require("@rune/signal")` → `.new<T>()` → `ScriptSignal<T>`.
- Global `task`: `.spawn(fn, ...args)`, `.defer`, `.delay(seconds, fn, ...)`,
  `.wait(seconds?)`, `.cancel(handle)`.

## Contexts

- `WindowContext`: `id`, `half`, `contract`, `CreateSignal`, `CreateEditor`,
  `BindHotState`, `services`, `GetService("Name")`, `Disposing`, `FocusChanged`.
- `AppContext`: same minus `CreateEditor`/`FocusChanged`, reduced services,
  only `AddMenubarItem`/`AddServerSource`/`AddMcpTool`.

## Services (window)

`Sessions`, `Models`, `Server`, `Servers`, `Http`, `Process`, `Store`,
`Contracts`, `Console`, `Toast`, `Popover`, `Dialog`, `Tabs`, `Menu`, `Layout`,
`Links`, `Commands`, `Theme`, `App`, `System`, `Notifications`, `Workspace`,
`Diff`, `Terminal`, `Browser`, `Composer`, `Office`, `Updater`, `Diagnostics`,
`Power`, `Qr`, `Images`, `Video`, `Audio`, `I18n`, `WebSocket`, `Plugins`,
`Embeds`, `Windows`, `Timeline`, `Comments`, `Secrets`.

App subset: `Sessions`, `Models`, `Server`, `Servers`, `Http`, `Process`,
`Store`, `Contracts`, `Console`, `Toast`, `Theme`, `App`, `System`,
`Notifications`, `Workspace`, `Terminal`, `Updater`, `Diagnostics`, `Power`,
`Qr`, `Askpass`, `I18n`, `WebSocket`, `Plugins`, `Secrets`.

Key methods:
- `Server.RequestAsync(method, path, body?, options?)`,
  `Server.Resource(path, version, items?, options?)` (render-safe;
  `Resource.generation` goes in the memo version), `Server.Invalidate`,
  `Server.OnEvent(prefix, options?)`.
- `Store.Value(name, default)`, `Store.SessionValue(name, default)`,
  `Store.Memory(name, initial)` → `.Get/.Set/.Version/.Changed` (session:
  `.Get(sessionId)/.Set(sessionId, value)`).
- `Contracts.Provide(id, value)`, `Contracts.Use(id)`, `Contracts.Summary()`
  → `Live.State/.Get/.Generation/.Changed`.
- `I18n.T(key, args?)`, `Has`, `Locale`, `Direction`, `Plural`, `Number`,
  `Date`, `RelativeTime`, `RelativeDay`, `List`, `Changed`.
- `Theme.Current()`, `IsDark`, `Resolve`, `Font`, `Changed`.
- `Layout.TogglePanel/OpenPanel/ClosePanel/OpenSettings/NewDraft/...`.
- `Dialog.Open/Close/IsOpen/ConfirmAsync/AlertAsync/PromptAsync/SelectAsync`.
- `Toast.Show/Info/Success/Error`.
- `Console.Log/Warn/Error/Lines/Clear/Eval`.
- `Commands.Run/Keybind`.
- `Sessions.Get/List/Routed/Changed`.
- `Models.Get/List/SetBadges`.
- `Workspace.ReadFileAsync/WriteFileAsync/PickFileAsync/OpenDocument/WatchPath/...`.

## Contributions (ctx.Add*)

Window: `AddCommand`, `AddPanel`, `AddSetting`, `AddSettingsPage`,
`AddMenuItem`, `AddLinkHandler`, `AddTitlebarItem`, `AddComposerPill`,
`AddCodeBlock`, `AddCodeBlockAction`, `AddSlot`, `AddTheme`, `AddFileViewer`,
`AddServerSource`, `AddDialog`, `AddPopover`, `AddMcpTool`, `AddWindow`.
App: `AddMenubarItem`, `AddServerSource`, `AddMcpTool`. All return
`Contribution` with `.Withdraw()` / `.Refresh()`; `AddServerSource` returns
`ServerSource` with `.SetEntries(entries, ready)` / `.Withdraw()`.

## Signals and rendering

- `Signal.Connect/Once/Wait(Promise)`; `ScriptSignal` adds `.Fire(...)` and
  `.Version()`.
- `View.Memo(key, version, build)`, `View.Handler(callback)`.
- `ui.each(items, key, version, build)` for per-item memoization (0-based
  `ui.virtualList` indices).
- `MemoVersion = string | number | boolean | null | undefined`.

## Semantic tokens

`bg-base`, `text-strong`, `surface-1`, `status-danger`, … plus markdown tokens
`markdown-heading`, `markdown-strong`, `markdown-emph`, `markdown-quote`,
`markdown-code` (with fallbacks). Use `ui.hex("#RRGGBB")` for literals.

## I18n and stores

- Locale files `locales/<tag>.json`: flat string map, `{{name}}` placeholders,
  plural via CLDR categories (`key.one`, `key.other`, fallback to `key.other`
  then `key`).
- Stores: `[[stores]]` with `name` and `scope = "global"|"session"`; create
  with `Store.Value(name, default)` / `Store.SessionValue(name, default)`.

## IDs

Plugin id is lowercase kebab-case (`^[a-z][a-z0-9-]{0,63}$`). Commands publish
as `<plugin>.<id>`. Contribution ids are namespaced by plugin.