// Builds four-stroke-engine.html: a standalone, interactive Anatomy-style figure.
// Uses the Anatomy kit (isometric solids, painter's order, page chrome) from the installed skill.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { homedir } from "node:os";

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL = join(homedir(), ".claude", "skills", "anatomy");
const k = await import(pathToFileURL(join(SKILL, "kit", "iso-kit.mjs")).href);
const { kitScript } = await import(pathToFileURL(join(SKILL, "scripts", "inline-kit.mjs")).href);

// ---- Model (real kinematics; same numbers drive the drawing and the animation) ----
const W = 600;
const H = 470;
const R = 13; // crank radius (throw)
const L = 34; // connecting-rod length
const TDC = R + L; // wrist-pin height at top dead centre
const CYCLE_SECONDS = 14; // one full 720° cycle at 1× speed
const IN = 20; // half-width of the block
const Z_BOT = -24;
const Z_TOP = 54; // underside of the cylinder head
const zp = (deg) => {
  const t = (deg * Math.PI) / 180;
  return R * Math.cos(t) + Math.sqrt(L * L - R * R * Math.sin(t) ** 2);
};
const pinAt = (deg) => {
  const t = (deg * Math.PI) / 180;
  return [R * Math.sin(t), 0, R * Math.cos(t)];
};

const P = k.fitProjection(
  [...k.boxCorners({ x: -40, y: -24, w: 80, d: 48 }, -30, 72), ...k.boxCorners({ x: -36, y: -10, w: 74, d: 20 }, 40, 72)],
  W,
  H,
  { pad: 12, azimuth: 40 },
);
const at = (point) => k.iso(point, P);
const S = (paths, style) => k.solidSvg(paths, style);
const D = (points, style) => k.dotsSvg(points, style);

// ---- Walls: a cutaway. The wall facing the viewer is left off so the mechanism shows. ----
const walls = {
  xm: { plan: { x: -IN, y: -IN, w: 4, d: 2 * IN, r: 0 }, n: [-1, 0] },
  xp: { plan: { x: IN - 4, y: -IN, w: 4, d: 2 * IN, r: 0 }, n: [1, 0] },
  ym: { plan: { x: -IN, y: -IN, w: 2 * IN, d: 4, r: 0 }, n: [0, -1] },
  yp: { plan: { x: -IN, y: IN - 4, w: 2 * IN, d: 4, r: 0 }, n: [0, 1] },
};
const [vx, vy] = k.towardViewer(P);
const score = (key) => walls[key].n[0] * vx + walls[key].n[1] * vy;
const keys = Object.keys(walls);
const front = keys.reduce((a, b) => (score(a) >= score(b) ? a : b));
const back = keys.find((key) => walls[key].n[0] === -walls[front].n[0] && walls[key].n[1] === -walls[front].n[1]);
const sideKeys = keys
  .filter((key) => key !== front && key !== back)
  .sort((a, b) => {
    const c = (key) => k.depthOf([walls[key].plan.x + walls[key].plan.w / 2, walls[key].plan.y + walls[key].plan.d / 2, 0], P);
    return c(a) - c(b);
  });
const wallSvg = (key) => S(k.slabOf(walls[key].plan, Z_BOT, Z_TOP - Z_BOT, P, 4, 0.5), { tone: "mid" });

// ---- Static structure ----
const base = S(k.slabOf({ x: -32, y: -28, w: 64, d: 56, r: 2 }, -30, 6, P, 8, 1), { tone: "lo" });
const floor = S(k.slabOf({ x: -IN, y: -IN, w: 2 * IN, d: 2 * IN, r: 1 }, Z_BOT, 4, P, 4, 0.4), { tone: "mid" });
const head = S(k.slabOf({ x: -IN, y: -IN, w: 2 * IN, d: 2 * IN, r: 2 }, Z_TOP, 8, P, 6, 0.6), { tone: "mid" });
const cover = S(k.slabOf({ x: -14, y: -14, w: 28, d: 28, r: 3 }, Z_TOP + 8, 4, P, 6, 0.6), { tone: "lo" });
const plug = S(k.cylinder(0, 0, 3, Z_TOP + 8, 9, P, 24), { tone: "lo" });
const electrode = S(k.cylinder(0, 0, 0.9, Z_TOP - 4, 4, P, 12), { tone: "hi", lit: false });
const intakePipe = S(k.slabOf({ x: -30, y: -4, w: 12, d: 8, r: 2 }, 52, 8, P, 6, 0.5), { tone: "mid" });
const intakeFlange = S(k.slabOf({ x: -34, y: -7, w: 4, d: 14, r: 1 }, 48, 16, P, 4, 0.4), { tone: "lo" });
const exhaustPipe = S(k.slabOf({ x: 18, y: -4, w: 12, d: 8, r: 2 }, 52, 8, P, 6, 0.5), { tone: "mid" });
const exhaustFlange = S(k.slabOf({ x: 30, y: -7, w: 4, d: 14, r: 1 }, 48, 16, P, 4, 0.4), { tone: "lo" });
const journal = D([at([0, 0, 0])], { size: 1.6, tone: "hi" });

// ---- Moving parts, built at rest and moved with translate() each frame ----
const pistonRest = TDC; // wrist-pin height at TDC
const piston = [
  S(k.cylinder(0, 0, 12, pistonRest - 5, 12, P, 40, 0.8), { tone: "hi", lit: true }),
  S(k.cylinder(0, 0, 12.6, pistonRest - 3, 1.2, P, 40), { tone: "lo" }),
].join("");
const valve = (x) =>
  S(k.cylinder(x, 0, 1, Z_TOP - 2.2, 2.4, P, 12), { tone: "mid" }) +
  S(k.cylinder(x, 0, 3.4, 50.8, 1.2, P, 24, 0.3), { tone: "hi" });

// ---- Pins: numbered parts, placed on the drawing ----
const PARTS = [
  ["Spark plug", "ignites the mixture near the top", [0, 0, Z_TOP + 16]],
  ["Cylinder head", "closes the top; holds the valves and plug", [16, 16, 62]],
  ["Intake valve", "opens to let the air-fuel mixture in", [-6, 8, 51]],
  ["Exhaust valve", "opens to let burnt gas out", [6, -8, 51]],
  ["Piston", "slides up and down inside the cylinder", [14, 0, 40]],
  ["Connecting rod", "links the piston to the crankshaft", [0, -4, 22]],
  ["Crankshaft", "turns up-down motion into rotation", [-8, 14, -6]],
  ["Cylinder wall", "guides the piston and seals the chamber", [-16, -8, 44]],
  ["Intake port", "the mixture arrives from the intake pipe", [-30, 0, 62]],
  ["Exhaust port", "burnt gas leaves toward the exhaust", [30, 0, 62]],
];
const pins = PARTS.map(([, , point], index) => {
  const [x, y] = at(point);
  return `<g class="eng-pin" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="7.5"/><text>${index + 1}</text></g>`;
}).join("");

const flowDots = (prefix) =>
  [0, 1, 2].map((i) => `<circle id="${prefix}${i}" class="eng-flow" r="1.6" opacity="0"/>`).join("");

const svgBody = [
  base,
  floor,
  wallSvg(back),
  ...sideKeys.slice(0, 1).map(wallSvg),
  `<g id="valveI" data-part="intake-valve">${valve(-6)}</g>`,
  `<g id="valveE" data-part="exhaust-valve">${valve(6)}</g>`,
  `<path id="crank" class="eng-crank" d=""/>`,
  journal,
  `<g id="piston" data-part="piston" transform="${k.translateAlong(P, [0, 0, 0])}">${piston}</g>`,
  `<path id="rod" class="eng-rod" d=""/>`,
  `<circle id="crankpin" class="eng-pinhead" r="2.4" cx="0" cy="0"/>`,
  ...sideKeys.slice(1).map(wallSvg),
  head,
  cover,
  plug,
  electrode,
  intakePipe,
  intakeFlange,
  exhaustPipe,
  exhaustFlange,
  `<ellipse id="glow" class="eng-glow" rx="10" ry="10" opacity="0" cx="0" cy="0"/>`,
  `<circle id="spark" class="eng-spark" r="2" cx="0" cy="0" opacity="0"/>`,
  flowDots("dotI"),
  flowDots("dotE"),
  pins,
].join("");

const svg = k.figureSvg({
  width: W,
  height: H,
  label:
    "Cutaway of a single-cylinder four-stroke engine. The piston rises and falls in the cylinder, the connecting rod turns the crankshaft, and the valves open and close so the cycle runs intake, compression, combustion and power, then exhaust.",
  body:
    `<defs><radialGradient id="eng-glowgrad"><stop offset="0" stop-color="#fff1c2"/><stop offset="0.45" stop-color="#ff9a3c" stop-opacity="0.9"/><stop offset="1" stop-color="#ff5a1f" stop-opacity="0"/></radialGradient></defs>` +
    svgBody,
});

// ---- Live behaviour (browser) ----
const cfg = { P, R, L, TDC, CYCLE_SECONDS };
const live = readFileSync(join(HERE, "engine.js"), "utf8");

const css = `
<style>
.eng-glow{fill:url(#eng-glowgrad)}
.eng-rod{fill:none;stroke:var(--anatomy-strong);stroke-width:4;stroke-linecap:round}
.eng-crank{fill:none;stroke:var(--anatomy-text);stroke-width:7;stroke-linecap:round}
.eng-pinhead{fill:var(--anatomy-strong)}
.eng-spark{fill:#ffd27a}
.eng-flow{fill:var(--anatomy-strong)}
.eng-pin circle{fill:var(--anatomy-card);stroke:var(--anatomy-strong);stroke-width:1}
.eng-pin text{fill:var(--anatomy-strong);font:700 8.5px ui-sans-serif,system-ui,sans-serif;text-anchor:middle;dominant-baseline:central}
.eng-wrap{width:min(640px,100% - 32px);margin:0 auto 96px}
.eng-controls{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:18px 0 8px}
.eng-btn{min-height:44px;min-width:110px;padding:0 18px;border-radius:999px;border:1px solid var(--anatomy-muted);background:var(--anatomy-card);color:var(--anatomy-strong);font:600 15px/1 ui-sans-serif,system-ui,sans-serif;cursor:pointer}
.eng-btn[aria-pressed="true"]{background:var(--anatomy-strong);color:var(--anatomy-page)}
.eng-btn:focus-visible,.eng-speed input:focus-visible{outline:2px solid var(--anatomy-strong);outline-offset:3px}
.eng-speed{display:flex;align-items:center;gap:12px;flex:1 1 240px;color:var(--anatomy-strong);font-size:14px}
.eng-speed input{flex:1;min-height:44px;accent-color:var(--anatomy-strong)}
.eng-speed output{min-width:3em;text-align:right;font-variant-numeric:tabular-nums}
.eng-status{margin:6px 0 14px;color:var(--anatomy-strong);font-size:15px;min-height:3em}
.eng-strokes{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:0 0 22px;padding:0;list-style:none}
.eng-strokes button{all:unset;box-sizing:border-box;display:block;width:100%;min-height:76px;padding:12px;border:1px solid var(--anatomy-muted);border-radius:14px;background:var(--anatomy-card);cursor:pointer}
.eng-strokes button strong{display:block;color:var(--anatomy-strong);font-size:14px}
.eng-strokes button span{display:block;margin-top:4px;color:var(--anatomy-text);font-size:12px;line-height:1.35}
.eng-strokes button[aria-pressed="true"]{border-color:var(--anatomy-strong);box-shadow:inset 0 0 0 1px var(--anatomy-strong)}
.eng-strokes button:focus-visible{outline:2px solid var(--anatomy-strong);outline-offset:3px}
.eng-parts{display:grid;grid-template-columns:1fr 1fr;gap:10px 22px;margin:0;padding:0;list-style:none;counter-reset:none}
.eng-parts li{display:flex;gap:10px;align-items:flex-start;font-size:14px;line-height:1.45;color:var(--anatomy-text)}
.eng-parts b{color:var(--anatomy-strong)}
.eng-parts i{flex:0 0 auto;display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;border:1px solid var(--anatomy-strong);color:var(--anatomy-strong);font:700 11px/1 ui-sans-serif,system-ui,sans-serif;font-style:normal}
h2.eng-h{margin:28px 0 12px;color:var(--anatomy-strong);font:600 15px/1.3 ui-sans-serif,system-ui,sans-serif}
@media (max-width:560px){.eng-strokes{grid-template-columns:repeat(2,1fr)}.eng-parts{grid-template-columns:1fr}.eng-btn{flex:1 1 auto}}
@media (prefers-reduced-motion:reduce){.eng-glow,.eng-spark{transition:none}}
</style>`;

const stageBody = `<div class="iso-stage" tabindex="0" role="group" aria-label="Four-stroke engine cutaway. Space plays or pauses; left and right arrows jump between strokes.">${svg}</div>`;

const plate = k.plateHtml({
  fig: "Fig 1",
  title: "Four-stroke engine",
  hint: "Play, or tap a stroke below",
  readout: "Intake · crank 0° of 720°",
  keys: [],
  caption:
    "Single-cylinder four-stroke engine, cut away at the front. One cycle takes two crankshaft turns (720°): intake, compression, combustion and power, then exhaust. The crank, rod, piston and valve timing are drawn to scale in relative terms; the proportions are illustrative.",
  body: stageBody,
});

const controls = `
<div class="eng-controls">
  <button class="eng-btn" id="play" type="button" aria-pressed="true">Pause</button>
  <label class="eng-speed">Speed <input id="speed" type="range" min="0.25" max="3" step="0.25" value="1" aria-label="Playback speed"><output id="speed-out" for="speed">1×</output></label>
</div>
<p class="eng-status" id="status" aria-live="polite"></p>
<ol class="eng-strokes" aria-label="Strokes">
  <li><button type="button" data-stroke="0" aria-pressed="false"><strong>1 · Intake</strong><span>Piston down, intake valve open, mixture drawn in</span></button></li>
  <li><button type="button" data-stroke="1" aria-pressed="false"><strong>2 · Compression</strong><span>Both valves shut, piston squeezes the mixture</span></button></li>
  <li><button type="button" data-stroke="2" aria-pressed="false"><strong>3 · Power</strong><span>Spark ignites; burning gas pushes the piston down</span></button></li>
  <li><button type="button" data-stroke="3" aria-pressed="false"><strong>4 · Exhaust</strong><span>Exhaust valve open, piston pushes burnt gas out</span></button></li>
</ol>
<h2 class="eng-h">Labelled parts</h2>
<ol class="eng-parts">
${PARTS.map(([name, what], index) => `  <li><i>${index + 1}</i><span><b>${name}</b> — ${what}</span></li>`).join("\n")}
</ol>`;

const body = `${css}<div class="eng-wrap">${plate}${controls}</div>`;

const script = `${kitScript()}
const CFG = ${JSON.stringify(cfg)};
${live}`;

const html = k.pageHtml({ title: "Four-stroke car engine: interactive", theme: "dark", body, script, width: 680 });
const out = join(HERE, "four-stroke-engine.html");
writeFileSync(out, html);
console.log("wrote", out, `${(html.length / 1024).toFixed(0)} KB`, `front=${front} back=${back} sides=${sideKeys}`);
