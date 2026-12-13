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
const page = (url, { chip = 0, visibleLinks = 0, hiddenLinks = 0 } = {}) => ({
  url: () => url,
  locator: (sel) => sel.includes("Google Account")
    ? { count: async () => chip }
    : { filter: () => ({ count: async () => visibleLinks + hiddenLinks, nth: (i) => ({ isVisible: async () => i < visibleLinks }) }) },
});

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
    const detect = async (url, o) => { const a = new FlowBrowserAdapter({}, {}); a.ensurePage = async () => page(url, o); return a.detectAuthentication(); };
    assert.equal(await detect("https://flow.google.com/"), "signed_in");
    assert.equal(await detect("https://flow.google.com/project/abc"), "signed_in");
    assert.equal(await detect("https://labs.google/fx/tools/flow"), "signed_in");
    assert.equal(await detect("https://accounts.google.com/v3/signin"), "login_required");
    assert.equal(await detect("https://flow.google.com.evil.example/"), "login_required");
    assert.equal(await detect("https://evil.example/flow.google.com"), "login_required");
    assert.equal(await detect("https://flow.google.com/", { visibleLinks: 1 }), "login_required");   // a visible Sign-in link still means signed out
    assert.equal(await detect("https://flow.google.com/", { hiddenLinks: 2 }), "signed_in");          // hidden leftovers do not
    assert.equal(await detect("https://flow.google.com/", { chip: 1, hiddenLinks: 1 }), "signed_in");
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

test("v1-patched files are upgraded in place; a second run changes nothing", () => {
  const dir = copyUpstream();
  try {
    const file = path.join(dir, "flow-adapter.js");
    patchFile(file);
    // simulate a laptop that only has the first patch version
    const v1 = fs.readFileSync(file, "utf8").replace(/ {8}\/\* gfr-patch: account chip[\s\S]*?return "signed_in";\n/, `        const signInLinks = page.locator("a[href*='accounts.google.com']").filter({ hasText: /sign in|\u767b\u5f55|\u767b\u5165/i });\n        return await signInLinks.count() ? "login_required" : "signed_in";\n`);
    assert.ok(!v1.includes("account chip"));
    fs.writeFileSync(file, v1);
    assert.equal(patchFile(file).status, "patched");
    assert.equal(patchFile(file).status, "already-patched");
    assert.ok(fs.readFileSync(file, "utf8").includes("account chip"));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// ---- real browser: the patched detection against realistic pages (served by request interception; no network) ----
import { chromium } from "playwright-core";
const CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/opt/pw-browsers/chromium/chrome-linux/chrome"].find((p) => fs.existsSync(p));
const SIGNED_IN = `<html><body><a href="https://accounts.google.com/ServiceLogin" style="display:none">Sign in</a>
<button aria-label="Google Account: Test User (test@example.com), Google membership">T</button><h1>Projects</h1></body></html>`;
const SIGNED_IN_NO_CHIP = `<html><body><a href="https://accounts.google.com/ServiceLogin" style="display:none">Sign in</a><h1>Projects</h1></body></html>`;
const SIGNED_OUT = `<html><body><a href="https://accounts.google.com/ServiceLogin?continue=x">Sign in</a><h1>Welcome</h1></body></html>`;

test("real Chrome: hidden 'Sign in' leftovers + account chip => signed_in; visible Sign-in link => login_required", { skip: !CHROME && "no Chrome in this environment" }, async () => {
  const dir = copyUpstream();
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
  try {
    const file = path.join(dir, "flow-adapter.js"); patchFile(file);
    const { FlowBrowserAdapter } = await import(pathToFileURL(file).href + "?t=" + Date.now());
    const detect = async (html) => {
      const p = await browser.newPage();
      await p.route("https://flow.google.com/**", (r) => r.fulfill({ contentType: "text/html", body: html }));
      await p.goto("https://flow.google.com/");
      const a = new FlowBrowserAdapter({}, {}); a.ensurePage = async () => p;
      const out = await a.detectAuthentication(); await p.close(); return out;
    };
    assert.equal(await detect(SIGNED_IN), "signed_in");
    assert.equal(await detect(SIGNED_IN_NO_CHIP), "signed_in");
    assert.equal(await detect(SIGNED_OUT), "login_required");
    // and the ORIGINAL upstream logic fails the signed-in page (proves the test is meaningful)
    const origFile = path.join(upstreamSrc, fs.existsSync(path.join(upstreamSrc, "flow-adapter.js.orig")) ? "flow-adapter.js.orig" : "flow-adapter.js");
    const copy = path.join(dir, "orig-adapter.js"); fs.copyFileSync(origFile, copy);
    const { FlowBrowserAdapter: Orig } = await import(pathToFileURL(copy).href + "?t=" + Date.now());
    const p = await browser.newPage(); await p.route("https://flow.google.com/**", (r) => r.fulfill({ contentType: "text/html", body: SIGNED_IN })); await p.goto("https://flow.google.com/");
    const o = new Orig({}, {}); o.ensurePage = async () => p;
    assert.equal(await o.detectAuthentication(), "login_required");
    await p.close();
  } finally { await browser.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});
