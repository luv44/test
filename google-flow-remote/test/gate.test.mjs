import test from "node:test";
import assert from "node:assert/strict";
import { startApp, text, tick } from "./helpers.mjs";

const PID = "11111111-1111-4111-8111-111111111111";
async function prepared(c, operation = "image") {
  const r = text(await c.callTool({ name: "flow_prepare_generation", arguments: { projectId: PID, operation, shotIndex: 0, prompt: "a red fox at dawn", textboxIndex: 0 } }));
  return r.job.id;
}
const submit = (c, jobId, extra = {}) => c.callTool({ name: "flow_submit_generation", arguments: { jobId, buttonLabel: "Generate", userApprovedCreditSpend: true, ...extra } });

test("submit without approval is NOT executed, even if the model passes userApprovedCreditSpend:true", async () => {
  const t = await startApp();
  try {
    const c = await t.client();
    const job = await prepared(c);
    const r = text(await submit(c, job));
    assert.equal(r.status, "approval_required");
    assert.equal(r.executed, false);
    assert.equal(t.credits().length, 0);
    await tick();
    assert.equal(t.provider.asks.length, 1);
    assert.match(t.provider.asks[0].summary, /a red fox at dawn/);
    assert.match(t.provider.asks[0].summary, /credits/);
    // still pending -> repeated call does not execute or re-prompt
    const again = text(await submit(c, job));
    assert.equal(again.status, "approval_pending");
    assert.equal(t.provider.asks.length, 1);
    assert.equal(t.credits().length, 0);
  } finally { await t.close(); }
});

test("laptop approval releases exactly one identical call; a second needs a new approval", async () => {
  const t = await startApp();
  try {
    const c = await t.client();
    const job = await prepared(c);
    assert.equal(text(await submit(c, job)).status, "approval_required");
    await tick();
    t.provider.decide(true);
    await tick();
    // different arguments do not inherit the approval
    const other = text(await submit(c, job, { buttonLabel: "Other" }));
    assert.equal(other.status, "approval_required");
    assert.equal(t.credits().length, 0);
    const done = text(await submit(c, job));
    assert.equal(done.job.state, "submitted");
    assert.equal(t.credits().length, 1);
    // single use
    assert.equal(text(await submit(c, job)).status, "approval_required");
    assert.equal(t.credits().length, 1);
  } finally { await t.close(); }
});

test("laptop denial blocks execution", async () => {
  const t = await startApp();
  try {
    const c = await t.client();
    const job = await prepared(c);
    await submit(c, job); await tick();
    t.provider.decide(false); await tick();
    const r = text(await submit(c, job));
    assert.equal(r.status, "denied");
    assert.equal(t.credits().length, 0);
  } finally { await t.close(); }
});

test("approval expires after its TTL", async () => {
  const t = await startApp();
  try {
    const c = await t.client();
    const job = await prepared(c);
    await submit(c, job); await tick();
    t.provider.decide(true); await tick();
    t.clock.advance((t.cfg.approvalTtlSeconds + 1) * 1000);
    assert.equal(text(await submit(c, job)).status, "approval_required");
    assert.equal(t.credits().length, 0);
  } finally { await t.close(); }
});

test("no TTY / provider failure fails closed", async () => {
  const t = await startApp({ auto: false });
  try {
    const c = await t.client();
    const job = await prepared(c);
    await submit(c, job); await tick();
    assert.equal(text(await submit(c, job)).status, "denied");
    assert.equal(t.credits().length, 0);
  } finally { await t.close(); }
});

test("flow_click_control: credit/risky clicks are gated, harmless ones are not", async () => {
  const t = await startApp();
  try {
    const c = await t.client();
    const plain = text(await c.callTool({ name: "flow_click_control", arguments: { projectId: PID, label: "Settings" } }));
    assert.equal(plain.clicked, "Settings");
    const forced = text(await c.callTool({ name: "flow_click_control", arguments: { projectId: PID, label: "Settings", allowCreditSpend: true } }));
    assert.equal(forced.status, "approval_required");
    const gen = text(await c.callTool({ name: "flow_click_control", arguments: { projectId: PID, label: "Generate video" } }));
    assert.equal(gen.status, "approval_required");
    assert.equal(t.credits().length, 0);
    await tick(); t.provider.decide(true); t.provider.decide(true); await tick();
    const released = text(await c.callTool({ name: "flow_click_control", arguments: { projectId: PID, label: "Generate video" } }));
    assert.equal(released.allowCreditSpend, true);       // wrapper supplied it only after approval
    assert.deepEqual(t.credits(), ["click Generate video"]);
  } finally { await t.close(); }
});

test("flow_confirm_login needs laptop confirmation (model cannot attest for the user)", async () => {
  const t = await startApp();
  try {
    const c = await t.client();
    const args = { projectId: PID, userConfirmedFreshSignIn: true, membershipConfirmed: true, creditsAvailableConfirmed: true };
    assert.equal(text(await c.callTool({ name: "flow_confirm_login", arguments: args })).status, "approval_required");
    assert.equal(t.calls().filter((x) => x.name === "flow_confirm_login").length, 0);
    await tick(); t.provider.decide(true); await tick();
    assert.equal(text(await c.callTool({ name: "flow_confirm_login", arguments: args })).status, "ready");
  } finally { await t.close(); }
});

test("gfr_approvals shows ids/summaries but offers no way to approve", async () => {
  const t = await startApp();
  try {
    const c = await t.client();
    const job = await prepared(c);
    await submit(c, job);
    const list = text(await c.callTool({ name: "gfr_approvals", arguments: {} }));
    assert.equal(list.approvals.length, 1);
    const tools = (await c.listTools()).tools.map((x) => x.name);
    assert.ok(!tools.some((n) => /approve|grant/i.test(n)));
  } finally { await t.close(); }
});

test("mock video generation end-to-end: prepare -> approve -> submit -> wait (clamped) -> download", async () => {
  const t = await startApp();
  try {
    const c = await t.client();
    const job = await prepared(c, "video");
    await submit(c, job); await tick(); t.provider.decide(true); await tick();
    await submit(c, job);
    const w = text(await c.callTool({ name: "flow_wait_for_generation", arguments: { jobId: job, timeoutSeconds: 1800 } }));
    assert.equal(w.receivedTimeoutSeconds, 90);   // stays under Cloudflare's ~100 s limit
    assert.equal(t.credits().length, 1);
  } finally { await t.close(); }
});
