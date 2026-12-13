// Exports the lesson as an OpenMAIC DSL document (Stage + Scenes) and validates it with the real @openmaic/dsl package.
// Speech actions carry TEXT ONLY (no audioId) -> no TTS, no external API.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
const D = require('./src/data.cjs');
const dslDir = process.env.OPENMAIC_DSL || path.resolve('../upstream/packages/@openmaic/dsl/dist/index.js');
const dsl = await import(pathToFileURL(dslDir).href);
const strip = (h) => h.replace(/<[^>]+>/g, '');
const now = Date.now(), stageId = 'calculus-hindi-001';
const theme = { backgroundColor: '#ffffff', themeColors: ['#2563eb', '#f59e0b', '#ef4444', '#8b5cf6', '#16a34a'], fontColor: '#1f2937', fontName: 'Noto Sans Devanagari' };
const stage = { id: stageId, name: 'कैलकुलस: डिफरेंशिएशन और इंटीग्रेशन (शुरुआती)', description: 'Claude-authored lesson; no external AI API.', createdAt: now, updatedAt: now, languageDirective: 'Very easy Hindi (Devanagari) with familiar English maths terms' };
const scenes = D.scenes.map((sc, i) => ({
  id: `scene-${sc.id}`, stageId, title: sc.title, order: i, type: 'slide', createdAt: now, updatedAt: now,
  content: { type: 'slide', canvas: { id: `slide-${sc.id}`, viewportSize: 1000, viewportRatio: 0.5625, theme, elements: [], background: { type: 'solid', color: '#ffffff' } } },
  actions: sc.steps.flatMap((st, k) => [{ id: `${sc.id}-${k}`, type: 'speech', text: strip(st.text), title: `t=${st.at.toFixed(1)}s` }]),
}));
scenes[1].actions.splice(0, 0, { id: 'dist-wb', type: 'wb_open' }, { id: 'dist-f', type: 'wb_draw_latex', latex: 's(t)=t^2', x: 100, y: 100, width: 300 });
scenes[4].actions.unshift({ id: 'pow-wb', type: 'wb_open' }, { id: 'pow-1', type: 'wb_draw_latex', latex: '(t+h)^2-t^2 = 2th + h^2', x: 100, y: 100, width: 500 }, { id: 'pow-2', type: 'wb_draw_latex', latex: '\\frac{2th+h^2}{h}=2t+h \\to 2t', x: 100, y: 220, width: 500 });
scenes[5].actions.unshift({ id: 'int-wb', type: 'wb_open' }, { id: 'int-1', type: 'wb_draw_latex', latex: '\\int_0^3 2t\\,dt = 3^2-0^2 = 9', x: 100, y: 100, width: 500 });
scenes.push({ id: 'scene-quiz', stageId, title: 'क्विज़', order: 7, type: 'quiz', createdAt: now, updatedAt: now,
  content: { type: 'quiz', questions: D.quiz.map((q, i) => ({ id: `q${i + 1}`, type: 'single', question: q.q, options: q.opts.map((o, j) => ({ label: o, value: 'ABCD'[j] })), answer: ['ABCD'[q.a]], analysis: q.sol.join(' → '), hasAnswer: true, points: 1 })) } });
const results = [['stage', dsl.validateStage(stage)], ...scenes.map((s) => [s.id, dsl.validateScene(s)]), ...scenes.flatMap((s) => (s.actions || []).map((a) => [`${s.id}/${a.id}`, dsl.validateAction(a)]))];
const bad = results.filter(([, r]) => !r.valid);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/calculus.openmaic-dsl.json', JSON.stringify({ stage, scenes }, null, 1));
fs.writeFileSync('dist/dsl-validation.json', JSON.stringify({ checked: results.length, failed: bad.map(([n, r]) => ({ n, errors: r.errors })) }, null, 1));
console.log(`@openmaic/dsl validation: ${results.length - bad.length}/${results.length} valid (stage + ${scenes.length} scenes + ${results.length - 1 - scenes.length} actions)`);
bad.forEach(([n, r]) => console.log('INVALID', n, JSON.stringify(r.errors)));
process.exit(bad.length ? 1 : 0);
