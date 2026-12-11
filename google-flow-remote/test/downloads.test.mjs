import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { startApp, text } from "./helpers.mjs";

const PID = "11111111-1111-4111-8111-111111111111";
const urlOf = (res) => JSON.parse(res.content.find((c) => c.type === "text" && c.text.includes("downloadUrl")).text);
const sha = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
const local = (u) => u.replace("https://flow.test.example", "");

test("image download: verified, hash matches disk, inline image + HTTPS link serves identical bytes", async () => {
  const t = await startApp();
  try {
    const c = await t.client();
    const res = await c.callTool({ name: "flow_download_media", arguments: { projectId: PID, mediaId: "img-1" } });
    const info = urlOf(res);
    assert.equal(info.verified, true);
    assert.equal(info.kind, "image");
    assert.equal(info.mime, "image/png");
    assert.equal(info.extensionMatchesContent, true);
    const file = path.join(t.cfg.downloadDir, "mock-image.png");
    assert.equal(info.sha256, sha(file));
    assert.equal(info.bytes, fs.statSync(file).size);
    assert.ok(res.content.some((x) => x.type === "image" && x.mimeType === "image/png"));
    const r = await fetch(t.base + local(info.downloadUrl));   // NO Authorization header: signed link only
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("content-type"), "image/png");
    assert.equal(crypto.createHash("sha256").update(Buffer.from(await r.arrayBuffer())).digest("hex"), info.sha256);
  } finally { await t.close(); }
});

test("video download: real MP4 bytes, Range requests (phone playback), content sniffing", async () => {
  const t = await startApp();
  try {
    const c = await t.client();
    const res = await c.callTool({ name: "flow_download_media", arguments: { projectId: PID, mediaId: "vid-1" } });
    const info = urlOf(res);
    assert.equal(info.kind, "video");
    assert.equal(info.mime, "video/mp4");
    assert.ok(!res.content.some((x) => x.type === "image"), "videos are never inlined");
    const url = t.base + local(info.downloadUrl);
    const head = await fetch(url, { method: "HEAD" });
    assert.equal(Number(head.headers.get("content-length")), info.bytes);
    const part = await fetch(url, { headers: { Range: "bytes=0-99" } });
    assert.equal(part.status, 206);
    assert.equal((await part.arrayBuffer()).byteLength, 100);
    assert.match(part.headers.get("content-range"), new RegExp(`^bytes 0-99/${info.bytes}$`));
    const full = Buffer.from(await (await fetch(url)).arrayBuffer());
    assert.equal(crypto.createHash("sha256").update(full).digest("hex"), info.sha256);
  } finally { await t.close(); }
});

test("download links expire, cannot be tampered with, and cannot escape the downloads folder", async () => {
  const t = await startApp();
  try {
    const c = await t.client();
    const info = urlOf(await c.callTool({ name: "flow_download_media", arguments: { projectId: PID, mediaId: "img-1" } }));
    const p = local(info.downloadUrl);
    const [, , token, name] = p.split("/");
    assert.equal((await fetch(`${t.base}/files/${token.slice(0, -2)}xx/${name}`)).status, 404);          // bad MAC
    const [payload, mac] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ p: "../../etc/passwd", e: Date.now() + 1e6 })).toString("base64url");
    assert.equal((await fetch(`${t.base}/files/${forged}.${mac}/x`)).status, 404);                       // payload swapped
    t.clock.advance((t.cfg.fileLinkTtlSeconds + 5) * 1000);
    assert.equal((await fetch(t.base + p)).status, 404);                                                  // expired
  } finally { await t.close(); }
});

test("path policy: outside folders, traversal, symlink escape and write-anywhere are refused", async () => {
  const t = await startApp();
  try {
    const c = await t.client();
    const call = async (name, args) => { const r = await c.callTool({ name, arguments: args }); return { isError: r.isError, text: r.content[0]?.text ?? "" }; };
    const secret = path.join(t.tmp, "secret.txt"); fs.writeFileSync(secret, "top secret");
    assert.match((await call("gfr_asset_share", { path: secret })).text, /outside/);
    assert.match((await call("gfr_asset_share", { path: "../secret.txt" })).text, /outside/);
    fs.symlinkSync(secret, path.join(t.cfg.downloadDir, "link.png"));
    assert.match((await call("gfr_asset_share", { path: "link.png" })).text, /outside/);
    assert.match((await call("flow_download_media", { projectId: PID, mediaId: "x", destinationDir: t.tmp })).text, /Blocked by wrapper policy/);
    assert.match((await call("flow_download_asset", { projectId: PID, destinationDir: "/etc" })).text, /Blocked by wrapper policy/);
    assert.match((await call("flow_download_media", { projectId: PID, mediaId: "x", fileName: "../evil.png" })).text, /Blocked by wrapper policy/);
    assert.match((await call("flow_upload_reference", { projectId: PID, filePath: secret })).text, /Blocked by wrapper policy/);
    assert.match((await call("flow_upload_reference", { projectId: PID, filePath: path.join(t.cfg.uploadDir, "..", "secret.txt") })).text, /Blocked by wrapper policy/);
    assert.match((await call("state_backup", { destinationPath: "/tmp/x" })).text, /Blocked by wrapper policy/);
    assert.match((await call("media_validate_local", { filePath: secret })).text, /Blocked by wrapper policy/);
    // allowed upload
    fs.writeFileSync(path.join(t.cfg.uploadDir, "ref.png"), "x");
    assert.match((await call("flow_upload_reference", { projectId: PID, filePath: path.join(t.cfg.uploadDir, "ref.png") })).text, /uploaded/);
    // nothing blocked ever reached the upstream
    assert.ok(!t.calls().some((x) => x.args?.filePath === secret || x.args?.destinationDir === "/etc"));
  } finally { await t.close(); }
});

test("gfr_asset_list + gfr_asset_share on an existing download; empty file is rejected", async () => {
  const t = await startApp();
  try {
    const c = await t.client();
    await c.callTool({ name: "flow_download_media", arguments: { projectId: PID, mediaId: "img-1" } });
    const list = text(await c.callTool({ name: "gfr_asset_list", arguments: {} }));
    assert.equal(list.files.length, 1);
    const shared = urlOf(await c.callTool({ name: "gfr_asset_share", arguments: { path: "mock-image.png" } }));
    assert.equal(shared.verified, true);
    fs.writeFileSync(path.join(t.cfg.downloadDir, "empty.mp4"), "");
    const empty = await c.callTool({ name: "gfr_asset_share", arguments: { path: "empty.mp4" } });
    assert.equal(empty.isError, true);
  } finally { await t.close(); }
});
