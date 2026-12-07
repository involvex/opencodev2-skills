---
name: opencode-v2-mobile
description: Connect a mobile or remote client to OpenCode V2. Use when wiring phone apps, handling auth, scoping directories, adapting to V2 session/message/form shapes, or using pairing, push, and deep links.
---

# OpenCode V2 Mobile Integration

Docs: https://opencode.ai/mobile, https://opencode.ai/docs/cli/web/,
https://opencode.ai/docs/build/api/, https://opencode.ai/docs/network/.
Companion skills: `opencode-v2-api` (routes), `opencode-v2-serve` (exposure).

Written against CLI v2.4.5.

## Connection

Primary flow is pairing, not manual URLs:
- `opencode pair --remote` prints a one-time link and QR code (OpenTunnel, any
  network); the mobile app scans the QR or pastes the link.
- On the same Wi-Fi, run `opencode service set hostname 0.0.0.0` once, then
  `opencode pair`.
- The app stores a session cookie (or a token for JSON clients); sessions last
  30 days and changing the password signs all sessions out.

Raw HTTP clients can still use Basic auth: `baseUrl = http://<host>:<port>`,
no trailing slash (normalize it — double slashes break every request while
probes still look fine). Username is always `opencode`; password comes from
`OPENCODE_PASSWORD` or the managed service. 401 = wrong/missing credentials.

Connection test: an authenticated `GET /api/info` must return a version
(`ServerInfo`: `version`, `pid`, `hostname`, `urls`, `paths.tmp`,
`capabilities.persistentPty`). A successful health probe does not imply
session/message calls work — verify a list call too. CLI equivalent:
`opencode api get /api/info`.

## Sessions and directories

- Sessions are location-scoped (`location.directory`). Create with
  `location: {directory}` plus the directory query, or new sessions land in the
  server's CWD and later reads 404 from the wrong scope. The query form is
  `location[directory]`.
- `POST /api/session` also accepts `id`, `parentID`, `metadata`, `permissions`.
- IDs start with `ses` (sessions) / `msg_` (messages). `InvalidRequestError` on
  an ID means the client sent an empty or malformed one (often a missed `{data}`
  unwrap — every V2 response is enveloped).
- Sending is `POST .../prompt {text, files[]}` and now returns `200 {data}` with
  `id` (idempotent), `text`, `files`, `agents`, `skills`, `metadata`,
  `delivery`, `resume` (`false` queues to the inbox without starting). Wait for
  completion with `POST /api/experimental/session/{sessionID}/wait` or
  `session.execution.*` events; read the reply via the paginated
  `GET .../message`. If sends "go nowhere", check the server-side default model
  first: a 402/quota model fails the run with no client-visible error unless the
  app surfaces `finish: "error"`. Since v2.4.5, with no default model configured,
  clients that omit a model use the most recent session's model.
- Deep links: `opencode://session/<id>` (cross-server lookup),
  `opencode://open-project`, `opencode://new-session` (confirmation required;
  relative paths and network shares rejected).

## Models, permissions, forms

- Per-session model: `POST .../model {model: {id, providerID, variant?}}` with
  BARE ids from `GET /api/model`. A usable default belongs in server config
  (`"model": "provider/model"`) so clients work with zero setup.
- Approvals are session-scoped (`/api/session/{id}/permission/...`); the sessionID
  is required — notification handlers must carry it. Reply with
  `{decision: "once"|"always"|"reject", message?}`. Saved rules live at
  `/api/permission/saved`; global pending approvals at `/api/permission/request`
  (location-scoped).
- Questions are forms (`/api/form`, reply `{answer: {key: value}}`). A form can be
  cancelled with `DELETE /api/session/{sessionID}/form/{formID}?message=...`.
  There is no separate "reject" button in the new question UI; surface cancellation
  explicitly. The new question UI is on by default since v2.4.5 (Markdown,
  number keys, custom answers, validated before sending; opt out in
  Settings > Experimental). MCP elicitation also renders as forms.
- Missing V2 equivalents (file roots/status, server paths): use 404-tolerant
  fallbacks, never crash the client on 404. Note new equivalents exist:
  `/api/fs/list|find|read/*`, `/api/experimental/fs/write|watch`,
  `/api/debug/location`, `/api/reference`, `/api/worktree`, `/api/info.paths.tmp`,
  and `opencode debug paths`.

## Push notifications

- `GET /api/experimental/push`, device registration under
  `/api/experimental/push/device/{deviceID}`, and
  `PUT /api/experimental/push/settings` (pause all).
- Push payloads include question, answer, error, and permission details
  (v2.4.3+). Any HTTPS relay is accepted; the old
  `experimental.push.relays` / `OPENCODE_EXPERIMENTAL_PUSH_RELAYS` settings were
  removed in v2.4.5.

## Automations

- `/api/experimental/automation` (GET/POST, per-id GET/DELETE, pause/resume/run);
  triggers `at`/`every`/`cron`/`event`; `Automation.Status = active|paused|done`.
- Config `"automations": false` disables them; Desktop adds "Run now" on timer
  automations (v2.4.5).

## Messages and events

- `GET /api/session/{id}/message` is paginated (`limit`, `order`, `type`,
  `cursor`); `type` includes `user`, `assistant`, `synthetic`, `system`, `skill`,
  `shell`, `compaction`, `idle`, `agent-switched`, `model-switched`,
  `location-switched`.
- `GET /api/event` is live-only with no replay/reconnect; supports
  `?types=...` filtering. Events include `form.created/replied/cancelled`,
  `permission.asked/replied`, `session.text.delta`, `session.execution.*`.

## Related skills

`opencode-v2-api` (routes), `opencode-v2-serve` (exposure),
`opencode-v2-config` (config keys), `opencode-v2-client` (typed JS client).

Suggested next steps:
- Verify a list call (`GET /api/session`) after the `/api/info` probe in your
  connection test.
- Surface form cancellation and permission replies explicitly; there is no
  reject button in the new question UI.