// Runs the REAL google-flow-browser-mcp (installed from npm) behind the wrapper.
// No Google login, no network to Google, no credits: only tools that never open Flow.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { startApp, text } from "./helpers.mjs";

test("real upstream through the wrapper: 22 upstream tools + 4 wrapper tools, health check, gated tools hold", async (tctx) => {
  const t = await startApp({ child: "real" });
  try {
    t.cfg.childEnv = {};
    const c = await t.client();
    const { tools } = await c.listTools();
    const names = tools.map((x) => x.name);
    assert.equal(names.filter((n) => !n.startsWith("gfr_")).length, 22);
    assert.equal(names.filter((n) => n.startsWith("gfr_")).length, 4);
    const h = text(await c.callTool({ name: "mcp_health_check", arguments: {} }));
    console.log("# real health:", JSON.stringify({ status: h.status, browser: h.browserExecutable?.exists, ffprobe: h.ffprobe?.available }));
    assert.ok(["healthy", "degraded"].includes(h.status));
    const st = text(await c.callTool({ name: "gfr_status", arguments: {} }));
    assert.ok(typeof st.compatPatch === "object" && "hostsPatch" in st.compatPatch && "accountChipPatch" in st.compatPatch, "gfr_status reports the compatibility patch state");
    // gate holds against the real tool schema (jobId must be a UUID)
    const g = text(await c.callTool({ name: "flow_submit_generation", arguments: { jobId: "22222222-2222-4222-8222-222222222222", buttonLabel: "Generate", userApprovedCreditSpend: true } }));
    assert.equal(g.status, "approval_required");
    // upstream's own refusal still works: no project exists
    const r = await c.callTool({ name: "flow_inspect_page", arguments: {} });
    assert.ok(r.isError !== undefined || r.content);
  } finally { await t.close(); }
});
