/* Hazard perception practice clips. Each build() returns a normal scene plus `hazards`: [{ t0, t1, what }] —
 * the scoring window runs from when the hazard starts to develop (t0) to when it is too late for a calm response (t1).
 * A highlight ring (shown only when reviewing) marks each hazard during its window. */
(function () {
const T = THREE, K = DT.kit, LN = K.LN, HW = K.HW, C = DT.COL, V30 = DT.mph(30);
/* review highlight: ring + label following fn(t) → {x, z}, visible only while window.HP_REVEAL is on */
function mark(W, txt, t0, t1, fn) {
  const ring = new T.Mesh(new T.RingGeometry(1.2, 1.5, 40), new T.MeshBasicMaterial({ color: 0xff3d00, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, side: T.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.renderOrder = 24; W.add(ring);
  const lab = W.label(txt, 0, 3.2, 0, { bg: 'rgba(214,40,0,.95)', scale: 9 });
  W.updaters.push((t, rt) => { const on = !!window.HP_REVEAL && t >= t0 - 0.2 && t < t1 + 1.5; ring.visible = lab.visible = on; if (!on) return; const p = fn(t), k = 1 + 0.2 * Math.sin(rt * 6); ring.scale.set(k, k, k); ring.position.set(p.x, 0.15, p.z); lab.position.set(p.x, 3.2, p.z); });
}
const arcPts = (cx, cz, r, a0, a1) => DT.arc(cx, cz, r, a0, a1, 0.4);
const ss = (u) => u * u * (3 - 2 * u);
/* smooth sideways move from (x0, z0) to (x1, z1): x eases, z is linear */
const sPts = (x0, z0, x1, z1, n = 24) => Array.from({ length: n + 1 }, (_, k) => [x0 + (x1 - x0) * ss(k / n), z0 + (z1 - z0) * k / n]);
const ME = { v: { learner: false, color: 0x5d6d7e } };
/* a northbound dual carriageway; returns the two northbound lane centres [left, right] */
function dual(W) {
  const z0 = 400, z1 = -1500, xa = -5.15;
  W.road([xa, z0], [xa, z1], 7.3, { pave: 0 }); W.road([5.15, z0], [5.15, z1], 7.3, { pave: 0 });
  W.dash([[xa, z0], [xa, z1]], 0.12, 2, 7); W.dash([[5.15, z0], [5.15, z1]], 0.12, 2, 7);
  for (const x of [xa - 3.4, xa + 3.4, 5.15 - 3.4, 5.15 + 3.4]) W.line([x, z0], [x, z1], 0.12);
  W.ribbon([[0, z0], [0, z1]], 3.0, C.island, 1); W.barrier([[0, z0], [0, z1]]);
  W.ribbon([[-11, z0], [-11, z1]], 4, C.verge, 1); W.trees(160, -90, 90, z1, z0, (x) => Math.abs(x) > 16, 64);
  return [xa - 1.825, xa + 1.825];
}

/* 1. a ball, then a child, between parked cars */
function child(W) {
  const hw = 4.2, zH = -30, xL = -0.8;
  K.street(W, { hw, z0: 320, z1: -420 }); K.town(W, { hw, z0: 300, z1: -400, seed: 61 });
  const xp = -hw + 1.0;
  [90, 76, 50, 36, 22, zH + 5.6, zH - 5.6, -50, -64, -90].forEach((z, i) => K.parked(W, xp, z, 0, { color: [0x37474f, 0xeeeeee, 0x8d6e63, 0x1565c0, 0x455a64, 0x7b8a8b][i % 6] }));
  [110, 60, 10, -40, -80].forEach((z, i) => K.parked(W, hw - 1.0, z, 180, { color: [0x9e9e9e, 0x263238, 0x6d4c41][i % 3] }));
  const path = K.north(xL, 400), s = (z) => 400 - z, zSee = zH + 40;
  const m = DT.motion(DT.mph(28), 0, s(200)).cruiseTo(s(zSee)); const tSee = m.t;
  m.cruise(DT.mph(28) * 0.7).speedTo(DT.mph(8), 16).stopAt(s(zH + 9)); const tStop = m.t;
  const ball = DT.ball(), bp = DT.path([[-hw - 1.2, zH], [hw + 2, zH]]);
  W.actor(ball, bp, DT.motion(0, 0, 0).waitUntil(tSee - 0.3).accelTo(3.2, 6).cruise(6.5).speedTo(0, 2.2));
  const cp = DT.path([[-hw - 1.6, zH + 0.3], [-1.9, zH + 0.3], [-hw - 1.6, zH + 0.3]]), tRun = tSee + 1.1;
  const cm = DT.motion(0, 0, 0).waitUntil(tRun).accelTo(2.6, 5).stopAt(hw + 1.6 - 1.9 - 0.05).waitUntil(tStop + 1.8).accelTo(1.4, 2).cruise(30);
  const kid = W.actor(DT.person({ top: 0xfdd835, legs: 0x1e88e5, scale: 0.68 }), cp, cm, { walker: true });
  const tBack = cm.timeAt(cp.length - 0.2);
  m.waitUntil(tBack + 1.2).accelTo(DT.mph(18), 1.5).cruise(400);
  const me = K.me(W, path, m, { v: { learner: false, color: 0x5d6d7e } });
  const t0 = tSee - 0.3, t1 = tRun + 1.6;
  mark(W, 'Ball → child', t0, t1, (t) => t < tRun ? { x: ball.position.x, z: zH } : { x: kid.x, z: kid.z });
  return { duration: Math.ceil(tBack + 4), focus: me, camera: 'driver', hazards: [{ t0, t1, what: 'A ball rolls out from between the parked cars — a child may follow it, and does.' }] };
}

/* 2. a car edges out of a side road on the left and pulls out in front */
function emerge(W) {
  const zj = -60;
  K.street(W, { z0: 320, z1: -520 }); K.sideRoad(W, 'left', zj, 140);
  K.town(W, { z0: 300, z1: -500, seed: 62, skip: (sx, z) => sx < 0 && Math.abs(z - zj) < 22 });
  for (let x = -40; x > -150; x -= 14) { W.house(x, zj - 16, 0, { w: 9, d: 8 }); W.house(x - 6, zj + 16, 180, { w: 9, d: 8 }); }
  K.parked(W, -HW - 6.5, zj + LN + 0.1, 270, { color: 0x6d4c41 }); // parked in the side road, partly hiding the junction
  const R = 4 + LN, x0 = -LN - R, zl = zj - LN;
  const ep = DT.path([[-90, zl], [x0 - 0.01, zl], ...arcPts(x0, zl - R, R, 90, 0), [-LN, -900]]), sWait = 90 + x0 - 0.6;
  const path = K.north(-LN, 400), s = (z) => 400 - z, v = V30;
  const zMeAtGo = zj + 46, tGo = (130 - zMeAtGo) / v, tCreep = tGo - 1.6;
  const em = DT.motion(0, 0, sWait).waitUntil(tCreep).accelTo(1.0, 1.2).cruise(0.5).accelTo(DT.mph(22), 2.0).cruise(1500);
  const car = K.car(W, ep, em, { color: 0xe0e0e0, signals: [[0, 'left'], [em.timeAt(sWait + 22), null]] });
  const m = DT.motion(v, 0, s(130)).cruiseUntil(tCreep + 0.9).speedTo(DT.mph(14), 26).accelTo(DT.mph(20), 0.8).cruise(1500);
  const me = K.me(W, path, m, { v: { learner: false, color: 0x5d6d7e } });
  K.car(W, K.south(LN, -520), DT.motion(v, 0, 520 + zj - v * (tGo + 4)).cruise(2000), { color: 0x9e9e9e });
  const t0 = tCreep, t1 = tGo + 2.2;
  mark(W, 'Car pulling out', t0, t1, () => ({ x: car.x, z: car.z }));
  return { duration: Math.ceil(t1 + 7), focus: me, camera: 'driver', hazards: [{ t0, t1, what: 'The car waiting at the side road on the left starts to edge forward, then pulls out in front of you.' }] };
}

/* 3. a cyclist moves out to pass a parked van, with traffic coming the other way */
function cyclist(W) {
  const zV = -40, hw = 4.2, xm = -1.9, xmo = -0.95;
  K.street(W, { hw, z0: 320, z1: -520 }); K.town(W, { hw, z0: 300, z1: -500, seed: 63 });
  K.parked(W, -hw + 1.05, zV, 0, { type: 'van', color: 0xeeeeee });
  K.parked(W, -hw + 1.0, zV - 70, 0, { color: 0x37474f });
  const xc = -hw + 1.0, xo = -1.6, vc = 5.0;
  const cpath = K.lanePath([[xc, 400], [xc, zV + 15], [xo, zV + 5], [xo, zV - 6], [xc, zV - 16], [xc, -900]]), cs = (z) => cpath.nearestS(xc, z);
  const tOut = 7.5, cm = DT.motion(vc, 0, cs(zV + 15) - vc * tOut).cruise(3000);
  const cyc = W.actor(K.cyclist({ top: 0xf9a825 }), cpath, cm);
  // you: follow the cyclist round the van at its pace, then back in
  const path = K.lanePath([[xm, 400], [xm, zV + 17], [xmo, zV + 6], [xmo, zV - 7], [xm, zV - 18], [xm, -900]]), s = (z) => path.nearestS(xm, z), v = V30;
  const zMe0 = zV + 15 + 34 + v * tOut; // 34 m behind the cyclist when it starts to move out
  const m = DT.motion(v, 0, s(zMe0)).cruiseUntil(tOut + 0.6).speedTo(vc, 26).cruise(3000);
  const me = K.me(W, path, m, { v: { learner: false, color: 0x5d6d7e } });
  // oncoming traffic, so you can't simply pass
  for (const [k, col] of [[0, 0x455a64], [1, 0xc62828], [2, 0x1565c0]]) K.car(W, K.south(2.1, -520), DT.motion(v, 0, 520 + zV - v * (tOut + 1.5 + k * 2.6)).cruise(2000), { color: col });
  const t0 = tOut - 0.6, t1 = tOut + 2.6;
  mark(W, 'Cyclist moving out', t0, t1, () => ({ x: cyc.x, z: cyc.z }));
  return { duration: Math.ceil(t1 + 7), focus: me, camera: 'driver', hazards: [{ t0, t1, what: 'The cyclist has to move out to pass the parked van — into your path, with traffic coming the other way.' }] };
}

/* 4. brake lights ahead: traffic slows suddenly on a dual carriageway */
function queue(W) {
  const lanes = dual(W);
  const v = DT.mph(50), tB = 7.0, vq = DT.mph(10), dec = 3.0, dB = (v * v - vq * vq) / (2 * dec);
  const N = 4, gap = 36, zMe0 = 150;
  // cars ahead in the left lane (k = 0 is farthest), and a few in the right lane
  for (let k = 0; k < N; k++) {
    const zc = zMe0 - 46 - (N - 1 - k) * gap, tb = tB + k * 0.75;
    K.car(W, K.north(lanes[0], 400), DT.motion(v, 0, 400 - zc).cruiseUntil(tb).speedTo(vq, dB).cruise(3000), { color: [0x37474f, 0xeeeeee, 0x8d6e63, 0x1565c0][k] });
  }
  for (let k = 0; k < 3; k++) { const zc = zMe0 - 70 - k * 48, tb = tB + 0.4 + (2 - k) * 0.7; K.car(W, K.north(lanes[1], 400), DT.motion(v * 1.04, 0, 400 - zc).cruiseUntil(tb).speedTo(vq, dB * 1.06).cruise(3000), { color: [0x455a64, 0x9e9e9e, 0x263238][k] }); }
  for (let k = 0; k < 6; k++) K.car(W, K.south(5.15 + (k % 2 ? 1.825 : -1.825), -900, 400), DT.motion(v, 0, 900 - 260 + k * 70).cruise(3000), { color: [0x795548, 0x607d8b, 0x2e7d32][k % 3] });
  W.sign(DT.SIGN.text('rw', [{ t: 'Queue', size: 70 }, { t: 'likely', size: 70 }], '#fff', '#111', 384, 256), -11, zMe0 - 380, 0, { w: 1.4, ph: 0.95, h: 1.6 });
  const tMe = tB + N * 0.75 + 0.3;
  const m = DT.motion(v, 0, 400 - zMe0).cruiseUntil(tMe).speedTo(vq, (v * v - vq * vq) / (2 * 3.4)).cruise(3000);
  const me = K.me(W, K.north(lanes[0], 400), m, { v: { learner: false, color: 0x5d6d7e } });
  const t0 = tB, t1 = tB + 4.2;
  mark(W, 'Brake lights ahead', t0, t1, (t) => ({ x: lanes[0], z: me.z - 60 }));
  return { duration: Math.ceil(t1 + 6), focus: me, camera: 'driver', hazards: [{ t0, t1, what: 'Brake lights come on further up the road: the traffic ahead is slowing sharply.' }] };
}

/* 5. two hazards on a country road: a tractor pulls out of a field, then a horse rider ahead */
function country(W) {
  const hw = 3.3, zG = 40, zF = -70, R = 5, R2 = 6;
  K.country(W, { hw, z0: 320, z1: -700, seed: 65, gap: (sx, z) => (sx < 0 && z <= 80 && z >= 40) || (sx > 0 && z <= -40 && z >= -80) });
  W.rect(-hw - 3, zG, 6, 6, 0, 0x8f8a7a, 1); // field gateway
  W.road([hw, zF - R2], [80, zF - R2], 3.4, { pave: 0, color: 0x8f8a7a }); // farm track on the right
  const xg = -LN - R, tp = DT.path([[-40, zG - LN + LN], [xg - 0.01, zG], ...arcPts(xg, zG - R, R, 90, 0), [-LN, zF + 0.01], ...arcPts(-LN + R2, zF, R2, 180, 270), [300, zF - R2]]);
  const sT0 = 40 + xg - 2.2, sJoin = tp.nearestS(-LN, zG - R - 2), sTurn = tp.nearestS(-LN, zF), sOff = tp.nearestS(-LN + R2 + 4, zF - R2);
  const path = K.north(-LN, 400), s = (z) => 400 - z, v40 = DT.mph(40), vT = 6.0;
  const tT = (250 - (zG + 72)) / v40;
  const tm = DT.motion(0, 0, sT0).waitUntil(tT).accelTo(vT, 1.1).cruiseTo(sTurn - 18).speedToAt(2.2, sTurn).cruiseTo(sOff).accelTo(5, 1).cruise(800);
  const tractor = W.actor(K.tractor(), tp, tm, { signals: [[0, null], [tm.timeAt(sTurn - 40), 'right'], [tm.timeAt(sOff), null]] });
  const tClear = tm.timeAt(tp.nearestS(-LN + R2 - 0.5, zF - R2 + 0.6));
  // you: slow down behind the tractor, wait while it turns off, then on towards the horse rider
  const m = DT.motion(v40, 0, s(250)).cruiseUntil(tT + 0.8).speedTo(vT, 48).cruise(1);
  // follow about 20 m behind; stop well back while it turns off, then carry on
  const tWait = tm.timeAt(sTurn - 18); m.cruiseUntil(tWait).stopAt(s(zF + 21)).waitUntil(Math.max(m.t + 0.5, tClear)).accelTo(DT.mph(30), 1.6);
  // the horse rider, walking north on the left ahead
  m.cruise(DT.mph(30) * 4.5); const vh = 3.0, tH0 = m.t, zMeH0 = 400 - m.s;
  const zH0 = zMeH0 - 95 + vh * tH0; // the rider is 95 m ahead of you at tH0
  const hp = DT.path([[-hw + 0.9, zH0 + 400], [-hw + 0.9, -2000]]), hm = DT.motion(vh, 0, 400).cruise(3000);
  const horse = W.actor(K.horse(), hp, hm);
  m.cruiseUntil(tH0 + 5.2).speedTo(DT.mph(10), 40); const tSlow = m.t; m.cruise(3000); // about 14 m behind the horse at 10 mph
  // pass wide: about 2 m (6½ feet) clear, at about 10 mph — the path swings right where you reach the horse
  const zPass = 400 - m.at(tSlow).s;
  const mePath = K.lanePath([[-LN, 400], [-LN, zPass], [0.9, zPass - 14], [0.9, -2000]]);
  const me = K.me(W, mePath, m, { v: { learner: false, color: 0x5d6d7e }, signals: [[0, null], [tSlow + 1, 'right'], [tSlow + 6, null]] });
  const h1 = { t0: tT, t1: tT + 3.6, what: 'A tractor pulls out of a field gateway on the left, into your path.' };
  const h2 = { t0: tH0 + 3.3, t1: tH0 + 7.5, what: 'A horse rider on the road ahead: slow right down and pass wide and slow.' };
  mark(W, 'Tractor pulling out', h1.t0, h1.t1, () => ({ x: tractor.x, z: tractor.z }));
  mark(W, 'Horse rider', h2.t0, h2.t1, () => ({ x: horse.x, z: horse.z }));
  return { duration: Math.ceil(h2.t1 + 6), focus: me, camera: 'driver', hazards: [h1, h2] };
}

/* 6. a pedestrian walks to a zebra crossing and steps out */
function zebra(W) {
  const zZ = -40, v = V30;
  K.street(W, { z0: 320, z1: -520 }); K.town(W, { z0: 300, z1: -500, seed: 66, skip: (sx, z) => Math.abs(z - zZ) < 7 });
  for (let k = 0; k < 6; k++) W.rect(-3.05 + k * 1.2, zZ, 0.6, 3.0, 0, C.white, 3);
  W.dash([[-HW, zZ + 3.3], [0, zZ + 3.3]], 0.2, 0.6, 0.3); W.dash([[0, zZ - 3.3], [HW, zZ - 3.3]], 0.2, 0.6, 0.3);
  for (const sgn of [1, -1]) for (const x of [-HW + 0.3, HW - 0.3]) W.zigzag(zZ + sgn * 3.9, zZ + sgn * 20.5, x);
  W.belisha(-HW - 0.6, zZ); W.belisha(HW + 0.6, zZ);
  const xw = -HW - 1.5, vw = 1.4, sw0 = 6;
  const pp = DT.path([[xw, zZ - 16], [xw, zZ], [HW + 1.5, zZ], [HW + 1.5, zZ + 40]]);
  const ped = W.actor(DT.person({ top: 0x6a1b9a, legs: 0x263238 }), pp, DT.motion(vw, 0, sw0).cruise(200), { walker: true });
  const tStep = (16 + 1.5 - sw0) / vw, tClear = (16 + 1.5 + 2 * HW + 0.8 - sw0) / vw;
  W.actor(DT.person({ top: 0x00897b, legs: 0x37474f }), DT.path([[HW + 1.5, 120], [HW + 1.5, -400]]), DT.motion(1.3, 0, 0).cruise(400), { walker: true });
  const path = K.north(-LN, 400), s = (z) => 400 - z;
  const m = DT.motion(v, 0, s(zZ + 38) - v * tStep).cruiseUntil(tStep - 0.6).stopAt(s(zZ + 6.75)).waitUntil(tClear + 1.5).accelTo(DT.mph(22), 1.5).cruise(600);
  const me = K.me(W, path, m, ME);
  const t0 = tStep - 1.8, t1 = tStep + 1.2;
  mark(W, 'Pedestrian crossing', t0, t1, () => ({ x: ped.x, z: ped.z }));
  return { duration: Math.ceil(tClear + 7), focus: me, camera: 'driver', hazards: [{ t0, t1, what: 'A pedestrian walks quickly towards the zebra crossing and steps onto it.' }] };
}

/* 7. a bus signals and pulls out from a stop */
function bus(W) {
  const zB = -40, v = V30;
  K.street(W, { z0: 320, z1: -520 }); K.town(W, { z0: 300, z1: -500, seed: 67 });
  W.text('BUS STOP', -LN, zB - 7, 0, 2.4, 8);
  W.ribbon([[-HW + 0.2, zB + 14], [-HW + 0.2, zB - 16]], 0.12, C.yellow, 3);
  const shelter = new T.Group(), glassM = new T.MeshStandardMaterial({ color: 0x9ec7d8, transparent: true, opacity: 0.35, roughness: 0.05 });
  const back = new T.Mesh(new T.BoxGeometry(0.06, 2.2, 4), glassM); back.position.set(-1.2, 1.1, 0); shelter.add(back);
  const roof = new T.Mesh(new T.BoxGeometry(1.5, 0.08, 4.2), DT.lit(0x37474f)); roof.position.set(-0.6, 2.25, 0); shelter.add(roof);
  shelter.position.set(-HW - 1.6, 0, zB); W.add(DT.shadows(shelter));
  const xs = -HW + 1.35, tSig = 7.0, tPull = tSig + 1.6;
  const bp = K.lanePath([[xs, zB + 200], [xs, zB], [-LN, zB - 22], [-LN, -900]]), bs = (z) => bp.nearestS(xs, z);
  const bm = DT.motion(0, 0, bs(zB)).waitUntil(tPull).accelTo(DT.mph(24), 1.3).cruise(900);
  const busA = W.actor(DT.vehicle({ type: 'bus', color: 0xc62828 }), bp, bm, { signals: [[0, null], [tSig, 'right'], [bm.timeAt(bs(zB) + 26), null]] });
  const path = K.north(-LN, 400), s = (z) => 400 - z;
  const m = DT.motion(v, 0, s(zB + 75) - v * tSig).cruiseUntil(tSig + 0.7).speedTo(DT.mph(12), 35).cruise(18).accelTo(DT.mph(24), 0.9).cruise(900);
  const me = K.me(W, path, m, ME);
  K.car(W, K.south(LN, -520), DT.motion(v, 0, 520 + zB - v * (tSig + 2.5)).cruise(2000), { color: 0x9e9e9e });
  const t0 = tSig - 0.3, t1 = tSig + 3.0;
  mark(W, 'Bus pulling out', t0, t1, () => ({ x: busA.x, z: busA.z }));
  return { duration: Math.ceil(t1 + 8), focus: me, camera: 'driver', hazards: [{ t0, t1, what: 'The bus at the stop signals right and starts to pull out into your lane.' }] };
}

/* 8. an oncoming car turns right across your path into a side road on the left */
function turnright(W) {
  const zj = -60, v = V30, R = 7;
  K.street(W, { z0: 320, z1: -520 }); K.sideRoad(W, 'left', zj, 140);
  K.town(W, { z0: 300, z1: -500, seed: 68, skip: (sx, z) => sx < 0 && Math.abs(z - zj) < 22 });
  for (let x = -40; x > -150; x -= 14) { W.house(x, zj - 16, 0, { w: 9, d: 8 }); W.house(x - 6, zj + 16, 180, { w: 9, d: 8 }); }
  const cx = LN - R, cz = zj + LN - R;
  const op = DT.path([[LN, -520], [LN, cz - 0.01], ...arcPts(cx, cz, R, 0, 90), [-150, zj + LN]]), sT = 520 + cz;
  const cm = DT.motion(v, 0, sT - 95).cruiseTo(sT - 28).speedToAt(5.5, sT).cruise(12).accelTo(DT.mph(20), 1.5).cruise(500);
  const tTurn = cm.timeAt(sT);
  const car = K.car(W, op, cm, { color: 0xf9a825, signals: [[0, 'right'], [cm.timeAt(sT + 14), null]] });
  K.car(W, K.south(LN, -520), DT.motion(v, 0, sT - 95 - 75).cruise(2000), { color: 0x455a64 });
  const path = K.north(-LN, 400), s = (z) => 400 - z;
  const m = DT.motion(v, 0, s(zj + 45.4) - v * (tTurn - 1)).cruiseUntil(tTurn - 1).speedTo(DT.mph(6), 40).accelTo(DT.mph(25), 1.3).cruise(600);
  const me = K.me(W, path, m, ME);
  const t0 = tTurn - 1.5, t1 = tTurn + 2.0;
  mark(W, 'Car turning across you', t0, t1, () => ({ x: car.x, z: car.z }));
  return { duration: Math.ceil(t1 + 7), focus: me, camera: 'driver', hazards: [{ t0, t1, what: 'The oncoming car signalling right doesn’t wait — it turns across your path into the side road.' }] };
}

/* 9. a parked car’s door opens and the driver gets out */
function door(W) {
  const hw = 4.2, xL = -0.8, xp = -hw + 1.0, zD = -40, v = DT.mph(25), col = 0x1565c0;
  K.street(W, { hw, z0: 320, z1: -520 }); K.town(W, { hw, z0: 300, z1: -500, seed: 69 });
  [70, 50, 25, 5, -18, -62, -84, -110].forEach((z, i) => K.parked(W, xp, z, 0, { color: [0x37474f, 0xeeeeee, 0x8d6e63, 0x455a64, 0x7b8a8b][i % 5] }));
  K.parked(W, xp, zD, 0, { color: col });
  // the driver’s door, hinged at its front edge
  const piv = new T.Group(); piv.position.set(xp + 0.93, 0, zD - 0.85); W.add(piv);
  const d1 = new T.Mesh(new T.BoxGeometry(0.07, 0.62, 1.15), new T.MeshPhysicalMaterial({ color: col, metalness: 0.45, roughness: 0.38, clearcoat: 1 })); d1.position.set(0, 0.62, 0.575); piv.add(d1);
  const d2 = new T.Mesh(new T.BoxGeometry(0.05, 0.42, 1.0), new T.MeshStandardMaterial({ color: 0x15202b, roughness: 0.05 })); d2.position.set(0, 1.14, 0.55); piv.add(d2);
  const tOpen = 8.0, tPerson = tOpen + 0.8, vp = 1.2;
  const pp = DT.path([[xp + 0.5, zD - 0.3], [xp + 1.45, zD - 0.1], [xp + 1.45, zD + 3.2], [-hw - 1.2, zD + 3.2], [-hw - 1.2, zD + 40]]);
  const pm = DT.motion(0, 0, 0).waitUntil(tPerson).accelTo(vp, 3).cruise(100);
  const ped = W.actor(DT.person({ top: 0x424242, legs: 0x1a237e }), pp, pm, { walker: true });
  const tClose = pm.timeAt(3.6), tGo = Math.max(tClose + 0.4, pm.timeAt(5.2));
  W.updaters.push((t) => { ped.obj.visible = t > tOpen + 0.5; const u = DT.clamp((t - tOpen) / 0.6, 0, 1) * (1 - DT.clamp((t - tClose) / 0.6, 0, 1)); piv.rotation.y = 1.13 * ss(u); });
  const path = K.north(xL, 400), s = (z) => 400 - z;
  const m = DT.motion(v, 0, s(zD + 38) - v * tOpen).cruiseUntil(tOpen + 0.4).stopAt(s(zD + 9)).waitUntil(tGo).accelTo(DT.mph(22), 1.4).cruise(600);
  const me = K.me(W, path, m, ME);
  K.car(W, K.south(2.1, -520), DT.motion(v, 0, 520 + zD - v * (tOpen + 1.5)).cruise(2000), { color: 0xc62828 });
  const t0 = tOpen - 0.2, t1 = tOpen + 2.2;
  mark(W, 'Door opening', t0, t1, () => ({ x: xp + 1.4, z: zD - 0.3 }));
  return { duration: Math.ceil(tGo + 6), focus: me, camera: 'driver', hazards: [{ t0, t1, what: 'The driver’s door of a parked car swings open and someone steps out into the road.' }] };
}

/* 10. a car overtakes you and cuts in sharply on a dual carriageway */
function cutin(W) {
  const lanes = dual(W), v = DT.mph(55), vc = v + 4.5, tCut = 7.5, zMe0 = 200;
  const zc0 = zMe0 - 10.5 + 4.5 * tCut, zCut = zc0 - vc * tCut;
  const cp = K.lanePath([[lanes[1], 400], [lanes[1], zCut], [lanes[0], zCut - 44], [lanes[0], -1500]]);
  const car = K.car(W, cp, DT.motion(vc, 0, 400 - zc0).cruise(3000), { color: 0x283593, signals: [[0, null], [tCut - 1.0, 'left'], [tCut + 1.6, null]] });
  K.car(W, K.north(lanes[0], 400), DT.motion(v, 0, 400 - (zMe0 - 150)).cruise(3000), { color: 0x9e9e9e });
  K.car(W, K.north(lanes[1], 400), DT.motion(v + 3, 0, 400 - (zMe0 - 120)).cruise(3000), { color: 0x6d4c41 });
  for (let k = 0; k < 8; k++) K.car(W, K.south(5.15 + (k % 2 ? 1.825 : -1.825), -1500, 400), DT.motion(v, 0, 1500 - 260 + k * 75).cruise(3000), { color: [0x795548, 0x607d8b, 0x2e7d32][k % 3] });
  const m = DT.motion(v, 0, 400 - zMe0).cruiseUntil(tCut + 0.5).speedTo(DT.mph(42), 45).cruise(3000);
  const me = K.me(W, K.north(lanes[0], 400), m, ME);
  const t0 = tCut - 0.8, t1 = tCut + 2.0;
  mark(W, 'Car cutting in', t0, t1, () => ({ x: car.x, z: car.z }));
  return { duration: Math.ceil(t1 + 7), focus: me, camera: 'driver', hazards: [{ t0, t1, what: 'A car overtaking on your right signals late and cuts into the gap in front of you.' }] };
}

/* 11. an oncoming car overtakes a cyclist and comes onto your side of the road */
function overtaker(W) {
  const hw = 3.3, vc = 20, vy = 5, zc0 = -520, zy0 = zc0 + 150, tA = 8.2;
  K.country(W, { hw, z0: 320, z1: -900, seed: 70 });
  W.actor(K.cyclist({ top: 0x43a047 }), K.south(hw - 0.9, -900), DT.motion(vy, 0, zy0 + 900).cruise(3000));
  const zA = zc0 + vc * tA, zB = zc0 + vc * 10.8, xo = -0.1;
  const cp = DT.path([[LN, -900], [LN, zA], ...sPts(LN, zA, xo, zA + 20).slice(1), [xo, zB], ...sPts(xo, zB, LN, zB + 20).slice(1), [LN, 400]]);
  const car = K.car(W, cp, DT.motion(vc, 0, zc0 + 900).cruise(3000), { color: 0xd84315, signals: [[0, null], [tA - 1.2, 'right'], [tA + 1.2, null], [10.6, 'left'], [11.8, null]] });
  const v = DT.mph(40), xm = -2.3;
  const m = DT.motion(v, 0, 0).cruiseUntil(tA + 0.6).speedTo(DT.mph(24), 34).cruise(60).accelTo(DT.mph(40), 1.2).cruise(3000);
  const zm0 = zA + 100 + v * tA, zP = zm0 - m.at(tA + 0.6).s, zQ = zm0 - m.at(tA + 6.5).s;
  const mp = K.lanePath([[-LN, zm0 + 10], [-LN, zP], [xm, zP - 22], [xm, zQ], [-LN, zQ - 25], [-LN, -2000]]);
  const s0 = mp.nearestS(-LN, zm0), m2 = DT.motion(v, 0, s0).cruiseUntil(tA + 0.6).speedTo(DT.mph(24), 34).cruise(60).accelTo(DT.mph(40), 1.2).cruise(3000);
  const me = K.me(W, mp, m2, ME);
  const t0 = tA - 0.3, t1 = tA + 2.8;
  mark(W, 'Oncoming car overtaking', t0, t1, () => ({ x: car.x, z: car.z }));
  return { duration: Math.ceil(t1 + 8), focus: me, camera: 'driver', hazards: [{ t0, t1, what: 'An oncoming car pulls out to overtake a cyclist and comes onto your side of the road.' }] };
}

/* 12. a lorry ahead swings right before turning left */
function lorry(W) {
  const zj = -80, v = DT.mph(25), R = 10, tSig = 7.0;
  K.street(W, { z0: 320, z1: -520 }); K.sideRoad(W, 'left', zj, 140);
  K.town(W, { z0: 300, z1: -500, seed: 71, skip: (sx, z) => sx < 0 && Math.abs(z - zj) < 22 });
  for (let x = -40; x > -150; x -= 14) { W.house(x, zj - 16, 0, { w: 9, d: 8 }); W.house(x - 6, zj + 16, 180, { w: 9, d: 8 }); }
  const xs = -0.5, cx = xs - R, cz = zj + LN + R;
  const lp = DT.path([[-LN, 400], [-LN, zj + 42], ...sPts(-LN, zj + 42, xs, cz).slice(1), ...arcPts(cx, cz, R, 0, -90).slice(1), [-160, zj + LN]]);
  const sS = 400 - (zj + 42), sArcEnd = lp.nearestS(cx, zj + LN);
  const sL0 = sS - 25 - v * (tSig + 0.6);
  const lm = DT.motion(v, 0, sL0).cruiseUntil(tSig + 0.6).speedToAt(3, sS).cruiseTo(sArcEnd + 4).accelTo(7, 0.8).cruise(800);
  const lor = W.actor(DT.vehicle({ type: 'lorry', color: 0xeceff1 }), lp, lm, { signals: [[0, null], [tSig, 'left'], [lm.timeAt(sArcEnd + 6), null]] });
  const tClear = lm.timeAt(sArcEnd + 10);
  const path = K.north(-LN, 400), s = (z) => 400 - z;
  const m = DT.motion(v, 0, sL0 - 40).cruiseUntil(tSig + 1.3).stopAt(s(zj + 30)); m.waitUntil(Math.max(m.t + 0.5, tClear)).accelTo(DT.mph(24), 1.4).cruise(800);
  const me = K.me(W, path, m, ME);
  K.car(W, K.south(LN, -520), DT.motion(V30, 0, 520 + zj - 140 - V30 * 3).cruise(2000), { color: 0x546e7a });
  const t0 = tSig, t1 = tSig + 3.5;
  mark(W, 'Lorry swinging out', t0, t1, () => ({ x: lor.x, z: lor.z }));
  return { duration: Math.ceil(tClear + 7), focus: me, camera: 'driver', hazards: [{ t0, t1, what: 'The lorry ahead signals left, slows and swings out to the right to make the turn.' }] };
}

/* 13. a car reverses out of a driveway on the left */
function driveway(W) {
  const zR = -40, R = 4, v = V30, xd = -9.0;
  K.street(W, { z0: 320, z1: -520 }); K.town(W, { z0: 300, z1: -500, seed: 72, skip: (sx, z) => sx < 0 && Math.abs(z - zR) < 9 });
  W.house(-15.45, zR - 7, 90, { w: 9, d: 8 }); W.house(-15.45, zR + 8, 90, { w: 9, d: 8 });
  W.rect(-8.8, zR, 10.3, 3.4, 0, 0x8d8d8d, 2);
  const x0 = LN - R, cp = DT.path([[xd, zR], [x0, zR], ...arcPts(x0, zR - R, R, 90, 0).slice(1), [LN, 400]]);
  const sCusp = (x0 - xd) + R * Math.PI / 2, tRev = 8.0, tSwap = tRev - 1.0;
  const cm = DT.motion(0, 0, 0).waitUntil(tRev).accelTo(1.8, 0.9).cruiseTo(sCusp - 1.6).stopAt(sCusp); const tFwd = cm.t + 1.0;
  cm.waitUntil(tFwd).accelTo(DT.mph(20), 1.6).cruise(600);
  const car = K.car(W, cp, cm, { color: 0xeeeeee, gears: [[0, 'R'], [tFwd - 0.3, 'D']] });
  const still = K.parked(W, xd, zR, 270, { color: 0xeeeeee });
  W.updaters.push((t) => { still.visible = t < tSwap; car.obj.visible = t >= tSwap; });
  const path = K.north(-LN, 400), s = (z) => 400 - z;
  const m = DT.motion(v, 0, s(zR + 48) - v * tRev).cruiseUntil(tRev + 0.3).stopAt(s(zR + 14)).waitUntil(tFwd + 0.8).accelTo(DT.mph(24), 1.4).cruise(600);
  const me = K.me(W, path, m, ME);
  const t0 = tSwap, t1 = tRev + 2.5;
  mark(W, 'Car reversing out', t0, t1, () => ({ x: car.x, z: car.z }));
  return { duration: Math.ceil(tFwd + 8), focus: me, camera: 'driver', hazards: [{ t0, t1, what: 'Reversing lights come on and a car backs out of a driveway into the road ahead.' }] };
}

/* 14. the car in front stops and reverses into a parking space */
function parker(W) {
  const hw = 4.2, xL = -0.8, xp = -hw + 1.0, zG = -60, v = DT.mph(20), tSig = 7.0;
  K.street(W, { hw, z0: 320, z1: -520 }); K.town(W, { hw, z0: 300, z1: -500, seed: 73 });
  [60, 40, 20, 0, -20, zG + 9, zG - 9, -92, -114].forEach((z, i) => K.parked(W, xp, z, 0, { color: [0x37474f, 0xeeeeee, 0x8d6e63, 0x455a64, 0x7b8a8b][i % 5] }));
  [80, 30, -30, -100].forEach((z, i) => K.parked(W, hw - 1.0, z, 180, { color: [0x9e9e9e, 0x263238][i % 2] }));
  const zStop = zG - 9;
  const pp = DT.path([[xL, 400], [xL, zStop], ...sPts(xL, zStop, xp, zG + 0.3, 30).slice(1)]), sStop = 400 - zStop, sEnd = pp.length;
  const s0p = sStop - 30 - v * tSig;
  const pm = DT.motion(v, 0, s0p).cruiseUntil(tSig + 0.8).stopAt(sStop); const tSt = pm.t, tRev = tSt + 1.4;
  pm.waitUntil(tRev).accelTo(1.1, 0.8).cruiseTo(sEnd - 1.0).stopAt(sEnd); const tEnd = pm.t;
  const car = K.car(W, pp, pm, { color: 0x2e7d32, gears: [[0, 'D'], [tSt + 0.6, 'R']], signals: [[0, null], [tSig, 'left'], [tEnd + 1, null]] });
  const path = K.north(xL, 400), s = (z) => 400 - z;
  const m = DT.motion(v, 0, s0p - 28).cruiseUntil(tSig + 1.0).stopAt(s(zG + 13)); m.waitUntil(Math.max(m.t + 0.5, tEnd + 0.6)).accelTo(DT.mph(22), 1.4).cruise(600);
  const me = K.me(W, path, m, ME);
  const t0 = tSig, t1 = tSig + 3.2;
  mark(W, 'Car ahead stopping', t0, t1, () => ({ x: car.x, z: car.z }));
  return { duration: Math.ceil(tEnd + 7), focus: me, camera: 'driver', hazards: [{ t0, t1, what: 'The car in front signals left and brakes — then its reversing lights come on as it backs into a space.' }] };
}

/* 15. a horse rider comes out of a field gateway onto a country road */
function rider(W) {
  const hw = 3.3, zG = -60, xh = -hw + 1.1, vh = 1.6, tH = 6.5, v = DT.mph(35);
  K.country(W, { hw, z0: 320, z1: -900, seed: 74, gap: (sx, z) => sx < 0 && z === -40 });
  W.rect(-hw - 3.2, zG + 2, 4.4, 5.5, 0, 0x8a7a5c, 2); // muddy gateway
  const hp = DT.path([[-7.2, zG + 2], [xh - 4, zG + 2], ...arcPts(xh - 4, zG - 2, 4, 90, 0).slice(1), [xh, -900]]);
  const hm = DT.motion(0, 0, 0).waitUntil(tH).accelTo(vh, 0.8).cruise(2000);
  const horse = W.actor(K.horse(), hp, hm, { walker: true });
  const path = K.north(-LN, 400), s = (z) => 400 - z;
  const m = DT.motion(v, 0, s(zG + 78) - v * tH).cruiseUntil(tH + 0.7).speedToAt(vh, s(zG + 24)).cruise(60);
  const me = K.me(W, path, m, ME);
  K.car(W, K.south(LN, -900), DT.motion(v, 0, 900 + zG - 140 - v * 4).cruise(3000), { color: 0x546e7a });
  const t0 = tH - 0.2, t1 = tH + 4.5;
  mark(W, 'Horse and rider', t0, t1, () => ({ x: horse.x, z: horse.z }));
  return { duration: Math.ceil(m.timeAt(s(zG + 24)) + 7), focus: me, camera: 'driver', hazards: [{ t0, t1, what: 'A horse and rider come out of a field gateway on the left and onto the road ahead.' }] };
}

/* 16. a tractor pulls out of a field onto the road ahead */
function tractor(W) {
  const hw = 3.3, zF = -100, tT = 7.0, v = DT.mph(35);
  K.country(W, { hw, z0: 320, z1: -900, seed: 75, gap: (sx, z) => sx < 0 && z === -80 });
  W.rect(-hw - 3.6, zF, 5.2, 7, 0, 0x7a6a4c, 2);
  for (let k = 0; k < 6; k++) W.rect(-LN + (k % 2 ? 0.6 : -0.6), zF - 8 - k * 5, 0.7, 1.6, 0, 0x6d5a3a, 3); // mud on the road
  const tp = DT.path([[-8.6, zF], [-LN - 6, zF], ...arcPts(-LN - 6, zF - 6, 6, 90, 0).slice(1), [-LN, -900]]);
  const tm = DT.motion(0, 0, 0).waitUntil(tT).accelTo(2, 0.8).cruise(10).accelTo(6, 0.5).cruise(3000);
  const tr = W.actor(K.tractor(), tp, tm);
  const path = K.north(-LN, 400), s = (z) => 400 - z;
  const m = DT.motion(v, 0, s(zF + 78) - v * tT).cruiseUntil(tT + 0.7).speedToAt(2, s(zF + 22)); const tSlow = m.t;
  m.accelTo(6, 0.5).cruise(3000);
  const me = K.me(W, path, m, ME);
  K.car(W, K.south(LN, -900), DT.motion(v, 0, 900 + zF - 160 - v * 5).cruise(3000), { color: 0x8d6e63 });
  const t0 = tT - 0.2, t1 = tT + 3.8;
  mark(W, 'Tractor pulling out', t0, t1, () => ({ x: tr.x, z: tr.z }));
  return { duration: Math.ceil(tSlow + 8), focus: me, camera: 'driver', hazards: [{ t0, t1, what: 'A tractor pulls slowly out of a field gateway on the left, onto a road with mud on it.' }] };
}

/* 17. a pedestrian looking at their phone steps out between parked cars */
function phone(W) {
  const hw = 4.2, zP = -40, xL = -0.8, xp = -hw + 1.0, v = DT.mph(28), vw = 1.3;
  K.street(W, { hw, z0: 320, z1: -520 }); K.town(W, { hw, z0: 300, z1: -500, seed: 76 });
  [80, 64, 40, 20, 6, zP + 5.8, zP - 5.8, -62, -80, -100].forEach((z, i) => K.parked(W, xp, z, 0, { color: [0x455a64, 0xeeeeee, 0x6d4c41, 0x1565c0, 0x9e9e9e][i % 5] }));
  [100, 50, -10, -70].forEach((z, i) => K.parked(W, hw - 1.0, z, 180, { color: [0x263238, 0xb0bec5][i % 2] }));
  const xw = -hw - 1.6, pp = DT.path([[xw, zP + 11], [xw, zP], [hw + 1.6, zP], [hw + 1.6, zP - 40]]);
  const man = DT.person({ top: 0x5d4037, legs: 0x212121 });
  const ph = new T.Mesh(new T.BoxGeometry(0.08, 0.15, 0.02), new T.MeshStandardMaterial({ color: 0x111111, emissive: 0x3060a0, emissiveIntensity: 0.6 })); ph.position.set(0.05, 1.32, -0.3); ph.rotation.x = -0.9; man.add(ph);
  const ped = W.actor(man, pp, DT.motion(vw, 0, 0).cruise(400), { walker: true });
  const tTurn = 11 / vw, tOut = (11 + (xp + 0.9 - xw)) / vw, tPast = (11 + (hw + 0.8 - xw)) / vw + 1.2;
  const path = K.north(xL, 400), s = (z) => 400 - z;
  const m = DT.motion(v, 0, s(zP + 62) - v * tTurn).cruiseUntil(tTurn + 0.7).stopAt(s(zP + 9)); m.waitUntil(Math.max(m.t + 0.4, tPast)).accelTo(DT.mph(20), 1.4).cruise(600);
  const me = K.me(W, path, m, ME);
  const t0 = tTurn - 0.3, t1 = tOut + 0.6;
  mark(W, 'Pedestrian on phone', t0, t1, () => ({ x: ped.x, z: ped.z }));
  return { duration: Math.ceil(tPast + 7), focus: me, camera: 'driver', hazards: [{ t0, t1, what: 'A man walking along looking at his phone turns and steps out between the parked cars without looking.' }] };
}

/* 18. a car from a side road on the right pulls out to turn right, across and in front of you */
function pullout(W) {
  const zj = -60, v = V30, tGo = 8.0;
  K.street(W, { z0: 320, z1: -520 }); K.sideRoad(W, 'right', zj, 140);
  K.town(W, { z0: 300, z1: -500, seed: 77, skip: (sx, z) => sx > 0 && Math.abs(z - zj) < 22 });
  for (let x = 40; x < 150; x += 14) { W.house(x, zj - 16, 0, { w: 9, d: 8 }); W.house(x + 6, zj + 16, 180, { w: 9, d: 8 }); }
  K.parked(W, HW + 6.5, zj - LN - 0.1, 90, { color: 0x37474f }); // parked in the side road
  const Rt = 7, cpx = -LN + Rt, cpz = zj + LN - Rt, cp = DT.path([[140, zj + LN], [cpx, zj + LN], ...arcPts(cpx, cpz, Rt, 90, 180).slice(1), [-LN, -900]]), sWait = 140 - (HW + 3.2) - 0.3;
  const cm = DT.motion(0, 0, sWait).waitUntil(tGo).accelTo(6.5, 2.4).cruise(14).accelTo(DT.mph(28), 1.8).cruise(2000);
  const car = K.car(W, cp, cm, { color: 0x00838f, signals: [[0, 'right'], [cm.timeAt(sWait + 16), null]] });
  const path = K.north(-LN, 400), s = (z) => 400 - z;
  const m = DT.motion(v, 0, s(zj + 42) - v * tGo).cruiseUntil(tGo + 0.6).speedToAt(4, s(zj + 14)).cruise(6).accelTo(DT.mph(26), 1.3).cruise(900);
  const me = K.me(W, path, m, ME);
  K.car(W, K.south(LN, -520), DT.motion(v, 0, 520 + zj - 160 - v * 3).cruise(2000), { color: 0x9e9e9e });
  const t0 = tGo - 0.2, t1 = tGo + 2.6;
  mark(W, 'Car pulling out', t0, t1, () => ({ x: car.x, z: car.z }));
  return { duration: Math.ceil(t1 + 8), focus: me, camera: 'driver', hazards: [{ t0, t1, what: 'A car waiting in the side road on the right pulls out to turn right, across your path and into your lane.' }] };
}

window.HP_CLIPS = [
  { id: 'child', title: 'Residential street', build: child },
  { id: 'emerge', title: 'Side road on the left', build: emerge },
  { id: 'zebra', title: 'Zebra crossing', build: zebra },
  { id: 'cyclist', title: 'Cyclist and parked van', build: cyclist },
  { id: 'queue', title: 'Dual carriageway', build: queue },
  { id: 'bus', title: 'Bus stop', build: bus },
  { id: 'country', title: 'Country road (two hazards)', build: country },
  { id: 'door', title: 'Parked cars', build: door },
  { id: 'turnright', title: 'Oncoming car turning', build: turnright },
  { id: 'cutin', title: 'Fast dual carriageway', build: cutin },
  { id: 'driveway', title: 'Houses with driveways', build: driveway },
  { id: 'overtaker', title: 'Country road overtake', build: overtaker },
  { id: 'lorry', title: 'Lorry turning left', build: lorry },
  { id: 'parker', title: 'Following in town', build: parker },
  { id: 'rider', title: 'Horse rider', build: rider },
  { id: 'tractor', title: 'Farm gateway', build: tractor },
  { id: 'phone', title: 'Distracted pedestrian', build: phone },
  { id: 'pullout', title: 'Side road on the right', build: pullout },
];
})();
