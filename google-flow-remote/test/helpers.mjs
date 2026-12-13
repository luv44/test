import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createApp } from "../src/app.mjs";
import { defaults } from "../src/config.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
export const PUBLIC = "https://flow.test.example";
export const CLAUDE_CB = "https://claude.ai/api/mcp/auth_callback";

export class ScriptedProvider {
  constructor() { this.asks = []; this.waiters = []; this.auto = null; }
  ask(req) { this.asks.push(req); if (this.auto !== null) return Promise.resolve(this.auto); return new Promise((resolve) => this.waiters.push(resolve)); }
  decide(v) { this.waiters.shift()?.(v); }
}

export async function startApp({ child = "mock", overrides = {}, auto = null } = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gfr-test-"));
  const cfg = {
    ...defaults(tmp), home: tmp, publicUrl: PUBLIC, port: 0,
    downloadDir: path.join(tmp, "downloads"), uploadDir: path.join(tmp, "uploads"), flowDataDir: path.join(tmp, "flowdata"),
    ...overrides,
  };
  const creditsFile = path.join(tmp, "credits.log");
  const callsFile = path.join(tmp, "calls.log");
  if (child === "mock") {
    cfg.childCommand = [process.execPath, path.join(here, "mock-flow-server.mjs")];
    cfg.childEnv = { MOCK_CREDITS_FILE: creditsFile, MOCK_CALLS_FILE: callsFile };
  }
  const clock = { t: Date.now(), now() { return this.t; }, advance(ms) { this.t += ms; } };
  const provider = new ScriptedProvider(); provider.auto = auto;
  const logs = [];
  const app = await createApp({ cfg, approvalProvider: provider, now: () => clock.now(), log: (m) => logs.push(m) });
  const port = await app.listen(0);
  const base = `http://127.0.0.1:${port}`;
  const credits = () => (fs.existsSync(creditsFile) ? fs.readFileSync(creditsFile, "utf8").trim().split("\n").filter(Boolean) : []);
  const calls = () => (fs.existsSync(callsFile) ? fs.readFileSync(callsFile, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
  async function client(token = cfg.staticToken) {
    const c = new Client({ name: "test", version: "1" });
    await c.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${token}` } } }));
    return c;
  }
  const close = async () => { await app.close(); fs.rmSync(tmp, { recursive: true, force: true }); };
  return { app, cfg, base, tmp, provider, clock, credits, calls, client, close, logs };
}

export const pkce = () => {
  const verifier = crypto.randomBytes(32).toString("base64url");
  return { verifier, challenge: crypto.createHash("sha256").update(verifier).digest("base64url") };
};
export const text = (r) => JSON.parse(r.content.find((c) => c.type === "text").text);
export const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
