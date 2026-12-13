/* Scenes 1-3: Introduction, Distance & time, The real question */
(function (g) {
  const SC = (g.LessonScenes = g.LessonScenes || {});
  const K = g.LessonKit; const { el, set, clamp, p, ease, C } = { ...K, ...K.ease && { ease: K.ease }, C: K.C };
  const T = (parent, x, y, s, o) => K.text(parent, x, y, s, o);
  const card = (parent, x, y, w, h, fill = '#fff', stroke = K.C.grid, r = 18) => K.el('rect', { x, y, width: w, height: h, rx: r, fill, stroke, 'stroke-width': 3 }, parent);

  /* ---------------- Scene 1: Introduction ---------------- */
  SC.intro = ({ layer, B, isV, m, dur, K }) => {
    const pr = isV ? { x: 0, y: 0, w: B.w, h: 500 } : { x: 0, y: 0, w: 1010, h: B.h };
    const PX = isV ? 52 : 70; const carX = pr.w * 0.36; const roadTop = pr.h * 0.70;
    const clipId = 'introClip' + (isV ? 'V' : 'L'); const cp = el('clipPath', { id: clipId }, el('defs', {}, layer)); el('rect', { x: pr.x, y: pr.y, width: pr.w, height: pr.h, rx: 24 }, cp);
    const panel = el('g', { 'clip-path': `url(#${clipId})` }, layer);
    const sky = el('linearGradient', { id: 'introSky' + isV, x1: 0, y1: 0, x2: 0, y2: 1 }, el('defs', {}, panel)); el('stop', { offset: 0, 'stop-color': '#6cc8ff' }, sky); el('stop', { offset: 1, 'stop-color': '#e6f7ff' }, sky);
    el('rect', { width: pr.w, height: pr.h, fill: `url(#introSky${isV})` }, panel);
    el('circle', { cx: pr.w * 0.8, cy: pr.h * 0.2, r: 46, fill: '#fff0a3' }, panel);
    // repeating parallax layers
    const layerG = (period, build, speed) => { const gg = el('g', {}, panel); for (let k = 0; k < 2; k++) build(el('g', { transform: `translate(${k * period} 0)` }, gg), period); return { gg, period, speed }; };
    const clouds = layerG(pr.w, (gg, per) => { [[0.1, 0.14, 1], [0.45, 0.28, 0.8], [0.75, 0.12, 1.1]].forEach(([fx, fy, s]) => { const cx = fx * per, cy = fy * pr.h; [[0, 0, 36], [38, 8, 28], [-36, 10, 26], [10, -14, 24]].forEach(([dx, dy, r]) => el('circle', { cx: cx + dx * s, cy: cy + dy * s, r: r * s, fill: '#fff', opacity: 0.9 }, gg)); }); }, 0.12);
    const hills = layerG(pr.w, (gg, per) => { el('path', { d: `M0 ${roadTop}L0 ${pr.h * 0.5}Q${per * 0.2} ${pr.h * 0.36} ${per * 0.4} ${pr.h * 0.5}T${per * 0.8} ${pr.h * 0.46}T${per} ${pr.h * 0.5}L${per} ${roadTop}Z`, fill: '#8fd3a0' }, gg); }, 0.25);
    const city = layerG(pr.w * 0.9, (gg, per) => { const cols = ['#9fb2e6', '#8aa0d8', '#b8c6f0', '#7f95cf']; for (let i = 0; i < 7; i++) { const bw = per / 7 - 8, bh = 70 + ((i * 53) % 90); el('rect', { x: i * (per / 7), y: roadTop - bh, width: bw, height: bh, fill: cols[i % 4] }, gg); for (let j = 0; j < 3; j++) el('rect', { x: i * (per / 7) + 8 + j * 14, y: roadTop - bh + 10, width: 8, height: 10, fill: '#fff7c2', opacity: 0.8 }, gg); } }, 0.5);
    el('rect', { x: 0, y: roadTop, width: pr.w, height: pr.h - roadTop, fill: '#3a4160' }, panel); el('rect', { x: 0, y: roadTop - 8, width: pr.w, height: 12, fill: '#c8d0e6' }, panel);
    const dashG = layerG(150, (gg) => { el('rect', { x: 20, y: roadTop + (pr.h - roadTop) * 0.45, width: 80, height: 8, rx: 4, fill: '#ffe066' }, gg); }, 1);
    const dashes = []; { const gg = el('g', {}, panel); for (let k = 0; k < Math.ceil(pr.w / 150) + 2; k++) dashes.push(el('rect', { y: roadTop + (pr.h - roadTop) * 0.45, width: 80, height: 8, rx: 4, fill: '#ffe066' }, gg)); dashG.gg.remove(); dashes.g = gg; }
    const posts = []; for (let k = 0; k < 8; k++) { const gg = el('g', { 'data-qa-ignore': '1' }, panel); el('rect', { x: -4, y: roadTop - 70, width: 8, height: 70, fill: '#fff' }, gg); el('rect', { x: -40, y: roadTop - 112, width: 80, height: 40, rx: 8, fill: K.C.d }, gg); const tx = T(gg, 0, roadTop - 83, '', { size: 28, anchor: 'middle', fill: '#fff' }); posts.push({ gg, tx }); }
    const car = K.Car(panel, isV ? 1.1 : 1.45); const speedLines = el('g', {}, panel);
    // welcome card
    const wel = el('g', {}, layer); const wc = card(wel, pr.x + 40, pr.y + 50, pr.w - 80, pr.h - 160, 'rgba(255,255,255,0.94)', K.C.d, 28);
    T(wel, pr.w / 2, pr.h * 0.33, 'कैलकुलस', { size: isV ? 110 : 120, anchor: 'middle', fill: K.C.d, weight: 800 });
    T(wel, pr.w / 2, pr.h * 0.33 + (isV ? 64 : 70), 'Differentiation & Integration', { size: isV ? 40 : 46, anchor: 'middle', fill: K.C.ink2 });
    T(wel, pr.w / 2, pr.h * 0.33 + (isV ? 128 : 140), 'बिल्कुल शुरुआत से · आसान हिंदी में', { size: isV ? 38 : 44, anchor: 'middle', fill: K.C.v });
    // dashboard: speedometer + counters
    const sp = isV ? { cx: 250, cy: 760, r: 175 } : { cx: 1255, cy: 190, r: 140 };
    const speedo = K.Speedo(layer, { ...sp, max: 10, step: 2 });
    const chT = K.Chip(layer, isV ? { x: 500, y: 560, w: 440, h: 112, label: 'टाइम  t', color: K.C.t, unit: ' s' } : { x: 1040, y: 360, w: 210, h: 120, label: 'टाइम t', color: K.C.t, unit: ' s' });
    const chD = K.Chip(layer, isV ? { x: 500, y: 690, w: 440, h: 112, label: 'डिस्टेंस s', color: K.C.d, unit: ' m' } : { x: 1270, y: 360, w: 210, h: 120, label: 'डिस्टेंस s', color: K.C.d, unit: ' m' });
    const chV = K.Chip(layer, isV ? { x: 500, y: 820, w: 440, h: 112, label: 'स्पीड v', color: K.C.v, unit: ' m/s' } : { x: 1040, y: 500, w: 440, h: 120, label: 'स्पीड v', color: K.C.v, unit: ' m/s' });
    if (!isV) { /* make last chip a slim banner */ }
    const slow = T(layer, isV ? 500 : 1040, isV ? 960 : 575, '', { size: 26, fill: K.C.ink2, weight: 600 });
    const note = T(layer, pr.w / 2, pr.h - 18, 'स्लो-मोशन में दिखाया गया है', { size: isV ? 28 : 30, anchor: 'middle', fill: '#cdd8ff', weight: 600 }); note.setAttribute('opacity', 0.0);
    const askQ = T(layer, isV ? B.w / 2 : 1262, isV ? 560 : 345, '', { size: 1, anchor: 'middle' });

    return {
      update(lt) {
        const run = K.p(lt, m.watch + 0.6, dur - 0.8, K.ease.lin); const simT = 5 * run; const s = simT * simT, v = 2 * simT;
        const off = s * PX;
        const mod = (x, per) => ((x % per) + per) % per;
        clouds.gg.setAttribute('transform', `translate(${-mod(off * clouds.speed + lt * 8, clouds.period)} 0)`);
        hills.gg.setAttribute('transform', `translate(${-mod(off * hills.speed, hills.period)} 0)`);
        city.gg.setAttribute('transform', `translate(${-mod(off * city.speed, city.period)} 0)`);
        dashes.forEach((d, i) => d.setAttribute('x', (-150 + i * 150 - mod(off, 150) + 20).toFixed(1)));
        posts.forEach((po, k) => { const w = k * 5; const x = carX + (w - s) * PX; po.gg.setAttribute('transform', `translate(${x.toFixed(1)} 0)`); po.gg.setAttribute('display', x > 0 && x < pr.w && lt > m.watch + 0.4 ? 'inline' : 'none'); po.tx.textContent = w + ' m'; });
        car.update(carX, roadTop + (isV ? 62 : 82), (s * PX * 0.9) / 21 * 57.3, K.clamp(v / 10));
        K.show(wel, 1 - K.p(lt, m.watch - 0.3, m.watch + 0.5));
        speedo.update(v); chT.set(K.fmt(simT, 2)); chD.set(K.fmt(s, 1)); chV.set(K.fmt(v, 1));
        K.show(note, K.p(lt, m.watch + 0.3, m.watch + 1.1));
        slow.textContent = '';
        const point = lt < m.watch ? 0.0 : lt < m.ask ? 0.85 : 0.6;
        const asking = lt > m.ask + 0.6;
        return { point, moods: [{ mood: lt < m.watch ? 'happy' : asking ? 'curious' : 'neutral', bubble: asking ? '?' : null }, { mood: lt < m.watch ? 'happy' : asking ? 'curious' : 'wow', bubble: asking && lt > m.ask + 1.8 ? '?' : null, hand: asking && lt > m.ask + 3 }],
          cam: null };
      },
    };
  };

  /* ---------------- Scene 2: Distance & time ---------------- */
  SC.dist = ({ layer, B, isV, m, d, dur, K }) => {
    const R = isV
      ? { road: { x: 0, y: 0, w: B.w, h: 210 }, graph: { x: 100, y: 250, w: 520, h: 350 }, table: { x: 650, y: 245, w: 322, h: 330 }, formula: { x: 0, y: 700, w: B.w, h: 270 } }
      : { road: { x: 0, y: 0, w: B.w, h: 190 }, graph: { x: 100, y: 245, w: 720, h: 300 }, table: { x: 890, y: 215, w: 580, h: 260 }, formula: { x: 890, y: 490, w: 580, h: 140 } };
    // ---- road strip ----
    const rd = R.road; const x0 = isV ? 80 : 110, PXm = (rd.w - x0 - (isV ? 80 : 120)) / 16; const roadY = rd.h * 0.78;
    const strip = el('g', {}, layer); card(strip, rd.x + 4, rd.y + 4, rd.w - 8, rd.h - 8, '#eaf2ff', K.C.grid, 20);
    el('rect', { x: 20, y: roadY - 6, width: rd.w - 40, height: 14, rx: 7, fill: '#3a4160' }, strip);
    for (let k = 0; k <= 16; k++) { const x = x0 + k * PXm; el('line', { x1: x, y1: roadY - 6, x2: x, y2: roadY - (k % 4 === 0 ? 24 : 14), stroke: K.C.ink, 'stroke-width': k % 4 === 0 ? 4 : 2.5 }, strip); if (k % 4 === 0) T(strip, x, roadY + 34, k + ' m', { size: isV ? 24 : 28, anchor: 'middle', fill: K.C.ink2, weight: 600 }); }
    const flags = [1, 2, 3, 4].map((k) => { const s = k * k, x = x0 + s * PXm; const f = el('g', {}, strip);
      el('line', { x1: x, y1: roadY - 6, x2: x, y2: 40, stroke: K.C.d, 'stroke-width': 3, 'stroke-dasharray': '6 6' }, f);
      el('rect', { x: x - (isV ? 46 : 58), y: 12, width: isV ? 92 : 116, height: 36, rx: 10, fill: K.C.d }, f);
      T(f, x, 38, `${k} s → ${s} m`, { size: isV ? 20 : 24, anchor: 'middle', fill: '#fff' }); return f; });
    const car = K.Car(strip, isV ? 0.55 : 0.75);
    const ro = T(strip, rd.w / 2, rd.h * 0.5 + 6, '', { size: isV ? 34 : 40, anchor: 'middle' });
    ro.innerHTML = '<tspan fill="#ffa51f">t = 0 s</tspan>&#160;&#160;&#160;&#160;<tspan fill="#2f7bff">s = 0 m</tspan>';
    // ---- graph ----
    const A = K.Axes(layer, { x: R.graph.x, y: R.graph.y, w: R.graph.w, h: R.graph.h, xr: [0, 4.6], yr: [0, 18], xt: [0, 1, 2, 3, 4], yt: [0, 4, 8, 12, 16], xlab: 't (सेकंड)', ylab: 's (मीटर)', fs: isV ? 24 : 26 });
    const curve = el('path', { d: '', fill: 'none', stroke: K.C.d, 'stroke-width': 7, 'stroke-linecap': 'round' }, A.layer);
    const pts = [1, 2, 3, 4].map((k) => { const gg = el('g', {}, A.layer); const s = k * k;
      el('line', { x1: A.X(k), y1: A.Y(s), x2: A.X(k), y2: A.Y(0), stroke: K.C.t, 'stroke-width': 3, 'stroke-dasharray': '8 6' }, gg); el('line', { x1: A.X(k), y1: A.Y(s), x2: A.X(0), y2: A.Y(s), stroke: K.C.d, 'stroke-width': 3, 'stroke-dasharray': '8 6' }, gg);
      el('circle', { cx: A.X(k), cy: A.Y(s), r: 12, fill: K.C.gold, stroke: K.C.ink, 'stroke-width': 4 }, gg); T(gg, A.X(k) + (k === 4 ? -18 : 18), A.Y(s) + (k === 4 ? 40 : 34), `(${k}, ${s})`, { size: 24, anchor: k === 4 ? 'end' : 'start', fill: K.C.ink }); return gg; });
    const dot = el('circle', { r: 11, fill: K.C.v, stroke: '#fff', 'stroke-width': 4 }, A.layer);
    // ---- table ----
    const tb = el('g', {}, layer); const tR = R.table; const rows = 5, rh = tR.h / rows, cw = tR.w / 3;
    card(tb, tR.x, tR.y, tR.w, tR.h, '#fff', K.C.grid, 16); el('rect', { x: tR.x, y: tR.y, width: tR.w, height: rh, rx: 16, fill: '#e9f0ff' }, tb);
    ['टाइम t', 't × t', 'डिस्टेंस s'].forEach((h, i) => T(tb, tR.x + cw * (i + 0.5), tR.y + rh * 0.68, h, { size: isV ? 25 : 30, anchor: 'middle', fill: [K.C.t, K.C.ink2, K.C.d][i] }));
    const trows = [1, 2, 3, 4].map((k) => { const gg = el('g', {}, tb); const y = tR.y + rh * (k + 0.68); const hlr = el('rect', { x: tR.x + 6, y: tR.y + rh * k + 4, width: tR.w - 12, height: rh - 8, rx: 10, fill: K.C.gold, opacity: 0 }, gg);
      T(gg, tR.x + cw * 0.5, y, `${k} s`, { size: isV ? 30 : 36, anchor: 'middle', fill: K.C.t }); T(gg, tR.x + cw * 1.5, y, `${k} × ${k}`, { size: isV ? 30 : 36, anchor: 'middle', fill: K.C.ink2 }); T(gg, tR.x + cw * 2.5, y, `${k * k} m`, { size: isV ? 30 : 36, anchor: 'middle', fill: K.C.d }); return { gg, hlr }; });
    // ---- meaning cards ----
    const mc = el('g', {}, layer);
    const mdefs = [['s', 'डिस्टेंस (दूरी)', K.C.d], ['t', 'टाइम (समय)', K.C.t], ['t²', 't × t  (स्क्वेयर)', K.C.h]];
    const mcard = mdefs.map(([sym, txt, col], i) => { const gg = el('g', {}, mc); const hh = isV ? 78 : 76; const ww = isV ? 940 : 570; const xx = isV ? 16 : R.table.x + 4; const yy = isV ? 790 + i * 0 : R.table.y;
      return { gg, ww, hh, xx, i, sym, txt, col, build() {} }; });
    const cardsEls = mdefs.map(([sym, txt, col], i) => { const gg = el('g', {}, mc); const hh = isV ? 62 : 76; const ww = isV ? 930 : 570; const xx = isV ? 21 : R.table.x + 4; const yy = (isV ? 770 : R.table.y + 2) + i * (hh + 8);
      el('rect', { x: xx, y: yy, width: ww, height: hh, rx: 16, fill: '#fff', stroke: col, 'stroke-width': 4 }, gg); el('rect', { x: xx, y: yy, width: hh * 1.05, height: hh, rx: 16, fill: col }, gg);
      T(gg, xx + hh * 0.525, yy + hh * 0.7, sym, { size: hh * 0.62, anchor: 'middle', fill: '#fff', weight: 800 }); T(gg, xx + hh * 1.3, yy + hh * 0.66, '= ' + txt, { size: isV ? 34 : 36, fill: K.C.ink }); return gg; });
    // ---- formula ----
    const fcx = R.formula.x + R.formula.w / 2, fy0 = isV ? 905 : R.formula.y + 112;
    const fbox = card(layer, R.formula.x + 4, R.formula.y + (isV ? 100 : 0), R.formula.w - 8, isV ? 150 : R.formula.h, '#fffbe6', K.C.gold, 22);
    const F = K.rich(layer, fcx, fy0, [{ t: 's', c: K.C.d, id: 's' }, { t: '(', c: K.C.ink }, { t: 't', c: K.C.t, id: 't1' }, { t: ')', c: K.C.ink }, { t: ' = ', c: K.C.ink }, { t: 't', c: K.C.t, id: 't2' }, { t: '²', c: K.C.d, id: 'sq' }], { size: isV ? 100 : 92, anchor: 'middle', weight: 800 });
    const fl = T(layer, isV ? fcx : R.formula.x + 24, (isV ? 790 : R.formula.y + 34), 'फ़ॉर्मूला', { size: 26, anchor: isV ? 'middle' : 'start', fill: K.C.ink2 });

    return {
      update(lt) {
        // sim clock: car visits t=1..4 s, pausing at each flag
        const kp = [[0, 0]]; ['one', 'two', 'three', 'four'].forEach((id, i) => { kp.push([m[id] + 0.3, i]); kp.push([m[id] + 2.2, i + 1]); });
        const simT = K.keys(kp, lt, K.ease.io); const s = simT * simT;
        const x = x0 + s * PXm; car.update(x, roadY - 10, (s * PXm) / 21 * 57.3, 0.0);
        ro.innerHTML = `<tspan fill="#ffa51f">t = ${K.fmt(simT, 1)} s</tspan>&#160;&#160;&#160;&#160;&#160;<tspan fill="#2f7bff">s = ${K.fmt(s, 1)} m</tspan>`;
        flags.forEach((f, i) => K.show(f, simT >= i + 1 - 0.02 ? 1 : 0));
        curve.setAttribute('d', simT > 0.01 ? K.path(A, (t) => t * t, 0, Math.max(simT, 0.001), 50) : '');
        set(dot, { cx: A.X(simT), cy: A.Y(s) });
        pts.forEach((pt, i) => K.show(pt, simT >= i + 1 - 0.02 ? 1 : 0));
        trows.forEach((r, i) => { K.show(r.gg, K.p(simT, i + 0.85, i + 1.0)); r.hlr.setAttribute('opacity', (0.55 * K.p(lt, m[['one', 'two', 'three', 'four'][i]] + 1.9, m[['one', 'two', 'three', 'four'][i]] + 2.4)).toFixed(2) * (lt < m[['one', 'two', 'three', 'four'][i]] + 3.7 ? 1 : 0)); });
        // curve glow when 'graph' step
        curve.setAttribute('stroke-width', (7 + 5 * Math.sin(K.p(lt, m.graph, m.graph + 3, K.ease.lin) * Math.PI)).toFixed(2));
        // formula & meaning
        const fOn = K.p(lt, m.formula, m.formula + 0.7, K.ease.out); const meaning = K.p(lt, m.meaning, m.meaning + 0.6);
        K.show(fbox, fOn); K.show(F, fOn); K.show(fl, fOn * (1 - meaning));
        const fyy = K.lerp(fy0, isV ? 795 : fy0, meaning); F.setAttribute('transform', `translate(0 ${(fyy - fy0).toFixed(1)}) translate(${fcx} ${fy0}) scale(${K.lerp(1, isV ? 0.55 : 0.9, meaning).toFixed(3)}) translate(${-fcx} ${-fy0})`);
        if (isV) { fbox.setAttribute('y', R.formula.y + 100 - 80 * meaning); fbox.setAttribute('height', 150 - 30 * meaning); }
        const mt = K.clamp((lt - m.meaning) / d.meaning); const ph = mt < 0.33 ? 0 : mt < 0.66 ? 1 : 2;
        K.hl(F.spans.s, lt > m.meaning ? (ph === 0 ? 1 : 0) : 0); K.hl(F.spans.t1, lt > m.meaning ? (ph === 1 ? 1 : 0) : 0); K.hl(F.spans.t2, lt > m.meaning ? (ph === 1 ? 1 : 0) : 0); K.hl(F.spans.sq, lt > m.meaning ? (ph === 2 ? 1 : 0) : 0);
        K.show(tb, 1 - meaning); cardsEls.forEach((c, i) => K.show(c, K.p(lt, m.meaning + 0.4 + i * 0.28 * (d.meaning / 6), m.meaning + 0.9 + i * 0.28 * (d.meaning / 6)) ));
        const cap = lt >= m.graph && lt < m.formula ? 1 : 0;
        return { point: lt < m.graph ? 0.7 : lt < m.formula ? 0.5 : 0.8,
          moods: [{ mood: lt > m.four + 2 ? 'wow' : 'neutral' }, { mood: lt > m.formula ? 'curious' : 'neutral', bubble: lt > m.meaning + 3 ? '²' : null, hand: lt > m.meaning + 4 }],
          cam: null };
      },
    };
  };

  /* ---------------- Scene 3: The actual question ---------------- */
  SC.question = ({ layer, B, isV, m, d, dur, K }) => {
    const G = isV ? { x: 100, y: 50, w: 800, h: 380 } : { x: 90, y: 40, w: 700, h: 400 };
    const A = K.Axes(layer, { ...G, xr: [0, 4.6], yr: [0, 18], xt: [0, 1, 2, 3, 4], yt: [0, 4, 8, 12, 16], xlab: 't (सेकंड)', ylab: 's (मीटर)', fs: isV ? 26 : 26 });
    el('path', { d: K.path(A, (t) => t * t, 0, 4.4, 70), fill: 'none', stroke: K.C.d, 'stroke-width': 7, 'stroke-linecap': 'round' }, A.layer);
    const secA = el('line', { stroke: K.C.v, 'stroke-width': 6, 'stroke-linecap': 'round' }, A.layer); const secB = el('line', { stroke: K.C.h, 'stroke-width': 6, 'stroke-linecap': 'round' }, A.layer);
    const ring = el('circle', { cx: A.X(3), cy: A.Y(9), r: 20, fill: 'none', stroke: K.C.gold, 'stroke-width': 6 }, A.layer); el('circle', { cx: A.X(3), cy: A.Y(9), r: 12, fill: K.C.gold, stroke: K.C.ink, 'stroke-width': 4 }, A.layer);
    const p0 = el('circle', { cx: A.X(0), cy: A.Y(0), r: 10, fill: K.C.v, stroke: '#fff', 'stroke-width': 3 }, A.layer), p4 = el('circle', { cx: A.X(4), cy: A.Y(16), r: 10, fill: K.C.h, stroke: '#fff', 'stroke-width': 3 }, A.layer);
    T(layer, A.X(3) - 20, A.Y(9) - 30, 't = 3 s, s = 9 m', { size: 26, anchor: 'end', fill: K.C.ink });
    const sp = isV ? { cx: 260, cy: 700, r: 165 } : { cx: 1010, cy: 235, r: 145 };
    const speedo = K.Speedo(layer, { ...sp, max: 10, step: 2 });
    const cw = isV ? 450 : 300, ch = isV ? 120 : 150;
    const cA = el('g', {}, layer), cB = el('g', {}, layer);
    const cx0 = isV ? 500 : 1170, cyA = isV ? 580 : 40, cyB = isV ? 730 : 215;
    card(cA, cx0, cyA, cw, ch, '#fff', K.C.v, 20); T(cA, cx0 + cw / 2, cyA + 46, '0 → 3 सेकंड', { size: 30, anchor: 'middle', fill: K.C.v }); T(cA, cx0 + cw / 2, cyA + 100, '9 ÷ 3 = 3 m/s', { size: isV ? 40 : 40, anchor: 'middle', fill: K.C.ink });
    card(cB, cx0, cyB, cw, ch, '#fff', K.C.h, 20); T(cB, cx0 + cw / 2, cyB + 46, '3 → 4 सेकंड', { size: 30, anchor: 'middle', fill: K.C.h }); T(cB, cx0 + cw / 2, cyB + 100, '7 ÷ 1 = 7 m/s', { size: 40, anchor: 'middle', fill: K.C.ink });
    const lab = T(layer, sp.cx, sp.cy - sp.r - 28, 'ठीक उसी पल की स्पीड', { size: 28, anchor: 'middle', fill: K.C.ink2 });
    const bannerY = isV ? 930 : 585; const bn = el('g', {}, layer);
    card(bn, isV ? 10 : 60, bannerY - 60, B.w - (isV ? 20 : 120), 90, '#fff6d6', K.C.gold, 24);
    const bq = K.rich(bn, B.w / 2, bannerY + 4, [{ t: 'ठीक  ', c: K.C.ink }, { t: 't = 3 s', c: K.C.t }, { t: '  पर  स्पीड = ', c: K.C.ink }, { t: '?', c: K.C.v }], { size: isV ? 56 : 62, anchor: 'middle', weight: 800 });
    const bm = T(bn, B.w / 2, bannerY + 4, 'एवरेज स्पीड और उसी पल की स्पीड — अलग हैं!', { size: isV ? 42 : 50, anchor: 'middle', fill: K.C.ink });
    const qm = T(layer, sp.cx, sp.cy + sp.r * 0.0, '', { size: 1 });
    return {
      update(lt) {
        const q = K.p(lt, m.q, m.q + 0.8, K.ease.out);
        // pulse ring
        const pu = (lt * 1.1) % 1; set(ring, { r: (14 + 26 * pu).toFixed(1), opacity: (1 - pu).toFixed(2) });
        const a1 = K.p(lt, m.avg1 + 0.2, m.avg1 + 1.6), a2 = K.p(lt, m.avg2 + 0.2, m.avg2 + 1.6);
        const lineTo = (l, x1, y1, x2, y2, f) => set(l, { x1: A.X(x1), y1: A.Y(y1), x2: A.X(K.lerp(x1, x2, f)), y2: A.Y(K.lerp(y1, y2, f)) });
        lineTo(secA, 0, 0, 3, 9, a1); lineTo(secB, 3, 9, 4, 16, a2); K.show(p0, a1); K.show(p4, a2);
        K.show(cA, K.p(lt, m.avg1 + 0.8, m.avg1 + 1.6)); K.show(cB, K.p(lt, m.avg2 + 0.8, m.avg2 + 1.6));
        // needle: wobbles between 3 and 7 (answer hidden), reading '?'
        const mom = K.p(lt, m.moment, m.moment + 1);
        const needle = lt < m.avg1 ? 0.6 + 0.35 * Math.sin(lt * 2.1) : lt < m.avg2 ? K.lerp(0.4, 3, a1) : lt < m.moment ? K.lerp(3, 7, a2) : 5 + 2.2 * Math.sin((lt - m.moment) * 1.7);
        speedo.update(needle * q, '?');
        K.show(lab, q); K.show(bq, 1 - mom); K.show(bm, mom); bq.setAttribute('display', mom > 0.99 ? 'none' : 'inline');
        return { point: 0.75, moods: [{ mood: 'curious', bubble: lt > m.q + 1 ? '?' : null }, { mood: lt > m.avg2 ? 'wow' : 'curious', bubble: lt > m.moment ? '!' : null, hand: lt > m.q + 2.5 && lt < m.avg1 }],
          cam: null };
      },
    };
  };
})(window);
