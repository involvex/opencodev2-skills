---
name: opencode-v2-config
description: Write native V2 opencode.json configuration. Use when creating or migrating server/project config, agents, permissions, policies, providers, MCP servers, skills, or plugins entries.
---

# OpenCode V2 Configuration

Docs: https://opencode.ai/docs/config/, https://opencode.ai/docs/migrate-v1/,
https://opencode.ai/docs/agents/, https://opencode.ai/docs/permissions/,
https://opencode.ai/docs/policies/, https://opencode.ai/docs/mcp-servers/,
https://opencode.ai/docs/models/, https://opencode.ai/docs/skills/,
https://opencode.ai/docs/tools/, https://opencode.ai/docs/compaction/,
https://opencode.ai/docs/warming/. Schema: https://opencode.ai/config.json.

Written against CLI v2.4.5.

## Files and merge order

JSON or JSONC. Locations (merged farthest-ancestor-first, `.opencode/` variants
override direct ones; system config has highest precedence for settings):

```text
/Library/Application Support/opencode/opencode.json(c)   macOS (system)
/etc/opencode/opencode.json(c)                          Linux (system)
%ProgramData%\opencode\opencode.json(c)                 Windows (system)
/Library/Managed Preferences/.../ai.opencode.managed.plist  macOS MDM (system)
~/.config/opencode/opencode.json(c)                     global
<project>/opencode.json(c)                              project
<project>/.opencode/opencode.json(c)                    project (higher precedence)
```

OpenCode searches from the current directory up to the filesystem root: it
first merges direct `opencode.json(c)` files from the farthest directory to the
closest, then merges files inside `.opencode` directories in the same order.

Terminal-only settings (theme, keybinds) belong in `~/.config/opencode/cli.json`,
never in `opencode.json`. V2 replaces layered V1 `tui.json(c)` files with a
single global terminal client config; once `cli.json` exists, edits to
`tui.json` are ignored and the background service does not load it.

## V1 -> V2 renames (apply exactly these)

| V1 | V2 |
|---|---|
| `agent` map | `agents` map (`prompt`->`system`, `disable`->`disabled`, `permission`->`permissions[]`, drop `tools`/`options:{}`) |
| `mode` map | `agents` entries with `mode: "primary"` |
| `permission: {tool: effect}` | `permissions: [{action, resource, effect}]` ordered, last match wins |
| `bash` / `task` actions | `shell` / `subagent` (`write`/`patch` -> `edit`) |
| `bash(cmd)` keys | `{action:"shell", resource:"cmd *", effect}` (broad first, specific exceptions last) |
| `command` map | `commands` map (`subtask`->`subagent`) |
| `provider` map | `providers` (`npm`->`package`, `api`->`settings.baseURL`, `options`->`settings`) |
| `plugin` array | `plugins` array; `["pkg", opts]` tuple -> `{package, options}` |
| `autoupdate` bool | `update`: `"auto"` / `"notify"` / `"disable"` (default `"notify"`, global config only; project values ignored) |
| `small_model` | `agents.title.model` |
| `skills: {paths, urls}` | `skills: [...]` single array (dirs + HTTP catalog URLs) |
| flat `mcp: {name: {...}}` | `mcp: {servers: {...}}` (`enabled`->inverse `disabled`) |
| `experimental.mcp_timeout` | `mcp.timeout: {startup, catalog, execution}` |
| `compaction.preserve_recent_tokens` | `compaction.keep.tokens` (drop `prune`, `tail_turns`) |
| `compaction.reserved` | `compaction.buffer` (number or `"15%"`) |
| `snapshot` / `attachment` / `reference` | `snapshots` / `media` / `references` |
| `"model": "provider/model"` | top-level default model (same syntax, recommended to set) |

Provider/model detail: AI SDK packages get the `aisdk:` prefix; `options` split into
`settings`, `headers`, `body`; `options.setCacheKey` -> `compatibility.supportsPromptCacheKey`;
legacy IDs `azure-cognitive-services` -> `azure`, `google-vertex-anthropic` -> `google-vertex`;
model `id` -> `modelID`; `tool_call`/`modalities` -> `capabilities.tools`/`.input`/`.output`;
`status: "deprecated"` -> `disabled: true`; `cache_read`/`cache_write` -> `cache.read`/`cache.write`;
variants object -> array with `id`; `maxSteps` -> `steps`; `variant` joins the ref as
`provider/model#variant`; root `model` does not retain a `#variant`.

Agent frontmatter (V2): `permissions`, `request`, `system`, `disabled`; `request.body`
fields are kept but not sent to the model (use a model variant). V2 command/agent files
live in `.opencode/commands/<name>.md` and `.opencode/agents/<name>.md`, which support
an optional `name` frontmatter field for the agent ID.

## Drop (intentionally unsupported, warn if kept)

`server`, `layout`, `theme` (in opencode.json), non-hex agent `color`,
`continue_loop_on_deny`, V1 `web`/`tui` concepts, `logLevel` (use `OPENCODE_LOG_LEVEL`),
top-level `subagent_depth` (use `experimental.subagent_depth`), V1 agent `name`,
enabled-only MCP entries without `type`, V1 experimental `batch_tool`/`openTelemetry`/
`primary_tools`/`continue_loop_on_deny`, V1 provider `id`/`whitelist`/`blacklist`,
non-`deprecated` `status`, boolean `interleaved`. `lsp` is accepted but not run.
`disabled_providers`/`enabled_providers` have no native field — use the `policies`
top-level key with `provider.use` instead (or keep V1 syntax, accepted without warning).

## Permissions and policies

`permissions` is an ordered array of `{action, resource, effect}` with
`effect` ∈ `allow|deny|ask`. Wildcard matching (`*` matches zero+ chars including `/`,
`?` matches one char); the last matching rule wins, so put broad rules first and
specific exceptions last. If no rule matches, the effect is `ask`. `~` and `$HOME`
are expanded for `read`/`edit`/`external_directory`, not for `shell`.

Built-in actions: `read`, `edit`, `glob`, `grep`, `shell`, `subagent`, `skill`,
`question`, `webfetch`, `websearch`, `generate_image`, `external_directory`,
`<server>_<tool>` (MCP tools), `opencode_list_mcp_resources`,
`opencode_read_mcp_resource`, `execute`. Plugins can define more.

`external_directory` is allowed by default in V2. `doom_loop` and `lsp` are not
current V2 permission actions.

`policies` is a top-level key (the experimental.policies alias is deprecated and
merges into it). Statements are `{action, resource, effect}` with `effect` ∈
`allow|deny` only; last match wins; default allow. Actions: `provider.use`,
`tool.use`, `integration.connect`, `integration.use`, `mcp.use`, `skill.use`,
`plugin.use`, `websearch.use`. `tool.use` resources are `<action>:<value>`;
`integration.use` resources are `<integration>#<account>`; `plugin.use` uses the
unversioned package name or absolute path. `websearch.use` requires v2.2.6+;
`integration.use` moved to its own actions in v2.2.3.

Precedence for policies is the reverse of settings: broader config wins, with
managed/system config highest, then Console, global, direct project, and
`.opencode/` lowest. Use `provider.use` instead of the V1 `enabled_providers`
and `disabled_providers` lists.

## Models, agents, and commands

`default_agent` selects the primary agent; it must exist, be visible, and be
primary-capable, otherwise `build`, then the first visible primary agent.

Agents: `primary`, `subagent`, `all` modes; custom agents default to `primary`.
Subagents always run in the background and report to the parent; nesting depth
defaults to 1 (`experimental.subagent_depth`). Built-in agents: `build`, `plan`,
`general`, `explore` (visible); hidden `compaction`, `title`, `summary`.
No built-in `scout`.

Model references use `provider/model` with an optional `#variant`. The expanded
object form `{providerID, model, variant?}` is accepted for root/agent/command.
Top-level `model` does not retain a `#variant`.

Model and variant detail: `variants` is an array of `{id, settings, headers, body}`;
`capabilities.reasoning`, `capabilities.freeform` (`text`/`regex`/`lark`),
`capabilities.tools`, `.input`, `.output`; `limit: {context, output, input}`;
`compatibility.*` (`reasoningField`, `requireReasoning`, `maxTokensField`,
`requireFinishReason`, `requireAssistantAfterTool`, `supportsPromptCacheKey`,
`streamUsage`, `cacheFormat`, `requireSignature`, `supportsThinkingBlockBinding`,
`supportsEffortUpdates`, `supportsSystemUpdates`, `mediaInput`); `settings.cache.ttl`
and `settings.cache.warming`; `disabled: true` hides a model. Ollama/LM Studio/vLLM
are discovered locally; disable via `"plugins": ["-opencode.provider.ollama"]`.

`warming: {prompt, interval, duration}` (disabled by default; `true` warms just
before cache expiry up to 30 minutes). Example:
`prompt: "Do not perform any work. Reply with exactly: OK"`, `interval: "auto"`,
`duration: "30 minutes"`. Provider/model `settings.cache.warming` overrides;
`settings.cache.ttl` sets the provider cache lifetime (e.g. `"5m"`, `"1h"`,
`"24h"`; units `ms|s|m|h|d`).

`compaction: {auto, keep: {tokens}, buffer}` where `buffer` is a number or
percentage string like `"15%"`. Native compaction is enabled via
`providers.<id>.settings.compaction.type: "native"` or `"summary"` (model setting
overrides provider). Top-level `compaction.auto: false` disables new automatic
compaction without discarding installed checkpoints.

## Skills and instructions

`skills` is a single array of local directories and/or HTTP catalog URLs.
Relative paths resolve from the active working directory (not the config file),
`~/` from home, absolute paths as-is, and `http(s)://` URLs are HTTP catalogs
serving `index.json` of the form `skills: [{name, version, files:[...]}]`.
Arrays from every config file are combined.

Discovery locations: global `~/.config/opencode/skills`, compatibility
`~/.claude/skills` and `~/.agents/skills`, project `.opencode/skills` and
compatibility `.claude/skills`/`.agents/skills`; V2 also discovers `.opencode/skill/`.
Skill frontmatter: `name`, `description`, `metadata.opencode/autoinvoke: false`,
`disable-model-invocation: true`. Skills load via the `skill` tool with `{id}` and
are gated by the `skill` permission action.

`instructions` is an array of files, globs, or HTTP(S) URLs loaded alongside
discovered `AGENTS.md`. Global `~/.config/opencode/AGENTS.md` is always read; V1
`CLAUDE.md` fallback is retained and can be disabled with
`OPENCODE_DISABLE_CLAUDE_CODE`.

`references` maps names to `{path}` and/or `{repository, branch}` (for example
`{"docs": {"path":"../product-docs"}, "effect": {"repository":"Effect-TS/effect","branch":"main"}}`).

## Worktrees

`worktree.directory` sets the parent directory for new local worktrees. Relative
paths resolve against the project's saved canonical checkout; `~/` from home; the
default is the server data directory `worktree/<first-six-project-ID-chars>`.
Git is the built-in strategy; plugins can register additional strategies.

## MCP servers

`mcp: {servers: {...}}`. Timeouts under `mcp.timeout`:
`{startup, catalog, execution}` (positive integer milliseconds; defaults 30000,
30000, and 12 hours). Per-server `timeout` objects override matching defaults.

Per-server options: `type: "local"|"remote"`, `command`, `cwd`, `environment`,
`headers`, `url`, `oauth` (bool or object with `client_id`, `client_secret`,
`scope`, `callback_port`, `redirect_uri`, `auth_server_metadata_url` — all
snake_case), `disabled`, `codemode` (default true; false lists tools directly),
`protocol` (`auto` default, `legacy`, `2026-07-28`), `pool` (share connections
across directories). Tools are named `<server>_<tool>`; MCP prompts become
commands `<server>:<prompt>`; Code Mode namespaces them as `tools.<server>...`.

In MCP `environment`, use `{env:NAME}` rather than `$NAME` (variables are not
expanded with `$`).

## Plugins

`plugins` is an array. Entries may be:
- `"opencode-acme-plugin"`, `"opencode-acme-plugin@1.2.0"`, `"@acme/opencode-plugin"`
- `"./plugins/local"`, `"../shared/plugin"`, `"/absolute/path/plugin"`,
  `"file:///home/me/plugins/local"`
- `{package, options: {...}}`

Local plugin directories must be directories (not `.ts` files). V2 discovers
local plugins from both `.opencode/plugin/` and `.opencode/plugins/` (preferred);
global plugins live in `~/.config/opencode/plugins/`. A project-root `plugins/`
folder next to `opencode.jsonc` is **not** auto-discovered. V1 plugin
implementations do not run in V2.

Enable/disable directives: `"*"` enables all, `"-id"` disables one, `"id"` or
`"prefix.*"` re-enables. `plugin.use` policies can also disable plugins; the
Console plugin and policy plugin cannot be disabled.

## Experimental settings

All under `experimental` and may change without notice:
- `todo` (bool, default false): enables the `todowrite` tool.
- `subagent_depth` (default 1): subagent nesting depth.
- `image_generate: {model: "providerID/modelID[#variant]"}` for `generate_image`.
- `location_idle_timeout`: duration like `"2 hours"` (default `"60 minutes"`;
  `false` = never unload; project config can override).
- `policies`: deprecated alias of top-level `policies` (still works, merges in).

## Variables

JSON strings support `{env:VARIABLE_NAME}` and `{file:path/to/file}` substitution.
Missing env var or file resolves to an empty string. File paths are relative to
the config file, absolute, or `~/`.

## Other useful keys

- `username`: accepted but not displayed in conversations.
- `watcher.ignore`: e.g. `["dist/**","coverage/**"]`.
- `formatter: true`: enables built-in formatters after write/edit/patch.
- `media.image`: `{auto_resize, max_width, max_height, max_base64_bytes}` (e.g. 5242880).
- `tool_output: {max_lines, max_bytes}` (e.g. 2000, 51200).
- `websearch.provider`: `"random"` selects an available provider; `websearch.use`
  policy can deny providers.

## Model switching contract

Use the `@opencode/client` package or `/docs/build/api/` for the released API.
Model references are `{id, providerID, variant?}` with BARE ids (e.g. `space-bunny-free`,
not `opencode/space-bunny-free`). Get valid pairs from `GET /api/model`
(`id` + `providerID` fields). See `opencode-v2-api` for HTTP route details.

Suggested next steps:
- Rewrite `opencode-v2-api/SKILL.md` with the same canonical-URL and v2.4.5 pin.
- Add a freshness check (`scripts/check-freshness.ts`) to keep `/v2/docs/` out.
- Run `bun check` / `bun test` once the script exists.