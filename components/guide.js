/* Shared helpers for the step-by-step guides of the Programmable Photonics lab. */
(() => {
"use strict";
const PI = Math.PI;
const C = { ink: '#161616', muted: '#5c5c5c', rule: '#d9d9d9', light: '#d0302a', lightSoft: '#e08b86', grey: '#8a8a8a',
  si: '#c9c9c9', heat: '#c8962c', blue: '#1d4f91', green: '#2c7a4b' };
const FONT = '13px Charter,"Bitstream Charter","Sitka Text",Cambria,Georgia,serif';
const $ = id => document.getElementById(id);

/* complex numbers */
const cx = (re, im = 0) => ({ re, im });
const add = (a, b) => cx(a.re + b.re, a.im + b.im);
const sub = (a, b) => cx(a.re - b.re, a.im - b.im);
const mul = (a, b) => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const scl = (a, s) => cx(a.re * s, a.im * s);
const div = (a, b) => { const d = b.re * b.re + b.im * b.im; return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); };
const abs2 = a => a.re * a.re + a.im * a.im;
const expj = p => cx(Math.cos(p), Math.sin(p));

/* figures: canvas with device-pixel scaling, redrawn on resize */
const figs = [];
function fig(id, draw) {
  const cv = $(id), ctx = cv.getContext('2d'), H = +cv.getAttribute('height');
  const f = { cv, ctx, H, W: 0, draw };
  f.resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    f.W = cv.clientWidth || cv.parentElement.clientWidth;
    cv.style.height = H + 'px';
    cv.width = Math.round(f.W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    f.redraw();
  };
  f.redraw = () => { ctx.save(); ctx.clearRect(0, 0, f.W, f.H); f.draw(f); ctx.restore(); };
  figs.push(f); return f;
}
let rt = 0;
addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => figs.forEach(f => f.resize()), 60); });

/* controls */
function slider(id, fn) { const el = $(id); const run = () => fn(+el.value); el.addEventListener('input', run); return run; }
function set(id, txt) { const el = $(id); if (el) el.textContent = txt; }
function buttons(ids, fn) { // segmented choice: ids = list of button ids
  const go = id => { ids.forEach(i => $(i).classList.toggle('on', i === id)); fn(id); };
  ids.forEach(i => $(i).addEventListener('click', () => go(i)));
  return go;
}

/* number formats */
const fmt = {
  pct: (v, d = 1) => (100 * v).toFixed(d) + ' %',
  dB: r => (r > 0 && isFinite(r)) ? (10 * Math.log10(r)).toFixed(1) + ' dB' : '∞',
  phase: u => { // u in units of pi
    if (Math.abs(u) < 1e-3) return '0';
    for (const [k, s] of [[1, 'π'], [2, '2π'], [0.5, 'π/2'], [1.5, '3π/2'], [0.25, 'π/4']]) if (Math.abs(u - k) < 1e-3) return s;
    return u.toFixed(2) + 'π';
  },
  sig: (v, n = 3) => { if (v === 0) return '0'; const d = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(v)))); return v.toFixed(Math.min(d, 6)); }
};
const phaseTicks = [[0, '0'], [0.5, 'π/2'], [1, 'π'], [1.5, '3π/2'], [2, '2π']];

function niceTicks(a, b, n = 5) {
  const span = b - a, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => span / s <= n + 0.5) || 10 * mag;
  const out = []; for (let v = Math.ceil(a / step - 1e-9) * step; v <= b + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

/* line plot. series: {f(x)} or {pts:[[x,y]...]}, name, color, width, dash.
   opts: x0,x1,y0,y1, log (y in decades), xlabel, ylabel, xticks [[v,label]], yticks, xfmt, yfmt,
   marker [[x,y,color]], vlines [{x,color,dash,label}], bars [{x,w,y,color}] */
function plot(f, o) {
  const { ctx, W, H } = f;
  const log = !!o.log, y0 = o.y0 ?? 0, y1 = o.y1 ?? 1, x0 = o.x0, x1 = o.x1;
  const L = o.left ?? (log ? 66 : 56), R = 14, T = 30, B = 40, pw = W - L - R, ph = H - T - B;
  const X = x => L + (x - x0) / (x1 - x0) * pw;
  const Y = y => log ? T + ph * (1 - (Math.log10(Math.max(y, 1e-30)) - y0) / (y1 - y0)) : T + ph * (1 - (y - y0) / (y1 - y0));
  f.X = X; f.Y = Y; f.box = { L, T, pw, ph };
  ctx.font = FONT; ctx.lineWidth = 1;
  const yt = o.yticks || (log ? Array.from({ length: y1 - y0 + 1 }, (_, i) => [y0 + i, ((y0 + i) * 10) + ' dB']) : niceTicks(y0, y1, 4).map(v => [v, o.yfmt ? o.yfmt(v) : (+v.toFixed(3)).toString()]));
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  for (const [v, s] of yt) {
    const y = log ? T + ph * (1 - (v - y0) / (y1 - y0)) : Y(v);
    ctx.strokeStyle = C.rule; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(L + pw, y); ctx.stroke();
    ctx.fillStyle = C.muted; ctx.fillText(s, L - 6, y);
  }
  const xt = o.xticks || niceTicks(x0, x1, Math.max(3, Math.min(7, Math.floor(pw / 80)))).map(v => [v, o.xfmt ? o.xfmt(v) : (+v.toFixed(4)).toString()]);
  ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.strokeStyle = C.muted;
  for (const [v, s] of xt) { if (v < x0 - 1e-9 || v > x1 + 1e-9) continue; ctx.fillStyle = C.muted; ctx.fillText(s, X(v), T + ph + 6); ctx.beginPath(); ctx.moveTo(X(v), T + ph); ctx.lineTo(X(v), T + ph + 4); ctx.stroke(); }
  ctx.strokeStyle = C.ink; ctx.beginPath(); ctx.moveTo(L, T); ctx.lineTo(L, T + ph); ctx.lineTo(L + pw, T + ph); ctx.stroke();
  ctx.fillStyle = C.muted; if (o.xlabel) ctx.fillText(o.xlabel, L + pw / 2, T + ph + 22);
  if (o.ylabel) { ctx.save(); ctx.translate(12, T + ph / 2); ctx.rotate(-PI / 2); ctx.textBaseline = 'top'; ctx.fillText(o.ylabel, 0, -6); ctx.restore(); }
  ctx.save(); ctx.beginPath(); ctx.rect(L, T - 2, pw, ph + 4); ctx.clip();
  for (const b of o.bars || []) { ctx.fillStyle = b.color || C.grey; const ya = Y(Math.max(b.y, log ? 10 ** y0 : y0)), yb = Y(b.base ?? (log ? 10 ** y0 : Math.max(0, y0))); ctx.fillRect(X(b.x - b.w / 2), Math.min(ya, yb), X(b.x + b.w / 2) - X(b.x - b.w / 2), Math.abs(yb - ya)); }
  for (const v of o.vlines || []) { ctx.strokeStyle = v.color || C.grey; ctx.setLineDash(v.dash || [4, 4]); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(X(v.x), T); ctx.lineTo(X(v.x), T + ph); ctx.stroke(); ctx.setLineDash([]);
    if (v.label) { ctx.fillStyle = v.color || C.grey; ctx.textAlign = X(v.x) > L + pw - 60 ? 'right' : 'left'; ctx.textBaseline = 'top'; ctx.fillText(v.label, X(v.x) + (ctx.textAlign === 'left' ? 4 : -4), T + 2); } }
  for (const s of o.series || []) {
    ctx.beginPath(); ctx.setLineDash(s.dash || []);
    if (s.pts) s.pts.forEach(([x, y], i) => i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)));
    else { const n = s.n || Math.max(240, Math.round(pw * 1.5)); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = s.f(x); i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)); } }
    ctx.strokeStyle = s.color; ctx.lineWidth = s.width || 2; ctx.lineJoin = 'round'; ctx.stroke();
    if (s.dots) for (const [x, y] of s.pts) { ctx.beginPath(); ctx.arc(X(x), Y(y), 3, 0, 2 * PI); ctx.fillStyle = s.color; ctx.fill(); }
  }
  ctx.restore(); ctx.setLineDash([]);
  for (const [x, y, col] of o.marker || []) { ctx.beginPath(); ctx.arc(X(x), Y(y), 4.5, 0, 2 * PI); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); }
  let lx = L + 4; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  for (const s of (o.series || []).concat(o.legendExtra || []).filter(s => s.name)) {
    ctx.strokeStyle = s.color; ctx.lineWidth = 2; ctx.setLineDash(s.dash || []); ctx.beginPath(); ctx.moveTo(lx, T - 18); ctx.lineTo(lx + 18, T - 18); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = C.ink; ctx.fillText(s.name, lx + 23, T - 18); lx += 34 + ctx.measureText(s.name).width;
  }
}

/* heat map of values in [0,1]; data[j*nx+i], j=0 at top. palette: white -> red -> dark */
function heatmap(ctx, data, nx, ny, x, y, w, h) {
  const im = ctx.createImageData(nx, ny);
  for (let k = 0; k < nx * ny; k++) {
    const v = Math.max(0, Math.min(1, data[k]));
    const r = v < 0.6 ? 255 - (255 - 208) * v / 0.6 : 208 - (208 - 90) * (v - 0.6) / 0.4;
    const g = v < 0.6 ? 255 - (255 - 48) * v / 0.6 : 48 - (48 - 10) * (v - 0.6) / 0.4;
    const b = v < 0.6 ? 255 - (255 - 42) * v / 0.6 : 42 - (42 - 10) * (v - 0.6) / 0.4;
    im.data[4 * k] = r; im.data[4 * k + 1] = g; im.data[4 * k + 2] = b; im.data[4 * k + 3] = 255;
  }
  const off = document.createElement('canvas'); off.width = nx; off.height = ny; off.getContext('2d').putImageData(im, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.drawImage(off, x, y, w, h);
}

/* waveguide stroke helpers for schematics */
function guide(ctx, pts, power) { // pts: [[x,y]...]; draws silicon core and light on top
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = C.si; ctx.lineWidth = 7; ctx.stroke();
  if (power > 0.004) {
    ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.lineCap = 'butt'; ctx.strokeStyle = `rgba(208,48,42,${0.2 + 0.8 * Math.sqrt(Math.min(1, power))})`; ctx.lineWidth = 1.2 + 5 * Math.min(1, power); ctx.stroke();
  }
}
function label(ctx, txt, x, y, align = 'center', base = 'middle', color = C.muted) {
  ctx.font = FONT; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(txt, x, y);
}
const smooth = t => t * t * (3 - 2 * t);
function sbend(x0, y0, x1, y1, n = 24) { const p = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * smooth(t)]); } return p; }

/* MZI model, input on the top port */
function mzi({ dphi = 0, k1 = 0.5, k2 = 0.5, a1 = 1, a2 = 1 }) {
  const t1 = Math.sqrt(1 - k1), j1 = cx(0, Math.sqrt(k1)), t2 = Math.sqrt(1 - k2), j2 = cx(0, Math.sqrt(k2));
  let u = cx(t1), l = j1;
  u = mul(u, cx(a1 * Math.cos(-dphi), a1 * Math.sin(-dphi))); l = scl(l, a2);
  const bar = add(mul(cx(t2), u), mul(j2, l)), cross = add(mul(j2, u), mul(cx(t2), l));
  return { armTop: abs2(u), armBot: abs2(l), bar: abs2(bar), cross: abs2(cross) };
}

/* top view of an MZI with light levels */
function mziSchematic(f, r, opts = {}) {
  const { ctx, W, H } = f;
  const m = Math.max(56, W * 0.11), x0 = m, x1 = W - m;
  const yT = H * 0.30, yB = H * 0.70, gap = (yB - yT) * 0.16, yc = (yT + yB) / 2;
  const cw = Math.min(110, (x1 - x0) * 0.2), sw = (x1 - x0) * 0.1;
  const c1a = x0 + sw, c1b = c1a + cw, c2b = x1 - sw, c2a = c2b - cw;
  const sb = Math.min(60, (c2a - c1b) * 0.25);
  const yAt = (x, w) => {
    const far = w ? yB : yT, near = w ? yc + gap / 2 : yc - gap / 2;
    if (x <= c1a - sb || x >= c2b + sb) return far;
    if (x < c1a) return far + (near - far) * smooth((x - (c1a - sb)) / sb);
    if (x <= c1b) return near;
    if (x < c1b + sb) return near + (far - near) * smooth((x - c1b) / sb);
    if (x <= c2a - sb) return far;
    if (x < c2a) return far + (near - far) * smooth((x - (c2a - sb)) / sb);
    if (x <= c2b) return near;
    return near + (far - near) * smooth((x - c2b) / sb);
  };
  const regions = [[x0, (c1a + c1b) / 2, [1, 0]], [(c1a + c1b) / 2, (c2a + c2b) / 2, [r.armTop, r.armBot]], [(c2a + c2b) / 2, x1, [r.bar, r.cross]]];
  for (const w of [0, 1]) { const p = []; for (let x = x0; x <= x1; x += 2) p.push([x, yAt(x, w)]); guide(ctx, p, 0); }
  for (const w of [0, 1]) for (const [xa, xb, pw] of regions) {
    const p = []; for (let x = xa; x <= xb + 0.01; x += 2) p.push([Math.min(x, xb), yAt(Math.min(x, xb), w)]);
    if (pw[w] > 0.004) { ctx.beginPath(); p.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
      ctx.strokeStyle = `rgba(208,48,42,${0.2 + 0.8 * Math.sqrt(pw[w])})`; ctx.lineWidth = 1.2 + 5 * pw[w]; ctx.stroke(); }
  }
  if (opts.heater !== undefined) {
    const hx = c1b + sb + 6, hw = c2a - sb - 6 - hx, frac = Math.min(1, opts.heater);
    ctx.fillStyle = 'rgba(200,150,44,' + (0.35 + 0.65 * frac) + ')'; ctx.fillRect(hx, yT - 13, hw, 7);
    label(ctx, 'heater', hx + hw / 2, yT - 16, 'center', 'bottom');
  }
  if (opts.dL) label(ctx, '+ΔL', (c1b + c2a) / 2, yT - 10, 'center', 'bottom');
  label(ctx, opts.c1 || 'coupler', (c1a + c1b) / 2, yB + 14, 'center', 'top'); label(ctx, opts.c2 || 'coupler', (c2a + c2b) / 2, yB + 14, 'center', 'top');
  const pct = v => (100 * v).toFixed(v > 0.995 || v < 0.005 ? 0 : 1) + ' %';
  label(ctx, 'in', x0 - 10, yT, 'right', 'middle', C.ink); label(ctx, '–', x0 - 10, yB, 'right');
  label(ctx, pct(r.bar), x1 + 10, yT - 9, 'left', 'middle', C.ink); label(ctx, pct(r.cross), x1 + 10, yB - 9, 'left', 'middle', C.ink);
  label(ctx, opts.barName || 'bar', x1 + 10, yT + 9, 'left'); label(ctx, opts.crossName || 'cross', x1 + 10, yB + 9, 'left');
}

function start(...updaters) { figs.forEach(f => f.resize()); updaters.forEach(u => u()); }

window.G = { PI, C, FONT, $, cx, add, sub, mul, scl, div, abs2, expj, fig, slider, set, buttons, fmt, phaseTicks, niceTicks, plot, heatmap, guide, label, sbend, smooth, mzi, mziSchematic, start };
})();
