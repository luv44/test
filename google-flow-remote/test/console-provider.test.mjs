import test from "node:test";
import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ConsoleApprovalProvider } from "../src/gate.mjs";

const mkTty = (isTTY = true) => { const s = new PassThrough(); s.isTTY = isTTY; return s; };
const sink = () => { const s = new PassThrough(); s.data = ""; s.on("data", (d) => (s.data += d)); return s; };

test("console approval: only the exact word YES approves; prompts are queued one at a time", async () => {
  const input = mkTty(), output = sink();
  const p = new ConsoleApprovalProvider({ input, output });
  const a = p.ask({ id: "a1", summary: "Prompt: red fox" });
  await new Promise((r) => setTimeout(r, 20));
  assert.match(output.data, /APPROVAL NEEDED \(a1\)/);
  assert.match(output.data, /red fox/);
  input.write("yes\n");                       // lower case is NOT enough
  assert.equal(await a, false);
  const b = p.ask({ id: "b2", summary: "x" });
  await new Promise((r) => setTimeout(r, 20));
  input.write("YES\n");
  assert.equal(await b, true);
});

test("console approval: no TTY and timeout both deny", async () => {
  const out1 = sink();
  assert.equal(await new ConsoleApprovalProvider({ input: mkTty(false), output: out1 }).ask({ id: "n", summary: "" }), false);
  assert.match(out1.data, /no interactive terminal/);
  const t = new ConsoleApprovalProvider({ input: mkTty(), output: sink(), timeoutMs: 50 });
  assert.equal(await t.ask({ id: "t", summary: "" }), false);
});

test("real CLI process: refuses to start without https URL, starts with it, serves /healthz and 401s /mcp", async () => {
  const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "gfr-cli-"));
  const run = (args, env) => new Promise((resolve) => { const c = spawn(process.execPath, [path.join(root, "src/cli.mjs"), ...args], { env: { ...process.env, GFR_HOME: home, ...env }, cwd: root }); let err = ""; c.stderr.on("data", (d) => (err += d)); c.on("exit", (code) => resolve({ code, err })); });
  assert.equal((await run(["init"], {})).code, 0);
  assert.equal((await run(["start"], {})).code, 2);                                         // no public URL
  assert.equal((await run(["start"], { GFR_PUBLIC_URL: "http://example.com" })).code, 2);   // plain http refused
  const port = 18000 + Math.floor(Math.random() * 1000);
  const child = spawn(process.execPath, [path.join(root, "src/cli.mjs"), "start"], { env: { ...process.env, GFR_HOME: home, GFR_PUBLIC_URL: "https://x.trycloudflare.com", GFR_PORT: String(port), GFR_DOWNLOAD_DIR: path.join(home, "dl"), GFR_UPLOAD_DIR: path.join(home, "up"), GFR_CHILD_COMMAND: JSON.stringify([process.execPath, path.join(root, "test", "mock-flow-server.mjs")]) }, cwd: root });
  let err = ""; child.stderr.on("data", (d) => (err += d));
  try {
    for (let i = 0; i < 50 && !/listening/.test(err); i++) await new Promise((r) => setTimeout(r, 100));
    assert.match(err, /listening on 127\.0\.0\.1/);
    assert.equal((await fetch(`http://127.0.0.1:${port}/healthz`)).status, 200);
    assert.equal((await fetch(`http://127.0.0.1:${port}/mcp`, { method: "POST" })).status, 401);
  } finally { child.kill("SIGTERM"); fs.rmSync(home, { recursive: true, force: true }); }
});
