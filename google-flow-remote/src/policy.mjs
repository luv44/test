// Rules applied to every forwarded tool call. Everything here fails closed.
import path from "node:path";
import { isInside } from "./util.mjs";

export class PolicyError extends Error {}

const RISKY_LABEL = /(generate|create|submit|send|run|animate|extend|remix|upscale|arrow_forward|生成|制作)/i;

export const GATED_NOTE = {
  flow_submit_generation: " [Wrapper: each call needs a separate approval typed on the user's laptop. First call returns approval_required; after the user approves, repeat the identical call.]",
  flow_click_control: " [Wrapper: clicks that may spend credits need approval typed on the user's laptop.]",
  flow_confirm_login: " [Wrapper: needs confirmation typed on the user's laptop; do not call until the user says they signed in.]",
};

/**
 * @returns {{args:object, gate?:{reason:string}}} validated/adjusted arguments, and whether laptop approval is required.
 */
export function applyPolicy(name, rawArgs, cfg) {
  const args = { ...(rawArgs ?? {}) };
  const inDownloads = (p) => isInside(cfg.downloadDir, p);
  const inAllowed = (p) => isInside(cfg.downloadDir, p) || isInside(cfg.uploadDir, p);

  switch (name) {
    case "flow_download_media":
    case "flow_download_asset": {
      if (args.destinationDir === undefined) args.destinationDir = cfg.downloadDir;
      else if (!inDownloads(path.resolve(String(args.destinationDir)))) throw new PolicyError(`destinationDir must be inside ${cfg.downloadDir}`);
      if (args.fileName !== undefined && path.basename(String(args.fileName)) !== args.fileName) throw new PolicyError("fileName must not contain path separators");
      return { args };
    }
    case "flow_upload_reference":
      if (!inAllowed(path.resolve(String(args.filePath ?? "")))) throw new PolicyError(`filePath must be inside ${cfg.uploadDir} (put reference files there first)`);
      return { args };
    case "media_validate_local":
      if (!inAllowed(path.resolve(String(args.filePath ?? "")))) throw new PolicyError("filePath must be inside the downloads or uploads folder");
      return { args };
    case "state_backup":
      if (args.destinationPath !== undefined) throw new PolicyError("destinationPath is not allowed remotely; the backup goes to the default location");
      return { args };
    case "flow_wait_for_generation": {
      const max = cfg.maxWaitSeconds;
      args.timeoutSeconds = Math.min(Number(args.timeoutSeconds ?? max), max);
      if (args.timeoutSeconds < 10) args.timeoutSeconds = 10;
      return { args };
    }
    case "flow_submit_generation":
      return { args, gate: { reason: "Submitting a generation consumes Google Flow credits." } };
    case "flow_confirm_login":
      return { args, gate: { reason: "Confirms that YOU signed in to Google yourself and that membership and credits are available." } };
    case "flow_click_control":
      if (args.allowCreditSpend === true || RISKY_LABEL.test(String(args.label ?? ""))) {
        args.allowCreditSpend = args.allowCreditSpend === true;
        return { args, gate: { reason: "This click may consume Google Flow credits." } };
      }
      return { args };
    default:
      return { args };
  }
}
