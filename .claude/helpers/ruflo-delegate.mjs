#!/usr/bin/env node
// Ruflo = orchestration brain (analysis, routing, swarm registry, shared memory, learning). Claude Code = executor
// (your subscription). No API keys, no network LLM calls. Runtime state is local + gitignored; only numeric
// learning priors are exportable (learning-seed.json).
//
//   plan   --tasks file.json   tasks:[{id,task,type?,claudeType?,tier?}] -> batches (same tier => ONE agent), reuse hints;
//                              tier "direct" = do it yourself in this session (no subagent). Cached routes cost no Ruflo call.
//   end    --tier T --outcome success|insufficient|failure --task "<t>" [--claude-agent ID --claude-type TYPE]
//   end    --file results.json   (array of the same fields; ONE call for many batches)
//          -> {recorded,next}   (insufficient => next tier up; opus => null)
//   remember --key K --value V   |  recall --query Q     (Ruflo shared memory, namespace "shared")
//   export-learning                                      (numbers only -> .claude-flow/router/learning-seed.json)
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const POLICY = JSON.parse(readFileSync(`${ROOT}/.claude-flow/router/delegate-policy.json`, 'utf8'));
const STATE = `${ROOT}/.swarm/model-router-state.json`, SEED = `${ROOT}/.claude-flow/router/learning-seed.json`, SES = `${ROOT}/.claude-flow/delegate-session.json`;
const ORDER = ['haiku', 'sonnet', 'opus'], BUCKETS = ['low', 'med', 'high'];
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const rj = f => JSON.parse(readFileSync(f, 'utf8'));

function makeClient() {
  const c = spawn('npx', ['-y', POLICY.ruflo, 'mcp', 'start'], { cwd: ROOT, stdio: ['pipe', 'pipe', 'ignore'], env: { ...process.env, RUFLO_NO_SKILLS_SH: '1', NODE_USE_ENV_PROXY: '1' } });
  let buf = '', id = 1; const w = new Map();
  c.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); if (!l.startsWith('{')) continue; try { const j = JSON.parse(l); w.get(j.id)?.(j); } catch {} } });
  const rpc = (m, p) => new Promise((res, rej) => { const k = id++; const t = setTimeout(() => rej(new Error('timeout ' + m)), 90000); w.set(k, j => { clearTimeout(t); res(j); }); c.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: k, method: m, params: p }) + '\n'); });
  const ready = rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'ruflo-delegate', version: '2' } }).then(() => c.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n'));
  return { call: async (n, a) => { await ready; const r = await rpc('tools/call', { name: n, arguments: a }); const t = r.result?.content?.[0]?.text ?? JSON.stringify(r.error); try { return JSON.parse(t); } catch { return { raw: t }; } }, close: () => c.kill() };
}
const bucket = s => (s < 0.4 ? 'low' : s < 0.7 ? 'med' : 'high'); // mirrors Ruflo's complexityBucket
const policyTier = s => (s < POLICY.thresholds.direct_below ? 'direct' : s < POLICY.thresholds.haiku_below ? 'haiku' : s >= POLICY.thresholds.opus_from ? 'opus' : 'sonnet');

// Persistent learning across sessions: import numeric priors from the committed seed into a fresh router state.
function importSeed() {
  if (!existsSync(SEED)) return 'no seed';
  const seed = rj(SEED), clean = Object.fromEntries(BUCKETS.map(b => [b, Object.fromEntries(ORDER.concat('inherit').map(t => [t, { alpha: +seed.priors?.[b]?.[t]?.alpha || 1, beta: +seed.priors?.[b]?.[t]?.beta || 1 }]))]));
  let st = existsSync(STATE) ? rj(STATE) : null;
  if (st && (st.learningHistory?.length || 0) > 0) return 'state has local history; seed ignored';
  if (!st) { mkdirSync(dirname(STATE), { recursive: true }); st = { totalDecisions: 0, modelDistribution: { haiku: 0, sonnet: 0, opus: 0, inherit: 0 }, avgComplexity: 0, avgConfidence: 0, circuitBreakerTrips: 0, lastUpdated: new Date().toISOString(), learningHistory: [], version: seed.stateVersion || 2, priorsById: { low: {}, med: {}, high: {} } }; }
  st.priors = clean; writeFileSync(STATE, JSON.stringify(st, null, 2)); return 'seed imported';
}
function learnedAdjust(tier, score) {
  if (tier === 'direct') return { tier, why: 'policy' };
  if (!existsSync(STATE)) return { tier, why: 'policy' };
  const pri = rj(STATE).priors?.[bucket(score)]; if (!pri) return { tier, why: 'policy' };
  const L = POLICY.learning, st = t => { const p = pri[t] || { alpha: 1, beta: 1 }; return { n: p.alpha + p.beta - 2, mean: p.alpha / (p.alpha + p.beta) }; };
  const i = ORDER.indexOf(tier), s = st(tier);
  if (s.n >= L.min_observations && s.mean < L.bump_up_below_mean && i < 2) return { tier: ORDER[i + 1], why: `learned: ${tier} mean ${s.mean.toFixed(2)}/${s.n.toFixed(1)} obs -> up` };
  if (i > 0) { const d = st(ORDER[i - 1]); if (d.n >= L.min_observations && d.mean >= L.bump_down_above_mean) return { tier: ORDER[i - 1], why: `learned: ${ORDER[i - 1]} mean ${d.mean.toFixed(2)}/${d.n.toFixed(1)} obs -> down` }; }
  return { tier, why: 'policy' };
}
const CACHE = `${ROOT}/.claude-flow/route-cache.json`, ECON = POLICY.economy || {};
const h = t => createHash('sha1').update(t).digest('hex').slice(0, 16);
const loadCache = () => { try { return existsSync(CACHE) ? rj(CACHE) : {}; } catch { return {}; } };
const loadSes = () => { const s = existsSync(SES) ? rj(SES) : {}; s.agents = s.agents || {}; return s; };
const saveSes = s => { mkdirSync(dirname(SES), { recursive: true }); writeFileSync(SES, JSON.stringify(s)); };

const cmd = process.argv[2];
if (cmd === 'export-learning') {
  const st = rj(STATE), out = { version: 1, stateVersion: st.version, note: 'Numeric Beta priors only. No task text, no memory.', priors: {} };
  for (const b of BUCKETS) { out.priors[b] = {}; for (const t of ORDER) { const p = st.priors?.[b]?.[t] || { alpha: 1, beta: 1 }; out.priors[b][t] = { alpha: +(+p.alpha).toFixed(3), beta: +(+p.beta).toFixed(3) }; } }
  mkdirSync(dirname(SEED), { recursive: true }); writeFileSync(SEED, JSON.stringify(out, null, 2)); console.log(JSON.stringify({ exported: SEED.replace(ROOT + '/', '') })); process.exit(0);
}
if (!['plan', 'end', 'remember', 'recall'].includes(cmd)) { console.error('usage: plan|end|remember|recall|export-learning'); process.exit(2); }
importSeed();
const rc = (() => { let c; return { call: (...a) => (c ??= makeClient()).call(...a), close: () => c?.close() }; })(); // lazy: no Ruflo process unless a call is needed
try {
  if (cmd === 'plan') {
    const tasks = rj(arg('tasks')), cache = loadCache(), ttl = (ECON.route_cache_hours || 24) * 3600e3, routed = [];
    let hits = 0, calls = 0;
    for (const t of tasks) {
      const k = h(t.task), c = cache[k]; let score;
      if (c && Date.now() - c.t < ttl) { score = c.score; hits++; }
      else { const r = await rc.call('hooks_model-route', { task: t.task }); score = +(r.complexity?.score ?? r.complexity); if (!Number.isFinite(score)) throw new Error('Ruflo routing failed: ' + JSON.stringify(r).slice(0, 300) + ' (if policy-anchor-log-missing: do not delete .claude-flow/policy while ~/.config/ruflo/policy-trust exists)'); cache[k] = { score, t: Date.now() }; calls++; }
      const base = policyTier(score), adj = t.tier ? { tier: t.tier, why: 'forced' } : learnedAdjust(base, score);
      routed.push({ ...t, score: +score.toFixed(3), tier: adj.tier, why: adj.why });
    }
    if (calls) { mkdirSync(dirname(CACHE), { recursive: true }); writeFileSync(CACHE, JSON.stringify(cache)); }
    let ses = loadSes();
    if (ECON.register_swarm && (!ses.swarmId || Date.now() - (ses.t || 0) > 6 * 3600e3)) { const sw = await rc.call('swarm_init', { topology: 'hierarchical', maxAgents: 8, strategy: 'adaptive' }); ses = { ...ses, swarmId: sw.swarmId, t: Date.now() }; }
    const batches = [], cap = POLICY.batching.max_tasks_per_agent;
    const direct = routed.filter(x => x.tier === 'direct');
    if (direct.length) batches.push({ tier: 'direct', note: 'do these yourself in this session; no subagent', tasks: direct.map(x => ({ id: x.id, score: x.score })) });
    for (const tier of ORDER) {
      const ts = routed.filter(x => x.tier === tier);
      for (let i = 0; i < ts.length; i += cap) {
        const grp = ts.slice(i, i + cap), ctype = grp[0].claudeType || 'general-purpose', prev = ses.agents[tier + ':' + ctype];
        const reuse = prev && prev.uses < POLICY.batching.max_reuses_per_agent ? prev.claudeAgentId || null : null;
        let ra = null; if (ECON.register_swarm) { const sp = await rc.call('agent_spawn', { agentType: grp[0].type || 'coder', swarmId: ses.swarmId, model: tier, task: grp.map(x => x.task).join(' | ').slice(0, 300) }); ra = sp.agentId; }
        batches.push({ tier, claudeType: ctype, ...(POLICY.effort?.[tier] ? { effort: POLICY.effort[tier] } : {}), reuseClaudeAgent: reuse, ...(ra ? { rufloAgent: ra } : {}), tasks: grp.map(x => ({ id: x.id, score: x.score, why: x.why })) });
      }
    }
    saveSes(ses); console.log(JSON.stringify({ batches, agents: batches.filter(b => b.tier !== 'direct').length, direct: direct.length, ruflo_calls: calls, cache_hits: hits }));
  }
  if (cmd === 'end') {
    const items = arg('file') ? rj(arg('file')) : [{ tier: arg('tier'), outcome: arg('outcome'), task: arg('task'), claudeAgent: arg('claude-agent'), claudeType: arg('claude-type') }];
    const res = [];
    for (const it of items) {
      if (it.tier === 'direct') { res.push({ tier: 'direct', recorded: 'none (not a model tier)' }); continue; }
      const rf = it.outcome === 'success' ? 'success' : it.outcome === 'insufficient' ? 'escalated' : 'failure';
      await rc.call('hooks_model-outcome', { task: it.task, model: it.tier, outcome: rf });
      const next = it.outcome === 'insufficient' && ORDER.indexOf(it.tier) < 2 ? ORDER[ORDER.indexOf(it.tier) + 1] : null;
      if (it.outcome !== 'success' || ECON.memory_on_success) await rc.call('memory_store', { key: `delegate/${Date.now()}`, namespace: 'delegate', value: { task: String(it.task).slice(0, 120), tier: it.tier, outcome: it.outcome, next } });
      if (it.claudeAgent) { const ses = loadSes(), key = it.tier + ':' + (it.claudeType || 'general-purpose'), a = ses.agents[key]; ses.agents[key] = { claudeAgentId: it.claudeAgent, uses: a && a.claudeAgentId === it.claudeAgent ? a.uses + 1 : 1 }; saveSes(ses); }
      res.push({ tier: it.tier, recorded: rf, next });
    }
    console.log(JSON.stringify(res.length === 1 ? res[0] : res));
  }
  if (cmd === 'remember') { const r = await rc.call('memory_store', { key: arg('key'), value: arg('value'), namespace: 'shared' }); console.log(JSON.stringify({ stored: r.success ?? true })); }
  if (cmd === 'recall') { const r = await rc.call('memory_search', { query: arg('query'), namespace: 'shared', limit: 5 }); console.log(JSON.stringify((r.results || r.entries || r).slice?.(0, 5) ?? r).slice(0, 1500)); }
} finally { rc.close(); }
process.exit(0);
