# Rune Plugin API Cheatsheet

Pinned to `anomalyco/opencode-rune@987d4752ee0e9dbc289d30b0e92d97e3a8fd5e10` (contract 1.11). This is a distilled index; read the full [api.md](https://github.com/anomalyco/opencode-rune/blob/987d4752ee0e9dbc289d30b0e92d97e3a8fd5e10/crates/opencode-plugin-spec/docs/api.md) for complete prop tables.

## Entry

```luau
local plugin = require("@opencode/plugin")
local ui = require("@opencode/ui")

return plugin.defineWindow(function(ctx) ... end)
return plugin.defineApp(function(ctx) ... end)
```

## Window ctx (common fields)

| Field | Notes |
|---|---|
| `PluginId`, `WindowId` | identity |
| `Disposing: Signal<()>` | fires on unload/reload/close; connections auto-disconnect |
| `CreateSignal<T...>() -> ScriptSignal<T...>` | plugin-fired signal; has `:Version()` |
| `CreateEditor(initial?) -> Editor` | host-owned text field; stable across hot reload by creation order |
| `BindHotState(save, load)` | plain Luau state across hot reload |
| `GetService(name)` | window-safe service |
| `Add*` | `AddCommand`, `AddKeybind`, `AddSetting`, `AddSettingsPage`, `AddPanel`, `AddStatusItem`, `AddSidebarItem`, `AddTitlebarItem`, `AddTitlebarMenu`, `AddContextMenuItem`, `AddToolCall`, `AddDialog` |

App ctx: same base, no window-only UI contributions; has `AddMenubarItem`. App-safe services only.

## Services (window)

`Sessions`, `Models`, `Server`, `Servers`, `Http`, `Process`, `Store`, `Contracts`, `Console`, `Toast`, `Popover`, `Dialog`, `Menu`, `Layout`, `Links`, `Commands`, `Theme`, `App`, `System`, `Notifications`, `Workspace`, `Diff`, `Terminal`, `Browser`, `Composer`, `Office`, `Updater`, `Diagnostics`, `Power`, `Qr`, `Images`, `I18n`.

## Services (app-only subset)

App-safe: `Sessions`, `Models`, `Server`, `Servers`, `Http`, `Process`, `Store`, `Contracts`, `Console`, `Toast`, `Theme`, `App`, `System`, `Notifications`, `Workspace`, `Terminal`, `Updater`, `Diagnostics`, `Power`, `Qr`, `Askpass`, `I18n`. Not in app: `Popover`, `Dialog`, `Menu`, `Layout`, `Links`, `Commands`, `Diff`, `Browser`, `Composer`, `Office`, `Images`, and window-only UI.

## Key service methods

- `Store:Value(name, default)` / `Store:SessionValue(sessionId, name, default)` -> `StoreValue<T>` with `:Get()`, `:Set(v)`.
- `Theme:Current()` has `id`; include in memo versions for visual renders.
- `I18n:T(key, args?)`, `I18n:Locale()` has `id`, `I18n:Has(key)`.
- `Layout:TogglePanel(id)`, `Layout:OpenSettings(id?)`.
- `Toast:Info/Success/Warning/Error(...)`.
- `Dialog:Open(id)`, `Dialog:Close()`.
- `Contracts:Provide(id, value)`, `Contracts:Use<T>(id)`.
- `Server:Resource(...)` for render-safe reactive reads; `*Async` for handlers/tasks.

## UI

Constructors return `UiNode`. Every `ui.*` takes `UiLayoutProps` (layout/spacing/a11y). Common: `key`, `w/h` (`number|"full"`), `min/max`, `grow/shrink`, `pad/px/py/pt/pr/pb/pl`, `gap`, `fill`, `color`, `border`, `radius`, `opacity`, `visible`, `onPress`, `onHover`, `onRightClick`, `role`, `label`, `testId`.

Core constructors: `ui.row`, `ui.col`, `ui.box`, `ui.frame`, `ui.spacer`, `ui.divider`, `ui.text`, `ui.icon`, `ui.image`, `ui.video`, `ui.metric`, `ui.shimmer`, `ui.keybind`, `ui.button`, `ui.iconButton`, `ui.switch`, `ui.checkbox`, `ui.radio`, `ui.field`, `ui.textarea`, `ui.slider`, `ui.select`, `ui.popover`, `ui.tooltip`, `ui.badge`, `ui.dialogHeader`, `ui.settingsRow`, `ui.settingsPage`, `ui.skeleton`.

Helpers: `ui.hex("#RRGGBB")`, `ui.rgba(...)` (see api.md), `view:Memo(id, version, build)`, `view:Each(...)`, `view:Handler(fn)`.

## Selected prop specs

- `UiButtonProps`: `text`, `icon?`, `variant?` (`neutral|contrast|primary|ghost|ghost-muted|danger|secondary`), `size?` (`small|normal|large|icon`), `disabled?`, `onPress?`.
- `UiSwitchProps`: `key`, `label?`, `checked`, `disabled?`, `onChange` gets event with `checked`.
- `UiFieldProps`: `key`, `editor: Editor`, `label?`, `placeholder?` (string), `onChange?`, `clearable?` (depends on host contract; check api), `disabled?`.
- `UiDialogHeaderProps`: `title`, `description?`, `badge?`, `hideClose?`, `wrapTitle?`.
- `PanelSpec`: `id`, `title`, `description?`, `icon?`, `order?`, `mobile? {title,order,kind,icon}`, `render(view, props: PanelProps)`.
- `PanelProps`: has `sessionId` (and other panel context; see api.md).
- `DialogSpec`: `id`, `title?`, `size?` (`normal|tall|large|x-large`; `small/medium` deprecated), `layer?` (`standard|elevated`, default elevated), `render(view, props)`, `onDismiss?`.
- `CommandSpec`: `id`, `title`, `description?`, `keywords?`, `group?`, `order?`, `section?` (`general|session|navigation|model|terminal|prompt`), `slash? {name, arguments?, after?}`, `requiresSession?`, `run`.
- `SettingSpec`: `id`, `title`, `description?`, `keywords?`, `render(view)`.
- `SettingEntry` (search): `id`, `title`, `description?`, `keywords?`.
- `SettingsPageSpec`: `id`, `title`, `description?`, `icon?`, `page?` (host page id for section), `about?`, `entries?`, `render(view, props)`, `renderActions?`.
- `MenubarItemSpec`: `menu` (`MenubarMenu`), `id`, `label`, `order?`, `bind?`, `enabled?`, `run`.

## Semantic color tokens

Background: `bg-base`, `bg-weak`, `bg-strong`. Surface: `surface-1..4`, `surface-hover`, `surface-press`, `surface-selected`, `surface-inverse`. Text: `text-strong`, `text-base`, `text-weak`, `text-weaker`, `text-muted`, `text-faint`, `text-chrome`, `text-on-accent`, `text-interactive`. Icon: `icon-strong/base/weak/weaker/on-accent`. Border: `border-strong/base/weak/focus`. Accent: `accent`, `accent-hover`, `accent-subtle`. Status: `status-success/warning/danger/info`, `status-*-bg`, `status-danger-strong`. Avatar tokens also exist. Use `ui.hex()` for literal colors.

## Enums (common)

- `DialogSize`: `normal`, `tall`, `large`, `x-large` (`small/medium` deprecated aliases).
- `DialogLayer`: `standard`, `elevated`.
- `ButtonVariant`: `neutral`, `contrast`, `primary`, `ghost`, `ghost-muted`, `danger`, `secondary`.
- `CommandSection`: `general`, `session`, `navigation`, `model`, `terminal`, `prompt`.
- `PanelMobileKind`: `tab`, `menu`, `drawer`.
- `StoreScope`: `global`, `session`.
- `UiAlign`: `start`, `center`, `end`, `stretch`.
- `UiJustify`: `start`, `center`, `end`, `between`.
- `UiDirection`: `col`, `row`, `box`.

## .luaurc note

Upstream samples use `require("@opencode/plugin")`. In opencode-rune, `plugins/.luaurc` maps `opencode` -> `./types` (so `@opencode/*` resolves). Older prose may mention `@opencode/*`; the working alias key is `opencode`. For standalone folders, point the alias at your types location. If type resolution fails, check both the alias key and the types path.
