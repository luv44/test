#!/usr/bin/env node
import { loadConfig, initConfig, homeDir } from "./config.mjs";
import { createApp } from "./app.mjs";
import { ConsoleApprovalProvider } from "./gate.mjs";
import { patchFile } from "./patch-upstream.mjs";

const cmd = process.argv[2] ?? "start";

if (cmd === "init") {
  const r = initConfig();
  console.log(r.created ? `Created ${r.file}` : `Config already exists: ${r.file}`);
} else if (cmd === "info") {
  const cfg = loadConfig();
  const url = cfg.publicUrl ?? "(shown when the server starts; quick tunnels get a new address each start)";
  console.log(`\nConnector URL      : ${cfg.publicUrl ? cfg.publicUrl + "/mcp" : url}`);
  console.log(`Passcode (OAuth)   : ${cfg.passcode}   <- type this on the Authorise page`);
  console.log(`API key (header)   : Bearer ${cfg.staticToken}   <- alternative to OAuth`);
  console.log(`Downloads folder   : ${cfg.downloadDir}`);
  console.log(`Reference uploads  : ${cfg.uploadDir}`);
  console.log(`Config folder      : ${homeDir()}\n`);
} else if (cmd === "start") {
  const cfg = loadConfig();
  if (!cfg.publicUrl) { console.error("GFR_PUBLIC_URL is not set. Use Start-GoogleFlowRemote.cmd, which starts the tunnel first."); process.exit(2); }
  if (!/^https:\/\//.test(cfg.publicUrl) && !/^http:\/\/(127\.0\.0\.1|localhost)/.test(cfg.publicUrl)) { console.error("publicUrl must be https."); process.exit(2); }
  if (!cfg.childCommand) {
    try { const p = patchFile(); console.error(`Flow compatibility patch: ${p.status}${p.missing ? " (" + p.missing + ")" : ""}`); if (p.status === "unrecognised-upstream") console.error("WARNING: the Google Flow server files are a different version than expected; login detection may fail on flow.google.com."); }
    catch (e) { console.error(`WARNING: could not apply the Flow compatibility patch: ${e.message}`); }
  }
  const app = await createApp({ cfg, approvalProvider: new ConsoleApprovalProvider({ timeoutMs: cfg.approvalPromptTimeoutSeconds * 1000 }) });
  const port = await app.listen();
  console.error(`\nGoogle Flow Remote listening on 127.0.0.1:${port}\nConnector URL : ${cfg.publicUrl}/mcp\nPasscode      : ${cfg.passcode}\nKeep this window open. Approvals for credit-spending actions appear here.\n`);
  const stop = async () => { await app.close(); process.exit(0); };
  process.once("SIGINT", stop); process.once("SIGTERM", stop);
} else { console.error("usage: cli.mjs init|info|start"); process.exit(1); }
