/* Lesson engine: builds the stage (classroom + whiteboard + captions) and exposes draw(t) — a pure function of time.
   Used identically by the Hyperframes video composition (frame capture) and the interactive lesson.html (live player). */
(function (g) {
  const K = g.LessonKit, D = g.LessonData, CR = g.LessonClassroom; const { el, set, clamp } = K;

  const LAYOUTS = {
    landscape: {
      name: 'landscape', W: 1920, H: 1080, floorY: 900,
      title: { x: 360, y: 24, w: 1130, h: 74 }, board: { x: 360, y: 116, w: 1520, h: 664 }, caption: { x: 360, y: 804, w: 1130, h: 246, fs: 45 },
      teacher: { x: 185, y: 1052, s: 0.93 }, students: [{ x: 1608, y: 1066, s: 0.82 }, { x: 1798, y: 1066, s: 0.82 }],
      win: { x: 60, y: 120, w: 200, h: 250 }, clock: { x: 1760, y: 62, r: 38 }, poster: { x: 40, y: 430, w: 110, h: 140 }, shelf: { x: 1520, y: 800, w: 360, h: 56 }, lamps: [560, 1180, 1760],
    },
    vertical: {
      name: 'vertical', W: 1080, H: 1920, floorY: 1740,
      title: { x: 30, y: 26, w: 900, h: 92 }, board: { x: 30, y: 140, w: 1020, h: 1010 }, caption: { x: 30, y: 1170, w: 1020, h: 330, fs: 50 },
      teacher: { x: 205, y: 1900, s: 0.68 }, students: [{ x: 690, y: 1906, s: 0.95 }, { x: 898, y: 1906, s: 0.95 }],
      win: { x: 430, y: 1520, w: 130, h: 170 }, clock: { x: 990, y: 70, r: 38 }, poster: { x: 40, y: 1560, w: 90, h: 112 }, shelf: { x: 600, y: 1680, w: 440, h: 40 }, lamps: [180, 540, 900],
    },
  };

  function create(root, layoutName) {
    const L = LAYOUTS[layoutName]; const S = D.scenes;
    root.innerHTML = ''; root.style.cssText = `position:relative;width:${L.W}px;height:${L.H}px;overflow:hidden;background:#27386e;font-family:${K.FONT}`;
    const svg = el('svg', { width: L.W, height: L.H, viewBox: `0 0 ${L.W} ${L.H}`, style: 'position:absolute;left:0;top:0' }, root); root.appendChild(svg);
    const world = el('g', {}, svg); // stage-level camera moves this group (classroom + board + characters); HTML captions stay fixed
    const room = CR.room(world, L);

    const stu = [{ hair: '#1b1b2f', shirt: '#2f7bff', girl: false }, { hair: '#3a1f12', shirt: '#ff7aa8', girl: true }].map((o, i) => {
      const gg = el('g', { transform: `translate(${L.students[i].x} ${L.students[i].y}) scale(${L.students[i].s})` }, world); return CR.student(gg, o);
    });

    // ---- whiteboard ----
    const b = L.board, ins = 14, B = { w: b.w - ins * 2, h: b.h - ins * 2 };
    const bg = el('g', {}, world);
    el('rect', { x: b.x + 6, y: b.y + 12, width: b.w, height: b.h, rx: 22, fill: '#000', opacity: 0.3 }, bg);
    el('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: 22, fill: 'url(#boardFrame)', stroke: '#6e7a99', 'stroke-width': 3 }, bg);
    el('rect', { x: b.x + ins, y: b.y + ins, width: B.w, height: B.h, rx: 12, fill: K.C.board }, bg);
    const pat = el('pattern', { id: 'dotsP', width: 36, height: 36, patternUnits: 'userSpaceOnUse' }, el('defs', {}, bg)); el('circle', { cx: 18, cy: 18, r: 1.6, fill: '#c9d3ee' }, pat);
    el('rect', { x: b.x + ins, y: b.y + ins, width: B.w, height: B.h, rx: 12, fill: 'url(#dotsP)' }, bg);
    el('rect', { x: b.x + b.w / 2 - 70, y: b.y + b.h - 2, width: 140, height: 16, rx: 6, fill: '#8e99b8' }, bg);
    ['#ff4d6d', '#2f7bff', '#18b26b'].forEach((c, i) => el('rect', { x: b.x + b.w / 2 - 50 + i * 36, y: b.y + b.h - 8, width: 28, height: 10, rx: 4, fill: c }, bg));
    const led = el('circle', { cx: b.x + b.w - 30, cy: b.y + b.h - 9 + 8, r: 5, fill: '#18b26b' }, bg);
    const bclipId = 'bclip_' + layoutName; const bclip = el('clipPath', { id: bclipId }, el('defs', {}, bg)); el('rect', { x: b.x + ins, y: b.y + ins, width: B.w, height: B.h, rx: 12 }, bclip);
    const clipped = el('g', { 'clip-path': `url(#${bclipId})` }, bg);
    const content = el('g', { transform: `translate(${b.x + ins} ${b.y + ins})` }, clipped);
    const camG = el('g', {}, content);
    const wipe = el('g', {}, clipped); const wlg = el('linearGradient', { id: 'wipeG_' + layoutName, x1: 0, y1: 0, x2: 1, y2: 0 }, el('defs', {}, wipe));
    [[0, '#2f7bff', 0], [0.5, '#9b5cff', 0.95], [1, '#ff4d6d', 0]].forEach(([o, c, a]) => el('stop', { offset: o, 'stop-color': c, 'stop-opacity': a }, wlg));
    const wipeRect = el('rect', { x: b.x, y: b.y, width: b.w * 0.5, height: b.h, fill: `url(#wipeG_${layoutName})` }, wipe);
    // teacher is drawn after the board so the pointer can touch the whiteboard
    const tG = el('g', { transform: `translate(${L.teacher.x} ${L.teacher.y}) scale(${L.teacher.s})` }, world); const teacher = CR.teacher(tG, L);
    room.vignette();

    // ---- HTML overlays: title bar + captions ----
    const css = document.createElement('style');
    css.textContent = `
      .lt-title{position:absolute;display:flex;align-items:center;gap:18px;color:#fff;font-weight:800}
      .lt-no{flex:none;background:linear-gradient(135deg,#ffa51f,#ff4d6d);border-radius:18px;padding:6px 20px;font-size:${L.W > L.H ? 34 : 32}px;box-shadow:0 6px 18px rgba(0,0,0,.35)}
      .lt-name{font-size:${L.W > L.H ? 46 : 44}px;text-shadow:0 3px 12px rgba(0,0,0,.5);white-space:nowrap}
      .lt-sub{font-size:${L.W > L.H ? 26 : 24}px;font-weight:600;color:#cdd8ff;margin-top:-2px}
      .lt-dots{position:absolute;display:flex;gap:10px}
      .lt-dots i{width:${L.W > L.H ? 16 : 14}px;height:${L.W > L.H ? 16 : 14}px;border-radius:50%;background:rgba(255,255,255,.25);transition:none}
      .lt-cap{position:absolute;box-sizing:border-box;border-radius:28px;background:linear-gradient(160deg,rgba(14,22,52,.93),rgba(24,34,78,.93));border:3px solid rgba(160,185,255,.45);box-shadow:0 14px 40px rgba(0,0,0,.45);padding:22px 34px 30px;color:#fff;overflow:hidden;display:flex;align-items:center}
      .lt-txt{font-weight:700;line-height:1.44;width:100%}
      .lt-txt b{font-weight:800}
      .lt-txt .d{color:#8ec0ff}.lt-txt .t{color:#ffc766}.lt-txt .v{color:#ff90a6}.lt-txt .h{color:#cfa9ff}
      .lt-bar{position:absolute;left:0;bottom:0;height:7px;background:linear-gradient(90deg,#2f7bff,#9b5cff,#ff4d6d);border-radius:0 6px 6px 0}
      .lt-card{text-align:center;width:100%}.lt-card .n{font-size:30px;color:#ffc766;font-weight:800}.lt-card .tt{font-size:${L.W > L.H ? 58 : 56}px;font-weight:800;margin-top:6px}.lt-card .ss{font-size:30px;color:#cdd8ff;font-weight:600}`;
    root.appendChild(css);
    const titleEl = document.createElement('div'); titleEl.className = 'lt-title'; set(titleEl, { style: `left:${L.title.x}px;top:${L.title.y}px;width:${L.title.w}px;height:${L.title.h}px` });
    titleEl.innerHTML = '<div class="lt-no"></div><div><div class="lt-name"></div></div>'; root.appendChild(titleEl);
    const dotsEl = document.createElement('div'); dotsEl.className = 'lt-dots'; dotsEl.style.cssText = L.W > L.H ? `left:${L.board.x + 900}px;top:${L.title.y + 30}px` : `left:${L.title.x + 10}px;top:${L.title.y + 84}px`;
    S.forEach(() => dotsEl.appendChild(document.createElement('i'))); root.appendChild(dotsEl);
    const capEl = document.createElement('div'); capEl.className = 'lt-cap'; capEl.style.cssText = `left:${L.caption.x}px;top:${L.caption.y}px;width:${L.caption.w}px;height:${L.caption.h}px`;
    capEl.innerHTML = '<div class="lt-txt"></div><div class="lt-bar"></div>'; root.appendChild(capEl);
    const txt = capEl.querySelector('.lt-txt'), bar = capEl.querySelector('.lt-bar');
    const noEl = titleEl.querySelector('.lt-no'), nameEl = titleEl.querySelector('.lt-name');

    // ---- scenes (lazy) ----
    const built = {};
    function scene(i) {
      if (built[i]) return built[i]; const sc = S[i]; const grp = el('g', { display: 'none' }, camG);
      const m = {}, d = {}; sc.steps.forEach((s) => { m[s.id] = s.at - sc.start; d[s.id] = s.dur; });
      const api = g.LessonScenes[sc.id]({ K, layer: grp, B, isV: L.W < L.H, m, d, dur: sc.dur, sc, L });
      return (built[i] = { grp, api, sc });
    }
    let lastCap = '', lastScene = -1, lastFs = 0;

    function draw(t) {
      t = clamp(t, 0, D.totalDuration + 0.0);
      let si = S.findIndex((s) => t < s.end); if (si < 0) si = S.length - 1;
      const sc = S[si], lt = t - sc.start;
      const sObj = scene(si);
      if (lastScene !== si) { for (const k in built) built[k].grp.setAttribute('display', +k === si ? 'inline' : 'none'); lastScene = si; noEl.textContent = `${sc.no}/${S.length}`; nameEl.textContent = sc.title; Array.from(dotsEl.children).forEach((d, i) => { d.style.background = i < si ? '#18b26b' : i === si ? '#ffa51f' : 'rgba(255,255,255,.25)'; d.style.transform = i === si ? 'scale(1.35)' : 'none'; }); }
      const meta = sObj.api.update(lt) || {};
      // camera: slow push-in + scene-specific focus
      const cam = meta.cam || { z: 1, fx: B.w / 2, fy: B.h / 2 }; const push = 1;
      const z = cam.z * push, hw = B.w / (2 * z), hh = B.h / (2 * z); const fx = clamp(cam.fx, hw, B.w - hw), fy = clamp(cam.fy, hh, B.h - hh);
      camG.setAttribute('transform', `translate(${B.w / 2} ${B.h / 2}) scale(${z.toFixed(4)}) translate(${-fx.toFixed(2)} ${-fy.toFixed(2)})`);
      // stage camera: slow push-in / pull-out drifting toward the board; never reveals outside the stage
      { const dir = si % 2 === 0 ? 1 : -1, k = K.p(lt, 0, sc.dur, K.ease.sm); const zz = 1.0 + 0.055 * (dir > 0 ? k : 1 - k); const hx = L.W / (2 * zz), hy = L.H / (2 * zz);
        const tx = clamp(K.lerp(L.W / 2, L.board.x + L.board.w * 0.55, dir > 0 ? k : 1 - k), hx, L.W - hx), ty = clamp(K.lerp(L.H / 2, L.board.y + L.board.h * 0.6, dir > 0 ? k : 1 - k), hy, L.H - hy);
        world.setAttribute('transform', `translate(${L.W / 2} ${L.H / 2}) scale(${zz.toFixed(4)}) translate(${-tx.toFixed(1)} ${-ty.toFixed(1)})`); }
      // scene transitions
      const fin = si === 0 ? 1 : K.p(lt, 0.25, 0.9, K.ease.out), fout = si === S.length - 1 ? 1 : 1 - K.p(lt, sc.dur - 0.45, sc.dur, K.ease.in);
      sObj.grp.setAttribute('opacity', Math.min(fin, fout).toFixed(3));
      const wp = K.p(lt, 0, 0.95, K.ease.io); const ww = b.w * 0.5; wipeRect.setAttribute('x', (b.x - ww + (b.w + ww * 1.2) * wp).toFixed(1)); wipeRect.setAttribute('width', ww); wipeRect.setAttribute('opacity', (lt < 1 && si > 0 ? 1 : 0));
      // captions
      let st = null; for (const s of sc.steps) if (t >= s.at) st = s;
      let html, fs = L.caption.fs;
      if (!st) { html = `<div class="lt-card"><div class="n">सीन ${sc.no}</div><div class="tt">${sc.title}</div><div class="ss">${sc.sub}</div></div>`; fs = L.caption.fs; }
      else { html = st.text; const c = st.chars; const f = L.W > L.H ? [[60, 1], [88, 0.93], [110, 0.86], [140, 0.78]] : [[60, 1], [88, 0.94], [112, 0.88], [140, 0.8]]; let k = 0.72; for (const [lim, kk] of f) if (c <= lim) { k = kk; break; } fs = L.caption.fs * k; }
      if (html !== lastCap) { txt.innerHTML = html; lastCap = html; } if (fs !== lastFs) { txt.style.fontSize = fs + 'px'; lastFs = fs; }
      const sinceStep = st ? t - st.at : lt; txt.style.opacity = K.p(sinceStep, 0, 0.35, K.ease.out).toFixed(3); txt.style.transform = `translateY(${((1 - K.p(sinceStep, 0, 0.35, K.ease.out)) * 14).toFixed(1)}px)`;
      bar.style.width = st ? ((clamp((t - st.at) / st.dur) * 100).toFixed(2) + '%') : '0%';
      // characters
      const speaking = !!st && t - st.at > 0.15 && t - st.at < Math.min(st.dur - 0.4, st.chars * 0.075 + 1.2) && t < D.totalDuration - 0.5;
      room.update(t); led.setAttribute('opacity', (0.6 + 0.4 * Math.sin(t * 3)).toFixed(2));
      teacher.update(t, { speaking, point: clamp(meta.point == null ? 0.0 : meta.point) });
      const mo = meta.moods || [{}, {}]; stu.forEach((s, i) => s.update(t, mo[i] || {}, i * 1.9 + 0.4));
    }
    return { draw, world, L, B, layout: layoutName, duration: D.totalDuration };
  }
  g.LessonEngine = { create, LAYOUTS };
})(window);
