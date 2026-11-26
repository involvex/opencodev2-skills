# Rune Plugin Patterns

Based on pinned samples: `session-stats`, `goal`, `workbench`, `wsl-lite` at `anomalyco/opencode-rune@987d4752ee0e9dbc289d30b0e92d97e3a8fd5e10`.

## 1. Basic window panel + command + setting

Use for: local UI state, a panel, a command, a setting. See `session-stats`.

```luau
--!strict
local plugin = require("@opencode/plugin")
local ui = require("@opencode/ui")

return plugin.defineWindow(function(ctx)
  local I18n = ctx:GetService("I18n")
  local Layout = ctx:GetService("Layout")
  local Store = ctx:GetService("Store")
  local Theme = ctx:GetService("Theme")

  local show = Store:Value("show-hint", true)
  local changed = ctx:CreateSignal()
  local count = 0

  ctx:AddCommand({
    id = "open",
    title = I18n:T("command.open"),
    section = "session",
    slash = { name = "my-plugin" },
    requiresSession = true,
    run = function() Layout:TogglePanel("main") end,
  })

  ctx:AddSetting({
    id = "show-hint",
    title = I18n:T("setting.show-hint.title"),
    render = function(view)
      return view:Memo("s", `{show:Get()}:{I18n:Locale().id}`, function()
        return ui.switch({
          key = "show-hint",
          checked = show:Get(),
          onChange = view:Handler(function(ev)
            show:Set(ev.checked == true)
            changed:Fire()
          end),
        })
      end)
    end,
  })

  ctx:AddPanel({
    id = "main",
    title = I18n:T("panel.title"),
    icon = "info",
    render = function(view, props)
      local v = `{changed:Version()}:{I18n:Locale().id}:{Theme:Current().id}:{props.sessionId}`
      return view:Memo("p-" .. props.sessionId, v, function()
        return ui.col({ w = "full", h = "full", fill = "bg-base", pad = 16, gap = 12 }, {
          ui.text(I18n:T("panel.title"), { size = 15, weight = "semibold", color = "text-strong" }),
        })
      end)
    end,
  })
end)
```

Checklist: `--!strict`; memo version includes theme/locale/session/signal; state update before `Fire()`; handler uses `view:Handler`; no yield in render.

## 2. Dialog module

Use for: modal forms/details owned by the host overlay. See `session-stats/dialog.luau`.

```luau
local ui = require("@opencode/ui")
local dialog = {}

function dialog.register(ctx: WindowContext)
  local Dialog = ctx:GetService("Dialog")
  local I18n = ctx:GetService("I18n")
  local name = ctx:CreateEditor("")

  ctx:AddCommand({ id = "dialog", title = I18n:T("command.dialog"), run = function() Dialog:Open("main") end })

  ctx:AddDialog({
    id = "main",
    size = "normal",
    render = function(view)
      return view:Memo("dlg", `{I18n:Locale().id}:{name:Version()}`, function()
        return ui.col({ w = "full", gap = 12, pb = 16 }, {
          ui.dialogHeader({ title = I18n:T("dialog.title"), description = I18n:T("dialog.description") }),
          ui.col({ px = 16, gap = 12 }, {
            ui.field({ key = "name", editor = name, label = I18n:T("dialog.name") }),
            ui.row({ w = "full", justify = "end", gap = 8 }, {
              ui.button({ key = "cancel", text = I18n:T("dialog.cancel"), variant = "ghost",
                onPress = view:Handler(function() Dialog:Close() end) }),
              ui.button({ key = "save", text = I18n:T("dialog.save"), variant = "primary",
                disabled = name:Text() == "",
                onPress = view:Handler(function() Dialog:Close() end) }),
            }),
          }),
        })
      end)
    end,
    onDismiss = function() name:SetText("") end,
  })
end

return dialog
```

Use `ctx:CreateEditor` for host-owned text state. Reset editor in `onDismiss` if needed.

## 3. App half

Use for: process-wide state, contracts, menubar, processes. See `workbench/app.luau`.

```luau
--!strict
local plugin = require("@opencode/plugin")

return plugin.defineApp(function(ctx)
  local App = ctx:GetService("App")
  local Contracts = ctx:GetService("Contracts")
  local I18n = ctx:GetService("I18n")
  local Toast = ctx:GetService("Toast")

  Contracts:Provide("my-plugin", { version = App.Version })

  ctx:AddMenubarItem({
    menu = "help",
    id = "about",
    label = I18n:T("app.about"),
    run = function() Toast:Info(I18n:T("app.about")) end,
  })

  ctx.Disposing:Connect(function()
    -- release processes/sockets/files you started
  end)
end)
```

App half has no window UI services. Keep it small; window halves consume contracts via `Contracts:Use<T>(id)`.

## 4. Module splitting

- `init.luau` / `app.luau` require modules with `@self/<module>`.
- Child modules require siblings with `./<sibling>`.
- Keep pure formatting/helpers in plain modules (easy to test/reuse).
- Pass `ctx` or specific services into module `register/setup` functions; don't capture global host state.

## 5. Hot reload state

```luau
local state = { count = 0 }
ctx:BindHotState(function()
  return { count = state.count }
end, function(saved)
  if type(saved) == "table" and type(saved.count) == "number" then
    state.count = saved.count
  end
end)
```

Only persist plain Luau data. Recreate signals/editors/services through ctx on reload.

## 6. Server/resource reads

- In renders: `Server:Resource(...)` or resource-backed values; never yield.
- In handlers/tasks: `*Async` methods are fine.
- Gate expensive work; debounce signals where host APIs support it (see samples like `workbench`).

## 7. Stores

Declare every store in `plugin.toml`:

```toml
[[stores]]
name = "show-hint"
scope = "global"
```

Use `Store:Value("show-hint", true)` or `Store:SessionValue(sessionId, name, default)`. Declaration is documentation/search metadata; undeclared stores still exist in memory but are harder to review.
