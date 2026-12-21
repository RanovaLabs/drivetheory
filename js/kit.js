/* Shared road kit for lessons: straight roads, town and country dressing, extra sign textures,
 * learner car helper, lane-change paths and live labels. North-south roads have their centre line at x = 0;
 * northbound traffic (heading 0) keeps left at x = -LN. */
(function () {
'use strict';
const T = THREE, C = DT.COL, LN = 1.825, HW = 3.65;
const K = DT.kit = { LN, HW };

/* ---------- roads ---------- */
K.street = (W, o = {}) => {
  const z0 = o.z0 !== undefined ? o.z0 : 320, z1 = o.z1 !== undefined ? o.z1 : -420, hw = o.hw || HW, x = o.x || 0;
  W.road([x, z0], [x, z1], 2 * hw, { pave: o.pave === undefined ? 2.8 : o.pave });
  const c = o.centre || 'dash', A = [x, z0], B = [x, z1];
  if (c === 'dash') W.dash([A, B], 0.12, 3, 6);
  else if (c === 'hazard') W.dash([A, B], 0.14, 6, 2);
  else if (c === 'double') { W.line([x - 0.15, z0], [x - 0.15, z1], 0.1); W.line([x + 0.15, z0], [x + 0.15, z1], 0.1); }
  if (o.edge) { W.line([x - hw + 0.25, z0], [x - hw + 0.25, z1], 0.1); W.line([x + hw - 0.25, z0], [x + hw - 0.25, z1], 0.1); }
  return { hw };
};
/* country road: no pavement, verges, hedges and fields */
K.country = (W, o = {}) => {
  const z0 = o.z0 !== undefined ? o.z0 : 320, z1 = o.z1 !== undefined ? o.z1 : -700, hw = o.hw || 3.3;
  K.street(W, Object.assign({ pave: 0, edge: true, hw }, o));
  W.ribbon([[-hw - 1, z0], [-hw - 1, z1]], 2, C.verge, 1); W.ribbon([[hw + 1, z0], [hw + 1, z1]], 2, C.verge, 1);
  if (o.hedge !== false) for (const sx of [-1, 1]) for (let z = z0; z > z1; z -= 40) { if (o.gap && o.gap(sx, z)) continue; W.hedge([sx * (hw + 2.6), z], [sx * (hw + 2.6), Math.max(z1, z - 40)]); }
  W.trees(o.trees || Math.min(160, Math.abs(z1 - z0) / 6), -90, 90, Math.min(z0, z1), Math.max(z0, z1), (x) => Math.abs(x) > hw + 6, o.seed || 3);
};
/* town dressing: terraced/semi houses and lampposts both sides of a north-south road */
K.town = (W, o = {}) => {
  const z0 = o.z0 !== undefined ? o.z0 : 240, z1 = o.z1 !== undefined ? o.z1 : -260, hw = (o.hw || HW) + (o.pave === undefined ? 2.8 : o.pave);
  const skip = o.skip || (() => false);
  for (let z = z0; z > z1; z -= o.step || 13) {
    if (!skip(-1, z)) W.house(-hw - 9, z, 90, { w: 10, d: 8 });
    if (!skip(1, z + 6)) W.house(hw + 9, z + 6, 270, { w: 10, d: 8 });
  }
  for (let z = z0 - 10; z > z1; z -= 36) { if (!skip(-1, z)) W.lamppost(-hw + 0.5, z, 1); if (!skip(1, z - 18)) W.lamppost(hw - 0.5, z - 18, -1); } // no lamps in a side road's mouth
  W.trees(o.trees || 30, -90, 90, z1, z0, (x) => Math.abs(x) > hw + 18, o.seed || 4);
};
/* east-west side road joining from the left (west) or right (east) at z = zj */
K.sideRoad = (W, side, zj, len = 120, o = {}) => {
  const hw = o.mainHw || HW, w = o.w || 2 * HW, sx = side === 'left' ? -1 : 1, x0 = sx * hw, x1 = sx * (hw + len);
  W.road([x0, zj], [x1, zj], w, { pave: o.pave === undefined ? 2.8 : o.pave });
  W.fillet(x0, zj - w / 2, sx, -1, 4); W.fillet(x0, zj + w / 2, sx, 1, 4);
  W.dash([[x0 + sx * 8, zj], [x1, zj]], 0.12, 3, 6);
  W.dash([[x0 + sx * 0.4, zj], [x0 + sx * 0.4, zj + (side === 'left' ? -1 : 1) * w / 2]], 0.2, 0.6, 0.3); // give way line
};

/* ---------- vehicles ---------- */
K.north = (x = -LN, z0 = 400, z1 = -900) => DT.path([[x, z0], [x, z1]]);
K.south = (x = LN, z0 = -900, z1 = 400) => DT.path([[x, z0], [x, z1]]);
/* s along a north/southbound straight path for a given z */
K.sN = (path, z) => path.nearestS(path.p[0][0], z);
K.me = (W, path, motion, opt = {}) => W.actor(DT.vehicle(Object.assign({ color: 0xd32f2f, learner: true, showSignal: true }, opt.v || {})), path, motion, opt);
K.car = (W, path, motion, opt = {}) => W.actor(DT.vehicle(Object.assign({ color: opt.color === undefined ? 0x3b6ea5 : opt.color }, opt.v || {})), path, motion, opt);
/* a parked (static) vehicle: heading in degrees */
K.parked = (W, x, z, hdeg, opt = {}) => {
  const v = DT.vehicle(Object.assign({ color: 0x9aa3ad }, opt)); v.position.set(x, 0, z); v.rotation.y = -hdeg * Math.PI / 180;
  v.userData.setLights(opt.sig || null, false, true, 0, {}); W.add(DT.shadows(v)); (W.statics = W.statics || []).push({ obj: v, x, z, parked: true }); return v;
};
/* smooth lane path through [x, z] anchors joined by smooth S-curves */
K.lanePath = (anchors, step = 1) => {
  const pts = [];
  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i], b = anchors[i + 1], n = Math.max(1, Math.round(Math.abs(b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) { const t = k / n; pts.push([a[0] + (b[0] - a[0]) * DT.smoothstep(0, 1, t), a[1] + (b[1] - a[1]) * t]); }
  }
  pts.push(anchors[anchors.length - 1]); return DT.path(pts);
};


/* turning paths. Main road runs north-south; you head north at x = -LN.
 * left turn (round the same centre as the 4 m corner kerb, so the gap to the kerb stays even) into a road on the left at z = zj (westbound lane at z = zj + LN) */
K.leftTurn = (zj, R = 4 + LN, z0 = 400, x = -LN) => { const cx = x - R, cz = zj + LN + R; return DT.path([[x, z0], ...DT.arc(cx, cz, R, 0, -90, 0.4), [-600, zj + LN]]); };
/* right turn into a road on the right at z = zj (eastbound lane at z = zj - LN) */
K.rightTurn = (zj, R = 9, z0 = 400, x = -LN) => { const cx = x + R, cz = zj - LN + R; return DT.path([[x, z0], ...DT.arc(cx, cz, R, 180, 270, 0.4), [600, zj - LN]]); };
/* mirror / blind-spot overlays on a car. windows: [[t0, t1, 'mirrors'|'blindR'|'blindL'|'all']] */
K.mirrors = (W, actor, windows) => {
  const o = actor.obj, mk = (col, r, a0, a1, x, z, op) => { const m = K.wedge(col, r, a0, a1, op); m.position.x = x; m.position.z = z; o.add(m); return m; };
  const blue = 0x29b6f6, red = 0xff1744;
  const M = { interior: mk(blue, 45, -9, 9, 0, 0.6, 0.22), left: mk(blue, 30, -24, -6, -1.0, -0.9, 0.22), right: mk(blue, 30, 6, 24, 1.0, -0.9, 0.22),
    blindR: mk(red, 9, 26, 75, 1.0, -0.9, 0.32), blindL: mk(red, 9, -75, -26, -1.0, -0.9, 0.32) };
  for (const k in M) M[k].visible = false;
  W.updaters.push((t) => {
    let mode = null; for (const [a, b, m] of windows) if (t >= a && t < b) mode = m;
    M.interior.visible = M.left.visible = M.right.visible = mode === 'mirrors' || mode === 'all';
    M.blindR.visible = mode === 'blindR' || mode === 'all'; M.blindL.visible = mode === 'blindL' || mode === 'all';
  });
  return M;
};
/* walking person helper: pts + motion builder */
K.walker = (W, pts, look, plan) => { const path = DT.path(pts), m = plan(path); const a = W.actor(DT.person(look || {}), path, m, { walker: true }); a.m = m; return a; };


/* crossroads at (0, zc): north-south and east-west roads, each 2 lanes. Draws stop lines if o.stopLines.
 * Approach names by traffic direction: nb (heading north), sb, eb (heading east), wb. Stop line distance from centre: d = hw + o.back */
K.crossroads = (W, zc = 0, o = {}) => {
  const hw = o.hw || HW, L = o.len || 400, back = o.back === undefined ? 1.6 : o.back;
  W.road([0, zc + L], [0, zc + hw], 2 * hw); W.road([0, zc + hw], [0, zc - hw], 2 * hw, { pave: 0 }); W.road([0, zc - hw], [0, zc - L], 2 * hw);
  W.road([-hw, zc], [-L, zc], 2 * hw); W.road([hw, zc], [L, zc], 2 * hw);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) W.fillet(sx * hw, zc + sz * hw, sx, sz, 4);
  const d = hw + back;
  W.dash([[0, zc + d + 2], [0, zc + L]], 0.12, 3, 6); W.dash([[0, zc - d - 2], [0, zc - L]], 0.12, 3, 6);
  W.dash([[-d - 2, zc], [-L, zc]], 0.12, 3, 6); W.dash([[d + 2, zc], [L, zc]], 0.12, 3, 6);
  if (o.stopLines !== false) {
    W.line([-hw, zc + d], [0, zc + d], 0.3); W.line([0, zc - d], [hw, zc - d], 0.3);
    W.line([-d, zc - hw], [-d, zc], 0.3); W.line([d, zc], [d, zc + hw], 0.3);
    // solid centre line on the approach
    W.line([0, zc + d], [0, zc + d + 18], 0.12); W.line([0, zc - d], [0, zc - d - 18], 0.12); W.line([-d, zc], [-d - 18, zc], 0.12); W.line([d, zc], [d + 18, zc], 0.12);
  }
  return { d, hw };
};
/* one traffic light per approach (near-side pole + far-side pole), each with its own schedule */
K.signalSet = (W, zc, d, hw = HW) => {
  const o = 0.7;
  return {
    nb: [W.trafficLight(-hw - o, zc + d, [0]), W.trafficLight(hw + o, zc - hw - 1.2, [0], { h: 2.6 })],
    sb: [W.trafficLight(hw + o, zc - d, [180]), W.trafficLight(-hw - o, zc + hw + 1.2, [180])],
    eb: [W.trafficLight(-d, zc - hw - o, [90]), W.trafficLight(hw + 1.2, zc + hw + o, [90])],
    wb: [W.trafficLight(d, zc + hw + o, [270]), W.trafficLight(-hw - 1.2, zc - hw - o, [270])],
  };
};
/* green filter arrow lamp mounted below a signal head */
K.arrowLamp = (W, x, z, face, dir, h = 2.6) => {
  const t = DT.canvasTex('farr' + dir, 128, 128, (c) => { c.fillStyle = '#111'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#fff'; c.save(); c.translate(64, 64); if (dir === 'left') c.scale(-1, 1); c.fillRect(-40, -10, 50, 20); c.beginPath(); c.moveTo(42, 0); c.lineTo(8, -30); c.lineTo(8, 30); c.closePath(); c.fill(); c.restore(); });
  const g = new T.Group(); const box = new T.Mesh(new T.BoxGeometry(0.36, 0.36, 0.26), DT.lit(0x2a2c2f)); box.position.set(0, h - 0.25, 0.18); g.add(box);
  const m = new T.MeshStandardMaterial({ color: 0x111111, map: t, emissive: 0x18e070, emissiveMap: t, emissiveIntensity: 0 }); const lens = new T.Mesh(new T.CircleGeometry(0.13, 20), m); lens.position.set(0, h - 0.25, 0.315); g.add(lens);
  const gl = DT.glow(0x18e070, 0.9); gl.position.set(0, h - 0.25, 0.36); gl.visible = false; g.add(gl);
  g.position.set(x, 0, z); g.rotation.y = -face * Math.PI / 180; W.add(g);
  return { set(on) { m.emissiveIntensity = on ? 2.2 : 0; gl.visible = on; } };
};
/* schedule for one approach's heads: [[t, state]] */
K.schedule = (W, heads, sched) => W.updaters.push((t, rt) => { let cur = sched[0]; for (const q of sched) if (q[0] <= t) cur = q; for (const h of heads) h.set(cur[1], rt); });

/* builds a learner that follows `slow` and overtakes it. Returns timings. */
K.overtake = function (W, o) {
  const vS = o.vSlow, zS0 = o.zSlow0, xS = o.xSlow;
  const slowPath = K.north(xS, 600), sS0 = 600 - zS0;
  const slow = W.actor(o.make(), slowPath, DT.motion(vS, 0, sS0).cruise(2000), { name: 'slow' });
  const lenS = slow.obj.userData.length || 3;
  const zL0 = zS0 + lenS / 2 + 2.15 + o.gap0; // learner centre
  // learner speed: follow, then accelerate from tOut
  const mT = DT.motion(vS, 0, 0).cruiseUntil(o.tOut).accelTo(o.vPass, o.acc || 2.0).cruise(2000);
  const zAt = (t) => zL0 - mT.at(t).s, zSlowAt = (t) => zS0 - vS * t;
  const zOut = zAt(o.tOut);
  let tBack = o.tOut; while (zSlowAt(tBack) - zAt(tBack) < lenS / 2 + 2.15 + o.clear) tBack += 0.05;
  const zBack = zAt(tBack);
  const path = K.lanePath([[-LN, zL0 + 300], [o.xFollow, zL0 + 10], [o.xFollow, zOut], [o.xPass, zOut - o.outLen], [o.xPass, zBack], [-LN, zBack - o.inLen], [-LN, zBack - o.inLen - 1500]]);
  const s0 = path.nearestS(o.xFollow, zL0);
  const m = DT.motion(vS, 0, s0).cruiseUntil(o.tOut).accelTo(o.vPass, o.acc || 2.0).cruise(2000);
  const tIn = m.timeAt(path.nearestS(-LN, zBack - o.inLen));
  return { slow, path, m, tBack, tIn, zOut, zBack, zL0 };
};

/* ---------- live label (text changes over time) ---------- */
K.dynLabel = (W, scale = 8) => {
  const cv = document.createElement('canvas'); cv.width = 640; cv.height = 128; const tex = new T.CanvasTexture(cv);
  if ('colorSpace' in tex) tex.colorSpace = 'srgb'; else tex.encoding = T.sRGBEncoding;
  const s = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false })); s.scale.set(scale, scale / 5, 1); s.renderOrder = 25; W.add(s); W.labels.push(s);
  let last = '';
  s.set = (txt, bg) => { if (txt + bg === last) return; last = txt + bg; const c = cv.getContext('2d'); c.clearRect(0, 0, 640, 128); let fs = 46; c.font = 'bold 46px Arial'; while (fs > 24 && c.measureText(txt).width > 590) { fs -= 2; c.font = 'bold ' + fs + 'px Arial'; } const w = Math.min(630, c.measureText(txt).width + 44);
    c.fillStyle = bg || 'rgba(15,22,35,.85)'; c.beginPath(); if (c.roundRect) c.roundRect((640 - w) / 2, 18, w, 92, 20); else c.rect((640 - w) / 2, 18, w, 92); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 320, 66); tex.needsUpdate = true; };
  return s;
};
/* a translucent coloured box (zones, blind spots, gaps) */
K.zone = (W, x, z, w, l, color, opacity = 0.25, h = 0.06, hdeg = 0) => {
  const m = new T.Mesh(new T.BoxGeometry(w, h, l), new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  m.position.set(x, h / 2 + 0.07, z); m.rotation.y = -hdeg * Math.PI / 180; m.renderOrder = 6; W.add(m); return m;
};
/* a flat wedge in an object's local frame: angle 0 = straight behind, positive = towards its right */
K.wedge = (color, r, a0, a1, opacity = 0.28) => {
  const sh = new T.Shape(); sh.moveTo(0, 0); const n = 24;
  for (let k = 0; k <= n; k++) { const a = (a0 + (a1 - a0) * k / n) * Math.PI / 180; sh.lineTo(Math.sin(a) * r, Math.cos(a) * r); }
  const g = new T.ShapeGeometry(sh); g.rotateX(Math.PI / 2); // shape y → -z (forward)
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide })); m.position.y = 0.09; m.renderOrder = 6; return m;
};

/* ---------- extra sign faces ---------- */
const tex = DT.canvasTex;
const ring = (c, col = '#d32f2f') => { c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); c.strokeStyle = col; c.lineWidth = 30; c.beginPath(); c.arc(128, 128, 104, 0, 7); c.stroke(); };
const tri = (c) => { c.fillStyle = '#d32f2f'; c.beginPath(); c.moveTo(128, 10); c.lineTo(248, 228); c.lineTo(8, 228); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(128, 50); c.lineTo(214, 206); c.lineTo(42, 206); c.closePath(); c.fill(); c.fillStyle = '#111'; c.strokeStyle = '#111'; };
const S = DT.SIGN;
S.nsl = () => tex('nsl', 256, 256, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 6; c.stroke(); c.save(); c.beginPath(); c.arc(128, 128, 118, 0, 7); c.clip(); c.translate(128, 128); c.rotate(-Math.PI / 4); c.fillStyle = '#111'; c.fillRect(-160, -20, 320, 40); c.restore(); });
S.noEntry = () => tex('noentry', 256, 256, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); c.fillStyle = '#c62828'; c.beginPath(); c.arc(128, 128, 116, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(38, 106, 180, 44); });
S.noOvertake = () => tex('noovt', 256, 256, (c) => { ring(c); const car = (x, col) => { c.fillStyle = col; c.fillRect(x - 18, 92, 36, 70); c.fillRect(x - 22, 140, 44, 26); }; car(96, '#111'); car(160, '#c62828'); });
S.children = () => tex('kids', 256, 256, (c) => { tri(c); c.lineWidth = 10; c.lineCap = 'round'; const fig = (x, y, s) => { c.beginPath(); c.arc(x, y, 9 * s, 0, 7); c.fill(); c.beginPath(); c.moveTo(x, y + 10 * s); c.lineTo(x - 3 * s, y + 42 * s); c.lineTo(x - 16 * s, y + 66 * s); c.moveTo(x - 3 * s, y + 42 * s); c.lineTo(x + 12 * s, y + 66 * s); c.moveTo(x, y + 20 * s); c.lineTo(x + 18 * s, y + 36 * s); c.stroke(); }; fig(104, 112, 1); fig(150, 122, 0.85); });
S.bendR = () => tex('bendr', 256, 256, (c) => { tri(c); c.lineWidth = 16; c.beginPath(); c.moveTo(110, 196); c.lineTo(110, 140); c.quadraticCurveTo(110, 100, 150, 96); c.stroke(); c.beginPath(); c.moveTo(168, 96); c.lineTo(142, 76); c.lineTo(142, 116); c.closePath(); c.fill(); });
S.levelX = () => tex('lvlx', 256, 256, (c) => { tri(c); c.fillRect(70, 150, 116, 10); for (let k = 0; k < 6; k++) c.fillRect(70 + k * 22, 128, 8, 60); c.fillRect(70, 176, 116, 10); c.beginPath(); c.moveTo(128, 70); c.lineTo(84, 120); c.lineTo(172, 120); c.closePath(); c.fill(); });
S.gate = () => tex('gate', 256, 256, (c) => { tri(c); c.fillRect(66, 120, 124, 12); for (let k = 0; k < 7; k++) c.fillRect(66 + k * 20, 120, 6, 70); c.fillRect(66, 178, 124, 12); });
S.horse = () => tex('horse', 256, 256, (c) => { tri(c); c.beginPath(); c.ellipse(124, 150, 42, 20, 0, 0, 7); c.fill(); c.fillRect(90, 160, 9, 44); c.fillRect(150, 160, 9, 44); c.beginPath(); c.moveTo(156, 142); c.lineTo(182, 102); c.lineTo(194, 112); c.lineTo(170, 150); c.fill(); c.beginPath(); c.arc(116, 112, 10, 0, 7); c.fill(); c.fillRect(110, 120, 12, 26); });
S.cycleRoute = () => tex('cyc', 256, 256, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); c.fillStyle = '#1565c0'; c.beginPath(); c.arc(128, 128, 114, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 10; c.beginPath(); c.arc(86, 150, 30, 0, 7); c.stroke(); c.beginPath(); c.arc(170, 150, 30, 0, 7); c.stroke(); c.beginPath(); c.moveTo(86, 150); c.lineTo(120, 100); c.lineTo(170, 150); c.moveTo(120, 100); c.lineTo(150, 100); c.lineTo(130, 150); c.stroke(); });
S.oneWay = () => tex('oneway', 256, 256, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#1565c0'; c.fillRect(8, 8, 240, 240); c.fillStyle = '#fff'; c.fillRect(110, 90, 36, 140); c.beginPath(); c.moveTo(128, 24); c.lineTo(196, 100); c.lineTo(60, 100); c.closePath(); c.fill(); });
S.aheadOnly = () => tex('aheadonly', 256, 256, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); c.fillStyle = '#1565c0'; c.beginPath(); c.arc(128, 128, 114, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(112, 90, 32, 120); c.beginPath(); c.moveTo(128, 40); c.lineTo(184, 100); c.lineTo(72, 100); c.closePath(); c.fill(); });
S.noRight = () => tex('noright', 256, 256, (c) => { ring(c); c.fillStyle = '#111'; c.fillRect(100, 110, 24, 90); c.fillRect(100, 100, 60, 24); c.beginPath(); c.moveTo(186, 112); c.lineTo(150, 80); c.lineTo(150, 144); c.closePath(); c.fill(); c.strokeStyle = '#d32f2f'; c.lineWidth = 22; c.beginPath(); c.moveTo(58, 58); c.lineTo(198, 198); c.stroke(); });
S.wigwag = () => tex('wigwag', 256, 256, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(28, 40); c.lineTo(228, 40); c.lineTo(228, 160); c.lineTo(28, 160); c.fill(); c.strokeStyle = '#d32f2f'; c.lineWidth = 10; c.strokeRect(34, 46, 188, 108); c.fillStyle = '#111'; c.font = 'bold 34px Arial'; c.textAlign = 'center'; c.fillText('STOP', 128, 92); c.font = 'bold 22px Arial'; c.fillText('when lights show', 128, 128); });
S.text = (key, lines, bg = '#1452a8', fg = '#fff', w = 512, h = 256) => tex('st' + key, w, h, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = bg; c.fillRect(8, 8, w - 16, h - 16); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; const n = lines.length; lines.forEach((l, i) => { c.font = 'bold ' + (l.size || 56) + 'px Arial'; c.fillText(l.t || l, w / 2, h / 2 + (i - (n - 1) / 2) * (h / (n + 0.6))); }); });
S.triangleDecal = () => tex('wtri', 256, 256, (c) => { c.fillStyle = '#d32f2f'; c.beginPath(); c.moveTo(128, 16); c.lineTo(244, 226); c.lineTo(12, 226); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(128, 70); c.lineTo(196, 196); c.lineTo(60, 196); c.closePath(); c.fill(); });

/* timed call-outs: [[t0, t1, text, x, y, z, colour?]] — a label above a glowing marker dot, with a thin leader line */
K.callouts = (W, items, scale = 5) => {
  for (const [t0, t1, txt, x, y, z, col] of items) {
    const g = new T.Group(); W.add(g);
    const dot = new T.Mesh(new T.SphereGeometry(0.07, 14, 10), new T.MeshBasicMaterial({ color: col || 0xffd54f, depthTest: false })); dot.position.set(x, y, z); dot.renderOrder = 22; g.add(dot);
    const ring = DT.glow(col || 0xffd54f, 0.55); ring.position.set(x, y, z); ring.material.depthTest = false; g.add(ring);
    const ln = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.9, 6), new T.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.85 })); ln.position.set(x, y + 0.45, z); ln.renderOrder = 21; g.add(ln);
    const lab = W.label(txt, x, y + 1.15, z, { scale, bg: 'rgba(15,22,35,.9)' });
    W.updaters.push((t) => { const on = t >= t0 && t < t1; g.visible = on; lab.visible = on; const k = DT.smoothstep(t0, t0 + 0.35, t); lab.scale.set(scale * (0.7 + 0.3 * k), scale / 4 * (0.7 + 0.3 * k), 1); });
  }
};
/* warning triangle (3D, stands on the road) */
K.warningTriangle = (W, x, z, hdeg) => {
  const g = new T.Group(); const m = new T.Mesh(new T.PlaneGeometry(0.6, 0.55), new T.MeshStandardMaterial({ map: S.triangleDecal(), transparent: true, alphaTest: 0.3, side: T.DoubleSide, emissive: 0xff2200, emissiveIntensity: 0.25, emissiveMap: S.triangleDecal() }));
  m.position.y = 0.3; m.rotation.x = -0.15; g.add(m); const base = new T.Mesh(new T.BoxGeometry(0.5, 0.03, 0.25), DT.lit(0x333333)); base.position.y = 0.02; g.add(base);
  g.position.set(x, 0, z); g.rotation.y = -hdeg * Math.PI / 180; return W.add(DT.shadows(g));
};
/* bicycle + rider */
K.cyclist = (opt = {}) => {
  const g = new T.Group(), frame = DT.lit(opt.bike || 0x1e88e5, { metalness: 0.5, roughness: 0.4 }), tyre = DT.lit(0x111111);
  const wg = new T.TorusGeometry(0.33, 0.035, 8, 24); wg.rotateY(Math.PI / 2);
  const w1 = new T.Mesh(wg, tyre), w2 = new T.Mesh(wg, tyre); w1.position.set(0, 0.36, -0.52); w2.position.set(0, 0.36, 0.52); g.add(w1, w2);
  const bar = (a, b) => { const v = new T.Vector3(...b).sub(new T.Vector3(...a)); const m = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, v.length(), 6), frame); m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()); g.add(m); };
  bar([0, 0.36, 0.52], [0, 0.42, 0]); bar([0, 0.42, 0], [0, 0.8, -0.38]); bar([0, 0.36, -0.52], [0, 0.82, -0.42]); bar([0, 0.42, 0], [0, 0.85, 0.12]); bar([0, 0.8, -0.38], [0, 0.85, 0.12]);
  const hb = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.5, 6), DT.lit(0x222222)); hb.rotation.z = Math.PI / 2; hb.position.set(0, 0.98, -0.45); g.add(hb);
  const p = DT.person({ top: opt.top || 0xf9a825, legs: 0x222222, hiVis: opt.hiVis }); p.scale.setScalar(0.92); p.position.set(0, 0.05, 0.12); p.rotation.x = 0.35; p.children.forEach(ch => { }); g.add(p);
  const helmet = new T.Mesh(new T.SphereGeometry(0.14, 14, 8, 0, Math.PI * 2, 0, 1.5), DT.lit(0xffffff, { roughness: 0.4 })); helmet.position.set(0, 1.67, -0.38); g.add(helmet);
  g.userData.walk = (d) => { w1.rotation.x = w2.rotation.x = -d / 0.33; const a = Math.sin(d * 2.5) * 0.5; if (p.userData.walk) p.userData.walk(0, 0); p.children[0].rotation.x = -0.9 + a; p.children[1].rotation.x = -0.9 - a; p.children[3].rotation.x = -1.1; p.children[4].rotation.x = -1.1; };
  g.userData.length = 1.75; g.userData.width = 0.6; return g;
};
/* horse + rider */
K.horse = (opt = {}) => {
  const g = new T.Group(), coat = DT.lit(opt.coat || 0x6b4226, { roughness: 0.8 }), dark = DT.lit(0x2a1a10);
  const body = new T.Mesh(new T.CapsuleGeometry(0.38, 1.1, 6, 12), coat); body.rotation.x = Math.PI / 2; body.position.y = 1.35; g.add(body);
  const neck = new T.Mesh(new T.CapsuleGeometry(0.2, 0.6, 4, 10), coat); neck.position.set(0, 1.85, -0.85); neck.rotation.x = -0.6; g.add(neck);
  const head = new T.Mesh(new T.CapsuleGeometry(0.14, 0.42, 4, 10), coat); head.position.set(0, 2.05, -1.15); head.rotation.x = 1.1; g.add(head);
  const legs = []; for (const [x, z] of [[-0.2, -0.6], [0.2, -0.6], [-0.2, 0.6], [0.2, 0.6]]) { const h = new T.Group(); h.position.set(x, 1.2, z); const l = new T.Mesh(new T.CylinderGeometry(0.07, 0.06, 1.2, 8), coat); l.position.y = -0.6; h.add(l); const hf = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 0.1, 8), dark); hf.position.y = -1.18; h.add(hf); g.add(h); legs.push(h); }
  const tail = new T.Mesh(new T.CylinderGeometry(0.05, 0.12, 0.8, 8), dark); tail.position.set(0, 1.2, 0.95); tail.rotation.x = 0.35; g.add(tail);
  const rider = DT.person({ top: 0xd7ff1f, legs: 0x333333, hiVis: true }); rider.position.set(0, 1.0, -0.05); g.add(rider);
  rider.children[0].rotation.set(-1.2, 0, 0.35); rider.children[1].rotation.set(-1.2, 0, -0.35);
  const hat = new T.Mesh(new T.SphereGeometry(0.14, 14, 8, 0, Math.PI * 2, 0, 1.5), DT.lit(0x111111)); hat.position.set(0, 2.76, -0.05); g.add(hat);
  g.userData.walk = (d, v) => { const a = v > 0.05 ? Math.sin(d * 2.2) * 0.35 : 0; legs[0].rotation.x = a; legs[3].rotation.x = a; legs[1].rotation.x = -a; legs[2].rotation.x = -a; };
  g.userData.length = 2.4; return g;
};
/* tractor */
K.tractor = () => {
  const g = new T.Group(), green = new T.MeshPhysicalMaterial({ color: 0x2e7d32, roughness: 0.45, clearcoat: 0.5 }), tyre = DT.lit(0x161616, { roughness: 0.95 }), yel = DT.lit(0xf9a825);
  const b = new T.Mesh(new T.BoxGeometry(1.1, 0.9, 2.2), green); b.position.set(0, 1.1, -0.6); g.add(b);
  const cab = new T.Mesh(new T.BoxGeometry(1.5, 1.4, 1.4), new T.MeshStandardMaterial({ color: 0x9ec7d8, transparent: true, opacity: 0.45, roughness: 0.05 })); cab.position.set(0, 2.2, 0.55); g.add(cab);
  const roof = new T.Mesh(new T.BoxGeometry(1.6, 0.1, 1.5), green); roof.position.set(0, 2.95, 0.55); g.add(roof);
  const bw = new T.CylinderGeometry(0.8, 0.8, 0.5, 24); bw.rotateZ(Math.PI / 2); const sw = new T.CylinderGeometry(0.45, 0.45, 0.35, 20); sw.rotateZ(Math.PI / 2);
  const wheels = []; for (const sx of [-1, 1]) { const w = new T.Mesh(bw, tyre); w.position.set(sx * 0.95, 0.8, 0.6); g.add(w); const f = new T.Mesh(sw, tyre); f.position.set(sx * 0.8, 0.45, -1.3); g.add(f); const hub = new T.Mesh(new T.CylinderGeometry(0.4, 0.4, 0.52, 16), yel); hub.rotation.z = Math.PI / 2; hub.position.copy(w.position); g.add(hub); wheels.push(w, f); }
  const beacon = new T.Mesh(new T.SphereGeometry(0.1, 10, 8), new T.MeshStandardMaterial({ color: 0xffa000, emissive: 0xff9000, emissiveIntensity: 2 })); beacon.position.set(0.6, 3.05, 0.3); g.add(beacon);
  const gl = DT.glow(0xffa000, 1.2); gl.position.copy(beacon.position); g.add(gl);
  g.userData.walk = (d) => { wheels.forEach((w, i) => w.rotation.x = -d / (i % 2 ? 0.45 : 0.8)); gl.visible = Math.floor(d * 2) % 2 === 0; };
  g.userData.length = 3.6; g.userData.width = 2.4; return g;
};
/* train (a few carriages), heading along its own -z */
K.train = (cars = 3) => {
  const g = new T.Group(), paint = new T.MeshPhysicalMaterial({ color: 0x1e3a8a, roughness: 0.4, clearcoat: 0.6 }), yel = DT.lit(0xffd400), glass = DT.lit(0x1a2430, { roughness: 0.05, metalness: 0.3 });
  for (let k = 0; k < cars; k++) {
    const z = k * 20.5; const b = new T.Mesh(new T.BoxGeometry(2.8, 3.1, 20), paint); b.position.set(0, 2.1, z); g.add(b);
    for (const sx of [-1, 1]) { const w = new T.Mesh(new T.BoxGeometry(0.04, 0.9, 17), glass); w.position.set(sx * 1.41, 2.6, z); g.add(w); }
    const roof = new T.Mesh(new T.CylinderGeometry(1.5, 1.5, 20, 16, 1, false, -Math.PI / 2, Math.PI), DT.lit(0x8a8f96)); roof.rotation.x = Math.PI / 2; roof.rotation.z = Math.PI / 2; roof.scale.set(1, 1, 0.25); roof.position.set(0, 3.6, z); g.add(roof);
  }
  const nose = new T.Mesh(new T.BoxGeometry(2.8, 1.6, 0.4), yel); nose.position.set(0, 1.6, -10.1); g.add(nose);
  const ws = new T.Mesh(new T.BoxGeometry(2.4, 0.9, 0.1), glass); ws.position.set(0, 2.9, -10.05); g.add(ws);
  for (const sx of [-1, 1]) { const l = DT.glow(0xffffff, 1.2); l.position.set(sx * 0.9, 1.2, -10.4); g.add(l); }
  g.userData.length = cars * 20.5; return g;
};
})();
