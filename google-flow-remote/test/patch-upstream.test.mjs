import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { patchFile } from "../src/patch-upstream.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(import.meta.url);
const upstreamSrc = path.join(path.dirname(require.resolve("google-flow-browser-mcp/package.json")), "dist", "src");

function copyUpstream() {
  // inside the package so "playwright-core" resolves from root/node_modules; always start from the PRISTINE upstream file
  const dir = fs.mkdtempSync(path.join(root, ".tmp-patch-"));
  for (const f of fs.readdirSync(upstreamSrc)) if (f.endsWith(".js")) fs.copyFileSync(path.join(upstreamSrc, f), path.join(dir, f));
  const adapter = path.join(dir, "flow-adapter.js");
  if (fs.readFileSync(adapter, "utf8").includes("gfr-patch")) {
    const pristine = path.join(upstreamSrc, "flow-adapter.js.orig");
    assert.ok(fs.existsSync(pristine), "installed upstream is patched but has no .orig backup");
    fs.copyFileSync(pristine, adapter);
  }
  return dir;
}
const page = (url, signInLinks = 0) => ({ url: () => url, locator: () => ({ filter: () => ({ count: async () => signInLinks }) }) });

test("patch applies once, is idempotent, keeps a backup, and the result loads", async () => {
  const dir = copyUpstream();
  try {
    const file = path.join(dir, "flow-adapter.js");
    const before = fs.readFileSync(file, "utf8");
    assert.ok(!before.includes("gfr-patch"));
    assert.equal(patchFile(file).status, "patched");
    assert.equal(patchFile(file).status, "already-patched");
    const mod = await import(pathToFileURL(file).href + "?t=" + Date.now());
    assert.equal(typeof mod.FlowBrowserAdapter, "function");
    assert.ok(fs.existsSync(file + ".orig"));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("patched adapter: signed-in flow.google.com is NOT 'login_required'; real login pages and look-alike hosts still are", async () => {
  const dir = copyUpstream();
  try {
    const file = path.join(dir, "flow-adapter.js"); patchFile(file);
    const { FlowBrowserAdapter } = await import(pathToFileURL(file).href + "?t=" + Date.now());
    const detect = async (url, links = 0) => { const a = new FlowBrowserAdapter({}, {}); a.ensurePage = async () => page(url, links); return a.detectAuthentication(); };
    assert.equal(await detect("https://flow.google.com/"), "signed_in");
    assert.equal(await detect("https://flow.google.com/project/abc"), "signed_in");
    assert.equal(await detect("https://labs.google/fx/tools/flow"), "signed_in");
    assert.equal(await detect("https://accounts.google.com/v3/signin"), "login_required");
    assert.equal(await detect("https://flow.google.com.evil.example/"), "login_required");
    assert.equal(await detect("https://evil.example/flow.google.com"), "login_required");
    assert.equal(await detect("https://flow.google.com/", 1), "login_required");   // a visible Sign-in link still means signed out
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("patched adapter: project URL allow-list accepts Flow hosts only", async () => {
  const dir = copyUpstream();
  try {
    const file = path.join(dir, "flow-adapter.js"); patchFile(file);
    const { FlowBrowserAdapter } = await import(pathToFileURL(file).href + "?t=" + Date.now());
    const a = new FlowBrowserAdapter({}, {});
    for (const ok of ["https://flow.google.com/project/abc-123", "https://labs.google/fx/tools/flow/project/abc", "https://flow.google.com/fx/tools/flow/project/abc"]) assert.doesNotThrow(() => a.validateFlowProjectUrl(ok), ok);
    for (const bad of ["http://flow.google.com/project/abc", "https://flow.google.com.evil.example/project/abc", "https://evil.example/project/abc", "https://flow.google.com/", "https://accounts.google.com/project/x", "javascript:alert(1)"]) assert.throws(() => a.validateFlowProjectUrl(bad), undefined, bad);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("an unrecognised upstream file is left untouched", () => {
  const dir = fs.mkdtempSync(path.join(root, ".tmp-patch-"));
  try {
    const f = path.join(dir, "flow-adapter.js"); fs.writeFileSync(f, "// some other version\nconst FLOW_URL = 'x';\n");
    assert.equal(patchFile(f).status, "unrecognised-upstream");
    assert.equal(fs.readFileSync(f, "utf8"), "// some other version\nconst FLOW_URL = 'x';\n");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
