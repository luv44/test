// Out-of-band approval for credit-spending actions. The remote model can never approve:
// the answer comes only from the ApprovalProvider running on the laptop.
import crypto from "node:crypto";
import readline from "node:readline";
import { canonical, sha256 } from "./util.mjs";

export class ApprovalGate {
  constructor({ provider, ttlMs, now = () => Date.now() }) {
    this.provider = provider;
    this.ttlMs = ttlMs;
    this.now = now;
    this.items = new Map(); // key -> {id,state,summary,exp}
  }

  key(tool, args) { return sha256(`${tool}|${canonical(args)}`); }

  /** @returns {{status:'approved'}|{status:'pending'|'denied'|'new', id:string}} ; 'approved' is consumed (single use). */
  check(tool, args, summary) {
    const t = this.now();
    for (const [k, v] of this.items) if (v.exp < t) this.items.delete(k);
    const key = this.key(tool, args);
    const found = this.items.get(key);
    if (found?.state === "approved") { this.items.delete(key); return { status: "approved", id: found.id }; }
    if (found?.state === "denied") { this.items.delete(key); return { status: "denied", id: found.id }; }
    if (found) return { status: "pending", id: found.id };
    const id = crypto.randomBytes(4).toString("hex");
    const item = { id, state: "pending", tool, summary, exp: t + this.ttlMs };
    this.items.set(key, item);
    Promise.resolve()
      .then(() => this.provider.ask({ id, tool, summary: item.summary }))
      .then((ok) => { item.state = ok === true ? "approved" : "denied"; item.exp = this.now() + this.ttlMs; })
      .catch(() => { item.state = "denied"; });
    return { status: "new", id };
  }

  list() {
    const t = this.now();
    return [...this.items.values()].filter((v) => v.exp >= t).map(({ id, state, tool, summary }) => ({ id, state, tool, summary }));
  }
}

/** Asks on the laptop's console. Fails closed when there is no interactive terminal. */
export class ConsoleApprovalProvider {
  constructor({ input = process.stdin, output = process.stderr, timeoutMs = 300_000 } = {}) {
    this.input = input; this.output = output; this.timeoutMs = timeoutMs; this.queue = Promise.resolve();
  }

  ask({ id, summary }) {
    const run = () => new Promise((resolve) => {
      if (!this.input.isTTY) {
        this.output.write(`\n[approval ${id}] DENIED automatically: no interactive terminal. Start the server from a normal console window.\n`);
        return resolve(false);
      }
      const rl = readline.createInterface({ input: this.input, output: this.output });
      const timer = setTimeout(() => { rl.close(); this.output.write(`\n[approval ${id}] timed out -> denied\n`); resolve(false); }, this.timeoutMs);
      this.output.write(`\n==================== APPROVAL NEEDED (${id}) ====================\n${summary}\n`);
      rl.question("Approve and allow this to spend Google Flow credits? Type YES to approve, anything else to deny: ", (a) => {
        clearTimeout(timer); rl.close();
        const ok = a.trim() === "YES";
        this.output.write(ok ? "Approved (single use).\n" : "Denied.\n");
        resolve(ok);
      });
    });
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }
}
