# OpenCode V2 Skills

Agent skills for working with OpenCode V2 — API, config, server exposure,
plugins, SDK, client, and mobile integration. Written against CLI v2.4.5 and
the live [V2 docs](https://opencode.ai/docs/).

## Install

```sh
bunx skills add involvex/opencodev2-skills -g
```

## Skills

| Skill | When to use |
|---|---|
| `opencode-v2-api` | Calling `/api/*` endpoints, migrating V1 clients, debugging responses |
| `opencode-v2-config` | Writing or migrating native V2 `opencode.json` |
| `opencode-v2-serve` | Exposing a server (serve vs service, auth, pairing, remote access) |
| `opencode-v2-plugins` | Building or porting V2 plugins (server/TUI/GUI/RPC) |
| `opencode-v2-plugins-gui` | Building OpenCode Desktop GUI plugins (`./gui-experimental`) |
| `opencode-v2-plugins-tui` | Building OpenCode terminal UI plugins (`@opencode/plugin/tui`) |
| `opencode-v2-plugins-effect` | Building Effect-native V2 plugins (`@opencode/plugin/effect`) |
| `opencode-v2-rpc` | Defining typed RPC contracts between plugin parts and clients |
| `opencode-v2-sdk` | Embedding OpenCode in your own app (`@opencode/sdk`) |
| `opencode-v2-client` | Connecting to a running server (`@opencode/client`) |
| `opencode-v2-mobile` | Wiring phone/remote clients (auth, directories, forms, models) |
| `opencode-rune-plugins` | Scaffolding OpenCode (Rune) desktop plugins (contract 1.19) |

## Verification

```sh
bun scripts/check-freshness.ts
bun check
bun test
bun skills/opencode-rune-plugins/scripts/new-plugin.ts smoke --dir D:/tmp/opencode/plugtest --print
bun skills/opencode-rune-plugins/scripts/verify-plugin.ts D:/tmp/opencode/plugtest/smoke --strict
```

Suggested next steps:
- Run the freshness checker after any edit.
- Open a PR for review.