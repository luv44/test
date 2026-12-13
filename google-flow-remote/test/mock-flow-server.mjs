// Mock stdio MCP server that imitates the Google Flow Browser MCP tool names/schemas.
// No browser, no Google, no credits: "credits spent" is a line in MOCK_CREDITS_FILE.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const dl = process.env.FLOW_DOWNLOAD_DIR;
const creditsFile = process.env.MOCK_CREDITS_FILE;
const callsFile = process.env.MOCK_CALLS_FILE;
const jobs = new Map();
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const log = (name, args) => callsFile && fs.appendFileSync(callsFile, JSON.stringify({ name, args }) + "\n");
const out = (value) => ({ content: [{ type: "text", text: JSON.stringify(value) }], structuredContent: value });

function makeMp4(file) {
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=160x284:rate=15:duration=1", "-pix_fmt", "yuv420p", file]);
  if (r.status !== 0) { // fallback: ISO-BMFF header + padding
    const ftyp = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(12)]);
    fs.writeFileSync(file, Buffer.concat([ftyp, crypto.randomBytes(300_000)]));
  }
}

const server = new McpServer({ name: "mock-google-flow", version: "0.0.1" }, { instructions: "Mock upstream." });
const T = (name, shape, fn, desc = name) => server.registerTool(name, { description: desc, inputSchema: shape }, async (a) => { log(name, a); return fn(a); });

T("mcp_health_check", {}, async () => out({ status: "healthy", mock: true }));
T("project_create", { title: z.string() }, async ({ title }) => out({ project: { id: "11111111-1111-4111-8111-111111111111", title } }));
T("flow_start_login", { projectId: z.string() }, async () => out({ status: "awaiting_user_fresh_sign_in" }));
T("flow_confirm_login", { projectId: z.string(), userConfirmedFreshSignIn: z.literal(true), membershipConfirmed: z.literal(true), creditsAvailableConfirmed: z.literal(true) }, async () => out({ status: "ready" }));
T("flow_inspect_page", { }, async () => out({ buttons: [{ index: 0, label: "Generate" }], textboxes: [{ index: 0, label: "prompt" }] }));
T("flow_prepare_generation", { projectId: z.string(), operation: z.enum(["image", "video"]), shotIndex: z.number(), prompt: z.string(), textboxIndex: z.number().optional() }, async (a) => {
  const id = crypto.randomUUID(); jobs.set(id, { ...a, state: "prepared" }); return out({ job: { id, state: "prepared", operation: a.operation } });
});
T("flow_submit_generation", { jobId: z.string(), buttonLabel: z.string().optional(), buttonIndex: z.number().optional(), userApprovedCreditSpend: z.literal(true) }, async ({ jobId }) => {
  if (creditsFile) fs.appendFileSync(creditsFile, `submit ${jobId}\n`);
  const j = jobs.get(jobId); if (j) j.state = "submitted"; return out({ job: { id: jobId, state: "submitted" } });
});
T("flow_click_control", { projectId: z.string(), label: z.string().optional(), index: z.number().optional(), allowCreditSpend: z.boolean().default(false) }, async (a) => {
  if (/^generate/i.test(a.label ?? "") && !a.allowCreditSpend) throw new Error("upstream: this control may spend credits");
  if (a.allowCreditSpend && creditsFile) fs.appendFileSync(creditsFile, `click ${a.label}\n`);
  return out({ clicked: a.label, allowCreditSpend: a.allowCreditSpend });
});
T("flow_wait_for_generation", { jobId: z.string(), timeoutSeconds: z.number().default(600) }, async (a) => out({ status: "complete", receivedTimeoutSeconds: a.timeoutSeconds, media: { tileId: "tile-" + a.jobId.slice(0, 6) } }));
T("flow_download_media", { projectId: z.string(), jobId: z.string().optional(), mediaId: z.string().optional(), destinationDir: z.string().optional(), fileName: z.string().optional() }, async (a) => {
  const dir = path.resolve(a.destinationDir ?? dl); fs.mkdirSync(dir, { recursive: true });
  const j = a.jobId ? jobs.get(a.jobId) : undefined;
  const isVideo = (j?.operation ?? (a.mediaId?.startsWith("vid") ? "video" : "image")) === "video";
  const file = path.join(dir, a.fileName ?? (isVideo ? "mock-video.mp4" : "mock-image.png"));
  if (isVideo) makeMp4(file); else fs.writeFileSync(file, PNG);
  return out({ path: file, suggestedFileName: path.basename(file), bytes: fs.statSync(file).size, media: { kind: isVideo ? "video" : "image" } });
});
T("flow_download_asset", { projectId: z.string(), label: z.string().optional(), destinationDir: z.string(), fileName: z.string().optional() }, async (a) => {
  fs.mkdirSync(a.destinationDir, { recursive: true }); const file = path.join(a.destinationDir, a.fileName ?? "asset.png"); fs.writeFileSync(file, PNG); return out({ path: file });
});
T("flow_upload_reference", { projectId: z.string(), filePath: z.string() }, async (a) => out({ uploaded: a.filePath }));
T("media_validate_local", { filePath: z.string() }, async (a) => out({ ok: fs.existsSync(a.filePath) }));
T("state_backup", { destinationPath: z.string().optional() }, async () => out({ ok: true }));
// test-only helpers
T("mock_env_keys", {}, async () => out({ keys: Object.keys(process.env) }));
T("mock_env_values", {}, async () => out({ TEMP: process.env.TEMP, TMP: process.env.TMP, TMPDIR: process.env.TMPDIR }));
T("mock_crash", {}, async () => { setTimeout(() => process.exit(1), 10); return out({ crashing: true }); });
T("mock_sleep", { ms: z.number() }, async ({ ms }) => { const s = Date.now(); await new Promise((r) => setTimeout(r, ms)); return out({ start: s, end: Date.now() }); });

await server.connect(new StdioServerTransport());
