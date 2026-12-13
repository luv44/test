// Connection to the real stdio Google Flow Browser MCP running on this laptop.
import path from "node:path";
import { createRequire } from "node:module";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport, getDefaultEnvironment } from "@modelcontextprotocol/sdk/client/stdio.js";

export function defaultChildCommand() {
  const require = createRequire(import.meta.url);
  const pkgJson = require.resolve("google-flow-browser-mcp/package.json");
  return [process.execPath, path.join(path.dirname(pkgJson), "dist", "src", "index.js")];
}

export class Upstream {
  constructor(cfg) {
    this.cfg = cfg;
    this.client = null;
    this.connecting = null;
    this.tools = null;
    this.chain = Promise.resolve(); // the browser is single-threaded: one tool call at a time
  }

  async connect() {
    if (this.client) return this.client;
    if (this.connecting) return this.connecting;
    this.connecting = (async () => {
      const [command, ...args] = this.cfg.childCommand ?? defaultChildCommand();
      // Wrapper secrets (passcode, tokens, signing key) are deliberately NOT passed to the child.
      const env = {
        ...getDefaultEnvironment(),
        FLOW_DATA_DIR: this.cfg.flowDataDir,
        FLOW_DOWNLOAD_DIR: this.cfg.downloadDir,
        ...(this.cfg.childEnv ?? {}),
      };
      // The SDK's default environment forwards TEMP but not TMP; Chrome reads TMP first. Pass both so the
      // browser uses the temp folder chosen by the start script (never a missing drive).
      for (const k of ["TEMP", "TMP", "TMPDIR"]) if (process.env[k]) env[k] = process.env[k];
      for (const k of ["FLOW_BROWSER_EXECUTABLE", "CHROME_PATH", "FLOW_FFPROBE_EXECUTABLE", "FLOW_PROFILE_DIR", "FLOW_DATABASE_FILE", "FLOW_STATE_FILE", "DISPLAY", "XAUTHORITY"]) {
        if (process.env[k]) env[k] ??= process.env[k];
      }
      const transport = new StdioClientTransport({ command, args, env, stderr: "inherit" });
      const client = new Client({ name: "google-flow-remote-wrapper", version: "1.0.0" });
      transport.onclose = () => { if (this.client === client) { this.client = null; this.tools = null; } };
      await client.connect(transport);
      this.client = client;
      this.instructions = client.getInstructions?.() ?? "";
      this.tools = (await client.listTools()).tools;
      return client;
    })().finally(() => { this.connecting = null; });
    return this.connecting;
  }

  async listTools() {
    if (!this.tools) await this.connect();
    return this.tools;
  }

  /** Serialised call with a generous timeout (HTTP clients are kept under ~100 s by policy). */
  call(name, args) {
    const run = async () => {
      const client = await this.connect();
      return client.callTool({ name, arguments: args }, undefined, { timeout: 240_000, resetTimeoutOnProgress: true });
    };
    const p = this.chain.then(run, run);
    this.chain = p.catch(() => {});
    return p;
  }

  async close() {
    const c = this.client; this.client = null;
    await c?.close().catch(() => {});
  }
}
