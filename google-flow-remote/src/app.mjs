import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { ListToolsRequestSchema, CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { OAuthServer, SCOPE } from "./oauth.mjs";
import { ApprovalGate } from "./gate.mjs";
import { Upstream } from "./upstream.mjs";
import { FileShare } from "./files.mjs";
import { inspectPatch } from "./patch-upstream.mjs";
import { applyPolicy, PolicyError, GATED_NOTE } from "./policy.mjs";
import { safeEqual, isInside } from "./util.mjs";

const VERSION = "1.0.0";
const MAX_BODY = 1_000_000;

const WRAPPER_TOOLS = [
  { name: "gfr_status", description: "Wrapper status: public URL, upstream browser server readiness, pending laptop approvals.", inputSchema: { type: "object", properties: {} }, annotations: { readOnlyHint: true } },
  { name: "gfr_approvals", description: "List pending/decided laptop approvals (ids and summaries only). Approval can only be given by the user on the laptop.", inputSchema: { type: "object", properties: {} }, annotations: { readOnlyHint: true } },
  { name: "gfr_asset_list", description: "List downloaded images/videos on the laptop (name, size, modified time).", inputSchema: { type: "object", properties: {} }, annotations: { readOnlyHint: true } },
  { name: "gfr_asset_share", description: "Verify a downloaded file (size, SHA-256, real media type) and create a short-lived HTTPS download link. Small images are also returned inline.", inputSchema: { type: "object", properties: { path: { type: "string", description: "Absolute path or a file name inside the downloads folder" } }, required: ["path"] }, annotations: { readOnlyHint: true } },
];

const text = (obj, extra = {}) => ({ content: [{ type: "text", text: typeof obj === "string" ? obj : JSON.stringify(obj, null, 2) }], ...extra });
const fail = (msg) => ({ isError: true, content: [{ type: "text", text: msg }] });

export async function createApp({ cfg, approvalProvider, now = () => Date.now(), log = (m) => process.stderr.write(`${m}\n`) }) {
  if (!cfg.publicUrl) throw new Error("publicUrl is required (https URL that reaches this server).");
  fs.mkdirSync(cfg.downloadDir, { recursive: true });
  fs.mkdirSync(cfg.uploadDir, { recursive: true });
  const oauth = new OAuthServer({ cfg, now });
  const gate = new ApprovalGate({ provider: approvalProvider, ttlMs: cfg.approvalTtlSeconds * 1000, now });
  const upstream = new Upstream(cfg);
  const files = new FileShare({ cfg, now });
  const jobInfo = new Map(); // jobId -> {operation,prompt} remembered from prepare calls, for approval summaries
  const publicHost = new URL(cfg.publicUrl).host;
  const authFailures = [];

  const hostOk = (req) => {
    const h = String(req.headers.host ?? "").toLowerCase();
    return h === publicHost.toLowerCase() || /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(h);
  };

  function bearerOk(req) {
    const m = /^Bearer\s+(.+)$/i.exec(req.headers.authorization ?? "");
    if (!m) return false;
    return safeEqual(m[1], cfg.staticToken) || oauth.verifyAccess(m[1]);
  }

  function unauthorized(res, why = "invalid_token") {
    res.writeHead(401, {
      "WWW-Authenticate": `Bearer resource_metadata="${cfg.publicUrl}/.well-known/oauth-protected-resource", scope="${SCOPE}"${why ? `, error="${why}"` : ""}`,
      "Content-Type": "application/json", "Cache-Control": "no-store",
    });
    res.end(JSON.stringify({ error: why }));
  }

  // ---------------- MCP server (stateless, JSON responses, no SSE) ----------------
  async function summaryFor(name, args) {
    if (name === "flow_submit_generation") {
      const j = jobInfo.get(args.jobId);
      return `Tool: ${name}\nJob: ${args.jobId}\nOperation: ${j?.operation ?? "(unknown – server restarted?)"}\nPrompt: ${j?.prompt ?? "(unknown)"}\nButton: ${args.buttonLabel ?? `#${args.buttonIndex}`}\nThis will click the generate button in Google Flow and use your Google AI Pro credits.`;
    }
    if (name === "flow_click_control") return `Tool: ${name}\nControl: ${args.label ?? `#${args.index}`}\nThis click may consume Google Flow credits.`;
    if (name === "flow_confirm_login") return `Tool: ${name}\nThe assistant says you signed in to Google Flow yourself and have access + credits.\nOnly approve if that is true.`;
    return `Tool: ${name}\nArguments: ${JSON.stringify(args)}`;
  }

  async function handleCall(name, rawArgs) {
    if (name === "gfr_status") {
      return text({ version: VERSION, publicUrl: cfg.publicUrl, upstreamReady: Boolean(upstream.client), pendingApprovals: gate.list().filter((a) => a.state === "pending").length, downloadDir: cfg.downloadDir, compatPatch: cfg.childCommand ? "n/a (custom child)" : inspectPatch() });
    }
    if (name === "gfr_approvals") return text({ approvals: gate.list() });
    if (name === "gfr_asset_list") {
      const out = [];
      const walk = (d, depth) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory() && depth < 3) walk(p, depth + 1); else if (e.isFile()) { const s = fs.statSync(p); out.push({ path: p, bytes: s.size, modified: new Date(s.mtimeMs).toISOString() }); } } };
      walk(cfg.downloadDir, 0);
      out.sort((a, b) => b.modified.localeCompare(a.modified));
      return text({ files: out.slice(0, 100) });
    }
    if (name === "gfr_asset_share") return shareResult(path.isAbsolute(String(rawArgs?.path)) ? String(rawArgs.path) : path.join(cfg.downloadDir, String(rawArgs?.path ?? "")));

    let pol;
    try { pol = applyPolicy(name, rawArgs, cfg); } catch (e) { if (e instanceof PolicyError) return fail(`Blocked by wrapper policy: ${e.message}`); throw e; }
    let args = pol.args;

    if (pol.gate) {
      const verdict = gate.check(name, rawArgs ?? {}, await summaryFor(name, args));
      if (verdict.status === "new") {
        log(`[gate] approval ${verdict.id} requested for ${name}`);
        return text({ status: "approval_required", approvalId: verdict.id, executed: false, message: `NOT executed. ${pol.gate.reason} The user must approve on their laptop (approval id ${verdict.id}). Tell the user to look at the laptop console. When they say they approved, call this tool again with exactly the same arguments. You cannot approve this yourself.` });
      }
      if (verdict.status === "pending") return text({ status: "approval_pending", approvalId: verdict.id, executed: false, message: "Still waiting for the user to approve on the laptop." });
      if (verdict.status === "denied") return text({ status: "denied", approvalId: verdict.id, executed: false, message: "The user denied this action on the laptop. Do not retry unless the user asks." });
      // approved: single use consumed
      if (name === "flow_click_control") args = { ...args, allowCreditSpend: true };
      log(`[gate] approval ${verdict.id} consumed for ${name}`);
    }

    const result = await upstream.call(name, args);
    if (name === "flow_prepare_generation" && result.structuredContent?.job?.id) {
      jobInfo.set(result.structuredContent.job.id, { operation: args.operation, prompt: args.prompt });
    }
    if ((name === "flow_download_media" || name === "flow_download_asset") && !result.isError) {
      const p = result.structuredContent?.path;
      if (typeof p === "string") {
        try {
          const shared = await shareResult(p);
          result.content = [...(result.content ?? []), ...shared.content];
        } catch (e) {
          result.content = [...(result.content ?? []), { type: "text", text: `Download verification FAILED: ${e.message}` }];
        }
      }
    }
    return result;
  }

  async function shareResult(abs) {
    try {
      if (!isInside(cfg.downloadDir, abs)) return fail("Path is outside the downloads folder.");
      const info = await files.describe(abs);
      const link = files.makeLink(abs);
      const content = [{ type: "text", text: JSON.stringify({ verified: true, name: info.name, bytes: info.bytes, sha256: info.sha256, mime: info.mime, kind: info.kind, extensionMatchesContent: info.extensionMatches, downloadUrl: link.url, linkExpiresInSeconds: link.expiresInSeconds }, null, 2) }];
      if (info.kind === "image" && info.bytes <= cfg.inlineImageMaxBytes) content.push({ type: "image", data: fs.readFileSync(abs).toString("base64"), mimeType: info.mime });
      return { content };
    } catch (e) { return fail(`Could not share file: ${e.message}`); }
  }

  function buildMcpServer() {
    const server = new Server({ name: "google-flow-remote", version: VERSION }, {
      capabilities: { tools: {} },
      instructions: [
        "Google Flow runs in a visible Chrome window on the user's own laptop; their Google login never leaves it.",
        "Credit-spending actions return approval_required and must be approved by the user on the laptop; you cannot approve them.",
        "Downloads are verified and returned with a short-lived HTTPS link. Keep waits short (<= 90 s) and poll again.",
        upstream.instructions ?? "",
      ].filter(Boolean).join(" "),
    });
    server.setRequestHandler(ListToolsRequestSchema, async () => {
      const tools = (await upstream.listTools()).map((t) => ({ ...t, description: (t.description ?? "") + (GATED_NOTE[t.name] ?? "") }));
      return { tools: [...tools, ...WRAPPER_TOOLS] };
    });
    server.setRequestHandler(CallToolRequestSchema, async (req) => {
      try { return await handleCall(req.params.name, req.params.arguments); }
      catch (e) { log(`[error] ${req.params.name}: ${e.message}`); return fail(`Tool failed: ${e.message}`); }
    });
    return server;
  }

  async function handleMcp(req, res, body) {
    const server = buildMcpServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on("close", () => { transport.close().catch(() => {}); server.close().catch(() => {}); });
    await server.connect(transport);
    await transport.handleRequest(req, res, body);
  }

  // ---------------- HTTP plumbing ----------------
  const readBody = (req) => new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > MAX_BODY) { reject(Object.assign(new Error("too large"), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
  const json = (res, status, body, extra = {}) => { res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store", ...extra }); res.end(JSON.stringify(body)); };
  const html = (res, status, body) => { res.writeHead(status, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Frame-Options": "DENY", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://claude.ai https://claude.com http://localhost:* http://127.0.0.1:*; frame-ancestors 'none'", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" }); res.end(body); };

  const httpServer = http.createServer(async (req, res) => {
    try {
      if (!hostOk(req)) return json(res, 421, { error: "bad_host" });
      const url = new URL(req.url, "http://x");
      const p = url.pathname;
      res.setHeader("X-Content-Type-Options", "nosniff");

      if (p === "/healthz") return json(res, 200, { ok: true, version: VERSION });
      if (p === "/.well-known/oauth-protected-resource" || p === "/.well-known/oauth-protected-resource/mcp") return json(res, 200, oauth.metadataResource());
      if (p === "/.well-known/oauth-authorization-server" || p === "/.well-known/openid-configuration") return json(res, 200, oauth.metadataServer());

      if (p === "/register" && req.method === "POST") {
        let body; try { body = JSON.parse(await readBody(req)); } catch { return json(res, 400, { error: "invalid_client_metadata" }); }
        const r = oauth.register(body); return json(res, r.status, r.body);
      }
      if (p === "/authorize" && req.method === "GET") {
        const q = Object.fromEntries(url.searchParams);
        const v = oauth.validateAuthRequest(q);
        if (v.fatal) return html(res, 400, `<p>${v.fatal.replace(/</g, "&lt;")}</p>`);
        if (v.redirect) { res.writeHead(302, { Location: v.redirect }); return res.end(); }
        return html(res, 200, oauth.renderConsent(q));
      }
      if (p === "/authorize" && req.method === "POST") {
        const form = Object.fromEntries(new URLSearchParams(await readBody(req)));
        const r = oauth.submitConsent(form);
        if (r.location) { res.writeHead(302, { Location: r.location, "Cache-Control": "no-store" }); return res.end(); }
        return html(res, r.status, r.html);
      }
      if (p === "/token" && req.method === "POST") {
        const raw = await readBody(req);
        const params = (req.headers["content-type"] ?? "").includes("json") ? JSON.parse(raw || "{}") : Object.fromEntries(new URLSearchParams(raw));
        const r = oauth.token(params); return json(res, r.status, r.body, { Pragma: "no-cache" });
      }

      if (p.startsWith("/files/") && (req.method === "GET" || req.method === "HEAD")) {
        const token = p.split("/")[2];
        const abs = files.resolve(token);
        if (!abs) return json(res, 404, { error: "not_found_or_expired" });
        return files.serve(req, res, abs);
      }

      if (p === "/mcp") {
        const t = now();
        while (authFailures.length && t - authFailures[0] > 300_000) authFailures.shift();
        if (authFailures.length >= 30) return json(res, 429, { error: "too_many_failures" }, { "Retry-After": "300" });
        if (!bearerOk(req)) { authFailures.push(t); return unauthorized(res); }
        // Browser-originated requests are never legitimate for this API.
        const origin = req.headers.origin;
        if (origin && !/^https:\/\/(claude\.ai|claude\.com)$/.test(origin)) return json(res, 403, { error: "bad_origin" });
        if (req.method !== "POST") { res.writeHead(405, { Allow: "POST" }); return res.end(); }
        let body; try { body = JSON.parse(await readBody(req)); } catch { return json(res, 400, { jsonrpc: "2.0", error: { code: -32700, message: "Parse error" }, id: null }); }
        return handleMcp(req, res, body);
      }
      json(res, 404, { error: "not_found" });
    } catch (e) {
      if (!res.headersSent) json(res, e.status ?? 500, { error: e.status === 413 ? "payload_too_large" : "server_error" });
      else res.end();
      log(`[http error] ${e.message}`);
    }
  });
  httpServer.requestTimeout = 150_000; // below Cloudflare's ~100 s origin wait + margin; waits are clamped to 90 s anyway

  return {
    oauth, gate, upstream, files, httpServer,
    listen: (port = cfg.port, host = "127.0.0.1") => new Promise((resolve) => httpServer.listen(port, host, () => resolve(httpServer.address().port))),
    close: async () => { await new Promise((r) => httpServer.close(r)); httpServer.closeAllConnections?.(); await upstream.close(); },
  };
}
