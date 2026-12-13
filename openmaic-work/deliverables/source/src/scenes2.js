/* Scenes 4-7: Why differentiation works, Power rule (square proof), Why integration works, Final comparison */
(function (g) {
  const SC = (g.LessonScenes = g.LessonScenes || {});
  const K0 = g.LessonKit; const { el, set } = K0;
  const T = (parent, x, y, s, o) => K0.text(parent, x, y, s, o);
  const card = (parent, x, y, w, h, fill = '#fff', stroke = K0.C.grid, r = 18, sw = 3) => el('rect', { x, y, width: w, height: h, rx: r, fill, stroke, 'stroke-width': sw }, parent);
  const logLerp = (a, b, f) => Math.pow(10, K0.lerp(Math.log10(a), Math.log10(b), f));
  const integralSign = (parent, x, y, s, color) => el('path', { d: 'M14 -62C6 -70 -2 -62 -2 -46L-2 30C-2 46 -10 54 -20 46', transform: `translate(${x} ${y}) scale(${s})`, fill: 'none', stroke: color, 'stroke-width': 9, 'stroke-linecap': 'round' }, parent);
  const mk = (parent) => el('g', {}, parent);

  /* ---------------- Scene 4: Why differentiation works ---------------- */
  SC.diff = ({ layer, B, isV, m, d, dur, K }) => {
    const R = isV
      ? { strip: { x: 0, y: 0, w: B.w, h: 140 }, graph: { x: 100, y: 185, w: 800, h: 340 }, calc: { x: 24, y: 610, w: 924, h: 360 } }
      : { strip: { x: 0, y: 0, w: B.w, h: 125 }, graph: { x: 100, y: 175, w: 690, h: 320 }, calc: { x: 850, y: 150, w: 620, h: 480 } };
    const sr = R.strip;
    // --- strip: ruler (steps idea..avg) / time-gap bar (steps shrink..) ---
    const strip = mk(layer); card(strip, 4, 4, sr.w - 8, sr.h - 8, '#eaf2ff', K.C.grid, 20);
    const rul = mk(strip), bar = mk(strip);
    const rx0 = 90, rw = sr.w - 180, lo = 8.8, hi = 10.0, PXm = rw / (hi - lo); const mx = (s) => rx0 + (s - lo) * PXm; const ry = sr.h * 0.78;
    el('rect', { x: 20, y: ry - 4, width: sr.w - 40, height: 12, rx: 6, fill: '#3a4160' }, rul);
    for (let k = 0; k <= 12; k++) { const s = lo + k * 0.1; el('line', { x1: mx(s), y1: ry - 4, x2: mx(s), y2: ry - (k % 2 ? 12 : 20), stroke: K.C.ink, 'stroke-width': k % 2 ? 2 : 3.5 }, rul); if (k % 2 === 0) T(rul, mx(s), ry + 26, K.fmt(s, 1) + ' m', { size: isV ? 20 : 22, anchor: 'middle', fill: K.C.ink2, weight: 600 }); }
    const ghost = K.Car(rul, isV ? 0.34 : 0.4, '#9fb2e6'); const carB = K.Car(rul, isV ? 0.34 : 0.4);
    const f1 = T(rul, mx(9), 36, '3 s: 9 m', { size: isV ? 24 : 28, anchor: 'middle', fill: K.C.d }); const f2 = T(rul, mx(9.61), 36, '3.1 s: 9.61 m', { size: isV ? 24 : 28, anchor: 'middle', fill: K.C.v });
    const br = K.bracket(rul, K.C.v);
    el('rect', { x: rx0, y: ry - 52, width: rw, height: 20, rx: 10, fill: '#fff', stroke: K.C.grid, 'stroke-width': 3 }, bar);
    const seg = el('rect', { x: rx0, y: ry - 52, width: 10, height: 20, rx: 10, fill: K.C.t }, bar);
    const gl = T(bar, rx0, ry - 62, '3 s', { size: 28, anchor: 'start', fill: K.C.t }); const gr = T(bar, rx0 + 20, ry - 62, '', { size: 26, anchor: 'start', fill: K.C.ink });
    const gtxt = T(bar, sr.w / 2, ry + 28, '', { size: isV ? 28 : 32, anchor: 'middle', fill: K.C.ink });
    // --- graph ---
    const GA = R.graph; const A = K.Axes(layer, { ...GA, xr: [0, 4.4], yr: [0, 19.5], xt: [0, 1, 2, 3, 4], yt: [0, 4, 8, 12, 16], xlab: 't (सेकंड)', ylab: 's (मीटर)', fs: isV ? 22 : 24 });
    const PX = A.X(3), PY = A.Y(9);
    const zoomG = el('g', {}, A.layer);
    const curve = el('path', { d: K.path(A, (t) => t * t, 0, 4.4, 80), fill: 'none', stroke: K.C.d, 'stroke-width': 6, 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' }, zoomG);
    const tan = el('path', { d: K.lineSlope(A, 3, 9, 6), fill: 'none', stroke: K.C.ok, 'stroke-width': 5, 'stroke-dasharray': '14 10', 'vector-effect': 'non-scaling-stroke' }, zoomG);
    const sec = el('path', { d: '', fill: 'none', stroke: K.C.v, 'stroke-width': 5, 'vector-effect': 'non-scaling-stroke' }, zoomG);
    const runL = el('line', { stroke: K.C.t, 'stroke-width': 4, 'vector-effect': 'non-scaling-stroke' }, zoomG), riseL = el('line', { stroke: K.C.d, 'stroke-width': 4, 'vector-effect': 'non-scaling-stroke' }, zoomG);
    const pP = el('circle', { cx: PX, cy: PY, r: 12, fill: K.C.gold, stroke: K.C.ink, 'stroke-width': 3 }, zoomG), pQ = el('circle', { r: 10, fill: K.C.v, stroke: K.C.ink, 'stroke-width': 3 }, zoomG);
    const zl = T(layer, GA.x + GA.w - 8, GA.y + GA.h - 14, '', { size: 28, anchor: 'end', fill: K.C.ink2 }); const pl = T(layer, A.X(3) - 22, A.Y(9) - 4, 'P (3 s, 9 m)', { size: 24, anchor: 'end', fill: K.C.ink });
    // --- calc panel ---
    const cp = R.calc; const cg = mk(layer); card(cg, cp.x, cp.y, cp.w, cp.h, '#ffffff', K.C.grid, 22);
    const fs = isV ? 38 : 40, rh = isV ? 66 : 84; const rowX = cp.x + 26;
    const rowDefs = [
      [[{ t: 's(3)', c: K.C.d }, { t: ' = 3² = ', c: K.C.ink }, { t: '9 m', c: K.C.d }], 'd9', 0],
      [[{ t: 's(3.1)', c: K.C.d }, { t: ' = 3.1² = ', c: K.C.ink }, { t: '9.61 m', c: K.C.d }], 'd9', 1.8],
      [[{ t: 'डिस्टेंस', c: K.C.d }, { t: ' = 9.61 − 9 = ', c: K.C.ink }, { t: '0.61 m', c: K.C.d }], 'dd', 0],
      [[{ t: 'टाइम', c: K.C.t }, { t: ' = 3.1 − 3 = ', c: K.C.ink }, { t: '0.1 s', c: K.C.t }], 'dd', 1.8],
      [[{ t: 'स्पीड', c: K.C.v }, { t: ' = 0.61 ÷ 0.1 = ', c: K.C.ink }, { t: '6.1 m/s', c: K.C.v }], 'avg', 0],
    ];
    const rows = rowDefs.map(([parts, step, delay], i) => { const gg = mk(cg); card(gg, cp.x + 12, cp.y + 14 + i * rh, cp.w - 24, rh - 8, i === 4 ? '#fff0f3' : '#f6f9ff', i === 4 ? K.C.v : 'none', 14, 3); const tx = K.rich(gg, rowX, cp.y + 14 + i * rh + rh * 0.62, parts, { size: fs, weight: 800 }); return { gg, step, delay }; });
    // table (shrink phase)
    const tg = mk(layer); const cols = 3, cw = cp.w / cols; const trh = isV ? 62 : 74;
    card(tg, cp.x, cp.y, cp.w, cp.h, '#ffffff', K.C.grid, 22);
    ['समय का अंतर', 'दूरी का बदलाव', 'एवरेज स्पीड'].forEach((h, i) => T(tg, cp.x + cw * (i + 0.5), cp.y + 54, h, { size: isV ? 28 : 30, anchor: 'middle', fill: [K.C.t, K.C.d, K.C.v][i] }));
    const stagesD = [1, 0.1, 0.01, 0.001], ds = ['1 s', '0.1 s', '0.01 s', '0.001 s'], dsx = ['7 m', '0.61 m', '0.0601 m', '0.006001 m'], sp = ['7', '6.1', '6.01', '6.001'];
    const trows = stagesD.map((_, i) => { const gg = mk(tg); const y = cp.y + 70 + i * trh; card(gg, cp.x + 12, y, cp.w - 24, trh - 8, '#f6f9ff', 'none', 14); const hl = el('rect', { x: cp.x + 10, y: y - 2, width: cp.w - 20, height: trh - 4, rx: 14, fill: 'none', stroke: K.C.gold, 'stroke-width': 6 }, gg);
      T(gg, cp.x + cw * 0.5, y + trh * 0.62, ds[i], { size: isV ? 32 : 34, anchor: 'middle', fill: K.C.t }); T(gg, cp.x + cw * 1.5, y + trh * 0.62, dsx[i], { size: isV ? 30 : 32, anchor: 'middle', fill: K.C.d }); T(gg, cp.x + cw * 2.5, y + trh * 0.62, sp[i] + ' m/s', { size: isV ? 34 : 38, anchor: 'middle', fill: K.C.v }); return { gg, hl }; });
    const six = mk(tg); const sy = cp.y + 70 + 4 * trh + 6; card(six, cp.x + 12, sy, cp.w - 24, cp.h - (sy - cp.y) - 14, '#e8fff3', K.C.ok, 16, 4);
    const sixT = K.rich(six, cp.x + cp.w / 2, sy + (cp.h - (sy - cp.y)) * 0.55, [{ t: 'अंतर → 0   ⟹   स्पीड → ', c: K.C.ink }, { t: '6', c: K.C.ok }, { t: ' m/s', c: K.C.ok }], { size: isV ? 36 : 38, anchor: 'middle', weight: 800 });

    const hmap = (lt) => { // Δ(lt) for the graph/strip
      if (lt < m.shrink) return 0.1;
      const keysD = [[m.shrink, 0.1], [m.shrink + 1.8, 1], [m.g1 + 1.5, 1], [m.g2 + 1.4, 0.1], [m.g3 + 1.4, 0.01], [m.g4 + 1.4, 0.001], [m.tan + 5, 0.00001]];
      for (let i = 1; i < keysD.length; i++) if (lt <= keysD[i][0]) { const [a, va] = keysD[i - 1], [b, vb] = keysD[i]; return logLerp(va, vb, K.p(lt, a, b)); }
      return keysD[keysD.length - 1][1];
    };
    return {
      update(lt) {
        const ph2 = lt >= m.shrink - 0.3; const sw = K.p(lt, m.shrink - 0.3, m.shrink + 0.4);
        K.show(rul, 1 - sw); K.show(bar, sw);
        // ruler mode
        const mv = K.p(lt, m.idea + 2.0, m.idea + 5.0); const sB = K.lerp(9, 9.61, mv); const tB = K.lerp(3, 3.1, mv);
        const carY = ry - 8, show1 = K.p(lt, m.idea + 0.2, m.idea + 1.0);
        ghost.update(mx(9), carY - 6, 0, 0); K.show(ghost.g, show1 * 0.55); carB.update(mx(sB), carY - 6, ((sB - 9) * PXm) / 21 * 57.3, 0); K.show(carB.g, show1);
        K.show(f1, K.p(lt, m.d9, m.d9 + 0.6)); K.show(f2, K.p(lt, m.d9 + 1.8, m.d9 + 2.4));
        const bk = K.p(lt, m.dd, m.dd + 0.7); br.g.setAttribute('opacity', bk); br.set(mx(9), mx(9.61), ry + 40, 'दूरी 0.61 m', isV ? 26 : 30, -1); br.g.setAttribute('transform', 'translate(0 -150)'); br.g.setAttribute('display', bk < 0.01 ? 'none' : 'inline');
        // time-gap bar
        const Dl = hmap(lt); const sw2 = Math.max(rw * Dl, 3);
        set(seg, { width: sw2.toFixed(2) }); set(gr, { x: Math.max(rx0 + Math.min(sw2, rw) + 14, rx0 + 96) }); gr.textContent = Dl >= 0.0005 ? '3 + ' + K.fmtT(+Dl.toPrecision(2)) + ' s' : '3 + (≈ 0) s';
        gtxt.textContent = 'समय का अंतर = ' + (Dl >= 0.0005 ? K.fmtT(+Dl.toPrecision(2)) : '≈ 0') + ' सेकंड';
        // graph mode
        const Dg = ph2 ? Dl : 0.1; const Qs = (3 + Dg) * (3 + Dg); const Qx = A.X(3 + Dg), Qy = A.Y(Qs);
        const zoomT = ph2 ? K.keys([[m.g1, 1], [m.g2 + 1.2, 2.2], [m.g3 + 1.2, 4.2], [m.g4 + 1.2, 7], [m.tan + 4, 9]], lt) : 1;
        zoomG.setAttribute('transform', `translate(${PX} ${PY}) scale(${zoomT.toFixed(3)}) translate(${-PX} ${-PY})`);
        pP.setAttribute('r', (12 / zoomT).toFixed(2)); pQ.setAttribute('r', (10 / zoomT).toFixed(2)); set(pQ, { cx: Qx, cy: Qy });
        const slope = 6 + Dg; sec.setAttribute('d', K.lineSlope(A, 3, 9, slope * (A.h / 19.5) / (A.w / 4.4) * (A.w / 4.4) / (A.h / 19.5) * 1)); // slope in data units
        const qOn = K.p(lt, m.idea + 5.0, m.idea + 6.0); K.show(pQ, qOn); K.show(sec, qOn); K.show(runL, qOn); K.show(riseL, qOn);
        set(runL, { x1: PX, y1: PY, x2: Qx, y2: PY }); set(riseL, { x1: Qx, y1: PY, x2: Qx, y2: Qy });
        K.show(tan, K.p(lt, m.tan, m.tan + 1.5)); K.show(pl, 1 - K.p(lt, m.shrink, m.shrink + 0.5));
        zl.textContent = zoomT > 1.05 ? 'ज़ूम ×' + zoomT.toFixed(1) : ''; zl.setAttribute('opacity', zoomT > 1.05 ? 1 : 0);
        // calc rows
        rows.forEach((r) => K.show(r.gg, K.p(lt, m[r.step] + r.delay + 0.2, m[r.step] + r.delay + 0.9)));
        K.show(cg, 1 - sw); K.show(tg, sw);
        trows.forEach((r, i) => { const id = ['g1', 'g2', 'g3', 'g4'][i]; K.show(r.gg, K.p(lt, m[id] + 0.1, m[id] + 0.8)); const cur = lt >= m[id] && (i === 3 ? lt < m.tan : lt < m[['g1', 'g2', 'g3', 'g4'][i + 1]]); r.hl.setAttribute('opacity', cur ? 1 : 0); });
        K.show(six, K.p(lt, m.six, m.six + 0.9)); K.hl(sixT.spans[1], lt > m.name ? 0.9 : 0);
        const pointing = lt < m.d9 ? 0.6 : lt < m.shrink ? 0.9 : 0.5;
        return { point: pointing, moods: [{ mood: lt > m.six ? 'wow' : 'neutral', bubble: lt > m.six + 1.5 ? '!' : null }, { mood: lt > m.name ? 'happy' : 'curious', hand: lt > m.name }],
          cam: null };
      },
    };
  };

  /* ---------------- Scene 5: Power rule — the square proof ---------------- */
  SC.power = ({ layer, B, isV, m, d, dur, K }) => {
    const u = isV ? 76 : 100; const sx = isV ? 170 : 150, sy = isV ? 110 : 110; const hMax = 0.8; const tU = 3;
    const E = isV ? { x: 18, w: 936, y0: 532 } : { x: 700, w: 780, y0: 40 };
    const hFn = (lt) => { // current h (in units)
      if (lt < m.grow + 0.6) return 0;
      if (lt < m.zero) return hMax * K.p(lt, m.grow + 0.6, m.grow + 2.4, K.ease.out);
      const kp = [[m.zero, hMax], [m.zero + d.zero * 0.2, hMax], [m.zero + d.zero * 0.34, 0.5], [m.zero + d.zero * 0.5, 0.3], [m.zero + d.zero * 0.66, 0.1], [m.zero + d.zero * 0.82, 0.02], [m.zero + d.zero * 0.94, 0.02]];
      return K.keys(kp, lt, K.ease.io);
    };
    const sq = mk(layer);
    const old = el('rect', { x: sx, y: sy, width: tU * u, height: tU * u, fill: 'rgba(47,123,255,0.22)', stroke: K.C.d, 'stroke-width': 6 }, sq);
    for (let i = 1; i < tU; i++) { el('line', { x1: sx + i * u, y1: sy, x2: sx + i * u, y2: sy + tU * u, stroke: K.C.dl, 'stroke-width': 2.5 }, sq); el('line', { x1: sx, y1: sy + i * u, x2: sx + tU * u, y2: sy + i * u, stroke: K.C.dl, 'stroke-width': 2.5 }, sq); }
    const t2 = K.rich(sq, sx + (tU * u) / 2, sy + (tU * u) / 2 + 30, [{ t: 't²', c: K.C.d }], { size: isV ? 84 : 110, anchor: 'middle', weight: 800 });
    const labT = T(sq, sx + (tU * u) / 2, sy - 20, 't', { size: 46, anchor: 'middle', fill: K.C.t }); const labTl = T(sq, sx - 26, sy + (tU * u) / 2 + 14, 't', { size: 46, anchor: 'middle', fill: K.C.t });
    const arT = el('line', { x1: sx, y1: sy - 8, x2: sx + tU * u, y2: sy - 8, stroke: K.C.t, 'stroke-width': 4 }, sq); const arL = el('line', { x1: sx - 8, y1: sy, x2: sx - 8, y2: sy + tU * u, stroke: K.C.t, 'stroke-width': 4 }, sq);
    const areaTag = T(layer, sx + (tU * u) / 2, sy + tU * u + (isV ? 62 : 64), 'क्षेत्रफल = t × t = t²', { size: isV ? 36 : 40, anchor: 'middle', fill: K.C.d });
    const R1 = el('rect', { fill: 'rgba(255,77,109,0.60)', stroke: K.C.v, 'stroke-width': 4 }, layer), R2 = el('rect', { fill: 'rgba(255,77,109,0.38)', stroke: K.C.v, 'stroke-width': 4 }, layer), R3 = el('rect', { fill: 'rgba(155,92,255,0.70)', stroke: K.C.h, 'stroke-width': 4 }, layer);
    const lab1 = T(layer, 0, 0, 't·h', { size: isV ? 36 : 42, fill: K.C.v }), lab2 = T(layer, 0, 0, 't·h', { size: isV ? 36 : 42, fill: K.C.v, anchor: 'middle' }), lab3 = T(layer, 0, 0, 'h²', { size: isV ? 38 : 44, fill: K.C.h });
    const labH = T(layer, 0, 0, 'h', { size: 46, anchor: 'middle', fill: K.C.h }), labHl = T(layer, 0, 0, 'h', { size: 46, anchor: 'middle', fill: K.C.h });
    const hv = T(layer, sx, sy + tU * u + hMax * u + (isV ? 78 : 92), '', { size: isV ? 34 : 38, fill: K.C.ink2, weight: 700 });
    const big = T(layer, isV ? B.w / 2 : 360, isV ? 36 : 32, '(समझने के लिए h को बड़ा दिखाया है)', { size: isV ? 26 : 28, anchor: 'middle', fill: K.C.ink2, weight: 600 });
    // legend cards (right side, shown while the diagram is built; replaced by equations at 'eq')
    const lgd = mk(layer); const LX = isV ? 18 : 700, LW = isV ? 936 : 780, LH = isV ? 58 : 84, LY = isV ? 548 : 60, LG = isV ? 8 : 18;
    const legendDefs = [['t²', 'पुराना क्षेत्रफल (भुजा t)', K.C.d, 'sq', 0], ['t·h', 'दायाँ आयत: t × h', K.C.v, 'parts', 0], ['t·h', 'नीचे का आयत: t × h', K.C.v, 'parts', 1.2], ['h²', 'छोटा वर्ग: h × h', K.C.h, 'parts', 2.4]];
    const legend = legendDefs.map(([sym, txt, col, step, dl], i) => { const gg = mk(lgd); const y = LY + i * (LH + LG); el('rect', { x: LX, y, width: LW, height: LH, rx: 16, fill: '#fff', stroke: col, 'stroke-width': 4 }, gg); el('rect', { x: LX, y, width: LH * 1.5, height: LH, rx: 16, fill: col }, gg);
      T(gg, LX + LH * 0.75, y + LH * 0.68, sym, { size: LH * 0.56, anchor: 'middle', fill: '#fff', weight: 800 }); T(gg, LX + LH * 1.75, y + LH * 0.65, txt, { size: isV ? 30 : 34, fill: K.C.ink, weight: 700 }); return { gg, step, dl }; });
    // equations
    const eg = mk(layer); const efs = isV ? 42 : 52; const ey = (k) => E.y0 + k;
    const mkEq = (y, parts, w = E.w, h = efs * 1.45, fill = '#f6f9ff', stroke = 'none') => { const gg = mk(eg); card(gg, E.x, y - efs * 0.95, w, h, fill, stroke, 16, 4); const tx = K.rich(gg, E.x + 22, y, parts, { size: efs, weight: 800 }); return { gg, tx }; };
    const sl = isV ? [0, 54, 108, 178, 232, 292, 352, 408] : [20, 90, 160, 255, 325, 410, 475, 560];
    const eqa = mkEq(ey(sl[0]), [{ t: '(t + h)² − t²', c: K.C.d }]);
    const eqb = mkEq(ey(sl[1]), [{ t: '= ', c: K.C.ink }, { t: 't·h', c: K.C.v }, { t: ' + ', c: K.C.ink }, { t: 't·h', c: K.C.v }, { t: ' + ', c: K.C.ink }, { t: 'h²', c: K.C.h }]);
    const eqc = mkEq(ey(sl[2]), [{ t: '= ', c: K.C.ink }, { t: '2th', c: K.C.v, id: 'a' }, { t: ' + ', c: K.C.ink }, { t: 'h²', c: K.C.h, id: 'b' }], E.w, efs * 1.45, '#fff7d6', K.C.gold);
    const note = T(eg, E.x + E.w - 14, ey(sl[3]) - 2, 'स्पीड = बदलाव ÷ टाइम का अंतर (h)', { size: isV ? 24 : 26, anchor: 'end', fill: K.C.ink2, weight: 600 });
    const eqd = mkEq(ey(sl[3]), [{ t: '(2th + h²) ÷ h', c: K.C.ink }]);
    const eqe = mkEq(ey(sl[4]), [{ t: '= ', c: K.C.ink }, { t: '2t', c: K.C.v }, { t: ' + ', c: K.C.ink }, { t: 'h', c: K.C.h, id: 'h' }], E.w, efs * 1.45, '#fff0f3', K.C.v);
    const eqf = mkEq(ey(sl[5]), [{ t: 't = 3: 2t + h = 6 + ', c: K.C.ink }, { t: 'h', c: K.C.h }, { t: ' = ', c: K.C.ink }, { t: '6.80', c: K.C.v, id: 'val' }]);
    const eqg = mkEq(ey(sl[6]), [{ t: 'h → 0 :  2t + h  →  ', c: K.C.ink }, { t: '2t', c: K.C.v, id: 'r' }]);
    const eqh = mkEq(ey(sl[7]), [{ t: 'v(3) = 2 × 3 = ', c: K.C.ink }, { t: '6 m/s', c: K.C.ok, id: 'x' }], E.w, efs * 1.5, '#e8fff3', K.C.ok);
    const vt = T(eg, E.x + E.w - 14, ey(sl[6]) - efs * 0.1, 'v(t) = 2t', { size: efs, anchor: 'end', fill: K.C.ok, weight: 800 });
    return {
      update(lt) {
        const hh = hFn(lt); const hu = hh * u; const tp = tU * u; const ex = K.p(lt, m.parts, m.parts + 1.0, K.ease.out) * (1 - K.p(lt, m.areas + 4, m.areas + 5.5)) ; const gap = 16 * ex;
        const sqOn = K.p(lt, m.sq, m.sq + 0.9); K.show(sq, K.p(lt, m.why + 1.5, m.why + 2.5) * 1); K.show(areaTag, K.p(lt, m.sq, m.sq + 0.8) * (1 - K.p(lt, m.grow + 1.5, m.grow + 2.3)));
        t2.setAttribute('opacity', 1 - 0.0); K.show(t2, 1 - 0.55 * K.p(lt, m.grow + 1, m.grow + 2));
        K.show(labT, 1); K.show(arT, 1); K.show(arL, 1); K.show(labTl, 1);
        const on = hh > 0.003 ? 1 : 0;
        set(R1, { x: sx + tp + gap, y: sy, width: Math.max(hu, 0.01), height: tp }); set(R2, { x: sx, y: sy + tp + gap, width: tp, height: Math.max(hu, 0.01) }); set(R3, { x: sx + tp + gap * 1.6, y: sy + tp + gap * 1.6, width: Math.max(hu, 0.01), height: Math.max(hu, 0.01) });
        [R1, R2, R3].forEach((r) => r.setAttribute('opacity', on)); [R1, R2, R3].forEach((r) => r.setAttribute('display', hh > 0.012 ? 'inline' : 'none'));
        const tl = K.p(lt, m.areas, m.areas + 0.8); const lOn = hh > 0.18 ? 1 : 0;
        set(lab1, { x: sx + tp + hu + gap + 14, y: sy + tp / 2 + 10 }); K.show(lab1, tl * lOn); set(lab2, { x: sx + tp / 2, y: sy + tp + hu + gap + 46 }); K.show(lab2, tl * lOn); set(lab3, { x: sx + tp + hu + gap * 1.6 + 14, y: sy + tp + hu + gap * 1.6 + 10 }); K.show(lab3, tl * lOn);
        set(labH, { x: sx + tp + hu / 2 + gap, y: sy - 20 }); K.show(labH, on * K.p(lt, m.grow + 1.8, m.grow + 2.6) * (hh > 0.18 ? 1 : 0)); set(labHl, { x: sx - 26, y: sy + tp + hu / 2 + gap + 14 }); K.show(labHl, on * K.p(lt, m.grow + 1.8, m.grow + 2.6) * (hh > 0.18 ? 1 : 0));
        K.show(big, K.p(lt, m.grow + 1.8, m.grow + 2.8) * (1 - K.p(lt, m.zero - 0.5, m.zero)));
        hv.textContent = lt >= m.zero ? 'h = ' + (hh < 0.03 ? '0.01' : K.fmt(hh, 1)) : ''; K.show(hv, K.p(lt, m.zero, m.zero + 0.5));
        legend.forEach((l) => K.show(l.gg, K.p(lt, m[l.step] + l.dl + 0.3, m[l.step] + l.dl + 1.0) * (1 - K.p(lt, m.eq - 0.1, m.eq + 0.5))));
        K.show(eqa.gg, K.p(lt, m.eq + 0.2, m.eq + 0.9)); K.show(eqb.gg, K.p(lt, m.eq + d.eq * 0.38, m.eq + d.eq * 0.38 + 0.7)); K.show(eqc.gg, K.p(lt, m.eq + d.eq * 0.68, m.eq + d.eq * 0.68 + 0.7));
        K.hl(eqc.tx.spans.a, lt > m.areas + d.areas * 0.3 && lt < m.eq ? 0.8 : 0); K.hl(eqc.tx.spans.b, 0);
        K.show(note, K.p(lt, m.div, m.div + 0.7)); K.show(eqd.gg, K.p(lt, m.div + 0.3, m.div + 1.0)); K.show(eqe.gg, K.p(lt, m.div + d.div * 0.55, m.div + d.div * 0.55 + 0.7));
        const hz = lt >= m.zero ? Math.max(hh, 0.0) : 0; eqf.tx.spans.val.textContent = K.fmt(6 + (hh < 0.03 ? 0.01 : hh), hh < 0.03 ? 2 : 2); eqf.tx.spans[2].textContent = hh < 0.03 ? '0.01' : K.fmt(hh, 1);
        K.show(eqf.gg, K.p(lt, m.zero, m.zero + 0.7) * (1 - K.p(lt, m.two, m.two + 0.5)));
        K.show(eqg.gg, K.p(lt, m.two, m.two + 0.8)); K.show(vt, K.p(lt, m.two + 1.4, m.two + 2.1)); K.hl(eqg.tx.spans.r, lt > m.two + 2.0 ? 0.85 : 0);
        K.show(eqh.gg, K.p(lt, m.v3, m.v3 + 0.9)); K.hl(eqh.tx.spans.x, lt > m.v3 + 1.2 ? 0.85 : 0);
        // dim older lines when final result shown
        eg.setAttribute('opacity', 1);
        [eqa, eqb, eqc, eqd, eqe].forEach((e) => { if (lt > m.two) e.gg.setAttribute('opacity', (parseFloat(e.gg.getAttribute('opacity') || 1) * (1 - 0.5 * K.p(lt, m.two, m.two + 0.8))).toFixed(3)); });
        const pointing = lt < m.sq ? 0.5 : lt < m.eq ? 0.85 : 0.6;
        return { point: pointing, moods: [{ mood: lt > m.zero + 4 ? 'wow' : 'curious', bubble: lt > m.why && lt < m.why + 3 ? '?' : lt > m.v3 + 1 ? '!' : null }, { mood: lt > m.v3 ? 'happy' : 'neutral', hand: lt > m.v3 + 2 }],
          cam: null };
      },
    };
  };

  /* ---------------- Scene 6: Why integration works ---------------- */
  SC.integ = ({ layer, B, isV, m, d, dur, K }) => {
    const GA = isV ? { x: 110, y: 44, w: 780, h: 376 } : { x: 90, y: 46, w: 830, h: 424 };
    const A = K.Axes(layer, { ...GA, xr: [0, 3.6], yr: [0, 8], xt: [0, 1, 2, 3], yt: [0, 2, 4, 6, 8], xlab: 't (सेकंड)', ylab: 'v (m/s)', ycolor: K.C.v, fs: isV ? 24 : 26 });
    const full = el('path', { d: `M${A.X(0)} ${A.Y(0)}L${A.X(3)} ${A.Y(0)}L${A.X(3)} ${A.Y(6)}Z`, fill: 'rgba(47,123,255,0.35)' }, A.layer);
    const poolA = [], poolB = []; for (let i = 0; i < 150; i++) { poolA.push(el('rect', { fill: 'rgba(255,165,31,0.55)', stroke: '#fff', 'stroke-width': 1.2 }, A.layer)); poolB.push(el('rect', { fill: 'rgba(255,165,31,0.55)', stroke: '#fff', 'stroke-width': 1.2 }, A.layer)); }
    const line = el('line', { x1: A.X(0), y1: A.Y(0), x2: A.X(3.6), y2: A.Y(7.2), stroke: K.C.v, 'stroke-width': 7, 'stroke-linecap': 'round' }, A.layer);
    el('line', { x1: A.X(3), y1: A.Y(0), x2: A.X(3), y2: A.Y(6), stroke: K.C.ink, 'stroke-width': 3, 'stroke-dasharray': '8 6' }, A.layer);
    T(layer, A.X(2.1), A.Y(5.2), 'v(t) = 2t', { size: isV ? 34 : 38, anchor: 'start', fill: K.C.v });
    const demo = el('g', {}, A.layer); el('rect', { x: A.X(1), y: A.Y(2), width: A.X(1.3) - A.X(1), height: A.Y(0) - A.Y(2), fill: 'rgba(24,178,107,0.75)', stroke: K.C.ok, 'stroke-width': 4 }, demo);
    const demoT = T(layer, A.X(1.15), A.Y(2) - 60, '', { size: isV ? 28 : 30, anchor: 'start', fill: K.C.ok }); demoT.innerHTML = '<tspan>स्पीड × टाइम</tspan><tspan x="' + (A.X(1.15)) + '" dy="34">2 × 0.3 = 0.6 m</tspan>';
    const area9 = T(layer, A.X(1.75), A.Y(1.5), '', { size: isV ? 56 : 64, anchor: 'middle', fill: K.C.d, weight: 800 }); area9.textContent = 'क्षेत्रफल = 9 m';
    // right/lower panel
    const P = isV ? { x: 20, y: 500, w: 932, h: 340 } : { x: 990, y: 30, w: 482, h: 500 }; const pg = mk(layer); card(pg, P.x, P.y, P.w, P.h, '#fff', K.C.grid, 22);
    const rfs = isV ? 38 : 36;
    const rn = K.rich(pg, P.x + 26, P.y + (isV ? 66 : 74), [{ t: 'आयतों की संख्या  n = ', c: K.C.ink }, { t: '3', c: K.C.t, id: 'n' }], { size: rfs, weight: 800 });
    const rw_ = K.rich(pg, P.x + 26, P.y + (isV ? 134 : 150), [{ t: 'हर आयत की चौड़ाई = ', c: K.C.ink }, { t: '1 s', c: K.C.t, id: 'w' }], { size: rfs, weight: 800 });
    const rs = K.rich(pg, P.x + 26, P.y + (isV ? 202 : 226), [{ t: 'जोड़ = ', c: K.C.ink }, { t: '6 m', c: K.C.d, id: 's' }], { size: rfs + 6, weight: 800 });
    const rsub = T(pg, P.x + 26, P.y + (isV ? 246 : 286), '0 + 2 + 4', { size: isV ? 28 : 32, fill: K.C.ink2, weight: 600 });
    const gbx = P.x + 26, gby = P.y + P.h - (isV ? 40 : 62), gbw = P.w - 52;
    el('rect', { x: gbx, y: gby, width: gbw, height: 26, rx: 13, fill: '#e9f0ff' }, pg); const gfill = el('rect', { x: gbx, y: gby, width: 10, height: 26, rx: 13, fill: K.C.d }, pg); T(pg, gbx + gbw, gby - 10, '9 m', { size: 28, anchor: 'end', fill: K.C.ink2 }); T(pg, gbx, gby - 10, '0', { size: 28, anchor: 'start', fill: K.C.ink2 });
    const rdG = mk(pg);
    // calc
    const cg = mk(layer); card(cg, P.x, P.y, P.w, P.h, '#fff', K.C.ok, 22, 4);
    const cx = P.x + 30, cy = P.y + (isV ? 92 : 92); integralSign(cg, cx + 28, cy, isV ? 1.1 : 1.1, K.C.d); T(cg, cx + 54, cy - 44, '3', { size: 28, fill: K.C.ink2 }); T(cg, cx + 30, cy + 58, '0', { size: 28, fill: K.C.ink2 });
    T(cg, cx + 92, cy + 14, '2t dt', { size: isV ? 56 : 60, fill: K.C.v, weight: 800 }); T(cg, cx + (isV ? 330 : 296), cy + 12, '(0 से 3 तक)', { size: 28, fill: K.C.ink2, weight: 600 });
    const cl2 = mk(cg), cl3 = mk(cg); K.rich(cl2, cx, cy + (isV ? 128 : 134), [{ t: '= ', c: K.C.ink }, { t: '3²', c: K.C.d }, { t: ' − ', c: K.C.ink }, { t: '0²', c: K.C.d }], { size: isV ? 62 : 62, weight: 800 });
    const c3 = K.rich(cl3, cx, cy + (isV ? 215 : 222), [{ t: '= 9 − 0 = ', c: K.C.ink }, { t: '9 मीटर', c: K.C.ok, id: 'r' }], { size: isV ? 62 : 62, weight: 800 });
    // relation diagram (whyint)
    const dg = mk(layer); const dgY = isV ? 880 : P.y + 300;
    // (drawn in the calc card lower part for landscape; vertical uses bottom strip)
    const rel = mk(layer); if (!isV) { card(rel, P.x + 20, P.y + 318, P.w - 40, 170, '#f6f9ff', K.C.grid, 16);
      K.rich(rel, P.x + 40, P.y + 372, [{ t: 't²', c: K.C.d }, { t: '  ──▶  ', c: K.C.ink }, { t: '2t', c: K.C.v }], { size: 40, weight: 800 }); T(rel, P.x + 330, P.y + 366, 'डिफरेंशिएशन', { size: 26, fill: K.C.v });
      K.rich(rel, P.x + 40, P.y + 440, [{ t: '2t', c: K.C.v }, { t: '  ──▶  ', c: K.C.ink }, { t: 't²', c: K.C.d }], { size: 40, weight: 800 }); T(rel, P.x + 330, P.y + 434, 'इंटीग्रेशन', { size: 26, fill: K.C.d }); }
    // road strip with car (9 m)
    const S = isV ? { x: 0, y: 870, w: B.w, h: 110 } : { x: 0, y: 545, w: B.w, h: 90 }; const sg = mk(layer); card(sg, S.x + 4, S.y, S.w - 8, S.h - 6, '#eaf2ff', K.C.grid, 18);
    const sx0 = 70, spx = (S.w - 220) / 9; const sY = S.y + S.h - 28; el('rect', { x: 24, y: sY - 3, width: S.w - 48, height: 10, rx: 5, fill: '#3a4160' }, sg); for (let k = 0; k <= 9; k++) { el('line', { x1: sx0 + k * spx, y1: sY - 3, x2: sx0 + k * spx, y2: sY - 16, stroke: K.C.ink, 'stroke-width': 3 }, sg); if (k % 3 === 0) T(sg, sx0 + k * spx, S.y + 22, k + ' m', { size: 22, anchor: 'middle', fill: K.C.ink2, weight: 600 }); }
    const car = K.Car(sg, isV ? 0.38 : 0.34); const flag = T(sg, sx0 + 9 * spx + 40, sY - 20, '9 m ✓', { size: 28, anchor: 'start', fill: K.C.ok });
    const stages = [[3, m.n3], [6, m.r6], [12, m.r12], [30, m.r30], [150, m.r150]];
    const layout = (pool, n) => { const w = 3 / n; for (let i = 0; i < 150; i++) { const r = pool[i]; if (i < n) { const x0 = i * w, h0 = 2 * x0; set(r, { x: A.X(x0), y: A.Y(h0), width: Math.max(A.X(w) - A.X(0) - (n > 40 ? 0.3 : 0.6), 0.2), height: Math.max(A.Y(0) - A.Y(h0), 0), display: 'inline' }); } else r.setAttribute('display', 'none'); } };
    let lastSt = -1;
    return {
      update(lt) {
        // active stage
        let si = -1; stages.forEach((s, i) => { if (lt >= s[1]) si = i; });
        if (si !== lastSt) { if (si >= 0) { layout(si % 2 === 0 ? poolA : poolB, stages[si][0]); } lastSt = si; }
        const prevPool = si > 0 ? (((si - 1) % 2 === 0) ? poolA : poolB) : null; const curPool = si >= 0 ? (si % 2 === 0 ? poolA : poolB) : null;
        const fadeIn = si >= 0 ? K.p(lt, stages[si][1], stages[si][1] + 0.9, K.ease.out) : 0;
        if (si >= 0) { const rr = curPool.slice(0, stages[si][0]); const op = fadeIn; poolA.concat(poolB).forEach((r) => r.setAttribute('opacity', 0)); if (prevPool) { const n0 = stages[si - 1][0]; prevPool.slice(0, n0).forEach((r) => r.setAttribute('opacity', (1 - fadeIn).toFixed(3))); } rr.forEach((r) => r.setAttribute('opacity', op.toFixed(3))); }
        else poolA.concat(poolB).forEach((r) => r.setAttribute('opacity', 0));
        const sumOn = K.p(lt, m.sum, m.sum + 1.2); K.show(full, sumOn); K.show(area9, K.p(lt, m.sum + 0.8, m.sum + 1.6));
        if (lt >= m.sum) poolA.concat(poolB).forEach((r) => r.setAttribute('opacity', (parseFloat(r.getAttribute('opacity')) * (1 - sumOn)).toFixed(3)));
        const dm = K.p(lt, m.rect + 0.6, m.rect + 1.4) * (1 - K.p(lt, m.n3 - 0.2, m.n3 + 0.4)); K.show(demo, dm); K.show(demoT, dm);
        // readouts
        const n = si >= 0 ? stages[si][0] : 0; const wdt = n ? 3 / n : 0; const sum = n ? (9 * (n - 1)) / n : 0;
        rn.spans.n.textContent = n || '–'; rw_.spans.w.textContent = n ? K.fmtT(+wdt.toPrecision(3)) + ' s' : '–'; rs.spans.s.textContent = n ? K.fmt(sum, n >= 100 ? 2 : n === 3 ? 0 : 2).replace(/\.?0+$/, '') + ' m' : '–';
        rsub.textContent = n === 3 ? '0 + 2 + 4' : n ? '≈ 9 के पास पहुँच रहे हैं' : ''; K.hl(rs.spans.s, n === 150 ? 0.0 : 0);
        gfill.setAttribute('width', Math.max(10, gbw * (sum / 9)).toFixed(1));
        const showR = K.p(lt, m.rect, m.rect + 0.8) * (1 - K.p(lt, m.calc - 0.3, m.calc + 0.4)); K.show(pg, showR);
        K.show(cg, K.p(lt, m.calc, m.calc + 0.8)); K.show(cl2, K.p(lt, m.calc + 0.9, m.calc + 1.6)); K.show(cl3, K.p(lt, m.calc + d.calc * 0.55, m.calc + d.calc * 0.55 + 0.8)); K.hl(c3.spans.r, lt > m.whyint ? 0.9 : 0);
        K.show(rel, K.p(lt, m.whyint, m.whyint + 0.9)); K.show(sg, K.p(lt, m.whyint, m.whyint + 0.9));
        const cs = K.p(lt, m.whyint + 0.6, m.whyint + d.whyint - 0.8, K.ease.io); const cdist = 9 * cs * cs * 0 + 9 * (cs); car.update(sx0 + cdist * spx, sY - 6, (cdist * spx) / 21 * 57.3, 0); K.show(flag, K.p(lt, m.whyint + d.whyint - 1.4, m.whyint + d.whyint - 0.6));
        return { point: lt < m.rect ? 0.55 : 0.8, moods: [{ mood: lt > m.sum ? 'wow' : 'neutral', bubble: lt > m.n3 && lt < m.more ? '?' : null }, { mood: lt > m.calc ? 'happy' : 'curious', hand: lt > m.r150 }],
          cam: null };
      },
    };
  };

  /* ---------------- Scene 7: Final comparison ---------------- */
  SC.final = ({ layer, B, isV, m, d, dur, K }) => {
    const PL = isV ? { x: 12, y: 8, w: B.w - 24, h: 395 } : { x: 10, y: 8, w: 722, h: 470 }; const PR = isV ? { x: 12, y: 418, w: B.w - 24, h: 395 } : { x: 760, y: 8, w: 722, h: 470 };
    const panels = mk(layer);
    const mkPanel = (P, col, title, sub) => { const gg = mk(panels); card(gg, P.x, P.y, P.w, P.h, '#fff', col, 24, 5); el('path', { d: `M${P.x} ${P.y + 76}V${P.y + 24}Q${P.x} ${P.y} ${P.x + 24} ${P.y}H${P.x + P.w - 24}Q${P.x + P.w} ${P.y} ${P.x + P.w} ${P.y + 24}V${P.y + 76}Z`, fill: col }, gg);
      T(gg, P.x + 28, P.y + 54, title, { size: isV ? 40 : 44, fill: '#fff', weight: 800 }); T(gg, P.x + P.w - 24, P.y + 54, sub, { size: isV ? 26 : 28, anchor: 'end', fill: 'rgba(255,255,255,.92)', weight: 600 }); return gg; };
    mkPanel(PL, K.C.v, 'डिफरेंशिएशन', 'कितनी तेज़ी से बदल रहा है'); mkPanel(PR, K.C.d, 'इंटीग्रेशन', 'टुकड़े जोड़कर कुल हिसाब');
    // left mini graph
    const LA = K.Axes(layer, { x: PL.x + 70, y: PL.y + 110, w: PL.w - (isV ? 420 : 110), h: PL.h - (isV ? 190 : 250), xr: [0, 4], yr: [0, 16], xt: [0, 1, 2, 3, 4], yt: [0, 8, 16], xlab: 't', ylab: 's', fs: 22 });
    el('path', { d: K.path(LA, (t) => t * t, 0, 4, 60), fill: 'none', stroke: K.C.d, 'stroke-width': 6 }, LA.layer);
    const tl = el('path', { fill: 'none', stroke: K.C.v, 'stroke-width': 5 }, LA.layer), td = el('circle', { r: 11, fill: K.C.gold, stroke: K.C.ink, 'stroke-width': 3 }, LA.layer);
    const lread = K.rich(layer, isV ? PL.x + PL.w - 330 : PL.x + 30, isV ? PL.y + 200 : PL.y + PL.h - 18, [{ t: 'स्पीड = 2t = ', c: K.C.ink }, { t: '0', c: K.C.v, id: 'v' }, { t: ' m/s', c: K.C.v }], { size: isV ? 34 : 40, weight: 800 });
    // right mini graph
    const RA = K.Axes(layer, { x: PR.x + 70, y: PR.y + 110, w: PR.w - (isV ? 420 : 110), h: PR.h - (isV ? 190 : 250), xr: [0, 3.6], yr: [0, 8], xt: [0, 1, 2, 3], yt: [0, 4, 8], xlab: 't', ylab: 'v', ycolor: K.C.v, fs: 22 });
    const rp = []; for (let i = 0; i < 60; i++) rp.push(el('rect', { fill: 'rgba(255,165,31,0.6)', stroke: '#fff', 'stroke-width': 1 }, RA.layer));
    el('line', { x1: RA.X(0), y1: RA.Y(0), x2: RA.X(3.6), y2: RA.Y(7.2), stroke: K.C.v, 'stroke-width': 6 }, RA.layer);
    const rread = K.rich(layer, isV ? PR.x + PR.w - 330 : PR.x + 30, isV ? PR.y + 200 : PR.y + PR.h - 18, [{ t: 'जोड़ ≈ ', c: K.C.ink }, { t: '0', c: K.C.d, id: 's' }, { t: ' m', c: K.C.d }], { size: isV ? 34 : 40, weight: 800 });
    // inverse band
    const band = mk(layer); const BY = isV ? 826 : 492; const bh = isV ? 140 : 140; card(band, 10, BY, B.w - 20, bh, '#fffbe6', K.C.gold, 22, 4);
    const bcx = B.w / 2; const bF = K.rich(band, isV ? 40 : 120, BY + (isV ? 62 : 78), [{ t: 's(t) = t²', c: K.C.d }], { size: isV ? 46 : 58, weight: 800 }); const bV = K.rich(band, isV ? B.w - 40 : B.w - 120, BY + (isV ? 62 : 78), [{ t: 'v(t) = 2t', c: K.C.v }], { size: isV ? 46 : 58, weight: 800, anchor: 'end' });
    const a1 = K.arrow(band, { color: K.C.v, w: 7 }), a2 = K.arrow(band, { color: K.C.d, w: 7 });
    const l1 = T(band, bcx, BY + (isV ? 38 : 48), 'डिफरेंशिएशन', { size: isV ? 28 : 32, anchor: 'middle', fill: K.C.v }), l2 = T(band, bcx, BY + (isV ? 128 : 124), 'इंटीग्रेशन', { size: isV ? 28 : 32, anchor: 'middle', fill: K.C.d });
    a1.set(isV ? 330 : 520, BY + (isV ? 62 : 70), isV ? B.w - 330 : B.w - 520, BY + (isV ? 62 : 70)); a2.set(isV ? B.w - 330 : B.w - 520, BY + (isV ? 98 : 100), isV ? 330 : 520, BY + (isV ? 98 : 100));
    // summary: three animated "recipe" cards + celebration
    const sm = mk(layer); card(sm, 0, 0, B.w, B.h, 'rgba(255,255,255,0.97)', 'none', 0);
    const cardsData = [['१', ['छोटा बदलाव', 'लो'], K.C.t], ['२', ['बदलाव ÷ टाइम', 'निकालो'], K.C.v], ['३', ['बदलाव को शून्य', 'के पास ले जाओ'], K.C.ok]];
    const cw = isV ? B.w - 60 : (B.w - 100) / 3, ch = isV ? 214 : 330;
    const sc = cardsData.map(([n, lines, col], i) => { const gg = mk(sm); const x = isV ? 30 : 20 + i * (cw + 30), y = isV ? 22 + i * (ch + 14) : 24; card(gg, x, y, cw, ch, '#fff', col, 26, 6);
      el('circle', { cx: x + 52, cy: y + 52, r: 34, fill: col }, gg); T(gg, x + 52, y + 66, n, { size: 42, anchor: 'middle', fill: '#fff' });
      lines.forEach((ln, k) => T(gg, isV ? x + 112 : x + cw / 2, isV ? y + 74 + k * 50 : y + 128 + k * 50, ln, { size: isV ? 42 : 40, anchor: isV ? 'start' : 'middle', fill: K.C.ink }));
      return { gg, x, y, col, cw, ch, icx: isV ? x + cw * 0.7 : x + cw / 2, icy: isV ? y + ch * 0.62 : y + 270 }; });
    const i1 = mk(sm), i2g = mk(sm), i3 = mk(sm);
    const i1a = el('rect', { height: 16, rx: 8, fill: K.C.t }, i1), i1l = el('rect', { width: 8, height: 44, rx: 4, fill: K.C.t }, i1), i1r = el('rect', { width: 8, height: 44, rx: 4, fill: K.C.t }, i1), i1b = T(i1, 0, 0, 'h', { size: 36, anchor: 'middle', fill: K.C.t });
    const i2 = K.rich(i2g, 0, 0, [{ t: 'बदलाव', c: K.C.d }, { t: ' ÷ ', c: K.C.ink }, { t: 'टाइम', c: K.C.t }], { size: 40, anchor: 'middle', weight: 800 });
    const i3a = el('rect', { height: 16, rx: 8, fill: K.C.ok }, i3), i3l = el('rect', { width: 8, height: 44, rx: 4, fill: K.C.ok }, i3), i3r = el('rect', { width: 8, height: 44, rx: 4, fill: K.C.ok }, i3), i3b = T(i3, 0, 0, 'h → 0', { size: 40, anchor: 'middle', fill: K.C.ok });
    const final = T(layer, B.w / 2, isV ? B.h - 70 : B.h - 56, 'शाबाश!', { size: isV ? 120 : 130, anchor: 'middle', fill: K.C.v, weight: 800 });
    const conf = []; for (let i = 0; i < 46; i++) conf.push(el('rect', { width: 14, height: 22, rx: 3, fill: [K.C.v, K.C.t, K.C.d, K.C.h, K.C.ok, K.C.gold][i % 6] }, layer));
    return {
      update(lt) {
        const tpa = K.p(lt, m.side, m.side + 1.0); const sp = K.keys([[m.side, 0.6], [m.side + 24, 3.5]], lt, K.ease.lin); const tt = 0.5 + 3 * (0.5 - 0.5 * Math.cos(Math.max(0, lt - m.side) * 0.55));
        const v = 2 * tt, sx0 = tt * tt; tl.setAttribute('d', K.lineSlope(LA, tt, sx0, v)); set(td, { cx: LA.X(tt), cy: LA.Y(sx0) }); lread.spans.v.textContent = K.fmt(v, 1);
        const n = Math.round(Math.exp(K.lerp(Math.log(3), Math.log(60), 0.5 - 0.5 * Math.cos(Math.max(0, lt - m.side) * 0.38)))); const w = 3 / n; let sum = 0;
        rp.forEach((r, i) => { if (i < n) { const x0 = i * w, h0 = 2 * x0; sum += w * h0; set(r, { x: RA.X(x0), y: RA.Y(h0), width: Math.max(RA.X(w) - RA.X(0) - 0.5, 0.3), height: Math.max(RA.Y(0) - RA.Y(h0), 0), display: 'inline' }); } else r.setAttribute('display', 'none'); });
        rread.spans.s.textContent = K.fmt(sum, 2);
        const sumP = K.p(lt, m.sum, m.sum + 1.0); const hide = 1 - sumP;
        const inv = K.p(lt, m.dif, m.dif + 0.9) * hide; K.show(band, inv); K.show(a1.g, K.p(lt, m.inv, m.inv + 0.8)); K.show(a2.g, K.p(lt, m.inv + 0.4, m.inv + 1.2)); K.show(l1, K.p(lt, m.inv, m.inv + 0.8)); K.show(l2, K.p(lt, m.inv + 0.4, m.inv + 1.2));
        K.show(panels, hide); [LA.g, RA.g, lread, rread, tl, td].forEach((e) => K.show(e, hide)); K.show(LA.layer, hide); K.show(RA.layer, hide);
        const flash = (id, a) => 0;
        // summary cards
        K.show(sm, sumP);
        sc.forEach((c, i) => { K.show(c.gg, K.p(lt, m.sum + 0.5 + i * 1.4, m.sum + 1.2 + i * 1.4)); });
        const ph = Math.max(0, lt - m.sum);
        { const c = sc[0], gap = 70 + 90 * (0.5 - 0.5 * Math.cos(ph * 1.6)); set(i1a, { x: c.icx - gap / 2, y: c.icy - 8, width: gap }); set(i1l, { x: c.icx - gap / 2 - 4, y: c.icy - 22 }); set(i1r, { x: c.icx + gap / 2 - 4, y: c.icy - 22 }); set(i1b, { x: c.icx, y: c.icy - 34 }); K.show(i1, K.p(lt, m.sum + 1.0, m.sum + 1.6)); }
        { const c = sc[1]; set(i2, { x: c.icx, y: c.icy + 12 }); K.show(i2g, K.p(lt, m.sum + 2.4, m.sum + 3.0)); }
        { const c = sc[2], fr = (ph * 0.55) % 3.2, gap = Math.max(4, 180 * Math.pow(0.22, fr)); set(i3a, { x: c.icx - 90, y: c.icy - 8, width: gap }); set(i3l, { x: c.icx - 94, y: c.icy - 22 }); set(i3r, { x: c.icx - 90 + gap - 4, y: c.icy - 22 }); set(i3b, { x: c.icx, y: c.icy + 56 }); K.show(i3, K.p(lt, m.sum + 3.8, m.sum + 4.4)); }
        const fin = K.p(lt, m.sum + 5.2, m.sum + 6.4, K.ease.back); K.show(final, fin); final.setAttribute('transform', `translate(${B.w / 2} ${B.h / 2 + 0}) scale(${(0.6 + 0.4 * fin).toFixed(3)}) translate(${-B.w / 2} ${-(B.h / 2)})`);
        final.setAttribute('y', isV ? B.h - 90 : B.h - 75);
        conf.forEach((c, i) => { const t0 = m.sum + 5.4; const e = lt - t0 - (i % 7) * 0.12; if (e < 0) { c.setAttribute('display', 'none'); return; } const x = ((i * 137) % B.w) + 30 * Math.sin(e * 3 + i); const y = -30 + e * (120 + (i % 5) * 36); c.setAttribute('display', y < B.h + 30 ? 'inline' : 'none'); c.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(e * 240 + i * 40) % 360})`); });
        return { point: lt < m.sum ? 0.55 : 0.2, moods: [{ mood: lt > m.sum ? 'happy' : 'neutral', hand: lt > m.sum + 4 }, { mood: lt > m.sum ? 'happy' : 'wow', hand: lt > m.sum + 4.5 }], cam: null };
      },
    };
  };
})(window);
