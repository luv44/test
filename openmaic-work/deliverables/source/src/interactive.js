/* Interactive layer for lesson.html: player controls, time slider, differentiation lab, integration lab, quiz.
   Pure DOM + SVG, no network. Uses LessonKit (axes, car, speedometer) and the same LessonEngine as the video. */
(function (g) {
  const K = g.LessonKit, D = g.LessonData, { el, set, clamp } = K;
  const $ = (id) => document.getElementById(id);
  const h = (tag, props = {}, kids = []) => { const e = document.createElement(tag); for (const k in props) { if (k === 'text') e.textContent = props[k]; else if (k === 'html') e.innerHTML = props[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), props[k]); else e.setAttribute(k, props[k]); } (Array.isArray(kids) ? kids : [kids]).forEach((c) => c && e.appendChild(c)); return e; };
  const svgRoot = (parent, w, hh) => el('svg', { viewBox: `0 0 ${w} ${hh}`, class: 'svg', preserveAspectRatio: 'xMidYMid meet' }, parent);
  const f2 = (x, d = 2) => K.fmt(x, d);

  /* ================= A. Player ================= */
  function player() {
    const wrap = $('stageWrap'), total = D.totalDuration + 2.0; let layoutName = null, stage = null, root = null;
    let t = 0, playing = false, speed = 1, last = 0, userLayout = 'auto';
    const seek = $('seek'), tlabel = $('tlabel'), playBtn = $('playBtn');
    seek.max = String(total); seek.step = '0.01';
    function pick() { if (userLayout !== 'auto') return userLayout; return window.innerWidth < 900 || window.innerHeight > window.innerWidth * 1.15 ? 'vertical' : 'landscape'; }
    function build() {
      const want = pick(); if (want === layoutName) return; layoutName = want; wrap.innerHTML = '';
      root = h('div', { id: 'stage', class: 'stage' }); wrap.appendChild(root); stage = g.LessonEngine.create(root, want); fit(); stage.draw(t);
    }
    function fit() {
      if (!stage) return; const W = stage.L.W, H = stage.L.H; const k = wrap.parentElement.clientWidth / W; const maxH = Math.max(320, window.innerHeight * (layoutName === 'vertical' ? 0.8 : 0.86)); const kk = Math.min(k, maxH / H);
      root.style.transform = `scale(${kk})`; root.style.transformOrigin = 'top left'; wrap.style.width = W * kk + 'px'; wrap.style.height = H * kk + 'px';
    }
    const fmt = (x) => { const m = Math.floor(x / 60), s = Math.floor(x % 60); return m + ':' + String(s).padStart(2, '0'); };
    function ui() { seek.value = String(t); tlabel.textContent = fmt(t) + ' / ' + fmt(total); playBtn.textContent = playing ? 'रोकें' : t >= total - 0.05 ? '↻ फिर से' : 'चलाएँ'; playBtn.setAttribute('aria-pressed', playing);
      const si = Math.max(0, D.scenes.findIndex((s) => t < s.end)); document.querySelectorAll('.chip-scene').forEach((c, i) => c.classList.toggle('on', i === (t >= D.totalDuration ? D.scenes.length - 1 : si))); }
    function tick(now) { if (playing) { const dt = Math.min(0.1, (now - last) / 1000); t += dt * speed; if (t >= total) { t = total; playing = false; } } last = now; if (stage) stage.draw(Math.min(t, D.totalDuration)); ui(); requestAnimationFrame(tick); }
    function play() { if (t >= total - 0.05) t = 0; playing = true; }
    playBtn.onclick = () => { playing ? (playing = false) : play(); };
    $('restartBtn').onclick = () => { t = 0; playing = true; };
    seek.oninput = () => { t = parseFloat(seek.value); };
    document.querySelectorAll('[data-speed]').forEach((b) => b.onclick = () => { speed = parseFloat(b.dataset.speed); document.querySelectorAll('[data-speed]').forEach((x) => x.classList.toggle('on', x === b)); });
    $('layoutBtn').onclick = () => { userLayout = layoutName === 'landscape' ? 'vertical' : 'landscape'; build(); };
    const chips = $('sceneChips'); D.scenes.forEach((s, i) => chips.appendChild(h('button', { class: 'chip chip-scene', text: `${s.no}. ${s.title}`, onclick: () => { t = s.start + 0.2; } })));
    window.addEventListener('keydown', (e) => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range') return; if (e.code === 'Space') { e.preventDefault(); playBtn.click(); } if (e.code === 'ArrowRight') t = Math.min(total, t + 5); if (e.code === 'ArrowLeft') t = Math.max(0, t - 5); if (e.key === 'r') $('restartBtn').click(); });
    window.addEventListener('resize', () => { build(); fit(); });
    document.fonts.ready.then(() => { build(); requestAnimationFrame(tick); });
    window.__player = { get t() { return t; }, set t(v) { t = v; }, get playing() { return playing; }, get speed() { return speed; }, get layout() { return layoutName; }, play: () => play(), pause: () => (playing = false), total };
  }

  /* ================= B. Time slider ================= */
  function timeLab() {
    const box = $('timeLab'); box.innerHTML = '';
    const TMAX = 5;
    const ctrl = h('div', { class: 'ctrl' }, [h('label', { for: 'tSlider', html: 'टाइम <b class="ct">t</b> (सेकंड): <b id="tVal" class="ct">3.00</b>' }), h('input', { id: 'tSlider', type: 'range', min: 0, max: TMAX, step: 0.01, value: 3 }), h('button', { id: 'tPlay', class: 'btn', text: 'गाड़ी चलाएँ' })]);
    const road = h('div', { class: 'card' }); const rs = svgRoot(road, 1000, 210);
    const grid = h('div', { class: 'grid3' }); const c1 = h('div', { class: 'card' }), c2 = h('div', { class: 'card' }), c3 = h('div', { class: 'card' });
    const read = h('div', { class: 'readout', id: 'tRead' });
    box.append(ctrl, road, read, h('div', { class: 'grid2' }, [c1, c2]), c3);
    // road
    const x0 = 60, PXm = 880 / 25; const sx = (s) => x0 + s * PXm; el('rect', { x: 20, y: 150, width: 960, height: 16, rx: 8, fill: '#3a4160' }, rs);
    for (let k = 0; k <= 25; k++) { el('line', { x1: sx(k), y1: 150, x2: sx(k), y2: k % 5 ? 138 : 124, stroke: K.C.ink, 'stroke-width': k % 5 ? 2 : 4 }, rs); if (k % 5 === 0) K.text(rs, sx(k), 196, k + ' m', { size: 24, anchor: 'middle', fill: K.C.ink2, weight: 600 }); }
    const trail = el('rect', { x: x0, y: 160, width: 0, height: 6, fill: K.C.d }, rs); const car = K.Car(rs, 0.78); const lbl = K.text(rs, 500, 40, '', { size: 34, anchor: 'middle' });
    // s-t graph
    c1.appendChild(h('h4', { html: 'डिस्टेंस–टाइम ग्राफ़: <span class="cd">s = t²</span>, टैंजेंट की ढलान = स्पीड' })); const s1 = svgRoot(c1, 640, 420);
    const A = K.Axes(s1, { x: 80, y: 30, w: 520, h: 320, xr: [0, TMAX], yr: [0, 25], xt: [0, 1, 2, 3, 4, 5], yt: [0, 5, 10, 15, 20, 25], xlab: 't (s)', ylab: 's (m)', fs: 22 });
    el('path', { d: K.path(A, (t) => t * t, 0, TMAX, 80), fill: 'none', stroke: K.C.d, 'stroke-width': 6 }, A.layer); const tg = el('path', { fill: 'none', stroke: K.C.v, 'stroke-width': 5, 'stroke-dasharray': '12 8' }, A.layer); const dot = el('circle', { r: 11, fill: K.C.gold, stroke: K.C.ink, 'stroke-width': 4 }, A.layer);
    c2.appendChild(h('h4', { html: 'स्पीड–टाइम ग्राफ़: <span class="cv">v = 2t</span>, नीचे का क्षेत्रफल = डिस्टेंस' })); const s2 = svgRoot(c2, 640, 420);
    const B = K.Axes(s2, { x: 80, y: 30, w: 520, h: 320, xr: [0, TMAX], yr: [0, 10], xt: [0, 1, 2, 3, 4, 5], yt: [0, 2, 4, 6, 8, 10], xlab: 't (s)', ylab: 'v (m/s)', ycolor: K.C.v, fs: 22 });
    const area = el('path', { fill: 'rgba(47,123,255,0.3)' }, B.layer); el('line', { x1: B.X(0), y1: B.Y(0), x2: B.X(TMAX), y2: B.Y(10), stroke: K.C.v, 'stroke-width': 6 }, B.layer); const dot2 = el('circle', { r: 11, fill: K.C.gold, stroke: K.C.ink, 'stroke-width': 4 }, B.layer);
    c3.appendChild(h('h4', { text: 'स्पीडोमीटर' })); const s3 = svgRoot(c3, 400, 330); const sp = K.Speedo(s3, { cx: 200, cy: 170, r: 140, max: 10, step: 2 });
    function upd() {
      const t = parseFloat($('tSlider').value), s = t * t, v = 2 * t; $('tVal').textContent = f2(t);
      car.update(sx(s), 148, (s * PXm) / 21 * 57.3, clamp(v / 10)); trail.setAttribute('width', (s * PXm).toFixed(1));
      lbl.innerHTML = `<tspan fill="#ffa51f">t = ${f2(t)} s</tspan>&#160;&#160;&#160;<tspan fill="#2f7bff">s = ${f2(s)} m</tspan>&#160;&#160;&#160;<tspan fill="#ff4d6d">v = ${f2(v)} m/s</tspan>`;
      set(dot, { cx: A.X(t), cy: A.Y(s) }); tg.setAttribute('d', K.lineSlope(A, t, s, v)); set(dot2, { cx: B.X(t), cy: B.Y(v) }); area.setAttribute('d', `M${B.X(0)} ${B.Y(0)}L${B.X(t)} ${B.Y(0)}L${B.X(t)} ${B.Y(v)}Z`); sp.update(v);
      $('tRead').innerHTML = `<span class="ct">t = ${f2(t)}</span> → डिस्टेंस <span class="cd">s = t × t = ${f2(t)} × ${f2(t)} = ${f2(s)} m</span> &nbsp;|&nbsp; स्पीड <span class="cv">v = 2t = 2 × ${f2(t)} = ${f2(v)} m/s</span> &nbsp;|&nbsp; स्पीड-टाइम ग्राफ़ का क्षेत्रफल = ½ × ${f2(t)} × ${f2(v)} = <span class="cd">${f2(0.5 * t * v)} m</span> ✓ (वही डिस्टेंस!)`;
    }
    let raf = null, tp = null;
    $('tSlider').oninput = () => { if (raf) { cancelAnimationFrame(raf); raf = null; $('tPlay').textContent = 'गाड़ी चलाएँ'; } upd(); };
    $('tPlay').onclick = () => { if (raf) { cancelAnimationFrame(raf); raf = null; $('tPlay').textContent = 'गाड़ी चलाएँ'; return; } let st = performance.now(), t0 = parseFloat($('tSlider').value) >= TMAX - 0.01 ? 0 : parseFloat($('tSlider').value); $('tPlay').textContent = 'रोकें';
      const loop = (now) => { const t = t0 + (now - st) / 1000 * 0.6; if (t >= TMAX) { $('tSlider').value = TMAX; upd(); raf = null; $('tPlay').textContent = 'गाड़ी चलाएँ'; return; } $('tSlider').value = t; upd(); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); };
    upd();
  }

  /* ================= C. Differentiation lab ================= */
  function diffLab() {
    const box = $('diffLab'); box.innerHTML = '';
    const ctrl = h('div', { class: 'ctrl2' }, [
      h('div', {}, [h('label', { html: 'पल <b class="ct">t<sub>0</sub></b> (सेकंड): <b id="d_t0v" class="ct">3.0</b>' }), h('input', { id: 'd_t0', type: 'range', min: 0.5, max: 4, step: 0.1, value: 3 })]),
      h('div', {}, [h('label', { html: 'टाइम का अंतर <b class="ch">h</b> (सेकंड): <b id="d_hv" class="ch">0.1</b>' }), h('input', { id: 'd_h', type: 'range', min: 0, max: 3, step: 0.01, value: 1 })]),
      h('div', { class: 'row' }, [1, 0.1, 0.01, 0.001].map((v) => h('button', { class: 'btn small', text: 'h = ' + v, onclick: () => { $('d_h').value = -Math.log10(v); upd(); } })).concat([h('button', { class: 'btn small alt', id: 'd_anim', text: 'h को घटाते जाओ' })])),
    ]);
    const c1 = h('div', { class: 'card' }), c2 = h('div', { class: 'card' }); const read = h('div', { class: 'readout', id: 'dRead' });
    box.append(ctrl, h('div', { class: 'grid2' }, [c1, c2]), read, h('div', { class: 'card', id: 'dTable' }));
    c1.appendChild(h('h4', { text: 'पूरा ग्राफ़: s = t²' })); const s1 = svgRoot(c1, 640, 440);
    const A = K.Axes(s1, { x: 80, y: 30, w: 520, h: 340, xr: [0, 5], yr: [0, 25], xt: [0, 1, 2, 3, 4, 5], yt: [0, 5, 10, 15, 20, 25], xlab: 't (s)', ylab: 's (m)', fs: 22 });
    el('path', { d: K.path(A, (t) => t * t, 0, 5, 80), fill: 'none', stroke: K.C.d, 'stroke-width': 6 }, A.layer); const tan = el('path', { fill: 'none', stroke: K.C.ok, 'stroke-width': 5, 'stroke-dasharray': '12 8' }, A.layer); const sec = el('path', { fill: 'none', stroke: K.C.v, 'stroke-width': 5 }, A.layer);
    const P = el('circle', { r: 11, fill: K.C.gold, stroke: K.C.ink, 'stroke-width': 4 }, A.layer), Q = el('circle', { r: 9, fill: K.C.v, stroke: K.C.ink, 'stroke-width': 3 }, A.layer);
    c2.appendChild(h('h4', { html: 'ज़ूम-लेंस: P के पास का हिस्सा बड़ा करके <span id="zoomTxt"></span>' })); const s2 = svgRoot(c2, 640, 440); const zg = el('g', {}, s2);
    function upd() {
      const t0 = parseFloat($('d_t0').value), hv = Math.pow(10, -parseFloat($('d_h').value)); $('d_t0v').textContent = f2(t0, 1); $('d_hv').textContent = K.fmtT(+hv.toPrecision(2));
      const s0 = t0 * t0, t1 = t0 + hv, s1v = t1 * t1, ds = s1v - s0, slope = ds / hv, exact = 2 * t0;
      set(P, { cx: A.X(t0), cy: A.Y(s0) }); set(Q, { cx: A.X(t1), cy: A.Y(s1v) }); sec.setAttribute('d', K.lineSlope(A, t0, s0, slope)); tan.setAttribute('d', K.lineSlope(A, t0, s0, exact));
      // zoom view
      zg.innerHTML = ''; const hw = Math.max(hv * 1.6, 0.004); const lo = t0 - hw * 0.8, hi = t0 + hw * 1.4; const yc = (v) => v;
      const yl = s0 - exact * hw * 0.8, yh = s0 + exact * hw * 1.45; const Z = K.Axes(zg, { x: 100, y: 30, w: 500, h: 340, xr: [lo, hi], yr: [yl, yh], xt: [], yt: [], grid: false, fs: 20 });
      el('path', { d: K.path(Z, (t) => t * t, lo, hi, 60), fill: 'none', stroke: K.C.d, 'stroke-width': 6 }, Z.layer); el('path', { d: K.lineSlope(Z, t0, s0, exact), fill: 'none', stroke: K.C.ok, 'stroke-width': 5, 'stroke-dasharray': '12 8' }, Z.layer); el('path', { d: K.lineSlope(Z, t0, s0, slope), fill: 'none', stroke: K.C.v, 'stroke-width': 5 }, Z.layer);
      el('circle', { cx: Z.X(t0), cy: Z.Y(s0), r: 11, fill: K.C.gold, stroke: K.C.ink, 'stroke-width': 4 }, Z.layer); el('circle', { cx: Z.X(t1), cy: Z.Y(s1v), r: 9, fill: K.C.v, stroke: K.C.ink, 'stroke-width': 3 }, Z.layer);
      el('line', { x1: Z.X(t0), y1: Z.Y(s0), x2: Z.X(t1), y2: Z.Y(s0), stroke: K.C.t, 'stroke-width': 4 }, Z.layer); el('line', { x1: Z.X(t1), y1: Z.Y(s0), x2: Z.X(t1), y2: Z.Y(s1v), stroke: K.C.d, 'stroke-width': 4 }, Z.layer);
      K.text(zg, 110, 56, 'P', { size: 26, fill: K.C.ink }); $('zoomTxt').textContent = '(×' + Math.round(5 / (hi - lo)) + ')';
      const dp = hv >= 0.01 ? 4 : hv >= 0.001 ? 6 : 8;
      $('dRead').innerHTML = `s(${f2(t0, 1)}) = ${f2(s0, 4)} m &nbsp;|&nbsp; s(${K.fmtT(+t1.toFixed(5))}) = ${f2(s1v, dp)} m<br>दूरी का बदलाव = <span class="cd">${f2(ds, dp)} m</span> &nbsp; ÷ &nbsp; टाइम का अंतर = <span class="ct">${K.fmtT(+hv.toPrecision(2))} s</span> &nbsp; = &nbsp; एवरेज स्पीड <b class="cv">${f2(slope, 4)} m/s</b><br>ठीक उसी पल की स्पीड (टैंजेंट की ढलान) = 2 × ${f2(t0, 1)} = <b class="cg">${f2(exact, 2)} m/s</b> &nbsp;→&nbsp; फ़र्क = <b>h = ${K.fmtT(+hv.toPrecision(2))}</b> (जैसे-जैसे h घटता है, फ़र्क घटता है!)`;
      const rows = [1, 0.1, 0.01, 0.001].map((x) => { const sl = ((t0 + x) ** 2 - t0 * t0) / x; return `<tr><td>${x} s</td><td>${f2((t0 + x) ** 2 - t0 * t0, 6).replace(/0+$/, '').replace(/\.$/, '')} m</td><td><b>${f2(sl, 4).replace(/0+$/, '').replace(/\.$/, '')}</b> m/s</td></tr>`; }).join('');
      $('dTable').innerHTML = `<table class="tbl"><thead><tr><th>टाइम का अंतर h</th><th>दूरी का बदलाव</th><th>एवरेज स्पीड (= 2t<sub>0</sub> + h)</th></tr></thead><tbody>${rows}</tbody></table>`;
    }
    let raf = null; $('d_t0').oninput = upd; $('d_h').oninput = upd;
    $('d_anim').onclick = () => { if (raf) { cancelAnimationFrame(raf); raf = null; $('d_anim').textContent = 'h को घटाते जाओ'; return; } const st = performance.now(); $('d_anim').textContent = 'रोकें'; const loop = (now) => { const p = Math.min(1, (now - st) / 7000); $('d_h').value = (3 * p).toFixed(3); upd(); if (p < 1) raf = requestAnimationFrame(loop); else { raf = null; $('d_anim').textContent = 'h को घटाते जाओ'; } }; raf = requestAnimationFrame(loop); };
    upd();
  }

  /* ================= D. Integration lab ================= */
  function integLab() {
    const box = $('integLab'); box.innerHTML = '';
    const ctrl = h('div', { class: 'ctrl2' }, [
      h('div', {}, [h('label', { html: 'आयतों की संख्या <b class="ct">n</b>: <b id="i_nv" class="ct">6</b>' }), h('input', { id: 'i_n', type: 'range', min: 1, max: 200, step: 1, value: 6 })]),
      h('div', {}, [h('label', { html: 'कितने सेकंड तक <b class="cd">T</b>: <b id="i_Tv" class="cd">3.0</b>' }), h('input', { id: 'i_T', type: 'range', min: 0.5, max: 4, step: 0.1, value: 3 })]),
      h('div', { class: 'row' }, [h('span', { class: 'lab', text: 'आयत की ऊँचाई कहाँ से लें:' }), ...[['L', 'बायाँ किनारा'], ['M', 'बीच में'], ['R', 'दायाँ किनारा']].map(([v, tx], i) => h('label', { class: 'radio' }, [h('input', { type: 'radio', name: 'imode', value: v, ...(i === 0 ? { checked: 'checked' } : {}) }), h('span', { text: ' ' + tx })])), h('button', { class: 'btn small alt', id: 'i_anim', text: 'आयत बढ़ाते जाओ' })]),
    ]);
    const c1 = h('div', { class: 'card' }); const read = h('div', { class: 'readout', id: 'iRead' });
    box.append(ctrl, c1, read, h('div', { class: 'card', id: 'iExplain' }));
    c1.appendChild(h('h4', { html: 'स्पीड–टाइम ग्राफ़ <span class="cv">v = 2t</span>: हर आयत = स्पीड × थोड़ा टाइम = थोड़ी दूरी' })); const s1 = svgRoot(c1, 900, 440);
    const A = K.Axes(s1, { x: 80, y: 30, w: 780, h: 340, xr: [0, 4], yr: [0, 8], xt: [0, 1, 2, 3, 4], yt: [0, 2, 4, 6, 8], xlab: 't (s)', ylab: 'v (m/s)', ycolor: K.C.v, fs: 22 });
    const pool = []; for (let i = 0; i < 200; i++) pool.push(el('rect', { fill: 'rgba(255,165,31,0.55)', stroke: '#fff', 'stroke-width': 1 }, A.layer));
    const exact = el('path', { fill: 'rgba(47,123,255,0.18)' }, A.layer); el('line', { x1: A.X(0), y1: A.Y(0), x2: A.X(4), y2: A.Y(8), stroke: K.C.v, 'stroke-width': 6 }, A.layer);
    function upd() {
      const n = +$('i_n').value, T = +$('i_T').value, mode = document.querySelector('input[name=imode]:checked').value; $('i_nv').textContent = n; $('i_Tv').textContent = f2(T, 1);
      const w = T / n; let sum = 0; pool.forEach((r, i) => { if (i < n) { const x0 = i * w; const xs = mode === 'L' ? x0 : mode === 'R' ? x0 + w : x0 + w / 2; const hgt = 2 * xs; sum += w * hgt; set(r, { x: A.X(x0), y: A.Y(hgt), width: Math.max(A.X(w) - A.X(0) - (n > 60 ? 0.2 : 0.8), 0.2), height: Math.max(A.Y(0) - A.Y(hgt), 0), display: 'inline' }); } else r.setAttribute('display', 'none'); });
      exact.setAttribute('d', `M${A.X(0)} ${A.Y(0)}L${A.X(T)} ${A.Y(0)}L${A.X(T)} ${A.Y(2 * T)}Z`); const ex = T * T;
      $('iRead').innerHTML = `n = <b class="ct">${n}</b> आयत &nbsp;|&nbsp; हर आयत की चौड़ाई = T ÷ n = ${f2(T, 1)} ÷ ${n} = <span class="ct">${K.fmtT(+w.toPrecision(3))} s</span><br>सारे आयतों का जोड़ = <b class="cd">${f2(sum, 4)} m</b> &nbsp;|&nbsp; सही डिस्टेंस = T² = ${f2(T, 1)}² = <b class="cg">${f2(ex, 2)} m</b> &nbsp;|&nbsp; फ़र्क = <b>${f2(Math.abs(ex - sum), 4)} m</b>`;
      $('iExplain').innerHTML = `<b>इंटीग्रेशन:</b> 0 से ${f2(T, 1)} तक 2t का इंटीग्रल = ${f2(T, 1)}² − 0² = <b class="cd">${f2(ex, 2)} मीटर</b>.<br><small>आयत बढ़ाते जाइए (n → बहुत बड़ा), तो आयतों का जोड़ इसी सही संख्या के पास पहुँचता है। बायाँ किनारा लेने पर जोड़ थोड़ा कम, दायाँ लेने पर थोड़ा ज़्यादा रहता है; बीच में लेने पर लगभग बिल्कुल सही!</small>`;
    }
    let raf = null; ['i_n', 'i_T'].forEach((id) => ($(id).oninput = upd)); document.querySelectorAll('input[name=imode]').forEach((r) => (r.onchange = upd));
    $('i_anim').onclick = () => { if (raf) { cancelAnimationFrame(raf); raf = null; $('i_anim').textContent = 'आयत बढ़ाते जाओ'; return; } const st = performance.now(); $('i_anim').textContent = 'रोकें'; const loop = (now) => { const p = Math.min(1, (now - st) / 8000); $('i_n').value = Math.round(Math.exp(Math.log(200) * p)); upd(); if (p < 1) raf = requestAnimationFrame(loop); else { raf = null; $('i_anim').textContent = 'आयत बढ़ाते जाओ'; } }; raf = requestAnimationFrame(loop); };
    upd();
  }

  /* ================= E. Quiz ================= */
  function quiz() {
    const box = $('quizBox'); box.innerHTML = ''; let score = 0, answered = 0; const state = D.quiz.map(() => ({ done: false }));
    const bar = h('div', { class: 'scorebar', id: 'quizScore', text: `स्कोर: 0 / ${D.quiz.length}` }); box.appendChild(bar);
    D.quiz.forEach((q, qi) => {
      const card = h('div', { class: 'card q', id: 'q' + qi }); card.appendChild(h('div', { class: 'qno', text: `प्रश्न ${qi + 1}` })); card.appendChild(h('div', { class: 'qtext', text: q.q }));
      const opts = h('div', { class: 'opts' }); const sol = h('div', { class: 'sol', hidden: 'hidden' }); const fb = h('div', { class: 'fb' });
      const showSol = () => { sol.hidden = false; sol.innerHTML = '<div class="soltitle">स्टेप-बाय-स्टेप हल</div>'; q.sol.forEach((s, i) => sol.appendChild(h('div', { class: 'step', style: `animation-delay:${i * 0.35}s` }, [h('span', { class: 'sn', text: i + 1 }), h('span', { text: s })]))); };
      q.opts.forEach((o, oi) => opts.appendChild(h('button', { class: 'opt', 'data-i': oi, text: String.fromCharCode(65 + oi) + '.  ' + o, onclick: (e) => {
        if (state[qi].done) return; state[qi].done = true; answered++; const ok = oi === q.a; if (ok) score++; Array.from(opts.children).forEach((b, bi) => { b.disabled = true; if (bi === q.a) b.classList.add('right'); else if (bi === oi) b.classList.add('wrong'); });
        fb.textContent = ok ? '✓ सही जवाब! शाबाश!' : '× ग़लत — सही जवाब: ' + String.fromCharCode(65 + q.a) + '. ' + q.opts[q.a]; fb.className = 'fb ' + (ok ? 'ok' : 'bad'); showSol(); $('quizScore').textContent = `स्कोर: ${score} / ${D.quiz.length}` + (answered === D.quiz.length ? (score === D.quiz.length ? '  — बहुत बढ़िया!' : '  — हल पढ़कर फिर कोशिश करें') : ''); } })));
      card.append(opts, fb, h('button', { class: 'btn small alt', text: 'हल देखें', onclick: showSol }), sol); box.appendChild(card);
    });
    box.appendChild(h('button', { class: 'btn', text: '↻ क्विज़ दोबारा शुरू करें', onclick: quiz }));
  }

  g.LessonInteractive = { init() { player(); timeLab(); diffLab(); integLab(); quiz(); } };
})(window);
