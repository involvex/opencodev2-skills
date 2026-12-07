---
name: opencode-v2-api
description: Talk to the OpenCode V2 HTTP API. Use when calling server endpoints, migrating V1 clients, or debugging API responses. Covers /api/* routes, {data} envelopes, pagination, SSE events, forms, and auth.
---

# OpenCode V2 API

Base: server root (e.g. `http://<host>:4000`). Most V2 routes live under
`/api/*`, except pairing routes `POST /api/pair` and `GET /auth/connect/{code}`.
Full reference: `GET /api` docs at https://opencode.ai/docs/build/api/ and
machine-readable spec https://opencode.ai/docs/openapi.json (also available at
`/openapi.json` and `/v2/openapi.json`, identical content; title `opencode HttpApi`,
version `0.0.1`, 205 operations / 578 schemas).

Written against CLI v2.4.5.

## Auth

HTTP Basic. The username is always `opencode` (override via
`OPENCODE_SERVER_USERNAME` is no longer supported). Password: `OPENCODE_PASSWORD`
for `opencode serve` / `opencode --server`, or a service-managed password set via
`opencode service set password` (managed background service only). A `serve` run
without a set password prints an auto-generated one that rotates every restart —
always set a stable password for remote clients.

Pairing adds cookie/session-token auth: `opencode pair` (one-time link + QR,
5-minute expiry, single use), `opencode pair --url <url>`, `opencode pair --remote`.
Browser clients get a session cookie; JSON clients get a token used as the
password. Sessions last 30 days; changing the password signs all sessions out.

No-auth requests get `401 {"_tag":"UnauthorizedError"}`.

## Envelopes and status codes

- Most resource bodies are wrapped: `{"data": ...}` (single) or
  `{"data": [...], "cursor": {"previous": "...", "next": "..."}}` (paginated
  lists). Some routes wrap as `{"location": {...}, "data": ...}`.
- `GET /api/info` and `GET /api/location` return BARE objects (`ServerInfo`
  with `version`, `pid`, `hostname`, `urls`, `paths.tmp`,
  `capabilities.persistentPty`; `Location.PublicInfo`).
- Mutating endpoints often return `204 No Content` (PATCH, DELETE, replies,
  switch-model/agent, form cancel). Empty body is success — do not call `.json()`.
- `POST /api/session/{id}/prompt` returns `200 {data: Session.Inbox.User}`.
- `POST /api/session/{id}/form` returns `200 {data: Form.State}`.
- Unknown paths are not documented as returning a specific status; do not rely
  on the old "SPA HTML 200" assumption as a contract.
- Request bodies sent to OpenCode endpoints are gzip-compressed since v2.4.3;
  handle `Content-Encoding: gzip`.

## Sessions are location-scoped

Session payloads carry `location.directory`, not a top-level `directory`. Send the
client's directory per request (query `location[directory]` or body `location:
{directory}`) or sessions land in the server's CWD. Session IDs start with `ses`;
message IDs start with `msg_`; anything else yields `InvalidRequestError`.

## Key routes

```text
GET    /api/info                           server info + version (bare)
GET    /api/location                       current location (bare)
GET    /api/event                          SSE stream (?types=... filter)
GET    /api/session                        list (global, ?parentID ?limit ?cursor ?order ?search ?archived ?directory ?project ?subpath)
POST   /api/session                        create {title?, agent?, model?, location?, id?, parentID?, metadata?, permissions?} -> {data}
GET    /api/session/{id}                   get (includes .model, .location.directory)
PATCH  /api/session/{id}                   {title?, metadata?} -> 204, then re-GET
DELETE /api/session/{id}                   -> 204
GET    /api/session/{id}/message           paginated (?limit ?order ?type ?cursor)
POST   /api/session/{id}/prompt            {text, files?, id?, agents?, skills?, metadata?, delivery?, resume?} -> 200 {data}
POST   /api/session/{id}/command           {name, text, files} -> 204
POST   /api/session/{id}/interrupt          abort a running turn
GET    /api/session/{id}/diff              ?from=&to=
POST   /api/session/{id}/revert/stage      {messageID, partID?} + /revert/commit, DELETE /revert
POST   /api/session/{id}/model             {model: {id, providerID, variant?}} (bare ids) -> 204
POST   /api/session/{id}/agent             {agent} -> 204
GET    /api/permission/request             location-scoped pending approvals
GET/POST /api/permission/saved             saved permission rules
GET    /api/session/{id}/permission        list session permissions
POST   /api/session/{id}/permission        create permission
GET    /api/session/{id}/permission/{req}  get one
POST   /api/session/{id}/permission/{req}/reply  {decision: "once"|"always"|"reject", message?} -> 204
GET    /api/form                           location-scoped pending forms
GET/POST /api/session/{id}/form            session forms
GET/DELETE /api/session/{id}/form/{form}   get / cancel (DELETE ?message=...)
POST   /api/session/{id}/form/{form}/reply {answer: {key: value}} -> 204
GET    /api/agent  /api/agent/{agentID}
GET    /api/command
GET    /api/provider  /api/provider/{providerID}
GET    /api/model  /api/model/default
GET    /api/config  /api/config/shell
PATCH  /api/experimental/config
GET    /api/fs/list  /api/fs/read/*  /api/fs/find
POST   /api/experimental/fs/write  /api/experimental/fs/watch
GET    /api/pty ...                      PTY sessions (list/create/connect-token/...)
POST   /api/pair                         pairing (top-level)
GET    /auth/connect/{code}              pairing callback
```

Additional route groups (see /docs/build/api/ and /docs/openapi.json): `/api/location`,
`/api/location/reload`, `/api/plugin` (and `/api/plugin/check`, `/api/plugin/update`,
`/api/plugin/gui`), `/api/experimental/session/*` (wait, stats, import, export,
instructions/entries, fork, move, inbox, generate, background, synthetic, shell,
compact, view, environment), `/api/integration/*`, `/api/mcp*`, `/api/credential*`,
`/api/project*`, `/api/skill` and `/api/experimental/skill/{skillID}/file/*`,
`/api/experimental/blob*`, `/api/experimental/media/{hash}`,
`/api/experimental/browser/tunnel`, `/api/experimental/automation*`,
`/api/experimental/artifacts*`, `/api/experimental/job*`, `/api/experimental/machine*`,
`/api/experimental/push*`, `/api/experimental/space*`, `/api/rpc/{rpcID}/{method}`,
`/api/shell*`, `/api/reference`, `/api/worktree*`, `/api/vcs*`, `/api/websearch*`,
`/api/experimental/usage/limits`, `/api/experimental/flag`,
`/api/experimental/generate/*`, `/api/experimental/voice/*`,
`/api/experimental/migration/v1`.

## V1 -> V2 route map (verified against CLI v2.4.5)

| V1 | V2 |
|---|---|
| `GET /global/health` | `GET /api/info` |
| `GET /global/event` | `GET /api/event` |
| `GET /experimental/session`, `GET /session` | `GET /api/session` |
| `POST /session` | `POST /api/session` |
| `GET/PATCH/DELETE /session/{id}` | same under `/api/session/{id}` |
| `GET /session/{id}/message` | `GET /api/session/{id}/message` (now paginated) |
| `POST /session/{id}/prompt_async {parts[], model?, agent?}` | switch model/agent first, then `POST .../prompt {text, files[]}` |
| `POST /session/{id}/abort` | `POST .../interrupt` |
| `POST /session/{id}/revert`, `/unrevert` | revert stage/commit flow (no unrevert) |
| `GET /permission`, `POST /permission/{id}/reply` | session-scoped permission routes |
| `/question/*` | forms API (cancel via `DELETE .../form/{formID}`) |
| `/file`, `/file/roots`, `/file/status`, `/path` | `/api/fs/*` (use tolerant fallbacks; new fs write/watch and debug/location) |

## Sessions are location-scoped

Session payloads carry `location.directory`, not a top-level `directory`. Send the
client's directory per request (header/body `location`) or sessions land in the
server's CWD. Session IDs start with `ses`; message IDs start with `msg_`;
anything else in `{sessionID}` yields `InvalidRequestError`. Every V2 response is
enveloped — unwrap `{data}` carefully or IDs look empty/malformed.

## SSE and completion

`GET /api/event` supports `?types=<event,...>` filtering. Events include
`form.created/replied/cancelled`, `permission.asked/replied`,
`session.text.delta`, `session.execution.*`, `server.connected`. The stream is
live-only: no replay and no automatic reconnect (client must resubscribe). Use
`POST /api/experimental/session/{sessionID}/wait` to block until a run finishes.

## Forms and permissions

Questions are now forms (`/api/form`, reply `{answer: {key: value}}`). Forms can
be cancelled with `DELETE /api/session/{sessionID}/form/{formID}?message=...`
(`session.form.cancel`, 204); `Form.State.status` is `pending|answered|cancelled`.
MCP elicitation also renders as forms (dismiss cancels). New question UI is on
by default since v2.4.5 (Markdown, number keys, custom answers, validated before
sending; opt out in Settings > Experimental).

Approvals are session-scoped (`/api/session/{id}/permission/...`); the sessionID
is required. Reply shape: `{decision: "once"|"always"|"reject", message?}`.
Saved rules live at `/api/permission/saved`.

## Models

Per-session model: `POST .../model {model: {id, providerID, variant?}}` with BARE
ids from `GET /api/model`. A usable default belongs in server config
(`"model": "provider/model"`) so clients work with zero setup. Since v2.4.5, with
no default model configured, `opencode run` without `-m`, ACP, and API clients
that omit a model use the model of the most recent session, and a session keeps
the model it last ran on.

## Related skills

`opencode-v2-serve` (exposure), `opencode-v2-mobile` (client integration),
`opencode-v2-plugins` (server-side plugins), `opencode-v2-client` (typed JS
client), `opencode-v2-config` (config keys).

Suggested next steps:
- Verify every route above against /docs/openapi.json before publishing.
- Keep this skill in sync with new route groups as they stabilize.