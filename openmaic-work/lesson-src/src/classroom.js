/* Virtual classroom: lit room, wall clock, window, teacher, two classmates. All poses are pure functions of time. */
(function (g) {
  const K = g.LessonKit; const { el, set, clamp } = K;

  function room(svg, L) {
    const W = L.W, H = L.H, defs = el('defs', {}, svg);
    const grad = (id, stops, x2 = 0, y2 = 1) => { const lg = el('linearGradient', { id, x1: 0, y1: 0, x2, y2 }, defs); stops.forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, lg)); };
    grad('wallG', [[0, '#2a2f6b'], [0.55, '#33407f'], [1, '#27386e']]);
    grad('floorG', [[0, '#7a5338'], [1, '#4a2f20']]);
    grad('boardFrame', [[0, '#e8edf7'], [0.5, '#bcc6dc'], [1, '#98a4bf']]);
    grad('glossG', [[0, '#ffffff'], [1, '#ffffff']]);
    const rg = el('radialGradient', { id: 'spotG', cx: 0.5, cy: 0.42, r: 0.7 }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff6d6', 'stop-opacity': 0.5 }, rg); el('stop', { offset: 1, 'stop-color': '#fff6d6', 'stop-opacity': 0 }, rg);
    const vg = el('radialGradient', { id: 'vigG', cx: 0.5, cy: 0.5, r: 0.75 }, defs);
    el('stop', { offset: 0.6, 'stop-color': '#050a1e', 'stop-opacity': 0 }, vg); el('stop', { offset: 1, 'stop-color': '#050a1e', 'stop-opacity': 0.55 }, vg);
    const root = el('g', {}, svg); const bg = el('g', {}, root);
    el('rect', { width: W, height: H, fill: 'url(#wallG)' }, bg);
    // wall panelling
    for (let i = 0; i < 14; i++) el('rect', { x: i * (W / 14), y: 0, width: 2, height: L.floorY, fill: '#ffffff', opacity: 0.035 }, bg);
    el('rect', { x: 0, y: L.floorY - 70, width: W, height: 70, fill: '#1d2a5c', opacity: 0.55 }, bg);
    el('rect', { x: 0, y: L.floorY - 74, width: W, height: 8, fill: '#46558f' }, bg);
    // floor
    el('rect', { x: 0, y: L.floorY, width: W, height: H - L.floorY, fill: 'url(#floorG)' }, bg);
    for (let i = 0; i < 18; i++) el('line', { x1: i * (W / 12) - 200, y1: H, x2: W / 2 + (i - 9) * (W / 40), y2: L.floorY, stroke: '#2e1b11', 'stroke-width': 3, opacity: 0.45 }, bg);
    // window with sunbeams (top-left)
    const wx = L.win.x, wy = L.win.y, ww = L.win.w, wh = L.win.h;
    el('rect', { x: wx - 10, y: wy - 10, width: ww + 20, height: wh + 20, rx: 10, fill: '#d7dff5' }, bg);
    const sky = el('linearGradient', { id: 'skyG', x1: 0, y1: 0, x2: 0, y2: 1 }, defs); el('stop', { offset: 0, 'stop-color': '#7fd0ff' }, sky); el('stop', { offset: 1, 'stop-color': '#d6f1ff' }, sky);
    el('rect', { x: wx, y: wy, width: ww, height: wh, fill: 'url(#skyG)' }, bg);
    el('circle', { cx: wx + ww * 0.72, cy: wy + wh * 0.3, r: ww * 0.13, fill: '#fff4a8' }, bg);
    el('path', { d: `M${wx} ${wy + wh}L${wx} ${wy + wh * 0.72}Q${wx + ww * 0.3} ${wy + wh * 0.5} ${wx + ww * 0.55} ${wy + wh * 0.74}T${wx + ww} ${wy + wh * 0.66}L${wx + ww} ${wy + wh}Z`, fill: '#5bbf7a' }, bg);
    el('rect', { x: wx + ww / 2 - 4, y: wy, width: 8, height: wh, fill: '#d7dff5' }, bg); el('rect', { x: wx, y: wy + wh / 2 - 4, width: ww, height: 8, fill: '#d7dff5' }, bg);
    const beams = el('g', { opacity: 0.12 }, bg);
    el('path', { d: `M${wx + 10} ${wy + wh}L${wx + ww - 10} ${wy + wh}L${wx + ww * 2.2} ${L.floorY + 80}L${wx + ww * 0.7} ${L.floorY + 80}Z`, fill: '#fff4c2' }, beams);
    // clock
    const cx = L.clock.x, cy = L.clock.y, cr = L.clock.r;
    el('circle', { cx, cy, r: cr + 8, fill: '#e8edf7' }, bg); el('circle', { cx, cy, r: cr, fill: '#ffffff' }, bg);
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; el('line', { x1: cx + Math.sin(a) * cr * 0.82, y1: cy - Math.cos(a) * cr * 0.82, x2: cx + Math.sin(a) * cr * 0.95, y2: cy - Math.cos(a) * cr * 0.95, stroke: '#16213e', 'stroke-width': 3 }, bg); }
    const hHand = el('line', { x1: cx, y1: cy, x2: cx, y2: cy - cr * 0.5, stroke: '#16213e', 'stroke-width': 5, 'stroke-linecap': 'round' }, bg);
    const sHand = el('line', { x1: cx, y1: cy + cr * 0.15, x2: cx, y2: cy - cr * 0.85, stroke: '#ff4d6d', 'stroke-width': 3, 'stroke-linecap': 'round' }, bg);
    // posters + bookshelf (decor)
    const px = L.poster.x, py = L.poster.y;
    el('rect', { x: px, y: py, width: L.poster.w, height: L.poster.h, rx: 8, fill: '#fff3c4', stroke: '#e0b84a', 'stroke-width': 4 }, bg);
    K.text(bg, px + L.poster.w / 2, py + L.poster.h * 0.58, 'π', { size: L.poster.h * 0.6, anchor: 'middle', fill: '#e0553f', weight: 800 });
    const sh = L.shelf; el('rect', { x: sh.x, y: sh.y, width: sh.w, height: sh.h, rx: 6, fill: '#6b4430' }, bg);
    ['#ff4d6d', '#ffa51f', '#2f7bff', '#18b26b', '#9b5cff', '#ffd447'].forEach((c, i) => el('rect', { x: sh.x + 10 + i * (sh.w - 20) / 6, y: sh.y + 12, width: (sh.w - 20) / 6 - 5, height: sh.h - 22 - (i % 3) * 8, fill: c, rx: 3 }, bg));
    // ceiling lamps + light cones
    const lamps = el('g', {}, bg);
    L.lamps.forEach((lx) => { el('rect', { x: lx - 90, y: 0, width: 180, height: 14, rx: 7, fill: '#e8edf7' }, lamps); el('path', { d: `M${lx - 90} 14L${lx + 90} 14L${lx + 260} ${L.floorY}L${lx - 260} ${L.floorY}Z`, fill: '#fff6d6', opacity: 0.045 }, lamps); });
    el('ellipse', { cx: L.board.x + L.board.w / 2, cy: L.board.y + L.board.h * 0.5, rx: L.board.w * 0.62, ry: L.board.h * 0.78, fill: 'url(#spotG)' }, bg);
    // dust motes
    const motes = []; const mg = el('g', {}, root);
    for (let i = 0; i < 26; i++) motes.push(el('circle', { r: 1.5 + (i % 3), fill: '#fff6d6' }, mg));
    return {
      root, vignette: () => el('rect', { width: W, height: H, fill: 'url(#vigG)', 'pointer-events': 'none' }, svg),
      update(t) {
        const a = (t / 60) * 2 * Math.PI; hHand.setAttribute('transform', `rotate(${(30 + t * 0.5).toFixed(2)} ${cx} ${cy})`); sHand.setAttribute('transform', `rotate(${((t * 6) % 360).toFixed(1)} ${cx} ${cy})`);
        beams.setAttribute('opacity', (0.11 + 0.03 * Math.sin(t * 0.7)).toFixed(3));
        motes.forEach((m, i) => { const x = (i * 197 + t * (6 + (i % 5) * 2.2)) % W, y = L.floorY * 0.9 - (((i * 83) + t * (9 + (i % 4) * 3)) % (L.floorY * 0.9)); m.setAttribute('cx', x.toFixed(1)); m.setAttribute('cy', y.toFixed(1)); m.setAttribute('opacity', (0.1 + 0.25 * Math.abs(Math.sin(t * 0.6 + i))).toFixed(2)); });
      },
    };
  }

  /* ---------- characters ---------- */
  const skin = '#e0a37a', skinD = '#c98a62', ink = '#16213e';
  function eyes(parent, ex, ey, r) {
    const gE = el('g', {}, parent); const parts = [-1, 1].map((s) => { const e = el('g', { transform: `translate(${s * ex} ${ey})` }, gE);
      el('ellipse', { rx: r, ry: r * 1.25, fill: '#fff', stroke: ink, 'stroke-width': 1.5 }, e); const pu = el('circle', { r: r * 0.6, fill: '#2b1b12' }, e); el('circle', { cx: -r * 0.2, cy: -r * 0.25, r: r * 0.2, fill: '#fff' }, e);
      const lid = el('rect', { x: -r * 1.1, y: -r * 1.4, width: r * 2.2, height: 0, fill: skin }, e); const brow = el('path', { d: `M${-r * 1.3} ${-r * 1.9}Q0 ${-r * 2.4} ${r * 1.3} ${-r * 1.9}`, stroke: '#2b1b12', 'stroke-width': 3.5, fill: 'none', 'stroke-linecap': 'round' }, e);
      return { e, lid, brow, pu }; });
    return parts;
  }
  function mouth(parent, y, w) { return el('path', { d: '', fill: '#8a2d2d', stroke: '#5a1a1a', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: `translate(0 ${y})` }, parent); }
  function setMouth(m, w, openAmt, smile) { // openAmt 0..1 ; smile -1..1
    const o = openAmt * w * 0.55, s = smile * w * 0.28;
    if (openAmt < 0.06) { m.setAttribute('d', `M${-w} 0Q0 ${s * 2} ${w} 0`); m.setAttribute('fill', 'none'); }
    else { m.setAttribute('d', `M${-w} 0Q0 ${s * 1.4 - 2} ${w} 0Q0 ${o + s * 1.4 + 6} ${-w} 0Z`); m.setAttribute('fill', '#8a2d2d'); }
  }
  function blink(t, off) { const x = (t + off) % 3.7; return x < 0.14 ? Math.sin((x / 0.14) * Math.PI) : 0; }

  function teacher(parent, L) {
    const root = el('g', {}, parent); const body = el('g', {}, root);
    el('ellipse', { cx: 0, cy: 4, rx: 120, ry: 14, fill: '#000', opacity: 0.25 }, root);
    // legs
    el('rect', { x: -52, y: -190, width: 44, height: 190, rx: 10, fill: '#2b3560' }, body); el('rect', { x: 8, y: -190, width: 44, height: 190, rx: 10, fill: '#2b3560' }, body);
    el('ellipse', { cx: -32, cy: -4, rx: 38, ry: 13, fill: '#1b1b2f' }, body); el('ellipse', { cx: 34, cy: -4, rx: 38, ry: 13, fill: '#1b1b2f' }, body);
    // torso (kurta/blazer)
    el('path', { d: 'M-78 -430 Q-86 -300 -70 -170 L70 -170 Q86 -300 78 -430 Q50 -462 0 -462 Q-50 -462 -78 -430Z', fill: '#0fb5a5', stroke: ink, 'stroke-width': 4, 'stroke-linejoin': 'round' }, body);
    el('path', { d: 'M-24 -460 L0 -330 L24 -460', fill: '#fff', stroke: ink, 'stroke-width': 3 }, body);
    el('path', { d: 'M0 -330 L0 -175', stroke: ink, 'stroke-width': 3 }, body);
    // dupatta
    el('path', { d: 'M-70 -440 Q-30 -380 40 -430 L66 -440 Q30 -300 70 -190 L38 -190 Q10 -300 -56 -330Z', fill: '#ffb347', opacity: 0.92, stroke: ink, 'stroke-width': 3 }, body);
    // neck + head
    el('rect', { x: -18, y: -480, width: 36, height: 30, fill: skinD }, body);
    const head = el('g', { transform: 'translate(0 -540)' }, body);
    el('circle', { cx: 0, cy: -34, r: 62, fill: '#2b1b12' }, head); // hair back / bun
    el('circle', { cx: 0, cy: -104, r: 24, fill: '#2b1b12' }, head);
    el('ellipse', { cx: 0, cy: 0, rx: 56, ry: 64, fill: skin, stroke: ink, 'stroke-width': 3.5 }, head);
    el('path', { d: 'M-58 -10 Q-60 -78 0 -80 Q60 -78 58 -10 Q40 -56 0 -52 Q-40 -56 -58 -10Z', fill: '#2b1b12' }, head);
    el('circle', { cx: 0, cy: -32, r: 4, fill: '#d6194b' }, head); // bindi
    const eyeP = eyes(head, 22, -8, 9);
    el('g', { fill: 'none', stroke: ink, 'stroke-width': 3.5 }, head).innerHTML = '<rect x="-46" y="-22" width="36" height="28" rx="12"/><rect x="10" y="-22" width="36" height="28" rx="12"/><path d="M-10 -10 L10 -10"/>';
    el('ellipse', { cx: -34, cy: 20, rx: 11, ry: 7, fill: '#ff8a8a', opacity: 0.5 }, head); el('ellipse', { cx: 34, cy: 20, rx: 11, ry: 7, fill: '#ff8a8a', opacity: 0.5 }, head);
    const mo = el('g', { transform: 'translate(0 38)' }, head); const mp = mouth(mo, 0, 18);
    // arms
    const armL = el('g', { transform: 'translate(-76 -418)' }, body); // holds book
    el('rect', { x: -16, y: 0, width: 32, height: 150, rx: 16, fill: '#0fb5a5', stroke: ink, 'stroke-width': 3 }, armL); el('circle', { cx: 0, cy: 156, r: 17, fill: skin, stroke: ink, 'stroke-width': 3 }, armL);
    el('rect', { x: -24, y: 130, width: 56, height: 74, rx: 6, fill: '#ff4d6d', stroke: ink, 'stroke-width': 3 }, armL);
    const armR = el('g', { transform: 'translate(78 -418)' }, body); // pointing arm
    el('rect', { x: -17, y: 0, width: 34, height: 160, rx: 17, fill: '#0fb5a5', stroke: ink, 'stroke-width': 3 }, armR); el('circle', { cx: 0, cy: 168, r: 18, fill: skin, stroke: ink, 'stroke-width': 3 }, armR);
    const stick = el('rect', { x: -4, y: 168, width: 8, height: 190, rx: 4, fill: '#8b5a2b', stroke: ink, 'stroke-width': 2 }, armR);
    return {
      root,
      update(t, st) {
        const bob = Math.sin(t * 1.6) * 3; body.setAttribute('transform', `translate(0 ${bob.toFixed(2)})`);
        const talk = st.speaking ? 0.35 + 0.65 * Math.abs(Math.sin(t * 13.5) * Math.sin(t * 5.3 + 1)) : 0;
        setMouth(mp, 18, talk, st.speaking ? 0.45 : 0.55);
        const bl = blink(t, 0.5); eyeP.forEach((p) => p.lid.setAttribute('height', (bl * 21).toFixed(2)));
        head.setAttribute('transform', `translate(0 -540) rotate(${(Math.sin(t * 1.1) * 1.6 + st.point * -3).toFixed(2)})`);
        const ang = -8 + st.point * -112 + Math.sin(t * 2.2) * (2 + st.point * 2.5);
        armR.setAttribute('transform', `translate(78 -418) rotate(${ang.toFixed(2)})`); stick.setAttribute('opacity', st.point > 0.12 ? 1 : 0);
        armL.setAttribute('transform', `translate(-76 -418) rotate(${(4 + Math.sin(t * 1.3) * 1.5).toFixed(2)})`);
      },
    };
  }

  function student(parent, o) { // o: {hair, shirt, girl}
    const root = el('g', {}, parent); const body = el('g', {}, root);
    el('ellipse', { cx: 0, cy: 6, rx: 100, ry: 12, fill: '#000', opacity: 0.25 }, root);
    const shirt = o.shirt;
    el('path', { d: 'M-70 0 L-70 -90 Q-66 -150 0 -154 Q66 -150 70 -90 L70 0Z', fill: shirt, stroke: ink, 'stroke-width': 4 }, body);
    el('path', { d: 'M-18 -154 L0 -128 L18 -154', fill: '#fff', stroke: ink, 'stroke-width': 3 }, body);
    el('rect', { x: -14, y: -176, width: 28, height: 26, fill: skinD }, body);
    const head = el('g', { transform: 'translate(0 -214)' }, body);
    if (o.girl) { el('circle', { cx: -58, cy: 22, r: 20, fill: o.hair }, head); el('circle', { cx: 58, cy: 22, r: 20, fill: o.hair }, head); el('circle', { cx: -58, cy: -6, r: 8, fill: '#ff4d6d' }, head); el('circle', { cx: 58, cy: -6, r: 8, fill: '#ff4d6d' }, head); }
    el('ellipse', { cx: 0, cy: 0, rx: 48, ry: 54, fill: skin, stroke: ink, 'stroke-width': 3.5 }, head);
    el('path', { d: o.girl ? 'M-50 -4 Q-54 -62 0 -62 Q54 -62 50 -4 Q36 -42 0 -40 Q-36 -42 -50 -4Z' : 'M-50 -8 Q-54 -66 0 -64 Q54 -66 50 -8 Q40 -38 6 -34 Q-24 -30 -50 -8Z', fill: o.hair }, head);
    const eyeP = eyes(head, 19, -2, 8);
    el('ellipse', { cx: -30, cy: 20, rx: 9, ry: 6, fill: '#ff8a8a', opacity: 0.5 }, head); el('ellipse', { cx: 30, cy: 20, rx: 9, ry: 6, fill: '#ff8a8a', opacity: 0.5 }, head);
    const mo = el('g', { transform: 'translate(0 28)' }, head); const mp = mouth(mo, 0, 12);
    const hand = el('g', {}, body); el('rect', { x: -14, y: -110, width: 28, height: 130, rx: 14, fill: shirt, stroke: ink, 'stroke-width': 3 }, hand); el('circle', { cx: 0, cy: -118, r: 17, fill: skin, stroke: ink, 'stroke-width': 3 }, hand);
    // desk (covers lower body)
    el('rect', { x: -112, y: -36, width: 224, height: 36, rx: 8, fill: '#c98a4b', stroke: ink, 'stroke-width': 4 }, root);
    el('rect', { x: -96, y: -30, width: 192, height: 8, rx: 4, fill: '#e2a966' }, root);
    el('rect', { x: -40, y: -50, width: 80, height: 16, rx: 3, fill: '#ffffff', stroke: ink, 'stroke-width': 2.5 }, root); // notebook
    // thought bubble
    const bub = el('g', { opacity: 0 }, root); el('circle', { cx: 78, cy: -220, r: 9, fill: '#fff', stroke: ink, 'stroke-width': 2 }, bub); el('circle', { cx: 100, cy: -250, r: 14, fill: '#fff', stroke: ink, 'stroke-width': 2 }, bub);
    el('ellipse', { cx: 138, cy: -300, rx: 46, ry: 40, fill: '#fff', stroke: ink, 'stroke-width': 3 }, bub); const bt = K.text(bub, 138, -284, '?', { size: 58, anchor: 'middle', fill: '#ff4d6d' });
    return {
      root,
      update(t, st, off) {
        const mood = st.mood || 'neutral'; const bob = Math.sin(t * 1.4 + off) * 2.5; head.setAttribute('transform', `translate(0 ${(-214 + bob).toFixed(2)}) rotate(${(Math.sin(t * 0.9 + off) * 2.2 + (mood === 'curious' ? 5 : 0)).toFixed(2)})`);
        const bl = blink(t, off * 1.7); eyeP.forEach((p, i) => { p.lid.setAttribute('height', (bl * 18 * (mood === 'happy' ? 0.4 : 1)).toFixed(2)); p.brow.setAttribute('transform', `translate(0 ${mood === 'curious' || mood === 'wow' ? -6 - (i ? 3 : 0) : 0})`); p.e.setAttribute('transform', `translate(${(i ? 1 : -1) * 19} -2) scale(${mood === 'wow' ? 1.25 : 1})`); });
        if (mood === 'wow') setMouth(mp, 12, 0.8, 0); else if (mood === 'happy') setMouth(mp, 12, 0.5, 1); else if (mood === 'curious') setMouth(mp, 12, 0.0, -0.1); else setMouth(mp, 12, 0, 0.5);
        hand.setAttribute('transform', st.hand ? `translate(54 ${(-6 - 18 * Math.abs(Math.sin(t * 5 + off))).toFixed(1)}) rotate(-12 0 -110)` : 'translate(40 40) rotate(0)'); hand.setAttribute('opacity', st.hand ? 1 : 0);
        const ba = clamp(st.bubble ? 1 : 0); bub.setAttribute('opacity', ba); if (st.bubble) bt.textContent = st.bubble;
        body.setAttribute('transform', `translate(0 ${bob.toFixed(2)})`);
      },
    };
  }

  g.LessonClassroom = { room, teacher, student };
})(window);
