// Compatibility patch for google-flow-browser-mcp 1.0.0.
// Google Flow now lives at flow.google.com (labs.google/fx/tools/flow redirects there). The upstream adapter only
// accepts hostname "labs.google", so it reports a signed-in user as "login_required" and refuses new project URLs.
// This patch is exact-match, idempotent and refuses to touch a file it does not recognise.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const MARK = "/* gfr-patch: flow.google.com hosts */";

const EDITS = [
  [`const FLOW_URL = "https://labs.google/fx/tools/flow";`,
   `const FLOW_URL = "https://labs.google/fx/tools/flow";\n${MARK}\nconst FLOW_HOSTS = new Set(["labs.google", "flow.google.com", "flow.google"]);\nconst isFlowHost = (value) => { try { return FLOW_HOSTS.has(new URL(value).hostname); } catch { return false; } };`],
  [`if (!page.url().startsWith(FLOW_URL))\n                await page.goto(FLOW_URL,`,
   `if (!isFlowHost(page.url()))\n                await page.goto(FLOW_URL,`],
  [`candidate.url().includes("labs.google")`,
   `isFlowHost(candidate.url())`],
  [`url.hostname !== "labs.google" || !url.pathname.startsWith("/fx/tools/flow/project/")`,
   `!FLOW_HOSTS.has(url.hostname) || !url.pathname.includes("/project/")`],
  [`hostname === "accounts.google.com" || hostname !== "labs.google"`,
   `hostname === "accounts.google.com" || !FLOW_HOSTS.has(hostname)`],
  // v2: Flow keeps a hidden "Sign in" link in the page even when signed in, and the old check counted hidden links.
  [`        const signInLinks = page.locator("a[href*='accounts.google.com']").filter({ hasText: /sign in|登录|登入/i });\n        return await signInLinks.count() ? "login_required" : "signed_in";`,
   `        /* gfr-patch: account chip + visible sign-in only */\n        if (await page.locator("[aria-label^='Google Account'], [title^='Google Account']").count()) return "signed_in";\n        const signInLinks = page.locator("a[href*='accounts.google.com']").filter({ hasText: /sign in|登录|登入/i });\n        for (let i = 0, n = await signInLinks.count(); i < n; i += 1) { if (await signInLinks.nth(i).isVisible().catch(() => false)) return "login_required"; }\n        return "signed_in";`],
];

export function adapterPath() {
  const require = createRequire(import.meta.url);
  return path.join(path.dirname(require.resolve("google-flow-browser-mcp/package.json")), "dist", "src", "flow-adapter.js");
}

export function patchFile(file = adapterPath()) {
  const src = fs.readFileSync(file, "utf8");
  const eol = src.includes("\r\n") ? "\r\n" : "\n";
  let work = src.replace(/\r\n/g, "\n");
  let applied = 0;
  for (const [from, to] of EDITS) {
    if (work.includes(to)) continue;                       // this edit is already in (also covers files patched by an earlier version)
    const first = work.indexOf(from);
    if (first < 0 || work.indexOf(from, first + 1) >= 0) return { status: "unrecognised-upstream", file, missing: from.split("\n")[0].trim().slice(0, 80) };
    work = work.replace(from, () => to);
    applied += 1;
  }
  if (applied === 0) return { status: "already-patched", file };
  if (!fs.existsSync(file + ".orig")) fs.writeFileSync(file + ".orig", src);
  fs.writeFileSync(file, work.replace(/\n/g, eol));
  return { status: "patched", file, edits: applied };
}

/** Read-only: which patch edits are present in the installed upstream adapter. */
export function inspectPatch(file = adapterPath()) {
  try {
    const src = fs.readFileSync(file, "utf8");
    const missing = EDITS.filter(([, to]) => !src.replace(/\r\n/g, "\n").includes(to)).length;
    return { hostsPatch: src.includes(MARK), accountChipPatch: src.includes("gfr-patch: account chip"), editsMissing: missing };
  } catch (e) { return { error: e.message }; }
}
