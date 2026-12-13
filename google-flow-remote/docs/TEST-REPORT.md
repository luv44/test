# Test report (run on Linux, Node 22.23, mock upstream + real upstream; no Google login)

`npm test` → **31 tests, 31 pass, 0 fail**; clean-room reproduction (`npm ci --omit=dev` in an empty folder, then `npm test`) also 31/31. `npm audit --omit=dev` → 0 vulnerabilities.

## PASS (actually executed)
* Streamable HTTP (stateless, JSON responses, no SSE) driven by the official MCP SDK client: initialize, tools/list, tools/call.
* Auth: 401 + `resource_metadata`; protected-resource + authorization-server metadata; DCR with redirect allow-list; consent page + CSRF; PKCE S256 (wrong verifier burns the code); code reuse refused; refresh rotation (replay refused); access-token expiry; passcode lock-out; static bearer key; bad Host (421), bad Origin (403), GET/DELETE (405), oversize body (413), bad JSON (400), failure rate-limit (429).
* Credit gate (mock): submit not executed without laptop approval even with `userApprovedCreditSpend:true`; approval single-use, argument-bound, expires, deny and no-TTY/timeouts fail closed; risky click gated, harmless click not; login attestation gated; console prompt requires the exact word `YES`.
* Downloads (mock, real PNG and real MP4 made with ffmpeg): size + SHA-256 + magic-byte type verified; HTTPS link serves byte-identical file without credentials; HEAD and Range (206); links expire, tamper-proof; traversal, symlink escape, write-anywhere, upload-from-anywhere, backup-path all refused and never reach the upstream.
* Wait calls clamped to 90 s; browser calls serialised; child crash → automatic reconnect; GFR_* secrets absent from child environment.
* **Real upstream** `google-flow-browser-mcp@1.0.0` behind the wrapper: 22 upstream + 4 wrapper tools listed; `mcp_health_check` = healthy (Chrome + ffprobe found); gate holds against its real schema.
* Real `cli.mjs` process: refuses to start without an https public URL; serves `/healthz`; 401 on `/mcp`.
* PowerShell scripts parse with zero errors (PowerShell 7.4 on Linux); `start.ps1` tunnel-URL regex tested against a log containing `api.trycloudflare.com`.
* Windows `cloudflared-windows-amd64.exe` downloads from GitHub releases (55 MB PE32+ executable).

## NOT TESTED / BLOCKED
* Running the `.cmd`/`.ps1` scripts on Windows (and Windows PowerShell 5.1): no Windows here.
* Cloudflare tunnel (quick or named): Cloudflare hosts are blocked in this sandbox; Cloudflare's own docs could not be read (limits above come from search excerpts: quick tunnels = 200 in-flight requests, no SSE, testing only, new hostname each run). Whether quick tunnels now add a "protection" layer that would block Claude's server-to-server calls is **unverified**.
* Claude custom connector end-to-end (claude.ai → your URL) and the phone app: requires your tunnel. Per Anthropic's docs the same OAuth infrastructure serves mobile and the callback is `https://claude.ai/api/mcp/auth_callback`, but the docs do not describe adding connectors from the phone app; add it on claude.ai.
* Google sign-in, Flow image, Veo video, real download: intentionally not attempted. Flow's page layout may break the upstream selectors.

## Update: system-drive-only storage and safe TEMP (second revision)
* Cause of the "mkdtemp D:\\Nami\\Temp" start-up failure: the user's Windows TEMP/TMP pointed at a folder that did not exist. Nothing in the package referenced D:.
* Start scripts now set TEMP/TMP/TMPDIR to `%LOCALAPPDATA%\\GoogleFlowRemote\\Temp` (in the .cmd files and again in PowerShell) before Node, Playwright or Chrome start; `src/upstream.mjs` also forwards TMP/TMPDIR to the browser-controlling child (the SDK only forwards TEMP, Chrome reads TMP first).
* Every start: off-system-drive environment overrides are ignored; config paths on another drive are moved to C: (existing C: paths, and therefore the Google login profile, are left untouched; a profile on another drive is copied with robocopy if reachable); 7 folders are created and write-tested; startup stops with a clear [FAIL] list otherwise.
* PASS: `test/storage.test.ps1` (PowerShell 7, 29 checks, one skipped because the sandbox runs as root); Node suite 32/32; all scripts parse; no `D:` path anywhere in shipped scripts/config.
* NOT TESTED: execution on Windows / Windows PowerShell 5.1 (including robocopy profile copy and real `D:` drive behaviour).

## Update 2: flow.google.com compatibility
* Real-world finding (first live run): after sign-in, Flow's home page is `https://flow.google.com/`; upstream `detectAuthentication()` treated any host other than `labs.google` as "login_required", so `flow_confirm_login` failed for a signed-in user, and `flow_open_project` would refuse project URLs on the new host.
* `src/patch-upstream.mjs` applies five exact-match edits to the installed upstream `flow-adapter.js` at every start (idempotent, backup `.orig`, refuses unknown versions). 
* PASS (Linux): patch tests against the real upstream code (signed-in flow.google.com → signed_in; accounts.google.com, look-alike hosts, a visible "Sign in" link → still login_required; URL allow-list accepts Flow hosts only); real CLI start reports `patched` then `already-patched`; full suite 36/36.
* NOT VERIFIED: Flow's new project URL shape and page markup. Upstream's media detection still looks for links containing `/fx/tools/flow/project/.../edit/`, which may not match flow.google.com; image/video detection and download may need further adapter work once real pages are inspected.

## Update 3: login detection that survives Flow's hidden "Sign in" link
* Live result after pack 2: signed in on flow.google.com (page shows the account button and project list) yet `flow_confirm_login` still failed. Either the patch was not running or the old check counted hidden sign-in links; pack 3 fixes the second and makes the first observable (`gfr_status.compatPatch`).
* Patch now has 6 per-edit-idempotent edits (upgrades files patched by pack 2). Detection: account chip present => signed in; otherwise only VISIBLE accounts.google.com "Sign in" links count.
* PASS: real headless Chrome with intercepted https://flow.google.com pages (hidden link + chip, hidden link only, visible link); v1->v2 upgrade; real CLI start prints `patched` and `gfr_status` shows both edits; full suite 38/38.
* NOT VERIFIED: real Flow markup (the account chip selector is based on the live accessible label seen on your page: "Google Account: <name> (<email>), Google membership").
