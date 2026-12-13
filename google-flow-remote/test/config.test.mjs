import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { initConfig, loadConfig, configPath } from "../src/config.mjs";

test("init creates secrets once; BOM-prefixed JSON (Windows PowerShell 5.1) loads; env overrides apply", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "gfr-cfg-"));
  const env = { GFR_HOME: home };
  assert.equal(initConfig(home).created, true);
  assert.equal(initConfig(home).created, false);
  const a = loadConfig(env);
  assert.match(a.passcode, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.ok(a.staticToken.length >= 40 && a.signingKey.length === 64);
  const raw = fs.readFileSync(configPath(home), "utf8");
  fs.writeFileSync(configPath(home), "﻿" + raw);
  assert.equal(loadConfig(env).passcode, a.passcode);
  const b = loadConfig({ ...env, GFR_PUBLIC_URL: "https://x.example/", GFR_PORT: "9001" });
  assert.equal(b.publicUrl, "https://x.example");
  assert.equal(b.port, 9001);
  if (process.platform !== "win32") assert.equal(fs.statSync(configPath(home)).mode & 0o077, 0, "config must be owner-only");
  fs.rmSync(home, { recursive: true, force: true });
});
