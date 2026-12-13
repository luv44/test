import test from "node:test";
import assert from "node:assert/strict";
import { startApp, pkce, PUBLIC, CLAUDE_CB } from "./helpers.mjs";

const post = (url, body, ct = "application/json") => fetch(url, { method: "POST", headers: { "Content-Type": ct }, body: ct.includes("json") ? JSON.stringify(body) : new URLSearchParams(body).toString(), redirect: "manual" });

async function oauthFlow(t, { passcode, verifier, challenge, redirect = CLAUDE_CB }) {
  const reg = await (await post(`${t.base}/register`, { redirect_uris: [redirect], client_name: "Claude", token_endpoint_auth_method: "none" })).json();
  const q = { client_id: reg.client_id, redirect_uri: redirect, response_type: "code", code_challenge: challenge, code_challenge_method: "S256", state: "xyz", resource: `${PUBLIC}/mcp` };
  const page = await fetch(`${t.base}/authorize?${new URLSearchParams(q)}`);
  const body = await page.text();
  const field = (n) => new RegExp(`name="${n}" value="([^"]*)"`).exec(body)?.[1];
  const form = { ...q, ts: field("ts"), csrf: field("csrf"), passcode };
  return { reg, q, page, body, form };
}

test("unauthenticated /mcp -> 401 with resource_metadata pointer (what Claude requires)", async () => {
  const t = await startApp();
  try {
    const r = await fetch(`${t.base}/mcp`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    assert.equal(r.status, 401);
    assert.match(r.headers.get("www-authenticate"), /Bearer resource_metadata="https:\/\/flow\.test\.example\/\.well-known\/oauth-protected-resource"/);
    const prm = await (await fetch(`${t.base}/.well-known/oauth-protected-resource`)).json();
    assert.equal(prm.resource, `${PUBLIC}/mcp`);
    assert.deepEqual(prm.authorization_servers, [PUBLIC]);
    const as = await (await fetch(`${t.base}/.well-known/oauth-authorization-server`)).json();
    assert.deepEqual(as.code_challenge_methods_supported, ["S256"]);
    assert.ok(as.token_endpoint_auth_methods_supported.includes("none"));
    assert.equal(as.registration_endpoint, `${PUBLIC}/register`);
    // wrong token
    const bad = await fetch(`${t.base}/mcp`, { method: "POST", headers: { Authorization: "Bearer nope", "Content-Type": "application/json" }, body: "{}" });
    assert.equal(bad.status, 401);
  } finally { await t.close(); }
});

test("static API-key bearer works through the real MCP client (initialize + tools/list)", async () => {
  const t = await startApp();
  try {
    const c = await t.client();
    const { tools } = await c.listTools();
    const names = tools.map((x) => x.name);
    for (const n of ["flow_submit_generation", "flow_download_media", "gfr_asset_share", "gfr_status"]) assert.ok(names.includes(n), n);
    assert.match(tools.find((x) => x.name === "flow_submit_generation").description, /approval typed on the user's laptop/);
    await c.close();
  } finally { await t.close(); }
});

test("full OAuth flow: DCR -> passcode consent -> PKCE token -> MCP call -> refresh rotation", async () => {
  const t = await startApp();
  try {
    const { verifier, challenge } = pkce();
    const f = await oauthFlow(t, { passcode: t.cfg.passcode, verifier, challenge });
    assert.equal(f.page.status, 200);
    assert.equal(f.page.headers.get("x-frame-options"), "DENY");

    // wrong passcode
    const wrong = await post(`${t.base}/authorize`, { ...f.form, passcode: "AAAA-AAAA-AAAA" }, "application/x-www-form-urlencoded");
    assert.equal(wrong.status, 403);

    // tampered CSRF
    const csrf = await post(`${t.base}/authorize`, { ...f.form, csrf: "bad" }, "application/x-www-form-urlencoded");
    assert.equal(csrf.status, 400);

    // right passcode (also accepts lower case / no dashes)
    const ok = await post(`${t.base}/authorize`, { ...f.form, passcode: t.cfg.passcode.toLowerCase().replaceAll("-", "") }, "application/x-www-form-urlencoded");
    assert.equal(ok.status, 302);
    const loc = new URL(ok.headers.get("location"));
    assert.equal(`${loc.origin}${loc.pathname}`, CLAUDE_CB);
    assert.equal(loc.searchParams.get("state"), "xyz");
    const code = loc.searchParams.get("code");

    const tok = (extra) => post(`${t.base}/token`, { grant_type: "authorization_code", code, client_id: f.reg.client_id, redirect_uri: CLAUDE_CB, ...extra }, "application/x-www-form-urlencoded");
    const badV = await tok({ code_verifier: "wrong-verifier-wrong-verifier-wrong-verifier" });
    assert.equal((await badV.json()).error, "invalid_grant");
    const reuse = await tok({ code_verifier: verifier });           // code was burned by the failed attempt
    assert.equal((await reuse.json()).error, "invalid_grant");

    // second full round that succeeds
    const p2 = pkce();
    const f2 = await oauthFlow(t, { passcode: t.cfg.passcode, ...p2 });
    const ok2 = await post(`${t.base}/authorize`, f2.form, "application/x-www-form-urlencoded");
    const code2 = new URL(ok2.headers.get("location")).searchParams.get("code");
    const good = await (await post(`${t.base}/token`, { grant_type: "authorization_code", code: code2, client_id: f2.reg.client_id, redirect_uri: CLAUDE_CB, code_verifier: p2.verifier }, "application/x-www-form-urlencoded")).json();
    assert.equal(good.token_type, "Bearer");
    assert.ok(good.refresh_token && good.access_token);

    const c = await t.client(good.access_token);
    assert.ok((await c.listTools()).tools.length > 10);
    await c.close();

    const r1 = await (await post(`${t.base}/token`, { grant_type: "refresh_token", refresh_token: good.refresh_token, client_id: f2.reg.client_id }, "application/x-www-form-urlencoded")).json();
    assert.ok(r1.access_token && r1.refresh_token && r1.refresh_token !== good.refresh_token);
    const replay = await (await post(`${t.base}/token`, { grant_type: "refresh_token", refresh_token: good.refresh_token }, "application/x-www-form-urlencoded")).json();
    assert.equal(replay.error, "invalid_grant");

    // access token expiry
    t.clock.advance(3601 * 1000);
    const expired = await fetch(`${t.base}/mcp`, { method: "POST", headers: { Authorization: `Bearer ${r1.access_token}`, "Content-Type": "application/json" }, body: "{}" });
    assert.equal(expired.status, 401);
  } finally { await t.close(); }
});

test("DCR rejects non-allow-listed redirect URIs; authorize rejects missing PKCE", async () => {
  const t = await startApp();
  try {
    const evil = await post(`${t.base}/register`, { redirect_uris: ["https://evil.example/cb"] });
    assert.equal(evil.status, 400);
    const conf = await post(`${t.base}/register`, { redirect_uris: [CLAUDE_CB], token_endpoint_auth_method: "client_secret_basic" });
    assert.equal(conf.status, 400);
    const reg = await (await post(`${t.base}/register`, { redirect_uris: [CLAUDE_CB] })).json();
    const noPkce = await fetch(`${t.base}/authorize?${new URLSearchParams({ client_id: reg.client_id, redirect_uri: CLAUDE_CB, response_type: "code", state: "s" })}`, { redirect: "manual" });
    assert.equal(noPkce.status, 302);
    assert.equal(new URL(noPkce.headers.get("location")).searchParams.get("error"), "invalid_request");
    const wrongRedirect = await fetch(`${t.base}/authorize?${new URLSearchParams({ client_id: reg.client_id, redirect_uri: "https://claude.com/api/mcp/auth_callback", response_type: "code", code_challenge: "x", code_challenge_method: "S256" })}`, { redirect: "manual" });
    assert.equal(wrongRedirect.status, 400); // never redirect to an unregistered URI
    const wrongResource = await fetch(`${t.base}/authorize?${new URLSearchParams({ client_id: reg.client_id, redirect_uri: CLAUDE_CB, response_type: "code", code_challenge: "x", code_challenge_method: "S256", resource: "https://other.example/mcp" })}`, { redirect: "manual" });
    assert.equal(new URL(wrongResource.headers.get("location")).searchParams.get("error"), "invalid_target");
  } finally { await t.close(); }
});

test("passcode brute force locks out, even for the right passcode", async () => {
  const t = await startApp();
  try {
    const { challenge } = pkce();
    const f = await oauthFlow(t, { passcode: "x", verifier: "v", challenge });
    for (let i = 0; i < 8; i++) {
      const r = await post(`${t.base}/authorize`, { ...f.form, passcode: "WRONG-WRONG-WR" + i }, "application/x-www-form-urlencoded");
      assert.ok([403, 429].includes(r.status));
    }
    const right = await post(`${t.base}/authorize`, { ...f.form, passcode: t.cfg.passcode }, "application/x-www-form-urlencoded");
    assert.equal(right.status, 429);
    t.clock.advance(16 * 60_000);
    const later = await oauthFlow(t, { passcode: t.cfg.passcode, ...pkce() });
    const ok = await post(`${t.base}/authorize`, later.form, "application/x-www-form-urlencoded");
    assert.equal(ok.status, 302);
  } finally { await t.close(); }
});
