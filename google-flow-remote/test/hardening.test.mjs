import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { startApp, text } from "./helpers.mjs";

const rawRequest = (port, { host, path = "/mcp", method = "POST", headers = {}, body = "" }) => new Promise((resolve, reject) => {
  const req = http.request({ host: "127.0.0.1", port, path, method, headers: { Host: host, ...headers } }, (res) => { let d = ""; res.on("data", (c) => (d += c)); res.on("end", () => resolve({ status: res.statusCode, body: d })); });
  req.on("error", reject); req.end(body);
});

test("Host header allow-list (DNS rebinding) and Origin check", async () => {
  const t = await startApp();
  try {
    const port = Number(new URL(t.base).port);
    assert.equal((await rawRequest(port, { host: "evil.example", path: "/healthz", method: "GET" })).status, 421);
    assert.equal((await rawRequest(port, { host: "flow.test.example", path: "/healthz", method: "GET" })).status, 200);
    const h = { Authorization: `Bearer ${t.cfg.staticToken}`, "Content-Type": "application/json", Origin: "https://evil.example" };
    assert.equal((await rawRequest(port, { host: "flow.test.example", headers: h, body: "{}" })).status, 403);
  } finally { await t.close(); }
});

test("GET/DELETE /mcp -> 405 (no SSE streams through the tunnel); oversize body -> 413; bad JSON -> 400", async () => {
  const t = await startApp();
  try {
    const auth = { Authorization: `Bearer ${t.cfg.staticToken}` };
    assert.equal((await fetch(`${t.base}/mcp`, { headers: auth })).status, 405);
    assert.equal((await fetch(`${t.base}/mcp`, { method: "DELETE", headers: auth })).status, 405);
    const big = await fetch(`${t.base}/mcp`, { method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: "x".repeat(1_200_000) }).catch((e) => ({ status: 413, err: e }));
    assert.equal(big.status, 413);
    assert.equal((await fetch(`${t.base}/mcp`, { method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: "{not json" })).status, 400);
  } finally { await t.close(); }
});

test("repeated bad tokens are rate limited", async () => {
  const t = await startApp();
  try {
    let last;
    for (let i = 0; i < 31; i++) last = await fetch(`${t.base}/mcp`, { method: "POST", headers: { Authorization: "Bearer bad" + i, "Content-Type": "application/json" }, body: "{}" });
    assert.equal(last.status, 429);
    const good = await fetch(`${t.base}/mcp`, { method: "POST", headers: { Authorization: `Bearer ${t.cfg.staticToken}`, "Content-Type": "application/json" }, body: "{}" });
    assert.equal(good.status, 429); // still locked for the window: fail closed
  } finally { await t.close(); }
});

test("wrapper secrets are never passed to the browser-controlling child process", async () => {
  process.env.GFR_PASSCODE = "LEAK-CHECK"; process.env.GFR_STATIC_TOKEN = "LEAK-CHECK";
  const t = await startApp();
  try {
    const c = await t.client();
    const keys = text(await c.callTool({ name: "mock_env_keys", arguments: {} })).keys;
    assert.ok(!keys.some((k) => /^GFR_/.test(k)), `leaked: ${keys.filter((k) => /^GFR_/.test(k))}`);
    assert.ok(keys.includes("FLOW_DOWNLOAD_DIR") && keys.includes("FLOW_DATA_DIR"));
  } finally { delete process.env.GFR_PASSCODE; delete process.env.GFR_STATIC_TOKEN; await t.close(); }
});

test("TEMP, TMP and TMPDIR reach the browser-controlling child (Chrome reads TMP first)", async () => {
  const t = await startApp();
  const saved = { TEMP: process.env.TEMP, TMP: process.env.TMP, TMPDIR: process.env.TMPDIR };
  try {
    process.env.TEMP = "/safe/gfr-temp"; process.env.TMP = "/safe/gfr-temp-b"; process.env.TMPDIR = "/safe/gfr-temp-c";   // child starts lazily, on the first call
    const c = await t.client();
    const v = JSON.parse((await c.callTool({ name: "mock_env_values", arguments: {} })).content[0].text);
    assert.deepEqual([v.TEMP, v.TMP, v.TMPDIR], ["/safe/gfr-temp", "/safe/gfr-temp-b", "/safe/gfr-temp-c"]);
  } finally { for (const [k, val] of Object.entries(saved)) { if (val === undefined) delete process.env[k]; else process.env[k] = val; } await t.close(); }
});

test("browser calls are serialised (one Flow action at a time)", async () => {
  const t = await startApp();
  try {
    const c = await t.client();
    const [a, b] = (await Promise.all([1, 2].map(() => c.callTool({ name: "mock_sleep", arguments: { ms: 250 } })))).map(text);
    const [first, second] = a.start < b.start ? [a, b] : [b, a];
    assert.ok(second.start >= first.end - 5, `overlap: ${JSON.stringify({ first, second })}`);
  } finally { await t.close(); }
});

test("upstream crash is survivable: next call reconnects", async () => {
  const t = await startApp();
  try {
    const c = await t.client();
    await c.callTool({ name: "mock_crash", arguments: {} });
    await new Promise((r) => setTimeout(r, 300));
    const h = text(await c.callTool({ name: "mcp_health_check", arguments: {} }));
    assert.equal(h.status, "healthy");
  } finally { await t.close(); }
});

test("tool errors from upstream are returned as errors, not crashes", async () => {
  const t = await startApp();
  try {
    const c = await t.client();
    const r = await c.callTool({ name: "no_such_tool", arguments: {} });
    assert.equal(r.isError, true);
  } finally { await t.close(); }
});
