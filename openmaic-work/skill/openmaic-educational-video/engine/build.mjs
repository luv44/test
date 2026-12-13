#!/usr/bin/env node
/* Build script: bundles the lesson engine and emits
     dist/video-landscape/  and  dist/video-vertical/   (Hyperframes composition projects, rendered with `hyperframes render`)
     dist/lesson.html                                   (self-contained interactive offline lesson)
   Usage: node build.mjs            (everything)                                                              */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const b64 = (p) => fs.readFileSync(path.join(ROOT, p)).toString('base64');
const DIST = path.join(ROOT, 'dist');
fs.mkdirSync(DIST, { recursive: true });

const CORE = ['src/data.cjs', 'src/kit.js', 'src/classroom.js', 'src/scenes1.js', 'src/scenes2.js', 'src/engine.js'];
const bundle = CORE.map((f) => `/* ==== ${f} ==== */\n` + read(f)).join('\n;\n');

const DEVA = 'U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20A8,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF';
const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+FEFF,U+FFFD';
const MATH = 'U+0394,U+2190-21FF,U+2200-22FF,U+2248,U+2260,U+2713,U+27F6,U+27F9';
const faces = (src) => {
  let css = '';
  for (const w of [400, 700, 800]) {
    css += `@font-face{font-family:'LessonSans';font-weight:${w};font-style:normal;font-display:block;src:url(${src(`deva-${w}.woff2`)}) format('woff2');unicode-range:${DEVA}}\n`;
    css += `@font-face{font-family:'LessonSans';font-weight:${w};font-style:normal;font-display:block;src:url(${src(`latin-${w}.woff2`)}) format('woff2');unicode-range:${LATIN}}\n`;
  }
  css += `@font-face{font-family:'LessonSans';font-weight:100 900;font-style:normal;font-display:block;src:url(${src('math-400.woff2')}) format('woff2');unicode-range:${MATH}}\n`;
  return css;
};
const fileFaces = faces((f) => `fonts/${f}`);
const inlineFaces = faces((f) => `data:font/woff2;base64,${b64('vendor/fonts/' + f)}`);

/* ---------- Hyperframes video composition projects ---------- */
import { createRequire } from 'node:module';
const lessonDuration = () => createRequire(import.meta.url)('./src/data.cjs').totalDuration;
const TOTAL = lessonDuration();
const END_HOLD = 2.0;
const VIDEO_DUR = Math.ceil((TOTAL + END_HOLD) * 100) / 100;

for (const [layout, W, H] of [['landscape', 1920, 1080], ['vertical', 1080, 1920]]) {
  const dir = path.join(DIST, `video-${layout}`);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, 'fonts'), { recursive: true });
  for (const f of fs.readdirSync(path.join(ROOT, 'vendor/fonts'))) if (f.endsWith('.woff2')) fs.copyFileSync(path.join(ROOT, 'vendor/fonts', f), path.join(dir, 'fonts', f));
  fs.copyFileSync(path.join(ROOT, 'vendor/gsap.min.js'), path.join(dir, 'gsap.min.js'));
  fs.writeFileSync(path.join(dir, 'lesson.bundle.js'), bundle);
  const html = `<!doctype html>
<html lang="hi">
<head>
<meta charset="utf-8">
<title>Calculus (Hindi) — ${layout}</title>
<style>
${fileFaces}
html,body{margin:0;padding:0;background:#0b1230;width:${W}px;height:${H}px;overflow:hidden}
#root{position:relative;width:${W}px;height:${H}px;overflow:hidden}
#stage{position:absolute;left:0;top:0}
</style>
</head>
<body>
<div id="root" data-composition-id="root" data-width="${W}" data-height="${H}" data-start="0" data-duration="${VIDEO_DUR}">
  <div id="stage"></div>
</div>
<script src="gsap.min.js"></script>
<script src="lesson.bundle.js"></script>
<script>
  /* One paused GSAP timeline = the Hyperframes contract. The timeline only advances a clock; every frame is a pure function of t. */
  const stage = LessonEngine.create(document.getElementById('stage'), '${layout}');
  window.__stage = stage;
  const clock = { t: 0 };
  const tl = gsap.timeline({ paused: true });
  tl.to(clock, { t: ${VIDEO_DUR}, duration: ${VIDEO_DUR}, ease: 'none', onUpdate: () => stage.draw(clock.t) }, 0);
  stage.draw(0);
  window.__timelines = window.__timelines || {};
  window.__timelines['root'] = tl;
</script>
</body>
</html>
`;
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  fs.writeFileSync(path.join(dir, 'hyperframes.json'), JSON.stringify({ name: `calculus-hindi-${layout}`, width: W, height: H, fps: 30, duration: VIDEO_DUR }, null, 2));
  console.log(`video-${layout}: ${W}x${H}, ${VIDEO_DUR}s -> ${dir}`);
}

/* ---------- Interactive lesson.html ---------- */
if (fs.existsSync(path.join(ROOT, 'templates/lesson.html'))) {
  const interactive = fs.existsSync(path.join(ROOT, 'src/interactive.js')) ? read('src/interactive.js') : '';
  let tpl = read('templates/lesson.html');
  tpl = tpl.replace('/*__FONTS__*/', () => inlineFaces).replace('/*__BUNDLE__*/', () => bundle).replace('/*__INTERACTIVE__*/', () => interactive).replace('__TOTAL__', String(TOTAL));
  fs.writeFileSync(path.join(DIST, 'lesson.html'), tpl);
  console.log('lesson.html', (Buffer.byteLength(tpl) / 1024).toFixed(0) + ' KB');
}
fs.writeFileSync(path.join(DIST, 'lesson-timing.json'), JSON.stringify({ total: TOTAL, videoDuration: VIDEO_DUR }, null, 2));
