/* LessonKit — reusable maths-visualisation components (SVG, deterministic: every update is a pure function of its inputs). */
(function (g) {
  const NS = 'http://www.w3.org/2000/svg';
  const K = {};
  K.C = { // palette (distance = blue, time = amber, speed = coral, extra = violet, ok = green)
    d: '#2f7bff', dl: '#9cc3ff', t: '#ffa51f', tl: '#ffd48a', v: '#ff4d6d', vl: '#ffb3c1', h: '#9b5cff', hl: '#d3b8ff',
    ok: '#18b26b', ink: '#16213e', ink2: '#4a5578', grid: '#dfe6f5', board: '#fbfcff', gold: '#ffd447',
  };
  K.FONT = "'LessonSans','Noto Sans Devanagari','Noto Sans',sans-serif";
  K.el = (tag, a, parent) => { const e = document.createElementNS(NS, tag); if (a) K.set(e, a); if (parent) parent.appendChild(e); return e; };
  K.set = (e, a) => { for (const k in a) { const v = a[k]; if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v); } return e; };
  K.clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  K.lerp = (a, b, t) => a + (b - a) * t;
  K.ease = {
    lin: (x) => x,
    io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
    out: (x) => 1 - Math.pow(1 - x, 3),
    in: (x) => x * x * x,
    back: (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); },
    sm: (x) => x * x * (3 - 2 * x),
  };
  /** progress of t between a and b, eased, clamped 0..1 */
  K.p = (t, a, b, f = K.ease.io) => f(K.clamp((t - a) / Math.max(1e-9, b - a)));
  K.fmt = (n, d = 2) => (Math.round(n * 10 ** d) / 10 ** d).toFixed(d);
  K.fmtT = (n) => String(Math.round(n * 1000) / 1000);
  /** piecewise-smooth keyframes: pts = [[t0,v0],[t1,v1],...] */
  K.keys = (pts, t, f = K.ease.io) => {
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return K.lerp(va, vb, f(K.clamp((t - a) / Math.max(1e-9, b - a)))); }
    return pts[pts.length - 1][1];
  };
  /** camera keyframes: keys = [[t, zoom, focusX, focusY], ...] -> {z,fx,fy} (smooth between keys) */
  K.cam = (lt, keys) => ({ z: K.keys(keys.map((k) => [k[0], k[1]]), lt), fx: K.keys(keys.map((k) => [k[0], k[2]]), lt), fy: K.keys(keys.map((k) => [k[0], k[3]]), lt) });
  K.text = (parent, x, y, str, o = {}) => K.el('text', Object.assign({ x, y, 'font-family': K.FONT, 'font-size': o.size || 28, 'font-weight': o.weight || 700, fill: o.fill || K.C.ink, 'text-anchor': o.anchor || 'start', 'dominant-baseline': o.base || 'auto', html: str }, o.attrs || {}), parent);
  /** rich equation: parts = [{t:'s(t)', c:'#..', id:'a'}...] -> single <text> with tspans (no text measuring needed). */
  K.rich = (parent, x, y, parts, o = {}) => {
    const t = K.text(parent, x, y, '', o); const spans = {};
    parts.forEach((pt, i) => { const s = K.el('tspan', { fill: pt.c || o.fill || K.C.ink, 'font-style': pt.i ? 'italic' : 'normal', text: pt.t }, t); spans[pt.id || i] = s; });
    t.spans = spans; return t;
  };
  K.hl = (span, a) => { // marker-style highlight on a tspan, a = 0..1
    if (a <= 0.01) { span.removeAttribute('stroke'); return; }
    span.setAttribute('stroke', K.C.gold); span.setAttribute('stroke-opacity', a.toFixed(3)); span.setAttribute('stroke-width', '14'); span.setAttribute('stroke-linejoin', 'round'); span.setAttribute('paint-order', 'stroke');
  };
  K.show = (e, a) => { a = K.clamp(a); e.setAttribute('opacity', a.toFixed(3)); e.setAttribute('display', a <= 0.002 ? 'none' : 'inline'); };
  K.xf = (e, x, y, s = 1, r = 0) => e.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${r.toFixed(2)}) scale(${s.toFixed(4)})`);

  let uid = 0;
  /** Cartesian axes with grid, ticks, labels. Returns mapping functions + a clipped plotting layer. */
  K.Axes = (parent, o) => {
    const { x, y, w, h, xr, yr, xt, yt, xlab, ylab, fs = 24, grid = true } = o;
    const g = K.el('g', {}, parent);
    const id = 'clip' + uid++;
    const X = (v) => x + ((v - xr[0]) / (xr[1] - xr[0])) * w;
    const Y = (v) => y + h - ((v - yr[0]) / (yr[1] - yr[0])) * h;
    K.el('rect', { x, y, width: w, height: h, rx: 6, fill: '#ffffff', stroke: K.C.grid, 'stroke-width': 2 }, g);
    if (grid) {
      for (const v of xt) K.el('line', { x1: X(v), y1: y, x2: X(v), y2: y + h, stroke: K.C.grid, 'stroke-width': 1.5 }, g);
      for (const v of yt) K.el('line', { x1: x, y1: Y(v), x2: x + w, y2: Y(v), stroke: K.C.grid, 'stroke-width': 1.5 }, g);
    }
    K.el('line', { x1: x, y1: y + h, x2: x + w, y2: y + h, stroke: K.C.ink, 'stroke-width': 3.5 }, g);
    K.el('line', { x1: x, y1: y, x2: x, y2: y + h, stroke: K.C.ink, 'stroke-width': 3.5 }, g);
    for (const v of xt) K.text(g, X(v), y + h + fs + 6, K.fmtT(v), { size: fs, anchor: 'middle', fill: K.C.ink2, weight: 600 });
    for (const v of yt) K.text(g, x - 10, Y(v) + fs * 0.35, K.fmtT(v), { size: fs, anchor: 'end', fill: K.C.ink2, weight: 600 });
    if (xlab) K.text(g, x + w, y + h + fs * 2.85, xlab, { size: fs + 2, anchor: 'end', fill: K.C.t });
    if (ylab) K.text(g, x + 6, y - 12, ylab, { size: fs + 2, anchor: 'start', fill: o.ycolor || K.C.d });
    const clip = K.el('clipPath', { id }, K.el('defs', {}, g)); K.el('rect', { x, y, width: w, height: h }, clip);
    const layer = K.el('g', { 'clip-path': `url(#${id})` }, g);
    return { g, X, Y, layer, x, y, w, h, xr, yr };
  };
  /** polyline of f over [a,b] */
  K.path = (A, f, a, b, n = 60) => { let d = ''; for (let i = 0; i <= n; i++) { const t = a + ((b - a) * i) / n; d += (i ? 'L' : 'M') + A.X(t).toFixed(1) + ' ' + A.Y(f(t)).toFixed(1); } return d; };
  /** infinite line through (x0,y0) with slope m, clipped to axes box (by layer clip). */
  K.lineSlope = (A, x0, y0, m) => { const a = A.xr[0] - 1, b = A.xr[1] + 1; return `M${A.X(a).toFixed(1)} ${A.Y(y0 + m * (a - x0)).toFixed(1)}L${A.X(b).toFixed(1)} ${A.Y(y0 + m * (b - x0)).toFixed(1)}`; };

  /** Side-view car. update(x,y,wheelRot,speed01) */
  K.Car = (parent, scale = 1, color = '#ff4d6d') => {
    const g = K.el('g', {}, parent); const body = K.el('g', {}, g);
    const lines = K.el('g', {}, g);
    for (let i = 0; i < 4; i++) K.el('rect', { x: -95 - i * 18, y: -48 + i * 17, width: 46 - i * 6, height: 5, rx: 2.5, fill: '#8aa0d6', opacity: 0.0 }, lines);
    K.el('ellipse', { cx: 0, cy: 8, rx: 100, ry: 9, fill: '#000', opacity: 0.18 }, g);
    K.el('path', { d: 'M-88 -8 L-88 -34 Q-88 -44 -76 -46 L-48 -50 L-24 -80 Q-18 -86 -8 -86 L44 -86 Q56 -86 62 -76 L76 -52 L84 -48 Q96 -44 96 -32 L96 -8 Z', fill: color, stroke: '#16213e', 'stroke-width': 4, 'stroke-linejoin': 'round' }, body);
    K.el('path', { d: 'M-18 -50 L-4 -74 L20 -74 L20 -50 Z', fill: '#cfe8ff', stroke: '#16213e', 'stroke-width': 3, 'stroke-linejoin': 'round' }, body);
    K.el('path', { d: 'M28 -50 L28 -74 L44 -74 Q50 -74 54 -66 L62 -50 Z', fill: '#cfe8ff', stroke: '#16213e', 'stroke-width': 3, 'stroke-linejoin': 'round' }, body);
    K.el('rect', { x: 84, y: -40, width: 14, height: 10, rx: 4, fill: '#ffe066', stroke: '#16213e', 'stroke-width': 2 }, body);
    K.el('rect', { x: -92, y: -40, width: 8, height: 10, rx: 3, fill: '#c1121f' }, body);
    const wheels = [-52, 56].map((cx) => {
      const w = K.el('g', { transform: `translate(${cx} -8)` }, body);
      K.el('circle', { r: 21, fill: '#222b45', stroke: '#16213e', 'stroke-width': 3 }, w);
      const spin = K.el('g', {}, w); K.el('circle', { r: 11, fill: '#dfe6f5' }, spin);
      for (let i = 0; i < 4; i++) K.el('rect', { x: -1.5, y: -10, width: 3, height: 20, fill: '#222b45', transform: `rotate(${i * 45})` }, spin);
      return spin;
    });
    return {
      g,
      update(x, y, rot, sp) {
        K.xf(g, x, y, scale);
        wheels.forEach((w) => w.setAttribute('transform', `rotate(${rot.toFixed(1)})`));
        body.setAttribute('transform', `rotate(${(-sp * 1.8).toFixed(2)} -60 0)`);
        Array.from(lines.children).forEach((c, i) => c.setAttribute('opacity', (K.clamp(sp * 1.4 - i * 0.18) * 0.8).toFixed(2)));
      },
    };
  };
  /** Speedometer gauge, value in m/s. */
  K.Speedo = (parent, o) => {
    const { cx, cy, r, max = 10, step = 2 } = o; const g = K.el('g', {}, parent);
    const a0 = 210, a1 = -30; // degrees, clockwise sweep
    const P = (a, rr) => [cx + rr * Math.cos((a * Math.PI) / 180), cy - rr * Math.sin((a * Math.PI) / 180)];
    K.el('circle', { cx, cy, r: r + 14, fill: '#1c2541', stroke: '#8fa3d6', 'stroke-width': 5 }, g);
    K.el('circle', { cx, cy, r: r + 2, fill: '#0f1830' }, g);
    const arc = (A, B, rr) => { const [x1, y1] = P(A, rr), [x2, y2] = P(B, rr); return `M${x1.toFixed(1)} ${y1.toFixed(1)}A${rr} ${rr} 0 ${Math.abs(A - B) > 180 ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`; };
    K.el('path', { d: arc(a0, a1, r - 14), fill: 'none', stroke: '#2b3a67', 'stroke-width': 14, 'stroke-linecap': 'round' }, g);
    const fill = K.el('path', { d: '', fill: 'none', stroke: K.C.v, 'stroke-width': 14, 'stroke-linecap': 'round' }, g);
    for (let v = 0; v <= max + 1e-6; v += step) {
      const a = a0 + ((a1 - a0) * v) / max; const [x1, y1] = P(a, r - 30), [x2, y2] = P(a, r - 4), [tx, ty] = P(a, r - 56);
      K.el('line', { x1, y1, x2, y2, stroke: '#cdd8ff', 'stroke-width': 4 }, g);
      K.text(g, tx, ty + r * 0.06, String(v), { size: r * 0.17, anchor: 'middle', fill: '#cdd8ff', weight: 700 });
    }
    const needle = K.el('g', {}, g); K.el('path', { d: `M-8 0 L0 ${-(r - 24)} L8 0 Z`, fill: '#ffe066', stroke: '#16213e', 'stroke-width': 2 }, needle);
    K.el('circle', { cx, cy, r: 13, fill: '#ffe066', stroke: '#16213e', 'stroke-width': 3 }, g);
    K.el('rect', { x: cx - r * 0.62, y: cy + r * 0.38, width: r * 1.24, height: r * 0.42, rx: 10, fill: '#0a1020', stroke: '#8fa3d6', 'stroke-width': 2 }, g);
    const val = K.text(g, cx - r * 0.1, cy + r * 0.69, '0.0', { size: r * 0.3, anchor: 'middle', fill: '#ffd447' });
    K.text(g, cx, cy - r * 0.42, 'SPEED', { size: r * 0.13, anchor: 'middle', fill: '#8fa3d6' });
    K.text(g, cx + r * 0.56, cy + r * 0.6, 'm/s', { size: r * 0.13, anchor: 'end', fill: '#8fa3d6' });
    return {
      g,
      update(v, label) {
        const vv = K.clamp(v, 0, max); const a = a0 + ((a1 - a0) * vv) / max;
        needle.setAttribute('transform', `translate(${cx} ${cy}) rotate(${(90 - a).toFixed(2)})`);
        fill.setAttribute('d', vv > 0.02 ? arc(a0, a, r - 14) : ''); val.textContent = label != null ? label : K.fmt(v, 1);
      },
    };
  };
  /** Rounded value chip: label above value. */
  K.Chip = (parent, o) => {
    const { x, y, w, h, label, color, unit = '' } = o; const g = K.el('g', {}, parent);
    K.el('rect', { x, y, width: w, height: h, rx: 18, fill: '#fff', stroke: color, 'stroke-width': 4 }, g);
    K.el('path', { d: `M${x} ${y + h * 0.42}V${y + 18}Q${x} ${y} ${x + 18} ${y}H${x + w - 18}Q${x + w} ${y} ${x + w} ${y + 18}V${y + h * 0.42}Z`, fill: color }, g);
    K.text(g, x + w / 2, y + h * 0.21, label, { size: h * 0.22, anchor: 'middle', fill: '#fff', base: 'central' });
    const v = K.text(g, x + w / 2, y + h * 0.8, '0', { size: h * 0.34, anchor: 'middle', fill: K.C.ink });
    return { g, set(s) { v.textContent = s + unit; } };
  };
  /** Arrow (line + head). set(x1,y1,x2,y2) */
  K.arrow = (parent, a = {}) => {
    const g = K.el('g', {}, parent); const l = K.el('line', { stroke: a.color || K.C.ink, 'stroke-width': a.w || 5, 'stroke-linecap': 'round' }, g);
    const hd = K.el('path', { fill: a.color || K.C.ink }, g);
    return {
      g,
      set(x1, y1, x2, y2) {
        const ang = Math.atan2(y2 - y1, x2 - x1), s = (a.w || 5) * 3.2;
        const bx = x2 - Math.cos(ang) * s * 0.8, by = y2 - Math.sin(ang) * s * 0.8; K.set(l, { x1, y1, x2: bx, y2: by });
        hd.setAttribute('d', `M${x2} ${y2}L${x2 - Math.cos(ang - 0.45) * s} ${y2 - Math.sin(ang - 0.45) * s}L${x2 - Math.cos(ang + 0.45) * s} ${y2 - Math.sin(ang + 0.45) * s}Z`);
      },
    };
  };
  /** Horizontal bracket between x1..x2 at y with label (dir 1 = label below, -1 = above). */
  K.bracket = (parent, color) => {
    const g = K.el('g', {}, parent); const p = K.el('path', { fill: 'none', stroke: color, 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
    const t = K.text(g, 0, 0, '', { size: 30, anchor: 'middle', fill: color });
    return { g, set(x1, x2, y, label, size = 30, dir = 1) { p.setAttribute('d', `M${x1} ${y - 12 * dir}L${x1} ${y}L${x2} ${y}L${x2} ${y - 12 * dir}`); K.set(t, { x: (x1 + x2) / 2, y: y + 40 * dir, 'font-size': size, text: label }); } };
  };
  g.LessonKit = K;
})(window);
