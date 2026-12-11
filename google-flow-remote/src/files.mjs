// Short-lived signed download links so photos/videos reach the phone over HTTPS
// without exposing the folder or requiring the MCP token in a URL.
import fs from "node:fs";
import path from "node:path";
import { sign, safeEqual, isInside, sniffMedia, b64u } from "./util.mjs";

const MIME = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime" };

export class FileShare {
  constructor({ cfg, now = () => Date.now() }) { this.cfg = cfg; this.now = now; }

  makeLink(absPath, ttlSeconds = this.cfg.fileLinkTtlSeconds) {
    if (!isInside(this.cfg.downloadDir, absPath)) throw new Error("File is outside the downloads folder.");
    const rel = path.relative(fs.realpathSync(this.cfg.downloadDir), fs.realpathSync(absPath));
    const payload = b64u(JSON.stringify({ p: rel, e: this.now() + ttlSeconds * 1000 }));
    const token = `${payload}.${sign(this.cfg.signingKey, `file|${payload}`)}`;
    return { url: `${this.cfg.publicUrl}/files/${token}/${encodeURIComponent(path.basename(absPath))}`, expiresInSeconds: ttlSeconds };
  }

  resolve(token) {
    const [payload, mac] = String(token).split(".");
    if (!payload || !mac || !safeEqual(mac, sign(this.cfg.signingKey, `file|${payload}`))) return null;
    let data; try { data = JSON.parse(Buffer.from(payload, "base64url").toString()); } catch { return null; }
    if (typeof data.p !== "string" || data.e < this.now()) return null;
    const abs = path.resolve(this.cfg.downloadDir, data.p);
    if (!isInside(this.cfg.downloadDir, abs)) return null;
    try { if (!fs.statSync(abs).isFile()) return null; } catch { return null; }
    return abs;
  }

  /** Inspect a file: size, sha256, sniffed type. Throws if missing/empty/outside the downloads folder. */
  async describe(absPath) {
    if (!isInside(this.cfg.downloadDir, absPath)) throw new Error("File is outside the downloads folder.");
    const st = fs.statSync(absPath);
    if (!st.isFile() || st.size === 0) throw new Error("File is missing or empty.");
    const fd = fs.openSync(absPath, "r");
    const head = Buffer.alloc(16); fs.readSync(fd, head, 0, 16, 0); fs.closeSync(fd);
    const { createHash } = await import("node:crypto");
    const sha256 = await new Promise((res, rej) => { const h = createHash("sha256"); fs.createReadStream(absPath).on("data", (d) => h.update(d)).on("end", () => res(h.digest("hex"))).on("error", rej); });
    const sniff = sniffMedia(head);
    return { path: absPath, name: path.basename(absPath), bytes: st.size, sha256, mime: sniff.mime, kind: sniff.kind, extensionMatches: (MIME[path.extname(absPath).toLowerCase()] ?? "") === sniff.mime };
  }

  serve(req, res, absPath) {
    const st = fs.statSync(absPath);
    const type = MIME[path.extname(absPath).toLowerCase()] ?? "application/octet-stream";
    const headers = { "Content-Type": type, "Accept-Ranges": "bytes", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(path.basename(absPath))}` };
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
    let start = 0, end = st.size - 1, status = 200;
    if (range && (range[1] || range[2])) {
      if (range[1]) { start = Number(range[1]); if (range[2]) end = Math.min(Number(range[2]), end); }
      else { start = Math.max(0, st.size - Number(range[2])); }
      if (start > end || start >= st.size) { res.writeHead(416, { "Content-Range": `bytes */${st.size}` }); return res.end(); }
      status = 206; headers["Content-Range"] = `bytes ${start}-${end}/${st.size}`;
    }
    headers["Content-Length"] = end - start + 1;
    res.writeHead(status, headers);
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(absPath, { start, end }).pipe(res);
  }
}
