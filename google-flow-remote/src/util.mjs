import crypto from "node:crypto";
import path from "node:path";
import fs from "node:fs";

export const sha256 = (v) => crypto.createHash("sha256").update(v).digest("hex");
export const b64u = (b) => Buffer.from(b).toString("base64url");

export function safeEqual(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/** True when `candidate` resolves (following symlinks where it exists) inside `root`. */
export function isInside(root, candidate) {
  const resolve = (p) => {
    const abs = path.resolve(p);
    try { return fs.realpathSync(abs); } catch {
      try { return path.join(fs.realpathSync(path.dirname(abs)), path.basename(abs)); } catch { return abs; }
    }
  };
  const r = resolve(root);
  const c = resolve(candidate);
  const rel = path.relative(r, c);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

export function sign(key, payload) {
  return crypto.createHmac("sha256", key).update(payload).digest("base64url");
}

/** Sniff media type from magic bytes so we never trust extensions alone. */
export function sniffMedia(buf) {
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: "image/png", kind: "image" };
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: "image/jpeg", kind: "image" };
  if (buf.length >= 12 && buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return { mime: "image/webp", kind: "image" };
  if (buf.length >= 12 && buf.subarray(4, 8).toString() === "ftyp") return { mime: "video/mp4", kind: "video" };
  if (buf.length >= 4 && buf.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return { mime: "video/webm", kind: "video" };
  return { mime: "application/octet-stream", kind: "unknown" };
}
