/* DriveTheory 3D engine (three.js r149, global THREE).
 * World units are metres internally so the physics is easy to check against the Highway Code;
 * everything shown to the learner is converted to miles, yards and feet.
 * Axes: x = east, z = south, y = up. Heading h: 0 = north (-z), 90 = east (+x). UK: drive on the left.
 * Angles for circles (DT.arc): x = cx + r cos(a), z = cz + r sin(a); increasing a is clockwise on a north-up map.
 */
(function () {
'use strict';
const T = THREE;
if (T.ColorManagement) T.ColorManagement.legacyMode = false;
const DT = window.DT = window.DT || {};
const MPH = 0.44704, YD = 0.9144, FT = 0.3048, D2R = Math.PI / 180;
DT.mph = v => v * MPH; DT.toMph = v => v / MPH;
DT.yd = y => y * YD; DT.toYd = m => m / YD; DT.toFt = m => m / FT; DT.ft = f => f * FT;
DT.rad = d => d * D2R;
DT.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
DT.lerp = (a, b, t) => a + (b - a) * t;
DT.smoothstep = (a, b, x) => { const t = DT.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---------------- motion: chains of constant-acceleration segments ---------------- */
class Motion {
  constructor(v0 = 0, t0 = 0, s0 = 0) { this.segs = []; this.t0 = t0; this.s0 = s0; this.v0 = v0; this.t = t0; this.s = s0; this.v = v0; }
  _seg(dt, a) {
    if (!(dt > 1e-6)) return this;
    this.segs.push({ t0: this.t, t1: this.t + dt, s0: this.s, v0: this.v, a });
    this.s += this.v * dt + 0.5 * a * dt * dt; this.v += a * dt; if (this.v < 1e-4) this.v = 0; this.t += dt; return this;
  }
  cruise(d) { if (d <= 0) return this; if (this.v <= 0) throw new Error('cruise while stopped'); return this._seg(d / this.v, 0); }
  cruiseTo(s) { return this.cruise(s - this.s); }
  cruiseFor(dt) { return this._seg(dt, 0); }
  cruiseUntil(t) { return this._seg(t - this.t, 0); }
  speedTo(v1, d) {
    if (d <= 0) return this; const v0 = this.v;
    if (Math.abs(v1 - v0) < 1e-6) return this.cruise(d);
    const a = (v1 * v1 - v0 * v0) / (2 * d); return this._seg((v1 - v0) / a, a);
  }
  speedToAt(v1, s) { return this.speedTo(v1, s - this.s); }
  stopAt(s) { return this.speedToAt(0, s); }
  wait(dt) { return this._seg(dt, 0); }
  waitUntil(t) { return this._seg(t - this.t, 0); }
  accelTo(v1, a) { const dv = v1 - this.v; if (Math.abs(dv) < 1e-6) return this; return this._seg(Math.abs(dv) / a, Math.sign(dv) * a); }
  at(t) {
    const g = this.segs;
    if (!g.length || t <= g[0].t0) return { s: this.s0 + this.v0 * (t - this.t0), v: this.v0, a: 0 };
    if (t >= this.t) return { s: this.s + this.v * (t - this.t), v: this.v, a: 0 };
    for (const q of g) if (t <= q.t1) { const d = t - q.t0; return { s: q.s0 + q.v0 * d + 0.5 * q.a * d * d, v: Math.max(0, q.v0 + q.a * d), a: q.a }; }
    return { s: this.s, v: this.v, a: 0 };
  }
  /* first time the motion reaches distance s */
  timeAt(s) {
    if (s <= this.s0) return this.v0 > 0 ? this.t0 - (this.s0 - s) / this.v0 : this.t0;
    for (const q of this.segs) {
      const s1 = q.s0 + q.v0 * (q.t1 - q.t0) + 0.5 * q.a * (q.t1 - q.t0) ** 2;
      if (s <= s1 + 1e-9) {
        const d = s - q.s0;
        if (Math.abs(q.a) < 1e-9) return q.v0 > 0 ? q.t0 + d / q.v0 : q.t0;
        const disc = Math.max(0, q.v0 * q.v0 + 2 * q.a * d);
        return q.t0 + (-q.v0 + Math.sqrt(disc)) / q.a;
      }
    }
    return this.v > 0 ? this.t + (s - this.s) / this.v : Infinity;
  }
}
DT.motion = (v0, t0, s0) => new Motion(v0, t0, s0);

/* ---------------- paths (polylines in the xz plane) ---------------- */
class Path {
  constructor(pts) {
    this.p = pts.map(q => [q[0], q[1]]); this.c = [0];
    for (let i = 1; i < this.p.length; i++) this.c.push(this.c[i - 1] + Math.hypot(this.p[i][0] - this.p[i - 1][0], this.p[i][1] - this.p[i - 1][1]));
    this.length = this.c[this.c.length - 1];
  }
  _i(s) { let lo = 0, hi = this.c.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.c[m] <= s) lo = m; else hi = m; } return lo; }
  at(s) {
    const n = this.p.length;
    let i; if (s <= 0) i = 0; else if (s >= this.length) i = n - 2; else i = this._i(s);
    const a = this.p[i], b = this.p[i + 1], L = (this.c[i + 1] - this.c[i]) || 1e-6;
    const t = (s - this.c[i]) / L, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
    // smooth heading by blending with the neighbouring segment
    let h = Math.atan2(dx, -dz);
    if (s > 0 && s < this.length) {
      const j = t < 0.5 ? i - 1 : i + 1;
      if (j >= 0 && j < n - 1) {
        const c = this.p[j], d = this.p[j + 1], h2 = Math.atan2(d[0] - c[0], -(d[1] - c[1]));
        let dh = h2 - h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
        if (Math.abs(dh) < 2.0) h += dh * Math.abs(t - 0.5); // no blending across a reversing cusp
      }
    }
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, h };
  }
  /* Where a vehicle's body is at s: eased into and out of bends, and pointing along the line between its axles (f metres either side),
   * so it turns in gradually instead of spinning on its middle. k = how sharply it is turning (per metre, + = right). */
  pose(s, f, w, stops = []) {
    if (this.p.length < 3) return Object.assign(this.at(s), { k: 0 });
    if (!this.cusps) { // points where a reversing move starts: no easing across them
      this.cusps = [];
      for (let i = 1; i < this.p.length - 1; i++) { const a = this.p[i - 1], b = this.p[i], c = this.p[i + 1], ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1]; if (ux * vx + uz * vz < -0.4 * Math.hypot(ux, uz) * Math.hypot(vx, vz)) this.cusps.push(this.c[i]); }
    }
    let cusp = Infinity, stop = Infinity; for (const c of this.cusps) cusp = Math.min(cusp, Math.abs(s - c));
    if (stops.end != null && s <= stops.end + 0.01) cusp = Math.min(cusp, Math.abs(s - stops.end)); // parked for good: end up square
    for (const c of stops) stop = Math.min(stop, Math.abs(s - c)); // a waiting car stays straight, wheels too: it only turns in as it moves off
    f = Math.min(f, cusp / 2); w = Math.min(w, cusp / 2); if (f < 0.05) return Object.assign(this.at(s), { k: 0 });
    const ff = Math.min(f, stop / 2), wf = Math.min(w, stop / 2); // how far ahead the body may already lean into the bend
    const ease = (u, r) => { let x = 0, z = 0, n = 0; for (let k = -4; k <= 4; k++) { const g = 5 - Math.abs(k), e = this.at(u + r * k / 4); x += e.x * g; z += e.z * g; n += g; } return [x / n, z / n]; };
    const A = ease(s - f, w), M = ease(s, wf), B = ease(s + ff, wf), dir = (a, b) => Math.atan2(b[0] - a[0], a[1] - b[1]);
    let d = ff < 0.05 ? 0 : dir(M, B) - dir(A, M); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    return { x: M[0], z: M[1], h: dir(A, B), k: 2 * d / (f + ff) * DT.smoothstep(0, 1.5, Math.min(cusp, stop)) };
  }
  nearestS(x, z) {
    let best = Infinity, bs = 0;
    for (let i = 0; i < this.p.length - 1; i++) {
      const a = this.p[i], b = this.p[i + 1], vx = b[0] - a[0], vz = b[1] - a[1], L2 = vx * vx + vz * vz || 1e-9;
      const t = DT.clamp(((x - a[0]) * vx + (z - a[1]) * vz) / L2, 0, 1), px = a[0] + vx * t, pz = a[1] + vz * t, d = Math.hypot(x - px, z - pz);
      if (d < best) { best = d; bs = this.c[i] + t * Math.sqrt(L2); }
    }
    return bs;
  }
  slice(s0, s1, step = 0.5) { const out = []; const n = Math.max(1, Math.ceil((s1 - s0) / step)); for (let k = 0; k <= n; k++) { const q = this.at(s0 + (s1 - s0) * k / n); out.push([q.x, q.z]); } return out; }
}
DT.path = pts => new Path(pts);
/* smooth curve through control points (centripetal Catmull-Rom), resampled every `step` metres */
DT.smooth = (ctrl, step = 0.5) => {
  const c = new T.CatmullRomCurve3(ctrl.map(p => new T.Vector3(p[0], 0, p[1])), false, 'centripetal');
  const n = Math.max(2, Math.ceil(c.getLength() / step));
  return c.getSpacedPoints(n).map(v => [v.x, v.z]);
};
DT.smoothPath = (ctrl, step) => new Path(DT.smooth(ctrl, step));
DT.arc = (cx, cz, r, a0, a1, step = 1) => { const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) * D2R * r / step)); const out = []; for (let k = 0; k <= n; k++) { const a = (a0 + (a1 - a0) * k / n) * D2R; out.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); } return out; };
DT.rot = (p, deg) => { const a = deg * D2R, c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; };
/* offset a polyline sideways: d > 0 moves to the right of the direction of travel */
DT.offset = (pts, d) => pts.map((p, i) => {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
  let dx = b[0] - a[0], dz = b[1] - a[1]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
  return [p[0] - dz * d, p[1] + dx * d];
});
/* a straight road path with smooth sideways moves: xAt(z) style helper for long straight roads heading north */
DT.northPath = (z0, z1, xAt, step = 2) => { const out = []; const n = Math.ceil(Math.abs(z0 - z1) / step); for (let k = 0; k <= n; k++) { const z = z0 + (z1 - z0) * k / n; out.push([xAt(z), z]); } return new Path(out); };

/* ---------------- canvas textures ---------------- */
const texCache = {};
DT.canvasTex = (key, w, h, draw) => {
  if (texCache[key]) return texCache[key];
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new T.CanvasTexture(cv); t.anisotropy = 4; if ('colorSpace' in t) t.colorSpace = 'srgb'; else t.encoding = T.sRGBEncoding; texCache[key] = t; return t;
};
/* an official sign drawing (assets/signs/<id>.svg) as a sign face; draw() is what shows until, or unless, the picture loads */
DT.signTex = (id, draw) => {
  const key = 'sign-' + id; if (texCache[key]) return texCache[key];
  let cx; const t = DT.canvasTex(key, 512, 512, (c) => { cx = c; c.save(); c.scale(2, 2); draw(c); c.restore(); }), im = new Image();
  im.onload = () => { const k = 508 / Math.max(im.width, im.height), w = im.width * k, h = im.height * k; cx.clearRect(0, 0, 512, 512); cx.drawImage(im, 256 - w / 2, 256 - h / 2, w, h); t.needsUpdate = true; document.dispatchEvent(new Event('dt-redraw')); };
  im.src = '../assets/signs/' + id + '.svg'; return t;
};
function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
const SIGN = {
  giveway: () => DT.signTex('giveway', (c) => {
    c.fillStyle = '#d32f2f'; c.beginPath(); c.moveTo(12, 30); c.lineTo(244, 30); c.lineTo(128, 240); c.closePath(); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(50, 52); c.lineTo(206, 52); c.lineTo(128, 194); c.closePath(); c.fill();
    c.fillStyle = '#111'; c.font = 'bold 30px Arial'; c.textAlign = 'center'; c.fillText('GIVE', 128, 95); c.fillText('WAY', 128, 128);
  }),
  stop: () => DT.signTex('stop', (c) => {
    const o = (r, col) => { c.fillStyle = col; c.beginPath(); for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4; c.lineTo(128 + r * Math.cos(a), 128 + r * Math.sin(a)); } c.closePath(); c.fill(); };
    o(124, '#fff'); o(112, '#c62828'); c.fillStyle = '#fff'; c.font = 'bold 74px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('STOP', 128, 132);
  }),
  roundabout: () => DT.signTex('rbwarn', (c) => {
    c.fillStyle = '#d32f2f'; c.beginPath(); c.moveTo(128, 14); c.lineTo(246, 226); c.lineTo(10, 226); c.closePath(); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(128, 50); c.lineTo(212, 204); c.lineTo(44, 204); c.closePath(); c.fill();
    c.strokeStyle = '#111'; c.lineWidth = 9; c.fillStyle = '#111';
    for (let k = 0; k < 3; k++) { const a0 = -Math.PI / 2 + k * 2 * Math.PI / 3; c.beginPath(); c.arc(128, 150, 30, a0 + 0.35, a0 + 1.75); c.stroke();
      const a = a0 + 1.85, x = 128 + 30 * Math.cos(a), y = 150 + 30 * Math.sin(a), tx = -Math.sin(a), ty = Math.cos(a);
      c.beginPath(); c.moveTo(x + tx * 12, y + ty * 12); c.lineTo(x - tx * 4 + Math.cos(a) * 11, y - ty * 4 + Math.sin(a) * 11); c.lineTo(x - tx * 4 - Math.cos(a) * 11, y - ty * 4 - Math.sin(a) * 11); c.closePath(); c.fill(); }
  }),
  keepleft: () => DT.signTex('keepleft', (c) => {
    c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); c.fillStyle = '#1565c0'; c.beginPath(); c.arc(128, 128, 114, 0, 7); c.fill();
    c.save(); c.translate(128, 128); c.rotate(Math.PI * 0.25); c.fillStyle = '#fff'; c.fillRect(-14, -60, 28, 70); c.beginPath(); c.moveTo(-40, 10); c.lineTo(40, 10); c.lineTo(0, 62); c.closePath(); c.fill(); c.restore();
  }),
  speed: (n) => (n === 30 ? (d) => DT.signTex('speed30', d) : (d) => DT.canvasTex('spd' + n, 256, 256, d))((c) => {
    c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); c.strokeStyle = '#d32f2f'; c.lineWidth = 30; c.beginPath(); c.arc(128, 128, 104, 0, 7); c.stroke();
    c.fillStyle = '#111'; c.font = 'bold 104px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), 128, 134);
  }),
  /* bars slope down to the right: white on blue before a motorway exit, red on white before a level crossing */
  countdown: (n, rail) => DT.canvasTex('cd' + n + (rail ? 'r' : ''), 128, 320, (c) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 320); if (!rail) { c.fillStyle = '#1452a8'; c.fillRect(8, 8, 112, 304); }
    c.fillStyle = rail ? '#d32f2f' : '#fff'; const a = rail ? 0 : 18, b = 128 - a; for (let k = 0; k < n; k++) { const y = 160 + (k - (n - 1) / 2) * 84; c.beginPath(); c.moveTo(a, y - 38); c.lineTo(b, y + 10); c.lineTo(b, y + 38); c.lineTo(a, y - 10); c.closePath(); c.fill(); }
  }),
  blueText: (txt, sub) => DT.canvasTex('bt' + txt + sub, 512, 256, (c) => {
    c.fillStyle = '#fff'; roundRect(c, 0, 0, 512, 256, 26); c.fill(); c.fillStyle = '#1452a8'; roundRect(c, 10, 10, 492, 236, 20); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = 'bold 74px Arial'; c.fillText(txt, 256, 112); if (sub) { c.font = 'bold 54px Arial'; c.fillText(sub, 256, 196); }
  }),
  zebraPed: () => DT.signTex('pedcross', (c) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#1565c0'; c.fillRect(8, 8, 240, 240);
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(128, 30); c.lineTo(228, 220); c.lineTo(28, 220); c.closePath(); c.fill();
    c.fillStyle = '#111'; c.beginPath(); c.arc(128, 100, 14, 0, 7); c.fill(); c.lineWidth = 12; c.strokeStyle = '#111'; c.lineCap = 'round';
    c.beginPath(); c.moveTo(128, 118); c.lineTo(122, 160); c.lineTo(104, 196); c.moveTo(122, 160); c.lineTo(146, 196); c.moveTo(126, 128); c.lineTo(104, 150); c.moveTo(126, 128); c.lineTo(150, 146); c.stroke();
  }),
};
DT.SIGN = SIGN;
DT.textTex = (txt, opt = {}) => DT.canvasTex('tx' + txt + JSON.stringify(opt), opt.w || 256, opt.h || 512, (c, w, h) => {
  c.fillStyle = opt.color || '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.save(); c.translate(w / 2, h / 2); c.scale(1, opt.stretch || 2.6); c.font = 'bold ' + (opt.size || 70) + 'px Arial'; c.fillText(txt, 0, 0); c.restore();
});
DT.arrowTex = (kind) => DT.canvasTex('arr' + kind, 160, 480, (c) => {
  c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.lineWidth = 22; c.lineCap = 'butt'; c.lineJoin = 'miter';
  const head = (x, y, dx, dy) => { const L = Math.hypot(dx, dy); dx /= L; dy /= L; const px = -dy, py = dx; c.beginPath(); c.moveTo(x + dx * 50, y + dy * 50); c.lineTo(x + px * 34, y + py * 34); c.lineTo(x - px * 34, y - py * 34); c.closePath(); c.fill(); };
  const stem = () => { c.beginPath(); c.moveTo(80, 470); c.lineTo(80, 210); c.stroke(); };
  if (kind.includes('ahead')) { c.beginPath(); c.moveTo(80, 470); c.lineTo(80, 70); c.stroke(); head(80, 70, 0, -1); } else stem();
  if (kind.includes('left')) { c.beginPath(); c.moveTo(80, 290); c.quadraticCurveTo(80, 200, 40, 170); c.stroke(); head(36, 168, -1, -0.65); }
  if (kind.includes('right')) { c.beginPath(); c.moveTo(80, 290); c.quadraticCurveTo(80, 200, 120, 170); c.stroke(); head(124, 168, 1, -0.65); }
});
DT.labelTex = (txt, bg, fg) => DT.canvasTex('lb' + txt + bg + fg, 512, 128, (c) => {
  let fs = 44; c.font = 'bold 44px Arial'; while (fs > 24 && c.measureText(txt).width > 460) { fs -= 2; c.font = 'bold ' + fs + 'px Arial'; } const w = Math.min(500, c.measureText(txt).width + 40);
  c.fillStyle = bg || 'rgba(15,22,35,.85)'; roundRect(c, (512 - w) / 2, 24, w, 80, 18); c.fill();
  c.fillStyle = fg || '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 256, 66);
});

/* ---------------- surfaces: procedural textures + PBR materials ---------------- */
const COL = DT.COL = { grass: 0x8dbb68, verge: 0x9cc276, road: 0x55595f, road2: 0x4d5157, pave: 0xc3beb4, kerb: 0xdedad2, white: 0xf5f5f2, yellow: 0xf2c200, island: 0x7fae5a, red: 0xb33a2e };
const LAYER_Y = [0, 0.012, 0.024, 0.036, 0.048, 0.06];
function rnd(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function repTex(key, size, px, draw) { const t = DT.canvasTex(key, px, px, draw); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / size, 1 / size); return t; }
const TEX = DT.TEX = {
  asphalt: () => repTex('asphalt', 5, 512, (c, w) => {
    c.fillStyle = '#56595e'; c.fillRect(0, 0, w, w); const r = rnd(7);
    for (let k = 0; k < 26; k++) { const x0 = r() * w, y0 = r() * w, g = c.createRadialGradient(x0, y0, 0, x0, y0, 60 + r() * 120); g.addColorStop(0, `rgba(${r() < .5 ? '40,42,46' : '110,112,116'},.10)`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); }
    for (let k = 0; k < 40000; k++) { const v = 50 + r() * 90 | 0; c.fillStyle = `rgba(${v},${v},${v + 4},${0.35 + r() * 0.4})`; c.fillRect(r() * w, r() * w, 1 + r() * 1.6, 1 + r() * 1.6); }
  }),
  grass: () => repTex('grass', 9, 512, (c, w) => {
    c.fillStyle = '#5f8f3c'; c.fillRect(0, 0, w, w); const r = rnd(3);
    for (let k = 0; k < 30; k++) { const x0 = r() * w, y0 = r() * w, g = c.createRadialGradient(x0, y0, 0, x0, y0, 50 + r() * 140); g.addColorStop(0, r() < .5 ? 'rgba(150,170,70,.06)' : 'rgba(40,80,30,.06)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); }
    for (let k = 0; k < 26000; k++) { const x = r() * w, y = r() * w, gr = 115 + r() * 70 | 0; c.strokeStyle = `rgba(${gr * 0.58 | 0},${gr},${gr * 0.34 | 0},.5)`; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * 3, y - 2 - r() * 4); c.stroke(); }
  }),
  pave: () => repTex('pave', 2.7, 512, (c, w) => {
    c.fillStyle = '#bdb8ae'; c.fillRect(0, 0, w, w); const r = rnd(11), n = 3, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = 176 + r() * 22 | 0; c.fillStyle = `rgb(${v},${v - 4},${v - 11})`; c.fillRect(i * s + 3, j * s + 3, s - 6, s - 6); }
    for (let k = 0; k < 9000; k++) { const v = 140 + r() * 80 | 0; c.fillStyle = `rgba(${v},${v},${v},.35)`; c.fillRect(r() * w, r() * w, 1.5, 1.5); }
  }),
  brick: () => repTex('brick', 2.4, 256, (c, w) => {
    c.fillStyle = '#cfc6b8'; c.fillRect(0, 0, w, w); const r = rnd(5), bh = w / 16, bw = w / 4;
    for (let row = 0; row < 16; row++) for (let i = -1; i < 5; i++) { const x = i * bw + (row % 2) * bw / 2; const v = r(); c.fillStyle = `rgb(${150 + v * 40 | 0},${70 + v * 30 | 0},${50 + v * 20 | 0})`; c.fillRect(x + 1.5, row * bh + 1.5, bw - 3, bh - 3); }
  }),
  render: () => repTex('render', 3, 128, (c, w) => { c.fillStyle = '#e6e0d2'; c.fillRect(0, 0, w, w); const r = rnd(9); for (let k = 0; k < 3000; k++) { c.fillStyle = `rgba(120,110,90,${r() * .12})`; c.fillRect(r() * w, r() * w, 1, 1); } }),
  tiles: () => repTex('tiles', 1.6, 256, (c, w) => {
    c.fillStyle = '#3f3a38'; c.fillRect(0, 0, w, w); const r = rnd(4), th = w / 8, tw = w / 6;
    for (let row = 0; row < 8; row++) for (let i = -1; i < 7; i++) { const v = r(); c.fillStyle = `rgb(${88 + v * 30 | 0},${62 + v * 20 | 0},${56 + v * 16 | 0})`; c.fillRect(i * tw + (row % 2) * tw / 2 + 1, row * th + 1, tw - 2, th - 3); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(i * tw + (row % 2) * tw / 2 + 1, row * th + th - 4, tw - 2, 3); }
  }),
};
const unitCache = {};
function unitTex(k) { if (unitCache[k]) return unitCache[k]; const t = TEX[k]().clone(); t.needsUpdate = true; t.repeat.set(1, 1); return (unitCache[k] = t); }
const flatMats = {};
function flatMat(color, layer, opt) {
  const k = color + '|' + layer + '|' + (opt ? JSON.stringify(opt) : '');
  if (flatMats[k]) return flatMats[k];
  let map = null, rough = 0.75, col = color;
  if (color === COL.road || color === COL.road2) { map = TEX.asphalt(); rough = 0.93; col = color === COL.road ? 0xf4f4f4 : 0xd8d8d8; }
  else if (color === COL.grass || color === COL.verge || color === COL.island) { map = TEX.grass(); rough = 1; col = color === COL.grass ? 0xffffff : color === COL.verge ? 0xf0ffe0 : 0xe8ffe0; }
  else if (color === COL.pave) { map = TEX.pave(); rough = 0.95; col = 0xffffff; }
  const m = new T.MeshStandardMaterial(Object.assign({ color: col, map, roughness: rough, metalness: 0, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -layer, polygonOffsetUnits: -layer * 4 }, opt || {}));
  m.userData.base = { roughness: rough, color: m.color.clone() };
  return (flatMats[k] = m);
}
DT.flatMats = flatMats;
const litMats = {};
DT.lit = (color, opt) => { const k = color + (opt ? JSON.stringify(opt) : ''); return litMats[k] || (litMats[k] = new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.8, metalness: 0 }, opt || {}))); };
const glowTex = () => DT.canvasTex('glow', 128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
/* additive glow sprite for lamps */
DT.glow = (color, size = 0.8) => { const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), color, blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.scale.set(size, size, 1); s.renderOrder = 8;
  // additive light must fade to nothing in fog, not to the fog colour; lights carry a little further than objects
  s.onBeforeRender = (r, sc, cam) => { const f = sc.fog; s.getWorldPosition(_gv); let o = 1; if (f) o = 1 - DT.smoothstep(f.near, f.far * 1.25, cam.position.distanceTo(_gv));
    // a lamp only shows from the side it faces (face: -1 front, +1 rear, in the parent's local z)
    if (s.userData.face && s.parent) { _gl.copy(cam.position); s.parent.worldToLocal(_gl); if ((_gl.z - s.position.z) * s.userData.face < 0.2) o = 0; }
    s.material.opacity = o; };
  return s; };
const _gv = new T.Vector3(), _gl = new T.Vector3();
function shadows(o, cast = true, receive = false) { o.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = receive; } }); return o; }
DT.shadows = shadows;
/* shape helper: items [x,y] (lineTo) or ['arc', cx, cy, r, a0, a1, clockwise] in a 2D profile */
function profile(items) { const s = new T.Shape(); items.forEach((p, i) => { if (p[0] === 'arc') s.absarc(p[1], p[2], p[3], p[4], p[5], p[6]); else if (i === 0) s.moveTo(p[0], p[1]); else s.lineTo(p[0], p[1]); }); s.closePath(); return s; }
/* extrude a side profile (z forward/back, y up) across the vehicle width (x) */
function sideExtrude(shape, width, bevel = 0.06, seg = 10) {
  const depth = Math.max(0.01, width - 2 * bevel);
  const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: seg });
  g.rotateY(-Math.PI / 2); g.translate(depth / 2, 0, 0); g.computeVertexNormals(); return g;
}
function quadGeo(a, b, c, d) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); return g; }

/* ---------------- world builder ---------------- */
class World {
  constructor(group) { this.g = group; this.actors = []; this.updaters = []; this.lights = []; this.nightLamps = []; this.kerbs = []; this.tarmac = []; this.labels = []; }
  add(o) { this.g.add(o); return o; }
  flat(positions, color, layer = 3, opt) {
    // make every triangle face up so lighting is right (normals would flip on back faces)
    for (let i = 0; i + 8 < positions.length; i += 9) {
      const ax = positions[i], az = positions[i + 2], bx = positions[i + 3], bz = positions[i + 5], cx = positions[i + 6], cz = positions[i + 8];
      if ((bz - az) * (cx - ax) - (bx - ax) * (cz - az) < 0) { for (let k = 0; k < 3; k++) { const t = positions[i + 3 + k]; positions[i + 3 + k] = positions[i + 6 + k]; positions[i + 6 + k] = t; } }
    }
    const n = positions.length / 3, uv = new Float32Array(n * 2), nor = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { uv[2 * i] = positions[3 * i]; uv[2 * i + 1] = -positions[3 * i + 2]; nor[3 * i + 1] = 1; }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3));
    const m = new T.Mesh(geo, flatMat(color, layer, opt)); m.renderOrder = layer; m.receiveShadow = true; return this.add(m);
  }
  ribbon(pts, w, color, layer = 3, opt) {
    const y = LAYER_Y[layer] || 0.03, h = w / 2, L = [], R = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1]; const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
      L.push([pts[i][0] + dz * h, pts[i][1] - dx * h]); R.push([pts[i][0] - dz * h, pts[i][1] + dx * h]);
    }
    const P = [];
    for (let i = 0; i < pts.length - 1; i++) P.push(L[i][0], y, L[i][1], R[i][0], y, R[i][1], R[i + 1][0], y, R[i + 1][1], L[i][0], y, L[i][1], R[i + 1][0], y, R[i + 1][1], L[i + 1][0], y, L[i + 1][1]);
    return this.flat(P, color, layer, opt);
  }
  line(a, b, w = 0.15, color = COL.white, layer = 3) { return this.ribbon([a, b], w, color, layer); }
  dash(pts, w = 0.15, on = 2, off = 4, color = COL.white, layer = 3, phase = 0) {
    const p = new Path(pts); const P = [];
    for (let s = phase; s < p.length; s += on + off) {
      const seg = p.slice(s, Math.min(p.length, s + on), 0.5), y = LAYER_Y[layer], h = w / 2;
      for (let i = 0; i < seg.length - 1; i++) {
        const a = seg[i], b = seg[i + 1]; let dx = b[0] - a[0], dz = b[1] - a[1]; const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
        const ox = dz * h, oz = -dx * h;
        P.push(a[0] + ox, y, a[1] + oz, a[0] - ox, y, a[1] - oz, b[0] - ox, y, b[1] - oz, a[0] + ox, y, a[1] + oz, b[0] - ox, y, b[1] - oz, b[0] + ox, y, b[1] + oz);
      }
    }
    return P.length ? this.flat(P, color, layer) : null;
  }
  poly(pts, color, layer = 2, opt) {
    const v = pts.map(p => new T.Vector2(p[0], p[1])); const tris = T.ShapeUtils.triangulateShape(v, []); const y = LAYER_Y[layer]; const P = [];
    for (const t of tris) for (const k of t) P.push(pts[k][0], y, pts[k][1]);
    return this.flat(P, color, layer, opt);
  }
  rect(cx, cz, w, l, hdeg, color, layer = 3, opt) {
    const a = (hdeg || 0) * D2R, fx = Math.sin(a), fz = -Math.cos(a), rx = Math.cos(a), rz = Math.sin(a), hw = w / 2, hl = l / 2;
    return this.poly([[cx - rx * hw - fx * hl, cz - rz * hw - fz * hl], [cx + rx * hw - fx * hl, cz + rz * hw - fz * hl], [cx + rx * hw + fx * hl, cz + rz * hw + fz * hl], [cx - rx * hw + fx * hl, cz - rz * hw + fz * hl]], color, layer, opt);
  }
  disc(cx, cz, r, color, layer = 2) { return this.poly(DT.arc(cx, cz, r, 0, 359, 0.6).slice(0, -1), color, layer); }
  ring(cx, cz, r0, r1, color, layer = 3) { const P = [], y = LAYER_Y[layer], n = Math.ceil(r1 * 2.5) + 24; for (let k = 0; k < n; k++) { const a = k / n * 2 * Math.PI, b = (k + 1) / n * 2 * Math.PI, c0 = Math.cos(a), s0 = Math.sin(a), c1 = Math.cos(b), s1 = Math.sin(b); P.push(cx + r0 * c0, y, cz + r0 * s0, cx + r1 * c0, y, cz + r1 * s0, cx + r1 * c1, y, cz + r1 * s1, cx + r0 * c0, y, cz + r0 * s0, cx + r1 * c1, y, cz + r1 * s1, cx + r0 * c1, y, cz + r0 * s1); } return this.flat(P, color, layer); }
  fillet(cx, cz, sx, sz, r, color = COL.road, layer = 2) {
    const C = [cx + sx * r, cz + sz * r], a0 = Math.atan2(-sz, 0), a1 = Math.atan2(0, -sx); let d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const P = [], y = LAYER_Y[layer], n = 14; let prev = null;
    for (let k = 0; k <= n; k++) { const a = a0 + d * k / n, p = [C[0] + r * Math.cos(a), C[1] + r * Math.sin(a)]; if (prev) P.push(cx, y, cz, prev[0], y, prev[1], p[0], y, p[1]); prev = p; }
    this.kerb(DT.arc(C[0], C[1], r - 0.13, a0 / D2R, (a0 + d) / D2R, 0.4));
    this.tarmac.push((x, z) => { const u = (x - cx) * sx, v = (z - cz) * sz; return u >= -0.01 && v >= -0.01 && u <= r && v <= r && Math.hypot(x - C[0], z - C[1]) > r - 0.125; });
    return this.flat(P, color, layer);
  }
  /* raised kerb stone strip along a polyline; drawn by finish(), which leaves gaps where another road joins */
  kerb(pts) { this.kerbs.push(pts); }
  finish() {
    const on = (p) => this.tarmac.some(f => f(p[0], p[1])), P = [];
    for (const pts of this.kerbs) {
      let run = []; const end = () => { if (run.length > 1) this.kerbRun(run, P); run = []; };
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1)), at = (k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n];
        for (let k = 0; k < n; k++) {
          if (on(at(k + 0.5))) { end(); continue; }
          if (!run.length) run.push(at(k));
          if (k === n - 1) run.push(b); else if (on(at(k + 1.5))) run.push(at(k + 1));
        }
      }
      end();
    }
    this.kerbs = []; if (!P.length) return;
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
    const m = new T.Mesh(g, DT.lit(0xd6d2ca, { roughness: 0.9, side: T.DoubleSide })); m.receiveShadow = true; this.add(m);
  }
  kerbRun(pts, P, w = 0.26, h = 0.13) {
    const L = DT.offset(pts, -w / 2), R = DT.offset(pts, w / 2);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = L[i], b = L[i + 1], c = R[i + 1], d = R[i];
      P.push(a[0], h, a[1], d[0], h, d[1], c[0], h, c[1], a[0], h, a[1], c[0], h, c[1], b[0], h, b[1]);
      for (const [p, q] of [[a, b], [d, c]]) P.push(p[0], 0, p[1], q[0], 0, q[1], q[0], h, q[1], p[0], 0, p[1], q[0], h, q[1], p[0], h, p[1]);
    }
  }
  road(a, b, width, opt = {}) {
    const pave = opt.pave === undefined ? 2.5 : opt.pave, len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
    this.tarmac.push((x, z) => { const dx = x - a[0], dz = z - a[1], s = dx * ux + dz * uz; return s > 0 && s < len && Math.abs(dx * uz - dz * ux) < width / 2; });
    if (pave > 0) { this.ribbon([a, b], width + 2 * pave, opt.paveColor || COL.pave, 1); this.kerb(DT.offset([a, b], width / 2 + 0.13)); this.kerb(DT.offset([a, b], -width / 2 - 0.13)); }
    return this.ribbon([a, b], width, opt.color || COL.road, 2);
  }
  decal(tex, x, z, hdeg, w, l, layer = 4) {
    const m = new T.Mesh(new T.PlaneGeometry(w, l), new T.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -layer, polygonOffsetUnits: -layer * 4 }));
    m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2; m.rotation.y = -(hdeg || 0) * D2R; m.position.set(x, LAYER_Y[layer], z); m.renderOrder = layer; m.receiveShadow = true; return this.add(m);
  }
  text(txt, x, z, hdeg, w = 2.4, l = 5) { return this.decal(DT.textTex(txt), x, z, hdeg, w, l); }
  arrow(kind, x, z, hdeg, w = 1.2, l = 5) { return this.decal(DT.arrowTex(kind), x, z, hdeg, w, l); }
  givewayTriangle(x, z, hdeg) {
    const tex = DT.canvasTex('gwtri', 128, 256, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 14; c.beginPath(); c.moveTo(10, 10); c.lineTo(118, 10); c.lineTo(64, 246); c.closePath(); c.stroke(); });
    return this.decal(tex, x, z, hdeg, 1.6, 4.2);
  }
  zigzag(z0, z1, x, amp = 0.28, zig = 2.0) {
    const n = Math.max(2, Math.round(Math.abs(z1 - z0) / zig)), pts = [];
    for (let k = 0; k <= n; k++) pts.push([x + (k % 2 ? amp : -amp), z0 + (z1 - z0) * k / n]);
    return this.ribbon(pts, 0.11, COL.white, 3);
  }
  label(txt, x, y, z, opt = {}) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: DT.labelTex(txt, opt.bg, opt.fg), depthTest: opt.depthTest !== undefined ? opt.depthTest : false, transparent: true, fog: false }));
    const sc = opt.scale || 6; s.scale.set(sc, sc / 4, 1); s.position.set(x, y, z); s.renderOrder = 20; this.labels.push(s); return this.add(s);
  }
  /* ----- 3D props ----- */
  sign(tex, x, z, facingHeading, opt = {}) {
    const g = new T.Group(), h = opt.h || 2.2, w = opt.w || 0.9, ph = opt.ph || w;
    const metal = DT.lit(0x9aa0a6, { metalness: 0.7, roughness: 0.4 });
    const pole = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, h + ph / 2, 10), metal); pole.position.y = (h + ph / 2) / 2; g.add(pole);
    const face = new T.Mesh(new T.PlaneGeometry(w, ph), new T.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.3, roughness: 0.45, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12 })); face.position.set(0, h, 0.07); g.add(face);
    const back = new T.Mesh(new T.PlaneGeometry(w * 0.96, ph * 0.96), metal); back.position.set(0, h, 0.06); back.rotation.y = Math.PI; g.add(back);
    g.position.set(x, 0, z); g.rotation.y = -facingHeading * D2R; return this.add(shadows(g));
  }
  tree(x, z, s = 1) {
    const r = rnd(Math.abs(Math.round(x * 131 + z * 71)) + 1), g = new T.Group();
    const bark = DT.lit(0x5b4330, { roughness: 1 });
    if (r() < 0.22) { // conifer
      const tr = new T.Mesh(new T.CylinderGeometry(0.12 * s, 0.2 * s, 2 * s, 7), bark); tr.position.y = s; g.add(tr);
      const m = DT.lit([0x2f5a35, 0x34633b][r() < .5 ? 0 : 1], { roughness: 0.95, flatShading: true });
      for (let k = 0; k < 4; k++) { const c = new T.Mesh(new T.ConeGeometry((2.0 - k * 0.42) * s, 2.4 * s, 9), m); c.position.y = (2.2 + k * 1.25) * s; c.rotation.y = r() * 3; g.add(c); }
    } else {
      const ht = (2.2 + r() * 1.2) * s; const tr = new T.Mesh(new T.CylinderGeometry(0.13 * s, 0.24 * s, ht, 7), bark); tr.position.y = ht / 2; g.add(tr);
      const greens = [0x4d7f36, 0x5a8f3e, 0x46772f, 0x648f42, 0x3f6e2c];
      const m = DT.lit(greens[Math.floor(r() * greens.length)], { roughness: 0.95, flatShading: true });
      const n = 4 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) { const rad = (1.0 + r() * 0.8) * s; const c = new T.Mesh(new T.IcosahedronGeometry(rad, 1), m); c.position.set((r() - .5) * 2.2 * s, ht + (0.6 + r() * 1.6) * s, (r() - .5) * 2.2 * s); c.scale.y = 0.85 + r() * 0.3; g.add(c); }
    }
    g.position.set(x, 0, z); g.rotation.y = r() * 6; return this.add(shadows(g));
  }
  trees(n, x0, x1, z0, z1, keep, seed = 1) {
    let r = seed * 9301 + 49297; const rn = () => (r = (r * 9301 + 49297) % 233280) / 233280;
    for (let k = 0, tries = 0; k < n && tries < n * 20; tries++) { const x = x0 + (x1 - x0) * rn(), z = z0 + (z1 - z0) * rn(); if (keep && !keep(x, z)) continue; this.tree(x, z, 0.8 + rn() * 0.6); k++; }
  }
  hedge(a, b, h = 1.3, w = 0.9) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const m = new T.Mesh(new T.BoxGeometry(w, h, L, 1, 2, Math.max(1, Math.round(L / 2))), DT.lit(0x3f6b2e, { roughness: 1, flatShading: true }));
    const p = m.geometry.attributes.position; const r = rnd(Math.round(L * 13 + a[0])); for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) + (r() - .5) * 0.18); p.setY(i, p.getY(i) + (p.getY(i) > 0 ? (r() - .5) * 0.2 : 0)); } m.geometry.computeVertexNormals();
    m.position.set((a[0] + b[0]) / 2, h / 2, (a[1] + b[1]) / 2); m.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]); return this.add(shadows(m, true, true));
  }
  house(x, z, hdeg = 0, opt = {}) {
    const g = new T.Group(), w = opt.w || 8, d = opt.d || 7, h = opt.h || 5.4, r = rnd(Math.abs(Math.round(x * 17 + z * 29)) + 3);
    const rendered = opt.render !== undefined ? opt.render : r() < 0.3;
    const wallTex = unitTex(rendered ? 'render' : 'brick');
    const geo = new T.BoxGeometry(w, h, d); const uv = geo.attributes.uv, tile = rendered ? 3 : 2.4;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
    const body = new T.Mesh(geo, new T.MeshStandardMaterial({ map: wallTex, roughness: 0.92, color: rendered ? 0xffffff : [0xffffff, 0xf3e2d6, 0xe8d8cc][Math.floor(r() * 3)] })); body.position.y = h / 2; g.add(body);
    const sh = new T.Shape(); sh.moveTo(-d / 2 - 0.35, 0); sh.lineTo(d / 2 + 0.35, 0); sh.lineTo(0, d * 0.42); sh.closePath();
    const rg = new T.ExtrudeGeometry(sh, { depth: w + 0.5, bevelEnabled: false }); rg.translate(0, 0, -(w + 0.5) / 2); rg.rotateY(Math.PI / 2);
    const ruv = rg.attributes.uv; for (let i = 0; i < ruv.count; i++) ruv.setXY(i, ruv.getX(i) / 1.6, ruv.getY(i) / 1.6);
    const tt = unitTex('tiles');
    const roof = new T.Mesh(rg, new T.MeshStandardMaterial({ map: tt, roughness: 0.85 })); roof.position.y = h; g.add(roof);
    const ch = new T.Mesh(new T.BoxGeometry(0.7, 1.6, 0.7), body.material); ch.position.set(w * 0.3, h + d * 0.36, 0); g.add(ch);
    const frame = DT.lit(0xf4f4f0, { roughness: 0.5 }), glass = DT.lit(0x2a3644, { roughness: 0.08, metalness: 0.3, envMapIntensity: 1.6 });
    const win = (px, py, ww, wh) => { const f = new T.Mesh(new T.BoxGeometry(ww + 0.16, wh + 0.16, 0.08), frame); f.position.set(px, py, d / 2 + 0.03); g.add(f); const gl = new T.Mesh(new T.BoxGeometry(ww, wh, 0.06), glass); gl.position.set(px, py, d / 2 + 0.06); g.add(gl); const bar = new T.Mesh(new T.BoxGeometry(0.05, wh, 0.07), frame); bar.position.set(px, py, d / 2 + 0.08); g.add(bar); };
    for (const px of [-w / 4, w / 4]) win(px, h * 0.72, 1.5, 1.1);
    win(w / 4, h * 0.27, 1.7, 1.2);
    const door = new T.Mesh(new T.BoxGeometry(1.0, 2.05, 0.1), DT.lit([0x23406b, 0x6b1f2a, 0x1f4d34, 0x222222][Math.floor(r() * 4)], { roughness: 0.4 })); door.position.set(-w / 4, 1.03, d / 2 + 0.04); g.add(door);
    const step = new T.Mesh(new T.BoxGeometry(1.4, 0.15, 0.5), DT.lit(0xbdb7ac)); step.position.set(-w / 4, 0.07, d / 2 + 0.25); g.add(step);
    g.position.set(x, 0, z); g.rotation.y = Math.PI - hdeg * D2R; return this.add(shadows(g, true, true)); // front faces heading hdeg
  }
  lamppost(x, z, side = 1) {
    const g = new T.Group(), metal = DT.lit(0x6c737b, { metalness: 0.6, roughness: 0.45 });
    const p = new T.Mesh(new T.CylinderGeometry(0.07, 0.11, 7, 10), metal); p.position.y = 3.5; g.add(p);
    const arm = new T.Mesh(new T.BoxGeometry(1.4, 0.08, 0.1), metal); arm.position.set(side * 0.65, 6.95, 0); g.add(arm);
    const lm = new T.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffd27a, emissiveIntensity: 0.15, roughness: 0.4 });
    const lamp = new T.Mesh(new T.BoxGeometry(0.55, 0.12, 0.28), lm); lamp.position.set(side * 1.25, 6.85, 0); g.add(lamp);
    const gl = DT.glow(0xffcf7a, 5); gl.position.set(side * 1.25, 6.7, 0); gl.visible = false; g.add(gl);
    this.nightLamps.push({ m: lm, gl });
    g.position.set(x, 0, z); return this.add(shadows(g));
  }
  belisha(x, z) {
    const g = new T.Group();
    for (let k = 0; k < 8; k++) { const b = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.36, 12), DT.lit(k % 2 ? 0xf2f2f2 : 0x151515, { roughness: 0.4 })); b.position.y = 0.18 + k * 0.36; g.add(b); }
    const gm = new T.MeshStandardMaterial({ color: 0xffb300, emissive: 0xffa000, emissiveIntensity: 1, roughness: 0.3 }), globe = new T.Mesh(new T.SphereGeometry(0.22, 20, 14), gm); globe.position.y = 3.1; g.add(globe);
    const gl = DT.glow(0xffa31a, 1.8); gl.position.y = 3.1; g.add(gl);
    g.position.set(x, 0, z); this.add(shadows(g));
    this.updaters.push((t, rt) => { const on = Math.floor(rt * 1.6) % 2 === 0; gm.emissiveIntensity = on ? 1.4 : 0.05; gm.color.setHex(on ? 0xffb300 : 0x8a5d10); gl.visible = on; });
    return g;
  }
  barrier(pts, h = 0.75) {
    const P = new Path(pts); const g = new T.Group(), metal = DT.lit(0xb8bcc2, { metalness: 0.75, roughness: 0.35, side: T.DoubleSide });
    for (let s = 0; s < P.length; s += 2) { const q = P.at(s); const post = new T.Mesh(new T.BoxGeometry(0.1, h, 0.1), metal); post.position.set(q.x, h / 2, q.z); g.add(post); }
    const geo = new T.BufferGeometry(), arr = [];
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; const y0 = h - 0.32, y1 = h; arr.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1]); }
    geo.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); geo.computeVertexNormals();
    g.add(new T.Mesh(geo, metal)); return this.add(shadows(g));
  }
  trafficLight(x, z, faces, opt = {}) {
    const g = new T.Group(), h = opt.h || 2.6, metal = DT.lit(0x2a2c2f, { roughness: 0.5, metalness: 0.4 });
    const pole = new T.Mesh(new T.CylinderGeometry(0.07, 0.08, h + 1.1, 10), metal); pole.position.y = (h + 1.1) / 2; g.add(pole);
    const lamps = [];
    for (const f of faces) {
      const head = new T.Group(); head.rotation.y = -f * D2R;
      const box = new T.Mesh(new T.BoxGeometry(0.36, 1.0, 0.26), metal); box.position.set(0, h + 0.55, 0.18); head.add(box);
      const board = new T.Mesh(new T.BoxGeometry(0.6, 1.28, 0.02), DT.lit(0x111111)); board.position.set(0, h + 0.55, 0.05); head.add(board);
      const rim = new T.Mesh(new T.BoxGeometry(0.64, 1.32, 0.015), DT.lit(0xf0f0f0)); rim.position.set(0, h + 0.55, 0.035); head.add(rim);
      const set = {};
      [['red', 0xff2a1a, 0.86], ['amber', 0xffa800, 0.55], ['green', 0x18e070, 0.24]].forEach(([n, col, y]) => {
        const m = new T.MeshStandardMaterial({ color: 0x222222, emissive: col, emissiveIntensity: 0, roughness: 0.25 });
        const l = new T.Mesh(new T.CircleGeometry(0.12, 20), m); l.position.set(0, h + y, 0.315); head.add(l);
        const hood = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 0.14, 14, 1, true, -Math.PI / 2, Math.PI), metal); hood.rotation.x = Math.PI / 2; hood.rotation.z = Math.PI; hood.position.set(0, h + y + 0.02, 0.38); head.add(hood);
        const gl = DT.glow(col, 1.0); gl.position.set(0, h + y, 0.36); gl.visible = false; head.add(gl);
        set[n] = { m, col, gl };
      });
      lamps.push(set); g.add(head);
    }
    let ped = null;
    if (opt.ped) {
      const mk = (green) => DT.canvasTex('man' + green, 64, 128, (c) => { c.fillStyle = '#111'; c.fillRect(0, 0, 64, 128); c.fillStyle = green ? '#2cff7a' : '#ff3322'; c.beginPath(); c.arc(32, green ? 18 : 16, 8, 0, 7); c.fill();
        if (green) { c.fillRect(26, 28, 12, 40); c.fillRect(18, 66, 8, 40); c.fillRect(38, 66, 8, 40); c.fillRect(14, 32, 8, 26); c.fillRect(42, 32, 8, 26); } else { c.fillRect(24, 28, 16, 44); c.fillRect(24, 70, 7, 46); c.fillRect(33, 70, 7, 46); c.fillRect(16, 30, 7, 36); c.fillRect(41, 30, 7, 36); } });
      const pg = new T.Group(); pg.rotation.y = -opt.ped.face * D2R; const ph = opt.ped.h || 2.1; const box = new T.Mesh(new T.BoxGeometry(0.34, 0.7, 0.2), metal); box.position.set(0, ph, 0.12); pg.add(box);
      const rm = new T.MeshBasicMaterial({ map: mk(false), transparent: true }), gm = new T.MeshBasicMaterial({ map: mk(true), transparent: true });
      const r = new T.Mesh(new T.PlaneGeometry(0.2, 0.3), rm); r.position.set(0, ph + 0.16, 0.225); const gg = new T.Mesh(new T.PlaneGeometry(0.2, 0.3), gm); gg.position.set(0, ph - 0.16, 0.225); pg.add(r, gg); g.add(pg);
      if (opt.button) { const b = new T.Mesh(new T.BoxGeometry(0.18, 0.3, 0.12), DT.lit(0xf0c419)); b.position.set(0, 1.1, 0.1); pg.add(b); }
      ped = { r, gg };
    }
    g.position.set(x, 0, z); this.add(shadows(g));
    const api = {
      state: 'green',
      set(st, rt) {
        this.state = st; const fl = Math.floor((rt || 0) * 2) % 2 === 0;
        for (const s of lamps) {
          const on = { red: st === 'red' || st === 'redamber', amber: st === 'amber' || st === 'redamber' || (st === 'flash' && fl), green: st === 'green' };
          for (const n in s) { s[n].m.emissiveIntensity = on[n] ? 2.2 : 0.02; s[n].gl.visible = on[n]; }
        }
      },
      setPed(ps, rt) { if (!ped) return; const fl = Math.floor((rt || 0) * 2.5) % 2 === 0; ped.r.visible = ps === 'red'; ped.gg.visible = ps === 'green' || (ps === 'flash' && fl); },
    };
    api.set('green'); api.setPed('red'); return api;
  }
  lightSchedule(heads, sched) {
    this.updaters.push((t, rt) => { let cur = sched[0]; for (const q of sched) if (q[0] <= t) cur = q; for (const h of heads) { h.set(cur[1], rt); if (cur[2]) h.setPed(cur[2], rt); } });
  }
  /* ----- moving things ----- */
  actor(obj, path, motion, opt = {}) {
    const a = { obj, path, motion, signals: opt.signals || [], gears: opt.gears || [], beams: opt.beams || [], parked: !!opt.parked, name: opt.name || '', walker: !!opt.walker, yOff: opt.y || 0, s: 0, v: 0, sig: null };
    this.add(shadows(obj)); this.actors.push(a); return a;
  }
  _stops(a) { // places along its path where it stands still
    if (a._sm !== a.motion || a._sn !== (a.motion.segs || []).length) { a._sm = a.motion; a._sn = (a.motion.segs || []).length; a._st = (a.motion.segs || []).filter(q => q.v0 < 0.01 && !q.a).map(q => q.s0); a._st.end = a.motion.v === 0 && a._st.length ? a._st[a._st.length - 1] : null; }
    return a._st;
  }
  update(t, rt) {
    for (const a of this.actors) {
      const m = a.motion.at(t); a.s = m.s; a.v = m.v; a.acc = m.a;
      const u = a.obj.userData, body = !a.walker && u.length > 1.2, f = body ? Math.min(2.2, u.length * 0.32) : 0, q = body ? a.path.pose(m.s, f, Math.min(3, 0.6 + u.length * 0.4), this._stops(a)) : a.path.at(m.s);
      let rev = false; for (const e of a.gears) if (e[0] <= t) rev = e[1] === 'R';
      const h = q.h + (rev ? Math.PI : 0);
      a.obj.position.set(q.x, a.yOff, q.z); a.obj.rotation.y = -h; a.h = h; a.x = q.x; a.z = q.z; a.rev = rev;
      let sig = null; for (const e of a.signals) if (e[0] <= t) sig = e[1]; a.sig = sig;
      let beam = null; for (const e of a.beams) if (e[0] <= t) beam = e[1];
      if (u.steer) u.steer(Math.atan(2 * f * q.k) * (rev ? -1 : 1));
      if (u.setLights) u.setLights(sig, !a.parked && (m.a < -0.15 || (m.v < 0.05 && t > 0.05 && a.motion.segs && a.motion.segs.length > 0 && m.a <= 0)), Math.floor(t * 3) % 2 === 0, (rev ? -1 : 1) * m.s, { rev, beam, rt, t });
      if (u.walk) u.walk(m.s, m.v);
    }
    for (const f of this.updaters) f(t, rt);
  }
}
DT.World = World;
/* a motion that trails another by a fixed distance (trailers, caravans) */
DT.trail = (m, gap) => ({ segs: m.segs, at: (t) => { const q = m.at(t); return { s: q.s - gap, v: q.v, a: q.a }; } });

/* ---------------- vehicles ---------------- */
const plateTex = (rear) => DT.canvasTex('plate' + rear, 256, 56, (c) => { c.fillStyle = rear ? '#f5c518' : '#f4f4f0'; c.fillRect(0, 0, 256, 56); c.fillStyle = '#1b3d9a'; c.fillRect(0, 0, 22, 56); c.fillStyle = '#111'; c.font = 'bold 40px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LD26 RVL', 138, 30); });
/* ---------------- the car's shape ----------------
 * One smooth skin: phi goes round the car from the middle of the nose (0) along the right side to the middle of the tail (PI), negative on the left;
 * v goes up from the sill (0) to the shoulder (1), then in over the bonnet and boot (1 to 2). Lamps, grille, seams and plates are pieces cut from
 * the same skin and lifted a few millimetres, so they follow the curves and never fight with the paint. Shapes are shared by all cars. */
const lerpTab = (t, x) => { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const a = t[i - 1], b = t[i], k = (x - a[0]) / (b[0] - a[0]), q = k * k * (3 - 2 * k); return a[1] + (b[1] - a[1]) * (0.5 * k + 0.5 * q); } return t[t.length - 1][1]; };
const pw = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), e);
const phiX = (x) => Math.asin(pw(x, 2.5)), phiZ = (z) => Math.acos(-pw(DT.clamp(z, -1, 1), 2.5)); // where on the outline: across the nose, along the side
/* triangles from a grid of points; pick(i, j) says which material a cell uses (-1 = leave out) */
function skin(rows, pick) {
  const m = rows[0].length, pos = [], uv = [], parts = [];
  rows.forEach((R, i) => R.forEach((q, j) => { pos.push(q[0], q[1], q[2]); uv.push(j / (m - 1), i / (rows.length - 1)); }));
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m - 1; j++) { const k = pick ? pick(i, j) : 0; if (k < 0) continue; const a = i * m + j, b = a + 1, c = a + m, d = c + 1; (parts[k] = parts[k] || []).push(a, c, b, b, c, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  const idx = []; parts.forEach((q, k) => { if (!q) return; g.addGroup(idx.length, q.length, k); for (const x of q) idx.push(x); }); g.setIndex(idx); g.computeVertexNormals();
  // the grid closes on itself at the tail: share the normals there so no line shows
  const N = g.attributes.normal, P = g.attributes.position;
  for (let i = 0; i < rows.length; i++) { const a = i * m, b = a + m - 1; if (Math.hypot(P.getX(a) - P.getX(b), P.getY(a) - P.getY(b), P.getZ(a) - P.getZ(b)) > 1e-4) continue; const v = new T.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  return g;
}
/* several shapes in one, so a car takes fewer drawing steps: [[geometry, x, y, z, rx], ...] */
function fuse(list) {
  const pos = [], nor = [];
  for (const [g0, x = 0, y = 0, z = 0, rx = 0] of list) { const g = g0.index ? g0.toNonIndexed() : g0.clone(); if (rx) g.rotateX(rx); g.translate(x, y, z); for (const v of g.attributes.position.array) pos.push(v); for (const v of g.attributes.normal.array) nor.push(v); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return g;
}
const shapeCache = {}, shaped = (k, f) => shapeCache[k] || (shapeCache[k] = f());
function carShape(W, L) {
  return shaped('car' + W + '|' + L, () => {
    const hl = L / 2, hw = W / 2, k = L / 4.3, ax = 1.38 * k, R = 0.405, wy = 0.33;
    const top = [[-2.15, 0.70], [-1.95, 0.775], [-1.5, 0.865], [-1.0, 0.935], [0, 0.955], [1.4, 0.975], [2.15, 0.95]];     // shoulder height along the car
    const nose = [[0.2, 0.13], [0.34, 0.03], [0.5, 0], [0.62, 0.015], [0.72, 0.07], [0.8, 0.13]], tail = [[0.2, 0.12], [0.36, 0.02], [0.55, 0], [0.7, 0.02], [0.84, 0.05], [0.96, 0.12]]; // how far the bumpers fall back
    const wide = [[0.2, 0.945], [0.34, 0.975], [0.55, 1], [0.66, 0.995], [0.82, 0.975], [0.98, 0.93]];
    const rim = (z) => lerpTab(top, z / k), arch = (z) => { const d = Math.min(Math.abs(z - ax), Math.abs(z + ax)); return d < R ? Math.max(0.235, wy + Math.sqrt(R * R - d * d)) : 0.235; };
    const on = (phi, y, inset = 0) => { // a point on the side, nose or tail at height y
      const xn = pw(Math.sin(phi), 0.4), zn = -pw(Math.cos(phi), 0.4), e = DT.smoothstep(0.8, 1, Math.abs(zn));
      return [xn * hw * lerpTab(wide, y) - Math.sign(xn) * inset, y, zn * hl - Math.sign(zn) * e * (lerpTab(zn < 0 ? nose : tail, y) + inset)];
    };
    const zOf = (phi) => -pw(Math.cos(phi), 0.4) * hl;
    const at = (phi, v) => {
      const z = zOf(phi), lo = arch(z), hi = rim(z);
      if (v <= 1) return on(phi, lo + (hi - lo) * v);
      const u = v - 1, q = on(phi, hi), zc = DT.clamp(q[2], -hl * 0.72, hl * 0.72), x = q[0] * (1 - u), zz = q[2] + (zc - q[2]) * u; // in over the bonnet
      return [x, rim(zz) + 0.05 * Math.sqrt(Math.min(1, u * 2.2)) * (1 - 0.35 * Math.pow(x / hw, 2)) * DT.smoothstep(0, 0.12, u + 0.02), zz];
    };
    // columns: closer together at the corners and round the wheel arches
    const half = [0, 0.14, 0.28, 0.42, 0.54, 0.64, 0.72, 0.79, 0.84].map(phiX), zs = [];
    for (const c of [-ax, ax]) { zs.push(c - R - 0.002, c + R + 0.002); for (let i = 0; i <= 14; i++) zs.push(c - R * Math.cos(i / 14 * Math.PI) * 0.9999); }
    for (let i = -4; i <= 4; i++) zs.push(i * (ax - R - 0.08) / 4);
    zs.sort((a, b) => a - b); const side = zs.map(z => phiZ(z / hl)), last = half[half.length - 1];
    const cols = [...half, ...side.filter(a => a > last + 0.01 && a < Math.PI - last - 0.01), ...half.slice().reverse().map(a => Math.PI - a)];
    const loop = [...cols.slice(1).reverse().map(a => -a), ...cols], V = [0, 0.05, 0.13, 0.25, 0.38, 0.5, 0.62, 0.74, 0.85, 0.94, 1, 1.02, 1.05, 1.1, 1.2, 1.36, 1.55, 1.78, 2];
    const rows = [loop.map(p => { const q = at(p, 0); return on(p, q[1], 0.07); }), ...V.map(v => loop.map(p => at(p, v)))];
    const body = skin(rows, (i) => i === 0 ? 1 : 0);
    /* a piece of the skin between two places round the car and two heights */
    const piece = (p0, p1, y0, y1, up = 0.006, n = 10, m = 3) => {
      const rowsP = []; const N = (p, y) => { const a = on(p - 0.004, y), b = on(p + 0.004, y), c = on(p, y - 0.01), d = on(p, y + 0.01); return new T.Vector3(d[0] - c[0], d[1] - c[1], d[2] - c[2]).cross(new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])).normalize(); };
      for (let i = 0; i <= m; i++) { const R0 = []; for (let j = 0; j <= n; j++) { const t = j / n, p = p0 + (p1 - p0) * t, lo = typeof y0 === 'function' ? y0(t) : y0, hi = typeof y1 === 'function' ? y1(t) : y1, y = lo + (hi - lo) * i / m, q = on(p, y), v = N(p, y); if (v.x * q[0] + v.z * q[2] < 0) v.negate(); R0.push([q[0] + v.x * up, q[1] + v.y * up, q[2] + v.z * up]); } rowsP.push(R0); }
      return skin(rowsP);
    };
    const both = (f) => fuse([[f(1)], [f(-1)]]), pr = (s, a, b) => s > 0 ? [a, b] : [-b, -a];
    const mir = (a, b, ...rest) => both((s) => piece(...pr(s, a, b), ...rest.map(q => typeof q === 'function' && s < 0 ? (t) => q(1 - t) : q)));
    const one = (s, a, b, ...rest) => piece(...pr(s, a, b), ...rest.map(q => typeof q === 'function' && s < 0 ? (t) => q(1 - t) : q));
    const zz = (z) => phiZ(z * k / hl), seam = (z, lo, hi) => { const d = 0.006; return mir(zz(z - d), zz(z + d), lo, hi, 0.003, 1, 6); };
    const hy = [(t) => 0.60 + 0.04 * t, (t) => 0.675 + 0.055 * Math.sqrt(t)]; // the headlamp sweeps up and back
    const P2 = {
      black: fuse([[piece(-phiX(0.5), phiX(0.5), 0.55, 0.635, 0.005, 12, 2)], [piece(-phiX(0.62), phiX(0.62), 0.27, 0.40, 0.005, 14, 3)], [piece(Math.PI - phiX(0.7), Math.PI + phiX(0.7) - 1e-6, 0.25, 0.37, 0.005, 14, 3)],
        [mir(phiX(0.52), zz(-1.83), (t) => hy[0](t) - 0.012, (t) => hy[1](t) + 0.010, 0.004, 14, 3)],
        [mir(Math.PI - phiX(0.885), Math.PI - phiX(0.595), 0.64, 0.905, 0.004, 12, 5)],
        [seam(-0.97, 0.27, 0.93)], [seam(0.33, 0.27, 0.95)], [seam(0.93, 0.72, 0.965)], [mir(zz(-0.97), zz(0.93), 0.268, 0.274, 0.003, 12, 1)], [mir(zz(-0.94), zz(0.94), 0.43, 0.455, 0.008, 12, 1)],
        [piece(Math.PI - phiX(0.6), Math.PI + phiX(0.6) - 1e-6, 0.452, 0.46, 0.003, 12, 1)]]),
      chrome: fuse([[piece(-phiX(0.46), phiX(0.46), 0.588, 0.598, 0.010, 12, 1)], [mir(zz(0.16), zz(0.28), 0.80, 0.825, 0.022, 4, 2)], [mir(zz(0.76), zz(0.88), 0.815, 0.84, 0.022, 4, 2)]]),
      head: mir(phiX(0.55), phiX(0.83), (t) => hy[0](t * 0.7) + 0.004, (t) => hy[1](t * 0.7) - 0.004, 0.010, 10, 3),
      tail: mir(Math.PI - phiX(0.86), Math.PI - phiX(0.62), 0.70, 0.89, 0.010, 10, 4),
      rev: mir(Math.PI - phiX(0.74), Math.PI - phiX(0.62), 0.655, 0.695, 0.010, 5, 1),
      indF: [-1, 1].map(s => one(s, phiX(0.84), zz(-1.85), (t) => hy[0](0.7 + 0.3 * t) + 0.004, (t) => hy[1](0.7 + 0.3 * t) - 0.004, 0.010, 6, 3)),
      indB: [-1, 1].map(s => one(s, Math.PI - phiX(0.86), Math.PI - phiX(0.75), 0.655, 0.695, 0.010, 6, 1)),
      rep: [-1, 1].map(s => one(s, zz(-0.90), zz(-0.82), 0.70, 0.725, 0.008, 2, 1)),
      band: [-1, 1].map(s => one(s, zz(-0.92), zz(0.90), 0.5, 0.7, 0.009, 16, 3)),
    };
    // glass and roof: from an outline at the shoulder to a smaller one at the roof
    const cz0 = 0.44 * k, cl0 = 1.55 * k, cz1 = 0.52 * k, cl1 = 0.88 * k, x0 = hw * 0.885, x1 = hw * 0.665, yB = 0.935, yR = 1.385, E2 = 0.5;
    const cab = (phi, t) => {
      const sx = pw(Math.sin(phi), E2), sz = -pw(Math.cos(phi), E2);
      if (t <= 1) { const b = 0.028 * Math.sin(Math.PI * t), q = t; return [sx * (x0 + (x1 - x0) * q + b), yB + (yR - yB) * t, cz0 + (cz1 - cz0) * q + sz * (cl0 + (cl1 - cl0) * q + b)]; }
      const u = t - 1, rr = 1 - u; return [sx * x1 * rr, yR + 0.085 * Math.sqrt(1 - rr * rr) * 0.95, cz1 + sz * cl1 * (1 - u * 0.9)];
    };
    const px = (x) => Math.asin(pw(x, 2)), pz = (z) => Math.acos(-pw(z, 2)), A0 = px(0.86), A1 = px(0.935), B0 = pz(-0.05), B1 = pz(0.05), C0 = pz(0.62), C1 = Math.PI - px(0.80), eps = 1e-4;
    const span = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / n), gc = [...[0, 0.2, 0.4, 0.58, 0.72, 0.8].map(px), ...span(A0, A1, 2), ...span(A1, B0, 7), ...span(B0, B1, 1), ...span(B1, C0, 6), ...span(C0, C1, 5), ...[0.80, 0.7, 0.55, 0.38, 0.2, 0].map(x => Math.PI - px(x))];
    const gl = [...gc.slice(1).reverse().map(a => -a), ...gc], tv = [0, 0.07, 0.2, 0.4, 0.6, 0.78, 0.9, 1, 1.004, 1.02, 1.06, 1.14, 1.28, 1.5, 1.75, 2];
    const cabin = skin(tv.map(t => gl.map(p => cab(p, t))), (i, j) => { // 0 paint, 1 glass, 2 black trim
      const a = Math.abs((gl[j] + gl[j + 1]) / 2), t = (tv[i] + tv[i + 1]) / 2; if (t > 0.9) return 0; if (t < 0.07) return 2; if (a > A0 && a < A1) return 0; if (a > C0 && a < C1) return 0; if (a > B0 && a < B1) return 2; return 1;
    });
    return Object.assign(P2, { body, cabin, on, ax });
  });
}
/* tyre with rounded shoulders, alloy with five pairs of spokes, disc brake behind; s = +1 right side, -1 left */
function wheelShape(r, w) {
  return shaped('wheel' + r, () => {
    const spin = (pts, n = 32) => { const g = new T.LatheGeometry(pts.map(q => new T.Vector2(q[0], q[1])), n); g.rotateZ(-Math.PI / 2); g.computeVertexNormals(); return g; }, h = w / 2, ri = r * 0.68;
    const tyre = spin([[ri, -h * 0.86], [ri + 0.015, -h * 0.98], [r - 0.045, -h], [r - 0.018, -h * 0.9], [r, -h * 0.62], [r, 0], [r, h * 0.62], [r - 0.018, h * 0.9], [r - 0.045, h], [ri + 0.015, h * 0.98], [ri, h * 0.86], [ri, -h * 0.86]]);
    const lip = spin([[ri + 0.004, h * 0.93], [ri - 0.012, h * 0.96], [ri - 0.03, h * 0.82], [ri - 0.034, h * 0.2], [ri - 0.02, -h * 0.9]]), hub = spin([[0, h * 0.8], [r * 0.12, h * 0.79], [r * 0.17, h * 0.68], [r * 0.18, h * 0.3]], 20), sp = [];
    for (let k = 0; k < 5; k++) for (const o of [-1, 1]) { const g = new T.BoxGeometry(0.028, ri * 0.86, r * 0.085); g.translate(h * 0.66, ri * 0.52, 0); g.rotateX(o * 0.17); sp.push([g, 0, 0, 0, k * Math.PI * 2 / 5]); }
    return { tyre, rim: fuse([[lip], [hub], ...sp]), back: spin([[0, h * 0.28], [ri - 0.03, h * 0.28]], 24), disc: spin([[0, h * 0.36], [ri * 0.66, h * 0.36], [ri * 0.66, h * 0.3]], 24) };
  });
}
DT.vehicle = function (opt = {}) {
  const type = opt.type || 'car', color = opt.color === undefined ? 0xc62828 : opt.color;
  const g = new T.Group(), body = new T.Group(); g.add(body);
  const dims = { car: [1.8, 4.3, 1.45], van: [2.0, 5.2, 2.4], lorry: [2.5, 14, 3.9], bus: [2.55, 11, 3.2], ambulance: [2.1, 5.6, 2.7], police: [1.85, 4.6, 1.45] }[type];
  const [W, L, H] = dims;
  const paint = new T.MeshPhysicalMaterial({ color, metalness: 0.45, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.12 });
  const glass = new T.MeshStandardMaterial({ color: 0x15202b, metalness: 0.2, roughness: 0.04, envMapIntensity: 1.8 });
  const plastic = DT.lit(0x1c1d20, { roughness: 0.7 }), chrome = DT.lit(0xc9ccd0, { metalness: 1, roughness: 0.22 });
  const gloss = DT.lit(0x0e0f11, { roughness: 0.35, metalness: 0.2 }), glassM = DT.lit(0x9fb0bd, { roughness: 0.08, metalness: 0.9 });
  let interior = null, shape = null;
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); body.add(m); return m; };
  const box = (w, h, l, m, x, y, z) => add(new T.BoxGeometry(w, h, l), m, x, y, z);
  const wheelR = type === 'car' || type === 'police' ? 0.33 : 0.48;
  let axles, lampY = 0.72, frontZ = -L / 2, rearZ = L / 2;
  if (type === 'car' || type === 'police') {
    const lz = L / 4.3; // scale profile for longer cars
    const S = (z) => z * lz;
    const cw = W * 0.84; shape = carShape(W, L);
    paint.shadowSide = T.DoubleSide; // the skin has no floor, so both its sides must cast the shadow
    body.add(new T.Mesh(shape.body, [paint, plastic]));
    const cab = new T.Mesh(shape.cabin, [paint, glass, gloss]); cab.userData.cabin = true; body.add(cab);
    add(shape.black, gloss); add(shape.chrome, chrome);
    box(W * 0.74, 0.52, L * 0.86, DT.lit(0x0b0b0c, { roughness: 1 }), 0, 0.50, 0); // the dark inside of the wheel arches
    // cockpit, shown only in the driver's view (UK: driver sits on the right)
    interior = new T.Group(); interior.visible = false; body.add(interior);
    const fill = (c, r, k) => DT.lit(c, { roughness: r, emissive: c, emissiveIntensity: k }); // a little self-light so the cabin isn't black in its own shadow
    const trim = fill(0x3b3e44, 0.8, 0.45), soft = fill(0x55585e, 0.9, 0.45), hl = fill(0xb5b0a6, 0.95, 0.55);
    const ib = (w, h, l, m, x, y, z) => { const b = new T.Mesh(new T.BoxGeometry(w, h, l), m); b.position.set(x, y, z); interior.add(b); return b; };
    const ibar = (a, b, r, m) => { const v = new T.Vector3(...b).sub(new T.Vector3(...a)); const c = new T.Mesh(new T.CylinderGeometry(r, r, v.length(), 8), m); c.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()); interior.add(c); };
    const dz = S(-1.05);
    ib(cw * 0.98, 0.1, 0.55, trim, 0, 1.05, dz + 0.32); ib(cw * 0.98, 0.025, 0.1, soft, 0, 1.105, dz + 0.1);
    ib(cw * 1.02, 0.02, S(2.8), fill(0x2c2e33, 0.95, 0.4), 0, 1.075, (dz + 0.55 + S(1.84)) / 2 + 0.02); // floor and seats tub
    ib(0.42, 0.07, 0.2, trim, 0.38, 1.13, dz + 0.47); // instrument hood
    const dial = new T.Mesh(new T.PlaneGeometry(0.26, 0.06), new T.MeshStandardMaterial({ color: 0x0b0d10, emissive: 0x6f9cff, emissiveIntensity: 0.08 })); dial.position.set(0.38, 1.12, dz + 0.58); dial.rotation.x = -0.5; interior.add(dial);
    const sw = new T.Mesh(new T.TorusGeometry(0.17, 0.022, 10, 36), DT.lit(0x161719, { roughness: 0.6 })); sw.position.set(0.38, 1.03, dz + 0.68); sw.rotation.x = -0.42; interior.add(sw);
    ibar([0.38, 1.03, dz + 0.68], [0.38, 1.07, dz + 0.5], 0.03, trim);
    ib(cw, 0.04, S(1.62), hl, 0, 1.40, S(0.48)); // headliner
    for (const sx of [-1, 1]) {
      ibar([sx * (cw / 2 + 0.02) * 0.93, 0.99, dz], [sx * (cw / 2 + 0.02) * 0.86, 1.40, S(-0.36)], 0.045, soft); // A-pillars
      ibar([sx * (cw / 2 + 0.02), 0.98, S(0.41)], [sx * (cw / 2 + 0.02), 1.40, S(0.41)], 0.05, soft); // B-pillars
      ib(0.06, 0.3, S(1.7), soft, sx * (cw / 2 + 0.01), 0.84, S(0.3)); // door cards
    }
    ib(0.19, 0.05, 0.03, DT.lit(0x1a1b1e), 0, 1.385, S(-0.40));
    const seat = fill(0x3a3d44, 0.95, 0.45);
    ib(0.48, 0.26, 0.12, seat, -0.38, 1.2, 0.36); // passenger seat back (shoulder height)
    ib(cw * 0.94, 0.18, 0.14, seat, 0, 1.16, S(1.12)); ib(cw * 0.94, 0.06, 0.5, seat, 0, 1.1, S(0.85)); // rear bench
    ib(cw * 0.94, 0.025, 0.42, trim, 0, 1.06, S(1.55)); // parcel shelf
    for (const sx of [-1, 1]) ibar([sx * (cw / 2 - 0.02), 1.0, S(1.76)], [sx * (cw / 2 - 0.08), 1.41, S(1.3)], 0.06, soft); // C-pillars // rear-view mirror
    const shell = shaped('mirror', () => { const m = new T.SphereGeometry(1, 20, 14); m.scale(0.115, 0.075, 0.09); const q = m.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, Math.min(q.getZ(i), 0.015)); m.computeVertexNormals(); return m; }), back = shaped('mirrorback', () => { const m = new T.SphereGeometry(1, 20, 10); m.scale(0.104, 0.065, 0.006); return m; });
    for (const sx of [-1, 1]) { // door mirrors on short arms
      add(shell, paint, sx * (W / 2 + 0.075), 1.02, S(-0.80)); add(back, glassM, sx * (W / 2 + 0.075), 1.02, S(-0.80) + 0.016);
      box(0.12, 0.03, 0.05, gloss, sx * (W / 2 - 0.05), 0.965, S(-0.80));
    }
    const fin = new T.SphereGeometry(1, 16, 10); fin.scale(0.022, 0.045, 0.085); add(fin, gloss, 0, 1.462, S(1.18)).userData.cabin = true; // aerial
    for (const sx of [-1, 1]) { const w = box(0.5, 0.012, 0.018, gloss, sx * 0.3 - 0.06, 0.985, S(-1.045)); w.rotation.y = sx * 0.02; w.userData.cabin = true; } // wipers
    const ex = new T.CylinderGeometry(0.03, 0.03, 0.1, 16); ex.rotateX(Math.PI / 2); add(ex, chrome, -0.48, 0.25, S(2.05));
    axles = [S(-1.38), S(1.38)]; frontZ = -L / 2; rearZ = L / 2; lampY = 0.67;
    if (type === 'police') { // battenburg-ish side stripe
      const bt = DT.canvasTex('batt', 256, 32, (c) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#1f4fd1' : '#ffe600'; c.fillRect(i * 16, 0, 16, 16); c.fillStyle = i % 2 ? '#ffe600' : '#1f4fd1'; c.fillRect(i * 16, 16, 16, 16); } });
      for (const g2 of shape.band) add(g2, new T.MeshStandardMaterial({ map: bt, roughness: 0.5, side: T.DoubleSide }));
    }
  } else if (type === 'van' || type === 'ambulance') {
    const hz = L / 2;
    body.add(new T.Mesh(sideExtrude(profile([[-hz, 0.42], [-hz + 0.35, 0.40], ['arc', -hz + 0.95, 0.40, 0.56, Math.PI, 0, true], [hz - 1.55, 0.40], ['arc', hz - 0.95, 0.40, 0.56, Math.PI, 0, true], [hz, 0.42], [hz, H - 0.05], [hz - 0.1, H], [-hz + 1.35, H], [-hz + 0.45, 1.45], [-hz + 0.05, 1.2], [-hz, 0.9]]), W, 0.07), paint));
    add(quadGeo([-W * 0.44, 1.52, -hz + 0.42], [W * 0.44, 1.52, -hz + 0.42], [W * 0.42, H - 0.12, -hz + 1.27], [-W * 0.42, H - 0.12, -hz + 1.27]), glass);
    for (const sx of [-1, 1]) { const x = sx * (W / 2 + 0.075); add(quadGeo([x, 1.45, -hz + 0.6], [x, 1.45, -hz + 1.6], [x, H - 0.25, -hz + 1.6], [x, H - 0.25, -hz + 1.32]), glass); box(0.2, 0.25, 0.08, plastic, sx * (W / 2 + 0.1), 1.6, -hz + 0.7); }
    box(W * 0.98, 0.2, 0.14, plastic, 0, 0.45, -hz - 0.02); box(W * 0.98, 0.2, 0.14, plastic, 0, 0.45, hz + 0.02);
    axles = [-hz + 0.95, hz - 0.95]; lampY = 0.95;
    if (type === 'ambulance') {
      const bt = DT.canvasTex('ambb', 256, 32, (c) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#1a8f3a' : '#ffe600'; c.fillRect(i * 16, 0, 16, 16); c.fillStyle = i % 2 ? '#ffe600' : '#1a8f3a'; c.fillRect(i * 16, 16, 16, 16); } });
      for (const sx of [-1, 1]) { const st = new T.Mesh(new T.PlaneGeometry(L * 0.62, 0.5), new T.MeshStandardMaterial({ map: bt, roughness: 0.5 })); st.position.set(sx * (W / 2 + 0.076), 1.15, 0.7); st.rotation.y = sx * Math.PI / 2; body.add(st); }
    }
  } else if (type === 'lorry') {
    const fz = -L / 2;
    body.add(new T.Mesh(sideExtrude(profile([[fz, 0.55], [fz + 2.4, 0.55], [fz + 2.4, 3.3], [fz + 0.25, 3.35], [fz + 0.05, 3.0], [fz, 1.0]]), W, 0.08), paint));
    add(quadGeo([-W * 0.45, 1.95, fz - 0.03], [W * 0.45, 1.95, fz - 0.03], [W * 0.44, 3.0, fz + 0.03], [-W * 0.44, 3.0, fz + 0.03]), glass);
    for (const sx of [-1, 1]) { const x = sx * (W / 2 + 0.085); add(quadGeo([x, 2.0, fz + 0.3], [x, 2.0, fz + 1.3], [x, 3.0, fz + 1.3], [x, 3.0, fz + 0.4]), glass); box(0.08, 0.5, 0.2, plastic, sx * (W / 2 + 0.25), 2.4, fz + 0.3); }
    box(W * 0.9, 0.5, 0.15, plastic, 0, 1.0, fz - 0.02); box(W * 0.95, 0.22, 0.16, chrome, 0, 0.62, fz - 0.04);
    const tr = new T.MeshStandardMaterial({ color: opt.trailer || 0xe8e8e8, roughness: 0.55, metalness: 0.2 });
    box(W, 3.1, L - 2.9, tr, 0, 2.45, 1.35); box(W * 0.9, 0.3, L - 2.9, plastic, 0, 0.75, 1.35);
    for (let k = 0; k < 6; k++) box(W + 0.02, 0.04, 0.04, DT.lit(0xbfbfbf), 0, 1.0 + k * 0.55, L / 2 - 0.05);
    axles = [fz + 1.3, L / 2 - 3.2, L / 2 - 1.8]; lampY = 0.9;
  } else { // bus
    const hz = L / 2;
    body.add(new T.Mesh(sideExtrude(profile([[-hz, 0.35], [-hz + 1.75, 0.35], ['arc', -hz + 2.3, 0.35, 0.58, Math.PI, 0, true], [hz - 3.2, 0.35], ['arc', hz - 2.6, 0.35, 0.58, Math.PI, 0, true], [hz, 0.35], [hz, H - 0.2], [hz - 0.25, H], [-hz + 0.25, H], [-hz, H - 0.25]]), W, 0.08), paint));
    for (const sx of [-1, 1]) { const x = sx * (W / 2 + 0.085); add(quadGeo([x, 1.25, -hz + 1.2], [x, 1.25, hz - 0.4], [x, H - 0.4, hz - 0.4], [x, H - 0.4, -hz + 1.2]), glass); }
    add(quadGeo([-W * 0.45, 0.9, -hz - 0.09], [W * 0.45, 0.9, -hz - 0.09], [W * 0.45, H - 0.3, -hz - 0.09], [-W * 0.45, H - 0.3, -hz - 0.09]), glass);
    const dest = DT.canvasTex('busdest', 256, 48, (c) => { c.fillStyle = '#111'; c.fillRect(0, 0, 256, 48); c.fillStyle = '#ffb000'; c.font = 'bold 30px Arial'; c.textAlign = 'center'; c.fillText('6  Solihull', 128, 34); });
    const dm = new T.Mesh(new T.PlaneGeometry(1.6, 0.3), new T.MeshBasicMaterial({ map: dest })); dm.position.set(0, H - 0.2, -hz - 0.1); dm.rotation.y = Math.PI; body.add(dm);
    axles = [-hz + 2.3, hz - 2.6]; lampY = 0.75;
  }
  // wheels: tyre + alloy rim
  const wheels = [], front = [], WS = wheelShape(wheelR, shape ? 0.21 : 0.26), tyre = DT.lit(0x17181a, { roughness: 0.88 }), rim = DT.lit(0xc2c7cc, { metalness: 0.85, roughness: 0.28, side: T.DoubleSide }), dark = DT.lit(0x08090a, { roughness: 0.9 }), disc = DT.lit(0x70757a, { metalness: 0.8, roughness: 0.4 });
  for (const z of axles) for (const sx of [-1, 1]) {
    const wg = new T.Group(), side = new T.Group(); wg.position.set(sx * (W / 2 - (shape ? 0.135 : 0.12)), wheelR, z); if (sx < 0) side.rotation.y = Math.PI; wg.add(side);
    side.add(new T.Mesh(WS.tyre, tyre), new T.Mesh(WS.rim, rim), new T.Mesh(WS.back, dark), new T.Mesh(WS.disc, disc));
    body.add(wg); wheels.push(wg); wg.rotation.order = 'YXZ'; if (z === axles[0]) front.push(wg);
  }
  // lights
  const lamp = (col, ei) => new T.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: ei, roughness: 0.2 });
  const headM = lamp(0xfdf6e3, 0.6), brakeM = lamp(shape ? 0xb80c10 : 0xd01818, 0.25), indL = lamp(0xff9f00, 0.03), indR = lamp(0xff9f00, 0.03), revM = lamp(0xffffff, 0.02);
  const glows = { brake: [], L: [], R: [], head: [], rev: [] };
  if (shape) { add(shape.head, headM); add(shape.tail, brakeM); add(shape.rev, revM); [indL, indR].forEach((m, i) => { add(shape.indF[i], m); add(shape.indB[i], m); add(shape.rep[i], m); }); }
  for (const sx of [-1, 1]) {
    if (!shape) {
    box(0.36, 0.13, 0.06, headM, sx * (W / 2 - 0.3), lampY, frontZ - 0.01);
    box(0.34, 0.15, 0.06, brakeM, sx * (W / 2 - 0.28), lampY + 0.06, rearZ + 0.01);
    box(0.12, 0.07, 0.06, revM, sx * (W / 2 - 0.55), lampY - 0.04, rearZ + 0.012);
    const im = sx < 0 ? indL : indR;
    box(0.16, 0.1, 0.06, im, sx * (W / 2 - 0.07), lampY - 0.04, frontZ - 0.012); box(0.14, 0.1, 0.06, im, sx * (W / 2 - 0.07), lampY + 0.08, rearZ + 0.012);
    box(0.03, 0.06, 0.16, im, sx * (W / 2 + 0.035), lampY + 0.05, frontZ + 0.75);
    }
    const gB = DT.glow(0xff2a1a, 0.9); gB.position.set(sx * (W / 2 - (shape ? 0.22 : 0.28)), shape ? 0.8 : lampY + 0.06, rearZ + 0.08); gB.userData.face = 1; body.add(gB); glows.brake.push(gB);
    for (const [zz, yy] of (shape ? [[frontZ + 0.05, 0.67], [rearZ + 0.05, 0.675]] : [[frontZ - 0.08, lampY - 0.04], [rearZ + 0.08, lampY + 0.08]])) { const gI = DT.glow(0xffa000, 0.9); gI.position.set(sx * (W / 2 - (shape ? 0.12 : 0.07)), yy, zz); gI.userData.face = zz < 0 ? -1 : 1; body.add(gI); (sx < 0 ? glows.L : glows.R).push(gI); }
    const gH = DT.glow(0xfff6dd, 1.3); gH.position.set(sx * (W / 2 - 0.3), lampY, frontZ - 0.1); gH.visible = false; gH.userData.face = -1; body.add(gH); glows.head.push(gH);
    const gR = DT.glow(0xffffff, 0.6); gR.position.set(sx * (W / 2 - 0.55), shape ? 0.675 : lampY - 0.04, rearZ + 0.08); gR.userData.face = 1; body.add(gR); glows.rev.push(gR);
  }
  // number plates (UK: white front, yellow rear)
  const pf = new T.Mesh(new T.PlaneGeometry(0.52, 0.11), new T.MeshStandardMaterial({ map: plateTex(false), roughness: 0.4 })); pf.position.set(0, shape ? 0.475 : 0.5, frontZ - (shape ? 0.012 : 0.1)); pf.rotation.y = Math.PI; body.add(pf);
  const pr = new T.Mesh(new T.PlaneGeometry(0.52, 0.11), new T.MeshStandardMaterial({ map: plateTex(true), roughness: 0.4 })); pr.position.set(0, shape ? 0.60 : 0.7, rearZ + (shape ? 0.012 : 0.1)); body.add(pr);
  if (opt.learner) {
    const lt = DT.canvasTex('lplate', 64, 64, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#d32f2f'; c.fillRect(18, 8, 11, 46); c.fillRect(18, 43, 30, 11); });
    const lm = new T.MeshStandardMaterial({ map: lt, roughness: 0.5 });
    // stood clear of the paint and turned to match it: level with the bodywork, the two flicker
    const put = (x, y, back) => { const q = shape ? shape.on(back ? Math.PI - phiX(x / (W / 2)) : phiX(x / (W / 2)), y) : [x, y, back ? rearZ + 0.08 : frontZ - 0.08], m = new T.Mesh(new T.PlaneGeometry(0.2, 0.2), lm); m.position.set(q[0], y, q[2] + (back ? 0.022 : -0.022)); m.rotation.order = 'YXZ'; m.rotation.y = back ? 0.04 * Math.sign(x) : Math.PI - 0.05 * Math.sign(x); body.add(m); };
    put(-0.44, 0.475, false); put(0.40, 0.76, true);
  }
  // blue lights (emergency)
  let blues = null;
  if (opt.blue || type === 'ambulance' || type === 'police') {
    const by = type === 'ambulance' ? H + 0.05 : 1.52; const bz = type === 'ambulance' ? -L / 2 + 0.7 : 0.15;
    box(W * 0.7, 0.1, 0.25, plastic, 0, by - 0.05, bz);
    blues = [];
    for (const sx of [-1, 1]) { const m = lamp(0x1f5bff, 0.1); box(0.3, 0.12, 0.22, m, sx * W * 0.22, by + 0.05, bz); const gl = DT.glow(0x2b6bff, 2.2); gl.position.set(sx * W * 0.22, by + 0.1, bz); body.add(gl); blues.push({ m, gl }); }
  }
  // headlight beams (night)
  let beams = null;
  if (opt.beams) {
    const bm = new T.MeshBasicMaterial({ color: 0xfff3d0, transparent: true, opacity: 0.08, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
    const mk = () => { const c = new T.Mesh(new T.ConeGeometry(1, 1, 24, 1, true), bm); c.geometry.translate(0, -0.5, 0); c.rotation.x = -Math.PI / 2 + 0.0;
      c.onBeforeRender = (r, sc, cam) => { const f = sc.fog; c.getWorldPosition(_gv); bm.opacity = f ? 0.08 * (1 - DT.smoothstep(f.near, f.far, cam.position.distanceTo(_gv))) : 0.08; }; return c; };
    beams = []; for (const sx of [-1, 1]) { const c = mk(); c.position.set(sx * (W / 2 - 0.3), lampY, frontZ); body.add(c); beams.push(c); }
    const spot = new T.SpotLight(0xfff1d6, 0, 120, 0.45, 0.5, 1.2); spot.position.set(0, lampY + 0.2, frontZ); const tgt = new T.Object3D(); tgt.position.set(0, 0, frontZ - 30); body.add(spot, tgt); spot.target = tgt; beams.spot = spot; beams.tgt = tgt;
  }
  let chev = null;
  if (opt.showSignal) {
    const ct = DT.canvasTex('chev', 128, 128, (c) => { c.fillStyle = '#ffb300'; c.strokeStyle = '#7a4d00'; c.lineWidth = 6; c.beginPath(); c.moveTo(20, 64); c.lineTo(70, 18); c.lineTo(70, 44); c.lineTo(110, 44); c.lineTo(110, 84); c.lineTo(70, 84); c.lineTo(70, 110); c.closePath(); c.fill(); c.stroke(); });
    chev = new T.Sprite(new T.SpriteMaterial({ map: ct, depthTest: false, transparent: true, fog: false })); chev.scale.set(1.6, 1.6, 1); chev.position.set(0, H + 1.4, 0); chev.renderOrder = 30; chev.visible = false; g.add(chev);
  }
  g.userData = {
    steer(a) { const y = -DT.clamp(a, -0.6, 0.6); this.wheelAngle = y; for (const w of front) w.rotation.y = y; },
    siren: opt.blueOn || null, length: L, width: W, height: H,
    // first-person eye point in local space (x right, z rearwards); the car interior replaces the cabin shell
    eye: interior ? { x: 0.38, y: 1.27, z: 0.12 } : { x: 0.45, y: Math.min(H - 0.35, H * 0.82), z: frontZ + 1.2 },
    cleanEye: interior ? { x: 0.36, y: 1.36, z: -0.2 } : null,
    // clean: a clear windscreen view with no cockpit (hazard clips, like the real test); otherwise the full interior
    setDriverView(on, clean) {
      if (!interior) { body.visible = !on; return; }
      body.traverse(m => { if (m.isMesh && (m.material === glass || m.userData.cabin)) m.visible = !on; }); interior.visible = on && !clean;
    },
    setLights(sig, brake, blink, s, x = {}) {
      const l = (sig === 'left' || sig === 'hazard') && blink, r = (sig === 'right' || sig === 'hazard') && blink;
      indL.emissiveIntensity = l ? 2.4 : 0.03; indR.emissiveIntensity = r ? 2.4 : 0.03; glows.L.forEach(q => q.visible = l); glows.R.forEach(q => q.visible = r);
      const fog = x.beam === 'fog'; brakeM.emissiveIntensity = brake || fog ? (shape ? 1.5 : 2.6) : (x.beam ? 0.9 : 0.25); glows.brake.forEach(q => { q.visible = brake || !!x.beam; q.scale.setScalar(fog ? 1.7 : brake ? 1.1 : 0.5); });
      revM.emissiveIntensity = x.rev ? 2 : 0.02; glows.rev.forEach(q => q.visible = !!x.rev);
      for (const w of wheels) w.rotation.x = -s / wheelR;
      if (chev) { chev.visible = (sig === 'left' || sig === 'right') && blink; chev.material.rotation = sig === 'right' ? Math.PI : 0; }
      if (blues) { const ph = Math.floor((x.rt || 0) * 6) % 2; blues.forEach((b, i) => { const on = opt.blueOn ? opt.blueOn(x.t) && (i === ph) : false; b.m.emissiveIntensity = on ? 3 : 0.1; b.gl.visible = on; }); }
      headM.emissiveIntensity = x.beam ? 3 : 0.6; glows.head.forEach(q => q.visible = !!x.beam);
      if (beams) { const on = !!x.beam, main = x.beam === 'main'; beams.forEach(c => { c.visible = on; c.scale.set(main ? 7 : 4.2, main ? 70 : 28, main ? 4 : 1.6); c.rotation.x = -Math.PI / 2 + (main ? 0.0 : 0.035); }); beams.spot.intensity = on ? (main ? 3.5 : 2.0) : 0; beams.spot.distance = main ? 150 : 50; beams.tgt.position.y = main ? 0.8 : -1.2; }
    },
  };
  return g;
};
DT.person = function (opt = {}) {
  const g = new T.Group(), top = DT.lit(opt.top || 0x2f6fb3, { roughness: 0.85 }), legs = DT.lit(opt.legs || 0x2e3440, { roughness: 0.85 }), skin = DT.lit(opt.skin || 0xd9a77f, { roughness: 0.7 }), shoe = DT.lit(0x1a1a1a, { roughness: 0.6 }), s = opt.scale || 1;
  const hipL = new T.Group(), hipR = new T.Group(); hipL.position.set(-0.1, 0.92, 0); hipR.position.set(0.1, 0.92, 0); g.add(hipL, hipR);
  for (const hp of [hipL, hipR]) { const l = new T.Mesh(new T.CapsuleGeometry(0.075, 0.7, 4, 10), legs); l.position.y = -0.44; hp.add(l); const f = new T.Mesh(new T.BoxGeometry(0.12, 0.08, 0.26), shoe); f.position.set(0, -0.88, -0.05); hp.add(f); }
  const torso = new T.Mesh(new T.CapsuleGeometry(0.17, 0.36, 4, 12), top); torso.position.y = 1.24; torso.scale.z = 0.72; g.add(torso);
  const shL = new T.Group(), shR = new T.Group(); shL.position.set(-0.24, 1.48, 0); shR.position.set(0.24, 1.48, 0); g.add(shL, shR);
  for (const sh of [shL, shR]) { const a = new T.Mesh(new T.CapsuleGeometry(0.05, 0.48, 4, 8), top); a.position.y = -0.28; sh.add(a); const hd = new T.Mesh(new T.SphereGeometry(0.05, 8, 6), skin); hd.position.y = -0.58; sh.add(hd); }
  const neck = new T.Mesh(new T.CylinderGeometry(0.05, 0.06, 0.1, 8), skin); neck.position.y = 1.58; g.add(neck);
  const head = new T.Mesh(new T.SphereGeometry(0.115, 18, 14), skin); head.position.y = 1.71; head.scale.set(0.92, 1.08, 1); g.add(head);
  const hair = new T.Mesh(new T.SphereGeometry(0.122, 18, 10, 0, Math.PI * 2, 0, 1.45), DT.lit(opt.hair || 0x2b1d14, { roughness: 0.9 })); hair.position.y = 1.73; hair.rotation.x = 0.25; g.add(hair);
  if (opt.stick) { const st = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.92, 6), DT.lit(0x5a3a22)); st.position.set(0.3, 0.47, -0.12); g.add(st); }
  if (opt.hiVis) { const v = new T.Mesh(new T.CapsuleGeometry(0.18, 0.3, 4, 12), DT.lit(0xd7ff1f, { emissive: 0x556600, emissiveIntensity: 0.3 })); v.position.y = 1.26; v.scale.z = 0.76; g.add(v); }
  g.scale.setScalar(s);
  g.userData.eye = { x: 0, y: 1.62 * s, z: -0.12 }; g.userData.setDriverView = (on) => { for (const ch of g.children) ch.visible = !on; };
  g.userData.walk = (dist, v) => { const a = v > 0.05 ? Math.sin(dist * 4.2) * 0.55 : 0; hipL.rotation.x = a; hipR.rotation.x = -a; shL.rotation.x = -a * 0.8; shR.rotation.x = a * 0.8; };
  return g;
};
DT.ball = function () { const m = new T.Mesh(new T.SphereGeometry(0.28, 20, 14), new T.MeshPhysicalMaterial({ color: 0xe53935, roughness: 0.35, clearcoat: 0.6 })); m.position.y = 0.28; const g = new T.Group(); g.add(m); g.userData.walk = (d) => { m.rotation.x = -d / 0.28; }; return g; };

/* ---------------- sky, weather and environment ---------------- */
const ENVS = {
  day: { top: 0x4f8fd6, horizon: 0xd6e6f2, ground: 0x8c9a7c, fog: [220, 1700], sun: 2.3, hemi: 0.4, exposure: 1.0, sunCol: 0xfff0dc, clouds: 1 },
  overcast: { top: 0x7c8794, horizon: 0xbfc6cd, ground: 0x7d8576, fog: [90, 700], sun: 0.5, hemi: 0.7, exposure: 0.85, sunCol: 0xe8eef5, clouds: 0, rain: true, wet: true, dull: 0.78 },
  fog: { top: 0xbfc4c8, horizon: 0xc8cdd1, ground: 0xb5bab8, fog: [2, 100], sun: 0.3, hemi: 0.8, exposure: 0.95, sunCol: 0xeeeeee, clouds: 0, wet: true, dull: 0.8 },
  night: { top: 0x02050c, horizon: 0x0e1626, ground: 0x05070a, fog: [60, 600], sun: 0.06, hemi: 0.06, exposure: 1.25, sunCol: 0x9fb4ff, clouds: 0, night: true },
};
DT.ENVS = ENVS;
function makeSky() {
  const u = { top: { value: new T.Color() }, horizon: { value: new T.Color() }, ground: { value: new T.Color() }, sunDir: { value: new T.Vector3(-0.45, 0.7, 0.35).normalize() }, sunAmt: { value: 1 } };
  const m = new T.ShaderMaterial({ uniforms: u, side: T.BackSide, depthWrite: false, fog: false, toneMapped: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top, horizon, ground, sunDir; uniform float sunAmt; varying vec3 vD; void main(){ vec3 d = normalize(vD); float h = d.y; vec3 c = mix(horizon, top, pow(clamp(h,0.0,1.0), 0.5)); if (h < 0.0) c = mix(horizon, ground, clamp(-h*5.0,0.0,1.0)); float s = max(dot(d, sunDir), 0.0); c += sunAmt * (vec3(1.0,0.92,0.75) * pow(s, 900.0) * 3.0 + vec3(1.0,0.85,0.6) * pow(s, 10.0) * 0.18); gl_FragColor = vec4(c, 1.0); }' });
  const g = new T.Group(); const dome = new T.Mesh(new T.SphereGeometry(2200, 32, 16), m); dome.renderOrder = -10; g.add(dome);
  // distant hills (fog gives them aerial perspective)
  const hp = [], r = rnd(21), N = 160; const hm = new T.MeshStandardMaterial({ color: 0x4e6a45, roughness: 1, flatShading: true });
  const heights = []; for (let i = 0; i <= N; i++) heights.push(20 + r() * 40 + 30 * Math.sin(i * 0.21) + 18 * Math.sin(i * 0.57 + 1));
  heights[N] = heights[0];
  for (let i = 0; i < N; i++) { const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2, R = 1450; const p = (a, y, rr) => [Math.cos(a) * rr, y, Math.sin(a) * rr];
    const A = p(a0, -5, R), B = p(a1, -5, R), C = p(a1, heights[i + 1], R + 60), D = p(a0, heights[i], R + 60); hp.push(...A, ...B, ...C, ...A, ...C, ...D); }
  const hg = new T.BufferGeometry(); hg.setAttribute('position', new T.Float32BufferAttribute(hp, 3)); hg.computeVertexNormals(); const hills = new T.Mesh(hg, Object.assign(hm, { side: T.DoubleSide })); g.add(hills);
  // clouds
  const ct = DT.canvasTex('cloud', 256, 128, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 256, 128); const r2 = rnd(8); for (let k = 0; k < 40; k++) { const x = 40 + r2() * 176, y = 50 + r2() * 40, rr = 18 + r2() * 30; const gr = c.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 256, 128); } });
  if ('colorSpace' in ct) ct.colorSpace = T.NoColorSpace || ''; else ct.encoding = T.LinearEncoding; // a mask on solid black, not a see-through picture: iPhones show coloured specks in those
  const clouds = new T.Group(); for (let k = 0; k < 26; k++) { const s = new T.Sprite(new T.SpriteMaterial({ alphaMap: ct, transparent: true, depthWrite: false, fog: false, opacity: 0.9 })); const a = r() * 6.28, d = 700 + r() * 900; s.position.set(Math.cos(a) * d, 260 + r() * 260, Math.sin(a) * d); const sc = 380 + r() * 420; s.scale.set(sc, sc * 0.4, 1); clouds.add(s); } g.add(clouds);
  g.userData = { u, hills, clouds, hm };
  return g;
}
function makeRain() {
  const N = 5000, P = new Float32Array(N * 6), r = rnd(99);
  for (let i = 0; i < N; i++) { const x = (r() - .5) * 80, y = r() * 40, z = (r() - .5) * 80; P.set([x, y, z, x + 0.05, y - 0.7, z], i * 6); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3));
  const m = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xc8d4e0, transparent: true, opacity: 0.45, depthWrite: false })); m.frustumCulled = false; return m;
}

/* ---------------- player (renderer, camera, timeline UI) ---------------- */
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }

const FS_ICON = '<svg class="fs-in" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><svg class="fs-out" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const FS_TURNED = window.matchMedia('(orientation:portrait) and (max-width:600px)'); // full screen on an upright phone is drawn sideways (same query in style.css)

/* Building a 3D scene keeps a phone busy for a moment. Run it once the page has been drawn, so the last page isn't left frozen on the screen. */
DT.afterPaint = (fn) => {
  let done = false; const go = () => { if (!done) { done = true; fn(); } };
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(go, 0))); setTimeout(go, 400); // the second is for pages opened in the background, which get no frames
};

class Player {
  constructor(mount, opt = {}) {
    this.root = typeof mount === 'string' ? document.querySelector(mount) : mount;
    this.root.classList.add('player');
    this.tabs = el('div', 'tabs'); this.opts = el('div', 'opts'); this.sum = el('div', 'scen-sum');
    const box = el('div', 'stagebox'); this.vp = el('div', 'viewport'); this.stepsEl = el('ol', 'steps'); box.append(this.vp, this.stepsEl);
    this.hud = el('div', 'hud'); this.spd = el('div', 'box', '0 mph'); this.sigEl = el('div', 'box sig', '<span class="l">◀</span><span style="font-size:.8rem;color:#ccc">signal</span><span class="r">▶</span>'); this.hud.append(this.spd, this.sigEl);
    this.cap = el('div', 'caption'); this.cams = el('div', 'camsel');
    [['follow', 'Behind car'], ['above', 'Bird’s eye'], ['driver', 'Driver'], ['free', 'Free look']].forEach(([k, n]) => { const b = el('button', '', n); b.dataset.k = k; b.onclick = () => this.setCam(k); this.cams.append(b); });
    this.fsBtn = el('button', 'fs-btn', FS_ICON + '<span class="fs-in">Full screen</span><span class="fs-out">Exit full screen</span>'); this.fsBtn.type = 'button';
    this.fsBtn.onclick = (e) => { if (e.detail) this.fsBtn.blur(); this.full(!this.isFull); }; // blur after a tap, so Space still plays, or marks a hazard
    this.vp.append(this.hud, this.cap, this.cams, this.fsBtn);
    document.addEventListener('fullscreenchange', () => { if (!this.isFull) return; if (document.fullscreenElement === this.root) this._fsNative = true; else if (this._fsNative) this._full(false); });
    window.addEventListener('popstate', () => { if (this.isFull && !(history.state && history.state.dtFull)) this._full(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.isFull) this.full(false); });
    const ctr = el('div', 'controls');
    this.playBtn = el('button', '', '▶ Play'); this.playBtn.onclick = () => this.toggle();
    const rep = el('button', 'sec', '↺ Replay'); rep.onclick = () => { this.seek(0); this.play(); }; this.repBtn = rep;
    this.slider = el('input'); this.slider.type = 'range'; this.slider.min = 0; this.slider.max = 1000; this.slider.value = 0;
    this.slider.oninput = () => { this.seek(this.slider.value / 1000 * this.dur); };
    this.timeEl = el('span', 'time', '0.0 s');
    this.rate = el('select'); [['0.5', '½× speed'], ['1', '1× speed'], ['2', '2× speed']].forEach(([v, n]) => { const o = el('option', '', n); o.value = v; if (v === '1') o.selected = true; this.rate.append(o); });
    this.qual = el('select'); [['high', 'High quality'], ['low', 'Faster']].forEach(([v, n]) => { const o = el('option', '', n); o.value = v; this.qual.append(o); }); this.qual.onchange = () => this._quality();
    ctr.append(this.playBtn, rep, this.slider, this.timeEl, this.rate, this.qual);
    this.hint = el('div', 'hint', 'Drag the scene to look around, scroll or pinch to zoom. Click a step to jump to it.');
    this.root.append(this.tabs, this.opts, this.sum, box, ctr, this.hint);

    const R = this.renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    if ('outputColorSpace' in R) R.outputColorSpace = 'srgb'; else R.outputEncoding = T.sRGBEncoding;
    R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.0;
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    this.vp.prepend(R.domElement); document.addEventListener('visibilitychange', () => { this._drawn = 0; }); document.addEventListener('dt-redraw', () => { this._drawn = 0; });
    R.domElement.addEventListener('webglcontextrestored', () => setTimeout(() => { if (this.env) this.setEnv(this.env); this._drawn = 0; }, 0)); // phones can take the picture's memory away (a long time in the background, or short of memory): make the reflections again
    const S = this.scene = new T.Scene(); S.fog = new T.Fog(0xd6e6f2, 220, 1700);
    this.cam = new T.PerspectiveCamera(48, 16 / 9, 0.1, 5000);
    this.sky = makeSky(); S.add(this.sky);
    this.hemi = new T.HemisphereLight(0xcfe3ff, 0x55683a, 0.55); S.add(this.hemi);
    const sun = this.sun = new T.DirectionalLight(0xfff0dc, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = -75; sc.right = 75; sc.top = 75; sc.bottom = -75; sc.near = 5; sc.far = 500; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    S.add(sun, sun.target); this.sunOff = new T.Vector3(-120, 190, 95);
    const gp = []; const G = 4000; gp.push(-G, -0.03, -G, G, -0.03, -G, G, -0.03, G, -G, -0.03, -G, G, -0.03, G, -G, -0.03, G);
    const gw = new World(S); gw.flat(gp, COL.grass, 0).position.y = -0.01;
    this.rain = makeRain(); this.rain.visible = false; S.add(this.rain);
    this.pmrem = new T.PMREMGenerator(R);
    this.t = 0; this.dur = 10; this.playing = false; this.camMode = 'above'; this.orbit = { tx: 0, tz: 0, yaw: 0, pitch: 0.9, dist: 80 }; this.snap = true;
    this._drag(); new ResizeObserver(() => this._size()).observe(this.vp); this._size();
    this.scenarios = []; this.last = performance.now(); this.rt = 0;
    this.setEnv('day'); if (window.DT_SOUND) DT_SOUND.attach(this); // voice and driving sounds (js/sound.js)
    const loop = (now) => { const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; this.rt += dt; this._tick(dt); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    document.addEventListener('keydown', (e) => { if (e.code === 'Space' && document.activeElement === document.body) { e.preventDefault(); this.toggle(); } });
  }
  _quality() { const hi = this.qual.value === 'high'; this.renderer.setPixelRatio(hi ? Math.min(2, window.devicePixelRatio || 1) : 1); this.renderer.shadowMap.enabled = hi; this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); this._size(); }
  setEnv(name) {
    const e = typeof name === 'object' ? Object.assign({}, ENVS.day, name) : ENVS[name] || ENVS.day; this.env = e;
    const u = this.sky.userData.u; const LIN = T.LinearSRGBColorSpace || 'srgb-linear'; u.top.value.setHex(e.top, LIN); u.horizon.value.setHex(e.horizon, LIN); u.ground.value.setHex(e.ground, LIN); u.sunAmt.value = e.night ? 0 : e.clouds ? 1 : 0.15;
    this.sky.userData.clouds.visible = !!e.clouds; this.sky.userData.hm.color.setHex(e.night ? 0x0b0f14 : 0x4e6a45);
    this.scene.fog.color.setHex(e.horizon); this.scene.fog.near = e.fog[0]; this.scene.fog.far = e.fog[1];
    this.sun.intensity = e.sun; this.sun.color.setHex(e.sunCol); this.hemi.intensity = e.hemi; this.hemi.color.setHex(e.night ? 0x4a5a80 : e.rain || e.wet ? 0xd5dbe0 : 0xcfe3ff);
    this.renderer.toneMappingExposure = e.exposure; this.rain.visible = !!e.rain;
    const wet = !!e.wet; for (const k in flatMats) { const m = flatMats[k]; if (!m.userData.base) continue; const isRoad = m.map && m.map === texAsphalt(); m.roughness = isRoad && wet ? 0.28 : m.userData.base.roughness; m.metalness = isRoad && wet ? 0.15 : 0; m.color.copy(m.userData.base.color); if (isRoad && wet) m.color.multiplyScalar(0.7); else if (e.dull) m.color.multiplyScalar(e.dull); m.envMapIntensity = isRoad && wet ? 1.6 : 0.45; }
    // environment map from the sky for reflections
    const es = new T.Scene(); const sk = makeSky(); const su = sk.userData.u; su.top.value.copy(u.top.value); su.horizon.value.copy(u.horizon.value); su.ground.value.copy(u.ground.value); su.sunAmt.value = u.sunAmt.value; sk.userData.clouds.visible = false; es.add(sk);
    if (this.envRT) this.envRT.dispose(); this.envRT = this.pmrem.fromScene(es, 0.02); this.scene.environment = this.envRT.texture;
    if (this.world) this._night();
  }
  _night() { const n = !!(this.env && this.env.night); for (const l of this.world.nightLamps) { l.m.emissiveIntensity = n ? 3 : 0.15; l.gl.visible = n; } }
  /* Full screen. Browsers that can use their own full screen; iPhone Safari and the apps can't, so there the player fills the page instead,
   * with a history entry so the phone's Back button leaves full screen and not the page. */
  async full(on) {
    if (on === !!this.isFull) return;
    if (!on) {
      if (this._fsNative) { if (document.fullscreenElement) document.exitFullscreen(); else this._full(false); }
      else if (history.state && history.state.dtFull) history.back(); else this._full(false);
      return;
    }
    if (this._fsAsk) return; this._fsNative = false; const app = document.documentElement.classList.contains('app');
    if (!app && this.root.requestFullscreen) {
      this._fsAsk = true; // some browsers never answer, so stop waiting after a moment
      try { await Promise.race([this.root.requestFullscreen({ navigationUI: 'hide' }), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* not allowed here: fill the page */ }
      this._fsAsk = false; this._fsNative = document.fullscreenElement === this.root;
    }
    if (!this._fsNative) history.pushState({ dtFull: 1 }, '');
    this._full(true);
    if (this._fsNative) { try { await screen.orientation.lock('landscape'); } catch (e) { /* computers, or not supported */ } }
  }
  _full(on) {
    this.isFull = on; this.root.classList.toggle('fs', on); document.documentElement.classList.toggle('fs-on', on);
    const C = window.Capacitor, bars = C && C.Plugins && C.Plugins.SystemBars;
    if (bars && document.documentElement.classList.contains('app')) bars[on ? 'hide' : 'show']().catch(() => {});
    if (!on && document.fullscreenElement === this.root) document.exitFullscreen();
    if (this.onfull) this.onfull(on);
    this._size(); if (!on) this.vp.scrollIntoView({ block: 'center' });
  }
  _size() {
    const w = this.vp.clientWidth, h = this.vp.clientHeight; if (!w || !h) return; this._drawn = 0;
    const pr = Math.min(this.qual.value === 'high' ? Math.min(2, window.devicePixelRatio || 1) : 1, Math.max(0.75, Math.sqrt(5e6 / (w * h)))); // full screen on a big monitor: fewer pixels, so it stays smooth
    if (this.renderer.getPixelRatio() !== pr) this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  _drag() {
    const v = this.vp; const pts = new Map();
    v.addEventListener('pointerdown', (e) => { if (this.fixedCam || e.target.closest('button,a')) return; /* capturing the pointer would send the button's click to the picture instead */ v.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); v.style.cursor = 'grabbing'; });
    v.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return; const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (this._pd) this._zoom(this._pd / d); this._pd = d; return; }
      let dx = e.clientX - prev[0], dy = e.clientY - prev[1]; if (this.isFull && FS_TURNED.matches) [dx, dy] = [dy, -dx]; if (Math.abs(dx) + Math.abs(dy) < 1) return;
      if (this.camMode !== 'free') this._toFree();
      this.orbit.yaw -= dx * 0.006; this.orbit.pitch = DT.clamp(this.orbit.pitch + dy * 0.005, 0.05, 1.5);
    });
    const up = (e) => { pts.delete(e.pointerId); this._pd = null; v.style.cursor = ''; };
    v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);
    v.addEventListener('wheel', (e) => { if (this.fixedCam) return; e.preventDefault(); if (this.camMode !== 'free') this._toFree(); this._zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  }
  _zoom(f) { if (this.camMode !== 'free') this._toFree(); this.orbit.dist = DT.clamp(this.orbit.dist * f, 4, 600); }
  _toFree() {
    const tgt = this._target(); const c = this.cam.position; const dx = c.x - tgt.x, dy = c.y, dz = c.z - tgt.z, d = Math.hypot(dx, dy, dz);
    this.orbit = { tx: tgt.x, tz: tgt.z, yaw: Math.atan2(dx, dz), pitch: Math.asin(DT.clamp(dy / d, 0.05, 0.999)), dist: d, followFocus: this.camMode !== 'above' || !!(this.sc && this.sc.overview && this.sc.overview.follow) };
    this.setCam('free', true);
  }
  _target() { const f = this.sc && this.sc.focus; const ov = this.sc && this.sc.overview; if (ov && typeof ov.target === 'function' && this.camMode !== 'follow' && this.camMode !== 'driver') return ov.target(this.t); if (f && (this.camMode !== 'above' || (this.sc.overview && this.sc.overview.follow))) return { x: f.x, z: f.z }; const o = (this.sc && this.sc.overview) || {}; return { x: o.x || 0, z: o.z || 0 }; }
  /* behind the car you are close to the floating labels: keep them small enough to read in one look, and inside the picture */
  _fitLabels() {
    const L = this.world && this.world.labels; if (!L || !L.length) return;
    const c = this.cam, near = this.camMode === 'follow', tan = Math.tan(c.fov * D2R / 2); c.updateMatrixWorld();
    for (const s of L) {
      const b = s.userData.base || (s.userData.base = [s.scale.x, s.scale.y]); let k = 1, cy = 0.5;
      if (near && s.visible) {
        const v = s.position.clone().applyMatrix4(c.matrixWorldInverse), d = -v.z;
        if (d > 1) { const half = d * tan; k = Math.min(1, 1.15 * half * Math.min(c.aspect, 1.6) / b[0]); const top = v.y + b[1] * k / 2 - 0.68 * half; if (top > 0 && d < 40) cy += top / (b[1] * k); }
      }
      s.scale.set(b[0] * k, b[1] * k, 1); s.center.y = cy;
    }
  }
  _startCam() { const sc = this.sc; return sc.camera === 'driver' ? 'driver' : sc.focus && sc.behind !== false ? 'follow' : sc.camera || 'above'; }
  setCam(k, keep) {
    this.camMode = k; this._drawn = 0; for (const b of this.cams.children) b.classList.toggle('on', b.dataset.k === k);
    if (!keep && k === 'free') { const o = (this.sc && this.sc.overview) || {}; const tg = this._target(); this.orbit = { tx: tg.x, tz: tg.z, yaw: typeof o.yaw === 'function' ? o.yaw(this.t) : o.yaw || 0, pitch: typeof o.pitch === 'function' ? o.pitch(this.t) : o.pitch || 0.9, dist: typeof o.dist === 'function' ? o.dist(this.t) : o.dist || 80, followFocus: !!o.follow }; }
    this.snap = true;
  }
  setScenarios(list, startId) {
    this.scenarios = list; this.tabs.innerHTML = '';
    for (const s of list) { const b = el('button', '', s.title); b.dataset.id = s.id; b.onclick = () => this.load(s.id); this.tabs.append(b); }
    this.tabs.style.display = list.length > 1 ? '' : 'none';
    this.load(startId || list[0].id);
  }
  load(id) {
    const def = typeof id === 'object' ? id : this.scenarios.find(s => s.id === id);
    for (const b of this.tabs.children) b.classList.toggle('on', b.dataset.id === def.id);
    if (this.group) { this.scene.remove(this.group); this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    this.group = new T.Group(); this.scene.add(this.group);
    const W = new World(this.group); this.world = W;
    const sc = def.build(W) || {}; W.finish(); this.sc = sc; this.def = def;
    this.setEnv(sc.env || 'day');
    if (sc.fog && !sc.env) this.scene.fog.far = Math.max(this.scene.fog.far, sc.fog);
    this.dur = sc.duration || 20; this.sum.innerHTML = def.summary || '';
    this.stepsEl.innerHTML = ''; this.steps = (sc.steps || []).slice().sort((a, b) => a.t - b.t);
    this.steps.forEach((s) => { const li = el('li', '', (s.tag ? '<span class="tag">' + s.tag + '</span>' : '') + s.text); li.onclick = () => { this.seek(Math.max(0, s.t)); }; this.stepsEl.append(li); s.li = li; });
    this.stepsEl.style.display = this.steps.length ? '' : 'none';
    this.hud.style.display = sc.focus ? '' : 'none';
    this.setCam(this._startCam()); // behind the car, except hazard clips (driver's view)
    this.seek(0); this.pause();
    if (this.onload) this.onload(def, sc);
    if (this._auto !== false) this.play();
  }
  play() { if (this.t >= this.dur - 0.01) this.seek(0); this.playing = true; this.playBtn.textContent = '❚❚ Pause'; if (this.sound) this.sound.play(); }
  pause() { this.playing = false; this.playBtn.textContent = this.t >= this.dur - 0.01 ? '↺ Again' : '▶ Play'; if (this.sound) this.sound.pause(); }
  toggle() { this.playing ? this.pause() : this.play(); }
  seek(t) { if (this.sound) this.sound.seek(); this._drawn = 0; this.t = DT.clamp(t, 0, this.dur); this.snap = true; this._apply(); this._camera(0); this.renderer.render(this.scene, this.cam); }
  _apply() {
    if (!this.world) return; this.world.update(this.t, this.rt); if (this.sc.update) this.sc.update(this.t, this.rt);
    const end = !this.playing && this.t >= this.dur - 0.01; if (end !== this._end) { this._end = end; this.repBtn.style.display = end ? 'none' : ''; if (!this.playing) this.playBtn.textContent = end ? '↺ Again' : '▶ Play'; } // at the end Again does the same as Replay
    this.slider.value = Math.round(this.t / this.dur * 1000); this.timeEl.textContent = this.t.toFixed(1) + ' / ' + this.dur.toFixed(0) + ' s';
    let cur = -1; this.steps.forEach((s, i) => { if (s.t <= this.t + 1e-6) cur = i; });
    this.steps.forEach((s, i) => { s.li.classList.toggle('on', i === cur); s.li.classList.toggle('done', i < cur); });
    if (cur !== this._cur) { this._cur = cur; if (cur >= 0 && this.steps[cur].li && this.stepsEl.scrollHeight > this.stepsEl.clientHeight) this.stepsEl.scrollTop = this.steps[cur].li.offsetTop - 40; }
    this.cap.textContent = cur >= 0 ? (this.steps[cur].cap || this.steps[cur].text.replace(/<[^>]+>/g, '')) : '';
    const f = this.sc.focus; if (f) {
      this.spd.textContent = Math.round(DT.toMph(f.v)) + ' mph' + (f.rev ? ' (R)' : '');
      const blink = Math.floor(this.t * 3) % 2 === 0, l = f.sig === 'left' || f.sig === 'hazard', r = f.sig === 'right' || f.sig === 'hazard';
      this.sigEl.querySelector('.l').classList.toggle('on', l && blink); this.sigEl.querySelector('.r').classList.toggle('on', r && blink);
    }
  }
  _tick(dt) {
    // a still picture (before the first play, and behind the hazard clip list) is drawn a few times and then left alone, so the phone stays quick
    const c = this.root.classList, still = !this.playing && (c.contains('still') || c.contains('hp-idle'));
    if (!still) this._drawn = 0; else if ((this._drawn = (this._drawn || 0) + 1) > 4) return;
    if (this.playing) { const nt = this.t + dt * parseFloat(this.rate.value); this.t = this.sound ? this.sound.until(nt) : nt; if (this.t >= this.dur) { this.t = this.dur; this._apply(); this.pause(); } }
    this._apply(); this._camera(dt); if (this.sound) this.sound.tick();
    if (this.rain.visible) { const p = this.cam.position; this.rain.position.set(p.x, p.y - 20 + ((-this.rt * 22) % 20 + 20) % 20 - 10, p.z); }
    this.renderer.render(this.scene, this.cam);
  }
  _camera(dt) {
    { // first-person: swap the focus vehicle's cabin shell for its interior (or hide a walker's body)
      const f0 = this.sc && this.sc.focus, want = this.camMode === 'driver' && f0 && f0.obj.userData.setDriverView ? f0.obj : null;
      if (this._dv !== want) { if (this._dv) this._dv.userData.setDriverView(false); if (want) want.userData.setDriverView(true, !!this.cleanDriver); this._dv = want; }
    }
    const c = this.cam, f = this.sc && this.sc.focus, k = this.snap ? 1 : 1 - Math.exp(-dt * 5); this.snap = false;
    let pos, look, done = false;
    if ((this.camMode === 'follow' || this.camMode === 'driver') && f) {
      const fx = Math.sin(f.h), fz = -Math.cos(f.h);
      if (this.camMode === 'follow') { const bk = this.sc.back || (f.obj.userData.length > 6 ? 16 : 9.5); pos = new T.Vector3(f.x - fx * bk, this.sc.back ? 6.2 : 3.9, f.z - fz * bk); // sc.back: further back and higher, to see over a caravan
        look = new T.Vector3(f.x + fx * 9, 1.1, f.z + fz * 9); }
      else {
        const rx = Math.cos(f.h), rz = Math.sin(f.h), e = (this.cleanDriver && f.obj.userData.cleanEye) || f.obj.userData.eye || { x: 0.38, y: 1.2, z: 0 }, yo = f.yOff || 0;
        pos = new T.Vector3(f.x + rx * e.x - fx * e.z, e.y + yo, f.z + rz * e.x - fz * e.z); look = new T.Vector3(pos.x + fx * 30, e.y + yo - 0.45, pos.z + fz * 30);
        if (f.rev) { const a = 0.32; pos.x -= rx * e.x * 0.6; pos.z -= rz * e.x * 0.6; look.set(pos.x + (-fx * Math.cos(a) - rx * Math.sin(a)) * 30, e.y + yo - 0.7, pos.z + (-fz * Math.cos(a) - rz * Math.sin(a)) * 30); } // reversing: look back over the left shoulder
        c.position.copy(pos); c.lookAt(look); this._look = look; done = true;
      }
    } else {
      let o; if (this.camMode === 'free') { o = this.orbit; if (o.followFocus && f) { o.tx = f.x; o.tz = f.z; } }
      else { const ov = (this.sc && this.sc.overview) || {}; const tg = this._target(); const F = (v, d) => typeof v === 'function' ? v(this.t) : v || d; o = { tx: tg.x, tz: tg.z, yaw: F(ov.yaw, 0), pitch: F(ov.pitch, 0.9), dist: F(ov.dist, 80) };
        // keep the learner in shot: if it strays too far from the framed area, pan just enough to bring it back
        if (f && this.camMode === 'above') { const dx = f.x - o.tx, dz = f.z - o.tz, d = Math.hypot(dx, dz), R = o.dist * 0.36; if (d > R) { o.tx += dx * (1 - R / d); o.tz += dz * (1 - R / d); } }
      }
      pos = new T.Vector3(o.tx + Math.sin(o.yaw) * Math.cos(o.pitch) * o.dist, Math.max(0.6, Math.sin(o.pitch) * o.dist), o.tz + Math.cos(o.yaw) * Math.cos(o.pitch) * o.dist); look = new T.Vector3(o.tx, 0, o.tz);
      if (this.camMode === 'free') { c.position.copy(pos); c.lookAt(look); this._look = look; done = true; }
    }
    if (!done) { if (!this._look) this._look = look.clone(); c.position.lerp(pos, k); this._look.lerp(look, k); c.lookAt(this._look); }
    this._fitLabels();
    // sky follows the camera; the sun's shadow box follows what we look at
    this.sky.position.copy(c.position);
    const lk = this._look || new T.Vector3(); const mid = lk.clone().lerp(c.position, 0.25); mid.y = 0;
    this.sun.target.position.copy(mid); this.sun.position.copy(mid).add(this.sunOff);
    const span = DT.clamp(c.position.distanceTo(lk) * 0.9, 40, 160); const sc = this.sun.shadow.camera; if (Math.abs(sc.right - span) > 4) { sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.updateProjectionMatrix(); }
  }
}
DT.Player = Player;
function texAsphalt() { return TEX.asphalt(); }

/* ---------------- quiz ---------------- */
DT.quiz = function (mount, qs) {
  const root = typeof mount === 'string' ? document.querySelector(mount) : mount; root.classList.add('quiz');
  root.innerHTML = '<h2 style="margin-top:0">Check your understanding</h2>';
  let score = 0, done = 0; const sc = el('div', 'score');
  qs.forEach((q, qi) => {
    const d = el('div', 'q'); d.dataset.q = q.q; d.append(el('div', 'qt', (qi + 1) + '. ' + q.q));
    q.options.forEach((o, oi) => {
      const lab = el('label'); const inp = el('input'); inp.type = 'radio'; inp.name = 'q' + qi; lab.append(inp, document.createTextNode(o));
      inp.onchange = () => {
        if (d.classList.contains('answered')) return; d.classList.add('answered'); done++;
        const labs = d.querySelectorAll('label'); labs[q.answer].classList.add('right'); if (oi !== q.answer) lab.classList.add('wrong'); else score++;
        d.querySelectorAll('input').forEach(i => i.disabled = true);
        const lid = (window.LESSON && window.LESSON.id) || location.pathname.split('/').pop().replace('.html', ''); if (window.PROG && lid) { PROG.answer({ lesson: lid, q: q.q }, oi === q.answer); if (done === qs.length) PROG.lessonQuiz(lid, score, qs.length); }
        sc.textContent = 'Score: ' + score + ' / ' + done + (done === qs.length ? (score === qs.length ? ' — perfect!' : ' — have another look at the animation for the ones you missed.') : '');
      };
      d.append(lab);
    });
    d.append(el('div', 'exp', q.explain)); root.append(d);
  });
  const again = el('button', '', 'Try again'); again.style.cssText = 'margin-top:10px;border:0;background:#e9edf4;border-radius:9px;padding:8px 14px;font:inherit;cursor:pointer';
  again.onclick = () => DT.quiz(root, qs); root.append(sc, again);
};
})();
