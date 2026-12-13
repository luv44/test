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
];

export function adapterPath() {
  const require = createRequire(import.meta.url);
  return path.join(path.dirname(require.resolve("google-flow-browser-mcp/package.json")), "dist", "src", "flow-adapter.js");
}

export function patchFile(file = adapterPath()) {
  let src = fs.readFileSync(file, "utf8");
  if (src.includes(MARK)) return { status: "already-patched", file };
  const eol = src.includes("\r\n") ? "\r\n" : "\n";
  let work = src.replace(/\r\n/g, "\n");
  for (const [from, to] of EDITS) {
    const first = work.indexOf(from);
    if (first < 0 || work.indexOf(from, first + 1) >= 0) return { status: "unrecognised-upstream", file, missing: from.split("\n")[0].slice(0, 80) };
    work = work.replace(from, () => to);
  }
  fs.copyFileSync(file, file + ".orig");
  fs.writeFileSync(file, work.replace(/\n/g, eol));
  return { status: "patched", file, edits: EDITS.length };
}
