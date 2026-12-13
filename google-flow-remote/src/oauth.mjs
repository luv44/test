// Minimal OAuth 2.1 authorization server for ONE user (the laptop owner).
// Public clients only (PKCE S256, auth method "none"), dynamic client registration,
// refresh-token rotation, consent gated by a passcode shown only on the laptop.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { sha256, safeEqual, sign } from "./util.mjs";

const ACCESS_TTL = 3600;
const REFRESH_TTL = 30 * 86400;
const CODE_TTL = 300;
const MAX_CLIENTS = 50;
export const SCOPE = "flow";

const BUILTIN_REDIRECTS = [
  "https://claude.ai/api/mcp/auth_callback",
  "https://claude.com/api/mcp/auth_callback",
];

function redirectAllowed(uri, extra) {
  if (BUILTIN_REDIRECTS.includes(uri) || extra.includes(uri)) return true;
  try {
    const u = new URL(uri);
    // Claude Code uses loopback redirects on any port.
    if (u.protocol === "http:" && (u.hostname === "localhost" || u.hostname === "127.0.0.1")) return true;
  } catch { /* fallthrough */ }
  return false;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export class OAuthServer {
  constructor({ cfg, now = () => Date.now() }) {
    this.cfg = cfg;
    this.now = now;
    this.file = path.join(cfg.home, "oauth.json");
    this.codes = new Map();
    this.failures = [];
    this.lockedUntil = 0;
    this.state = { clients: {}, access: {}, refresh: {} };
    try { this.state = { ...this.state, ...JSON.parse(fs.readFileSync(this.file, "utf8")) }; } catch { /* first run */ }
  }

  persist() {
    fs.mkdirSync(this.cfg.home, { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(this.state), { mode: 0o600 });
  }

  prune() {
    const t = this.now();
    for (const m of [this.state.access, this.state.refresh]) for (const k of Object.keys(m)) if (m[k].exp < t) delete m[k];
    for (const [k, v] of this.codes) if (v.exp < t) this.codes.delete(k);
  }

  metadataResource() {
    const base = this.cfg.publicUrl;
    return { resource: `${base}/mcp`, authorization_servers: [base], bearer_methods_supported: ["header"], scopes_supported: [SCOPE], resource_name: "Google Flow (local laptop)" };
  }

  metadataServer() {
    const base = this.cfg.publicUrl;
    return {
      issuer: base,
      authorization_endpoint: `${base}/authorize`,
      token_endpoint: `${base}/token`,
      registration_endpoint: `${base}/register`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      scopes_supported: [SCOPE],
    };
  }

  register(body) {
    const uris = body?.redirect_uris;
    if (!Array.isArray(uris) || uris.length === 0 || uris.length > 5 || !uris.every((u) => typeof u === "string" && redirectAllowed(u, this.cfg.allowedRedirects))) {
      return { status: 400, body: { error: "invalid_redirect_uri", error_description: "redirect_uri not on the allow-list" } };
    }
    const method = body.token_endpoint_auth_method ?? "none";
    if (method !== "none") return { status: 400, body: { error: "invalid_client_metadata", error_description: "only public clients (none) are supported" } };
    const ids = Object.keys(this.state.clients);
    if (ids.length >= MAX_CLIENTS) {
      ids.sort((a, b) => this.state.clients[a].created - this.state.clients[b].created);
      delete this.state.clients[ids[0]];
    }
    const client_id = crypto.randomBytes(18).toString("base64url");
    this.state.clients[client_id] = { redirect_uris: uris, name: String(body.client_name ?? "MCP client").slice(0, 80), created: this.now() };
    this.persist();
    return { status: 201, body: { client_id, client_id_issued_at: Math.floor(this.now() / 1000), redirect_uris: uris, client_name: this.state.clients[client_id].name, grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none" } };
  }

  // --- consent page ---------------------------------------------------------
  validateAuthRequest(q) {
    const client = this.state.clients[q.client_id];
    if (!client) return { fatal: "Unknown client. Remove and re-add the connector." };
    if (!client.redirect_uris.includes(q.redirect_uri)) return { fatal: "redirect_uri does not match the registered client." };
    const fail = (error) => ({ redirect: this.redirectWith(q.redirect_uri, { error, state: q.state }) });
    if (q.response_type !== "code") return fail("unsupported_response_type");
    if (!q.code_challenge || q.code_challenge_method !== "S256") return fail("invalid_request");
    if (q.resource && q.resource.replace(/\/+$/, "") !== `${this.cfg.publicUrl}/mcp`) return fail("invalid_target");
    return { client };
  }

  redirectWith(uri, params) {
    const u = new URL(uri);
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) u.searchParams.set(k, v);
    return u.toString();
  }

  csrf(q, ts) {
    return sign(this.cfg.signingKey, `csrf|${ts}|${q.client_id}|${q.redirect_uri}|${q.code_challenge}|${q.state ?? ""}`);
  }

  renderConsent(q, message = "") {
    const ts = this.now();
    const hidden = ["client_id", "redirect_uri", "response_type", "code_challenge", "code_challenge_method", "state", "resource", "scope"]
      .map((k) => `<input type="hidden" name="${k}" value="${esc(q[k] ?? "")}">`).join("");
    const client = this.state.clients[q.client_id];
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Authorise Google Flow</title>
<style>body{font:16px system-ui,sans-serif;max-width:30rem;margin:2rem auto;padding:0 1rem}input[type=text]{font-size:1.2rem;width:100%;padding:.6rem;box-sizing:border-box;letter-spacing:.1em}button{font-size:1.1rem;padding:.7rem 1.2rem;margin-top:1rem}.err{color:#b00020}</style></head><body>
<h1>Authorise "${esc(client?.name ?? "client")}"</h1>
<p>This lets the app call the <b>Google Flow</b> tools running on your laptop. Credit-spending actions still need a separate approval on the laptop.</p>
<p>Enter the connector passcode shown in the laptop window.</p>
${message ? `<p class="err">${esc(message)}</p>` : ""}
<form method="post" action="/authorize" autocomplete="off">${hidden}<input type="hidden" name="ts" value="${ts}"><input type="hidden" name="csrf" value="${this.csrf(q, ts)}">
<input type="text" name="passcode" autocomplete="off" autocapitalize="characters" required autofocus>
<button type="submit">Authorise</button></form></body></html>`;
  }

  locked() { return this.now() < this.lockedUntil; }

  submitConsent(form) {
    const v = this.validateAuthRequest(form);
    if (v.fatal) return { status: 400, html: `<p>${esc(v.fatal)}</p>` };
    if (v.redirect) return { status: 302, location: v.redirect };
    const age = this.now() - Number(form.ts);
    if (!Number.isFinite(age) || age < 0 || age > 15 * 60_000 || !safeEqual(form.csrf ?? "", this.csrf(form, form.ts))) {
      return { status: 400, html: this.renderConsent(form, "Form expired. Please try again.") };
    }
    if (this.locked()) return { status: 429, html: this.renderConsent(form, "Too many wrong passcodes. Locked for 15 minutes.") };
    const given = String(form.passcode ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const want = String(this.cfg.passcode).toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!safeEqual(given, want)) {
      const t = this.now();
      this.failures = this.failures.filter((f) => t - f < 15 * 60_000);
      this.failures.push(t);
      if (this.failures.length >= 8) { this.lockedUntil = t + 15 * 60_000; this.failures = []; }
      return { status: 403, html: this.renderConsent(form, "Wrong passcode.") };
    }
    this.failures = [];
    const code = crypto.randomBytes(32).toString("base64url");
    this.codes.set(sha256(code), { clientId: form.client_id, redirect_uri: form.redirect_uri, challenge: form.code_challenge, exp: this.now() + CODE_TTL * 1000 });
    return { status: 302, location: this.redirectWith(form.redirect_uri, { code, state: form.state }) };
  }

  // --- token endpoint -------------------------------------------------------
  issue(clientId) {
    const access = crypto.randomBytes(32).toString("base64url");
    const refresh = crypto.randomBytes(32).toString("base64url");
    const t = this.now();
    this.state.access[sha256(access)] = { clientId, exp: t + ACCESS_TTL * 1000 };
    this.state.refresh[sha256(refresh)] = { clientId, exp: t + REFRESH_TTL * 1000 };
    this.persist();
    return { access_token: access, token_type: "Bearer", expires_in: ACCESS_TTL, refresh_token: refresh, scope: SCOPE };
  }

  token(p) {
    this.prune();
    const err = (error, status = 400) => ({ status, body: { error } });
    if (p.grant_type === "authorization_code") {
      const rec = this.codes.get(sha256(p.code ?? ""));
      this.codes.delete(sha256(p.code ?? "")); // single use, even on failure
      if (!rec || rec.exp < this.now()) return err("invalid_grant");
      if (rec.clientId !== p.client_id || rec.redirect_uri !== p.redirect_uri) return err("invalid_grant");
      const challenge = crypto.createHash("sha256").update(String(p.code_verifier ?? "")).digest("base64url");
      if (!p.code_verifier || !safeEqual(challenge, rec.challenge)) return err("invalid_grant");
      return { status: 200, body: this.issue(rec.clientId) };
    }
    if (p.grant_type === "refresh_token") {
      const h = sha256(p.refresh_token ?? "");
      const rec = this.state.refresh[h];
      if (!rec || rec.exp < this.now() || (p.client_id && p.client_id !== rec.clientId)) return err("invalid_grant");
      delete this.state.refresh[h]; // rotation: old token dies immediately
      return { status: 200, body: this.issue(rec.clientId) };
    }
    return err("unsupported_grant_type");
  }

  verifyAccess(token) {
    this.prune();
    const rec = this.state.access[sha256(token)];
    return Boolean(rec && rec.exp >= this.now());
  }
}
