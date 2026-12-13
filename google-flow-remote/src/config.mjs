import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

export function homeDir(env = process.env) {
  if (env.GFR_HOME) return path.resolve(env.GFR_HOME);
  if (process.platform === "win32" && env.LOCALAPPDATA) return path.join(env.LOCALAPPDATA, "GoogleFlowRemote");
  return path.join(os.homedir(), ".google-flow-remote");
}

const PASS_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O/1/I/L
function randomPasscode(len = 12) {
  let out = "";
  for (let i = 0; i < len; i++) out += PASS_ALPHABET[crypto.randomInt(PASS_ALPHABET.length)];
  return out.match(/.{1,4}/g).join("-");
}

export function defaults(home) {
  const flowRoot = path.join(os.homedir(), ".google-flow-creator");
  return {
    port: 8787,
    passcode: randomPasscode(),
    staticToken: crypto.randomBytes(32).toString("base64url"),
    signingKey: crypto.randomBytes(32).toString("hex"),
    downloadDir: path.join(flowRoot, "downloads"),
    uploadDir: path.join(flowRoot, "uploads"),
    flowDataDir: flowRoot,
    maxWaitSeconds: 90,
    fileLinkTtlSeconds: 900,
    approvalTtlSeconds: 600,
    approvalPromptTimeoutSeconds: 300,
    inlineImageMaxBytes: 4 * 1024 * 1024,
    allowedRedirects: [],
    tunnel: { mode: "quick", token: "", hostname: "" },
  };
}

export function configPath(home) { return path.join(home, "config.json"); }

export function initConfig(home = homeDir()) {
  fs.mkdirSync(home, { recursive: true, mode: 0o700 });
  const file = configPath(home);
  if (fs.existsSync(file)) return { created: false, file };
  fs.writeFileSync(file, JSON.stringify(defaults(home), null, 2), { mode: 0o600 });
  return { created: true, file };
}

export function loadConfig(env = process.env, overrides = {}) {
  const home = homeDir(env);
  const file = configPath(home);
  const stored = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")) : {};
  const cfg = { ...defaults(home), ...stored, tunnel: { ...defaults(home).tunnel, ...(stored.tunnel ?? {}) }, ...overrides };
  cfg.home = home;
  if (env.GFR_PORT) cfg.port = Number(env.GFR_PORT);
  if (env.GFR_PUBLIC_URL) cfg.publicUrl = env.GFR_PUBLIC_URL;
  if (env.GFR_DOWNLOAD_DIR) cfg.downloadDir = env.GFR_DOWNLOAD_DIR;
  if (env.GFR_UPLOAD_DIR) cfg.uploadDir = env.GFR_UPLOAD_DIR;
  if (env.GFR_CHILD_COMMAND) cfg.childCommand = JSON.parse(env.GFR_CHILD_COMMAND);
  if (cfg.publicUrl) cfg.publicUrl = cfg.publicUrl.replace(/\/+$/, "");
  cfg.downloadDir = path.resolve(cfg.downloadDir);
  cfg.uploadDir = path.resolve(cfg.uploadDir);
  return cfg;
}
