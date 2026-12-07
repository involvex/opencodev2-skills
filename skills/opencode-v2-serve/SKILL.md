---
name: opencode-v2-serve
description: Expose an OpenCode V2 server on the network. Use when setting up remote access, phone apps, pairing, passwords, CORS, or choosing between serve and the background service.
---

# OpenCode V2 Server Exposure

Docs: https://opencode.ai/docs/cli/web/, https://opencode.ai/docs/cli/,
https://opencode.ai/docs/cli/commands/, https://opencode.ai/docs/network/,
https://opencode.ai/docs/troubleshooting/.

Written against CLI v2.4.5.

## One server per client set

Sessions, plugins, and permissions live per server process. The default is a
shared background service that local clients discover and start automatically.
Running `opencode serve` in the foreground runs the *same* server; `--standalone`
creates a private server and `--server <url>` targets a specific server. Avoid
mixing a foreground `serve` and the background service for the same clients —
state splits and each sees a different world.

| | Background service | `opencode serve` |
|---|---|---|
| Start | automatic (`opencode service start/stop/restart/status`) | foreground: `opencode serve --hostname 0.0.0.0 --port 4096` |
| Bind/persist | `opencode service set hostname 0.0.0.0` + `opencode service set port 4096` | flags per invocation |
| Best for | permanent host, phone apps, tunnel routing | ad-hoc sharing, scripts |

`opencode web` does not exist as a subcommand, but the web UI is served by the
same server and is on by default, password-protected.

Disable auto-service with `opencode service set disabled true`; restore with
`opencode service unset disabled`.

## Auth

- Basic auth; the username is always `opencode` (override is not supported).
- Password: `OPENCODE_PASSWORD` for `serve`/`--server`, or service-managed via
  `opencode service set password`. A `serve` run without a set password prints
  an auto-generated one that rotates on every restart — always set a stable
  password for remote clients.
- Pairing yields session auth instead of Basic: `opencode pair` prints a one-time
  link and QR code (5-minute expiry, single use); the browser gets a session
  cookie and JSON clients get a token used as the password. Sessions last 30
  days; changing the password signs all sessions out. Routes: `POST /api/pair`,
  `GET /auth/connect/{code}`.
- `opencode pair --url <url>` targets a specific server;
  `opencode pair --remote` exposes the server over the internet via OpenTunnel
  (first run asks for confirmation; `--yes` for noninteractive; disable with
  `opencode service set remote false`).

## Remote checklist

1. Bind `0.0.0.0`, fixed port, stable password. Verify:
   `curl -u opencode:<pw> http://127.0.0.1:<port>/api/info` returns version,
   or `opencode api get /api/info`.
2. Phone/LAN: `http://<lan-ip>:<port>` + same credentials. No CORS needed for
   native apps; browser origins need `opencode service set cors "http://origin:port"`
   (exact origin, comma-separated list passed as one argument).
3. No direct discovery exists — clients must use direct IPs, tunnels, or pairing.
4. Myfritz/reverse-proxy: plain HTTP works; keep the same host port stable.

Alternatives for reaching a remote server:
- SSH local forward: `ssh -L 49374:127.0.0.1:49374 my-server`.
- `opencode pair --remote` (OpenTunnel).
- Docker: `ghcr.io/anomalyco/opencode:<version>` with
  `serve --hostname 0.0.0.0 --port 4096`, `OPENCODE_PASSWORD`, and mounts
  `/root/.local/share/opencode` (database/sessions) and
  `/root/.config/opencode` (config).

## Ports and validation

Default ports: `49374` on macOS/Linux/WSL, `28894` on Windows.
`opencode service status` prints the current address. `opencode serve --port`
rejects out-of-range ports with a clear error (v2.4.5). The docs use
`--hostname 0.0.0.0 --port 4096` as the example.

## Service settings

```text
opencode service set hostname <host>
opencode service set port <port>
opencode service set password <pw>
opencode service get/set/unset cors
opencode service set remote false
opencode service set disabled true
opencode service set env HTTP_PROXY|HTTPS_PROXY|NO_PROXY|NODE_EXTRA_CA_CERTS <value>
opencode service get env
opencode service unset env <name>
```

Changing a setting stops the background server; `opencode service start`
re-applies it. Loopback addresses (`127.0.0.1`, `localhost`, `::1`) are
auto-added to `NO_PROXY`/`no_proxy`. Provider `settings.tls` with
`{file:...}` `cert`/`key` (optional `passphrase`) configures client certs;
note there are no client certs on Cloudflare Workers, redirects, or for
webfetch/remote MCP/plugin installs.

## CORS rules

- Exact HTTP/HTTPS origin including port, no path and no trailing slash.
- Comma-separated list passed as one argument; whitespace is trimmed.
- `opencode service get cors` prints the JSON array; `opencode service unset cors`
  removes it.
- Foreground `serve --cors` is repeatable; `serve --service` flags override the
  persisted list.
- CORS does not change the listen address and does not bypass auth.

## Network and proxy

The CLI shell needs its own proxy variables; `--standalone`/`serve` use their
own process environment. See https://opencode.ai/docs/network/ for the full
proxy and TLS reference.

## Push, automations, and deep links

- Push: `GET /api/experimental/push`, device registration under
  `/api/experimental/push/device/{deviceID}`, and
  `PUT /api/experimental/push/settings` (pause all). Payloads include
  question/answer/error/permission details. Any HTTPS relay is accepted; the
  old `experimental.push.relays` / `OPENCODE_EXPERIMENTAL_PUSH_RELAYS` settings
  were removed in v2.4.5.
- Automations: `/api/experimental/automation` (GET/POST, pause/resume/run/delete),
  triggers `at`/`every`/`cron`/`event`; config `"automations": false`.
- Deep links: `opencode://session/<id>` (cross-server session lookup),
  `opencode://open-project`, `opencode://new-session` (confirmation required;
  relative paths and network shares are rejected).

## Related skills

`opencode-v2-api` (routes), `opencode-v2-mobile` (client integration),
`opencode-v2-config` (config keys), `opencode-v2-plugins` (server-side plugins).

Suggested next steps:
- Verify the chosen port and password with `opencode service status` and a
  `/api/info` probe before pointing clients at the server.
- Re-check pairing and push flows after any password change.