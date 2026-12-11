# Security design

| Threat | Control |
|---|---|
| Stranger finds the tunnel URL | `/mcp` needs a bearer token: OAuth 2.1 (PKCE S256, passcode consent, 1 h access tokens, rotating 30-day refresh tokens) or a 256-bit static key. 401 + `WWW-Authenticate` otherwise; 30 failures/5 min → 429. |
| Passcode guessing on the consent page | 12 chars from a 31-symbol alphabet (~59 bits), 8 wrong tries → 15 min lock-out, CSRF-bound form, `X-Frame-Options: DENY`. |
| Rogue OAuth client | Dynamic registration only accepts `https://claude.ai/api/mcp/auth_callback`, `https://claude.com/api/mcp/auth_callback` or loopback redirects; public clients only; `resource` must equal this server. |
| Model or attacker spends credits | `flow_submit_generation`, risky `flow_click_control`, `flow_confirm_login` return `approval_required` and run only after YOU type `YES` in the laptop console. Approval is bound to the exact tool+arguments, single-use, expires in 10 min, and fails closed (no TTY, timeout, error ⇒ denied). There is no remote tool that can approve. |
| Remote read/write of laptop files | Downloads must stay in `downloads\`, reference uploads must come from `uploads\`, symlinks resolved, `state_backup` path and `fileName` separators refused. File links are HMAC-signed, expire in 15 min, and serve only files inside `downloads\`. |
| Google credentials | Never pass through the wrapper. Login happens in a normal Chrome window on the laptop; the profile stays in `%USERPROFILE%\.google-flow-creator`. Wrapper secrets are not given to the browser-controlling child process. |
| DNS rebinding / browser attacks | Server listens on `127.0.0.1` only; `Host` allow-list; browser `Origin` other than claude.ai/claude.com rejected; no CORS; no SSE. |
| Supply chain | Versions pinned in `package-lock.json`; upstream npm package verified identical to its GitHub source; `npm audit` = 0 (upstream's vulnerable `@modelcontextprotocol/server` 2.0.0 and `zod` 4.4.3 are overridden to 2.5.0 / 4.6.6). `cloudflared.exe` must carry a valid Cloudflare Authenticode signature or it is deleted. |

## Residual risks (honest list)
* **Heuristic click gate.** A `flow_click_control` on a button whose label does not look like generate/create/submit/send/run/animate/extend/remix/upscale is not gated. If Flow ships a credit-spending button with an unusual label it would not be caught. Watch the first few runs.
* Anyone who holds the passcode **and** can reach the URL can authorise a client and then use all non-credit tools (inspect pages, download your assets). Credit spending still needs the laptop console.
* The tunnel provider (Cloudflare) can see traffic in transit (TLS terminates at Cloudflare).
* Google may treat browser automation as a terms-of-service issue and can change the Flow website at any time.
* Anthropic's connector service, not your phone, connects to your server; tool results (including inline images) are visible to Claude.
