/* Junction scenes: a T-junction. Main road runs east-west (z = 0), side road runs south from it (x = 0).
 * Lanes 3.65 m wide. Westbound traffic uses z = +1.825, eastbound z = -1.825, side road northbound x = -1.825. */
(function () {
const C = DT.COL, HW = 3.65, LN = 1.825, V30 = DT.mph(30), RK = 3.15; // RK: radius of the corner kerbs, so turns start exactly where a car waits at the line

function build(W, opt = {}) {
  W.road([-260, 0], [260, 0], 2 * HW);
  W.road([0, 0], [0, 220], 2 * HW);
  W.fillet(-HW, HW, -1, 1, RK); W.fillet(HW, HW, 1, 1, RK);
  W.dash([[-260, 0], [260, 0]], 0.12, 3, 6);
  W.dash([[0, 9], [0, 220]], 0.12, 3, 6);
  if (opt.stop) {
    W.line([-HW, 4.2], [0, 4.2], 0.3); W.text('STOP', -LN, 9, 0, 2.6, 4.6);
    W.sign(DT.SIGN.stop(), -5.3, 6.5, 0, { w: 0.85 });
  } else {
    W.dash([[-HW, 4.05], [0, 4.05]], 0.2, 0.6, 0.3); W.dash([[-HW, 4.55], [0, 4.55]], 0.2, 0.6, 0.3);
    W.givewayTriangle(-LN, 20, 0); W.sign(DT.SIGN.giveway(), -5.3, 6.5, 0, { w: 0.85 });
  }
  if (opt.box) {
    const x0 = -HW, x1 = HW, z0 = -HW, z1 = HW, Y = C.yellow;
    W.ribbon([[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]], 0.2, Y, 4);
    const clip = (a, b, c) => { // points on line a*x + b*z = c inside box
      const P = [];
      for (const x of [x0, x1]) { const z = (c - a * x) / b; if (z >= z0 - 1e-6 && z <= z1 + 1e-6) P.push([x, z]); }
      for (const z of [z0, z1]) { const x = (c - b * z) / a; if (x >= x0 - 1e-6 && x <= x1 + 1e-6) P.push([x, z]); }
      return P.length >= 2 ? [P[0], P[P.length - 1]] : null;
    };
    for (let c = -6.5; c <= 6.5; c += 1.6) { for (const s of [1, -1]) { const L = clip(1, s, c); if (L) W.ribbon(L, 0.15, Y, 4); } }
  }
  // houses set back from the road, trees
  for (const x of [-70, -50, -30, 30, 50, 70, 95]) W.house(x, -14, 180, { w: 9 });
  for (const x of [-60, -40, 40, 60]) W.house(x, 14, 0, { w: 9 });
  for (const z of [30, 50, 70, 95]) { W.house(-14, z, 90, { w: 9 }); W.house(14, z, 270, { w: 9 }); }
  W.trees(40, -200, 200, -60, 160, (x, z) => (Math.abs(z) > 22 || Math.abs(x) > 110) && Math.abs(x) > 22, 3);
  for (const x of [-90, -20, 50]) W.lamppost(x, -5.5, 1);
}

const mainW = (z) => [[260, LN], [-260, LN]];     // westbound lane
const mainE = () => [[-260, -LN], [260, -LN]];    // eastbound lane
function through(W, lane, color, tPassX0, v = V30, type) {
  const pts = lane === 'W' ? mainW() : mainE(), path = DT.path(pts), s0 = path.nearestS(0, lane === 'W' ? LN : -LN);
  return W.actor(DT.vehicle({ color, type }), path, DT.motion(v, tPassX0, s0));
}
// left: an arc round the same centre as the kerb, so the car keeps an even distance from it
const EMERGE_LEFT = [[-LN, 160], ...DT.arc(-HW - RK, HW + RK, RK + LN, 0, -90, 0.4), [-260, LN]];
const RR = 6.8 + LN, emergeRightFrom = (z) => [[-LN, z], ...DT.arc(-LN + RR, -LN + RR, RR, 180, 270, 0.4), [260, -LN]];
const SIDE_STOP_Z = 6.8; // car centre with its nose at the line

function emergeLeft(W) {
  build(W, { stop: true });
  const path = DT.path(EMERGE_LEFT), sStop = path.nearestS(-LN, SIDE_STOP_Z);
  const m = DT.motion(DT.mph(25), 0, 45).cruiseTo(75).speedToAt(DT.mph(8), sStop - 10).stopAt(sStop);
  const tStop = m.t;
  through(W, 'E', 0x3b6ea5, tStop + 0.6);
  through(W, 'W', 0xeeeeee, tStop + 2.2);
  through(W, 'W', 0x2f2f2f, tStop + 16, V30, 'van');
  const tGo = tStop + 3.6;
  m.waitUntil(tGo).speedTo(DT.mph(9), 8).speedTo(DT.mph(28), 55).cruise(150);
  const me = W.actor(DT.vehicle({ color: 0xd32f2f, learner: true, showSignal: true }), path, m, { signals: [[1.2, 'left'], [m.timeAt(path.nearestS(-30, LN)), null]] });
  const Tz = (z) => m.timeAt(path.nearestS(-LN, z));
  return { duration: Math.ceil(m.timeAt(path.nearestS(-80, LN))), focus: me, camera: 'above', overview: { x: -4, z: 12, dist: 62, pitch: 0.95, yaw: 0.35 },
    steps: [
      { t: 0, tag: 'M', text: 'Mirrors: check what is behind before you slow down.' },
      { t: 1.2, tag: 'S', text: 'Signal <b>left</b> in good time.' },
      { t: 2.2, tag: 'P', text: 'Position: keep to the left of your lane.' },
      { t: Tz(60), tag: 'S', text: 'Speed: slow down — there is a <b>STOP</b> sign and solid white line ahead.' },
      { t: tStop, tag: 'L', text: 'At a STOP line you <b>must stop</b>, even if the road looks clear. Look right, left and right again.' },
      { t: tStop + 2.2, text: 'A car passes from the right. Wait for a safe gap.' },
      { t: tGo, tag: 'Go', text: 'Clear both ways: turn left into the nearside lane, then cancel your signal.' },
    ] };
}
function emergeRight(W) {
  build(W, {});
  const path = DT.path(emergeRightFrom(160)), sStop = path.nearestS(-LN, SIDE_STOP_Z);
  const m = DT.motion(DT.mph(25), 0, 45).cruiseTo(75).speedToAt(DT.mph(8), sStop - 12).stopAt(sStop);
  const tStop = m.t;
  through(W, 'E', 0x3b6ea5, tStop + 1.2);
  through(W, 'W', 0xeeeeee, tStop + 2.9);
  through(W, 'E', 0x557a3b, tStop + 15);
  through(W, 'W', 0xe0c04a, tStop + 13);
  const tGo = tStop + 4.2;
  m.waitUntil(tGo).speedTo(DT.mph(12), 12).speedTo(DT.mph(28), 50).cruise(150);
  const me = W.actor(DT.vehicle({ color: 0xd32f2f, learner: true, showSignal: true }), path, m, { signals: [[1.2, 'right'], [m.timeAt(path.nearestS(22, -LN)), null]] });
  const Tz = (z) => m.timeAt(path.nearestS(-LN, z));
  return { duration: Math.ceil(m.timeAt(path.nearestS(80, -LN))), focus: me, camera: 'above', overview: { x: 0, z: 12, dist: 62, pitch: 0.95, yaw: -0.3 },
    steps: [
      { t: 0, tag: 'M', text: 'Mirrors: check behind first.' },
      { t: 1.2, tag: 'S', text: 'Signal <b>right</b>.' },
      { t: 2.2, tag: 'P', text: 'Position: keep just left of the centre line of the side road.' },
      { t: Tz(60), tag: 'S', text: 'Speed: slow down as you approach the give way lines.' },
      { t: tStop - 1.5, tag: 'L', text: 'Look: you cannot see a safe gap yet, so <b>stop</b> at the broken double white line.' },
      { t: tStop + 1.2, text: 'Traffic from the left (far lane) passes…' },
      { t: tStop + 2.9, text: '…and traffic from the right (near lane). You need a gap in <b>both</b> directions to turn right.' },
      { t: tGo, tag: 'Go', text: 'Both ways clear: turn right into the far lane without cutting the corner. Cancel your signal.' },
    ] };
}
function turnRightIn(W) {
  build(W, {});
  const R = 5.5, xT = LN - R, shift = []; for (let k = 0; k <= 30; k++) shift.push([-90 + 28 * k / 30, -LN + (LN - 1.25) * DT.smoothstep(0, 1, k / 30)]);
  const path = DT.path([[-260, -LN], ...shift, ...DT.arc(xT, -1.25 + R, R, -90, 0, 0.4), [LN, 220]]), sStop = path.nearestS(xT, -1.25);
  const m = DT.motion(V30, 0, 140).cruiseTo(path.nearestS(-60, -1)).speedToAt(DT.mph(12), sStop - 18).stopAt(sStop);
  const tStop = m.t;
  through(W, 'W', 0xeeeeee, tStop + 0.8);
  through(W, 'W', 0x3b6ea5, tStop + 3.2);
  through(W, 'W', 0x2f2f2f, tStop + 21, V30, 'van');
  // pedestrian crossing the side road from west to east, a few metres in
  const ped = DT.person({ top: 0x7b3fa0 }); const pPath = DT.path([[-6.5, 20], [-6.5, 10], [-5, 9], [6, 9], [7.5, 10], [7.5, 40]]);
  const pm = DT.motion(1.35, 0, 0).cruiseTo(10.5).cruiseFor(0); const pTime = tStop + 1.2 - (pPath.nearestS(-5, 9) / 1.35);
  W.actor(ped, pPath, DT.motion(1.35, pTime, 0), { walker: true });
  const tPedClear = pTime + pPath.nearestS(4.7, 9) / 1.35;
  const tGo = Math.max(tStop + 4.5, tPedClear + 1.2);
  m.waitUntil(tGo).speedTo(DT.mph(10), 10).speedTo(DT.mph(22), 40).cruise(150);
  const me = W.actor(DT.vehicle({ color: 0xd32f2f, learner: true, showSignal: true }), path, m, { signals: [[m.timeAt(path.nearestS(-120, -LN)), 'right'], [m.timeAt(path.nearestS(LN, 18)), null]] });
  const Tx = (x) => m.timeAt(path.nearestS(x, -1));
  return { duration: Math.ceil(m.timeAt(path.nearestS(LN, 70))), focus: me, camera: 'above', overview: { x: -6, z: 4, dist: 64, pitch: 0.95, yaw: -0.2 },
    steps: [
      { t: 0, tag: 'M', text: 'Mirrors: check behind, especially your right mirror (someone may be overtaking).' },
      { t: Tx(-120), tag: 'S', text: 'Signal <b>right</b> in good time.' },
      { t: Tx(-80), tag: 'P', text: 'Position: move to <b>just left of the centre line</b>, so traffic can pass on your left.' },
      { t: Tx(-40), tag: 'S', text: 'Speed: slow down. Oncoming traffic has priority.' },
      { t: tStop, tag: 'L', text: 'Stop at the turning point, opposite the centre of the side road, with wheels straight.' },
      { t: tStop + 0.8, text: 'Let the oncoming cars pass.' },
      { t: tStop + 3.4, text: 'A pedestrian is crossing the side road. <b>Give way</b> to people crossing the road you are turning into (rule H2).' },
      { t: tGo, tag: 'Go', text: 'Road and crossing clear: turn in without cutting the corner, then cancel your signal.' },
    ] };
}
function boxJunction(W) {
  build(W, { box: true });
  const path = DT.path([[200, LN], [-260, LN]]);
  const sStop = path.nearestS(HW + 0.4 + 2.15, LN);
  const m = DT.motion(DT.mph(25), 0, 80).cruiseTo(115).stopAt(sStop); const tStop = m.t;
  // stationary queue beyond the box
  const qCols = [0x777777, 0x3b6ea5, 0xeeeeee, 0x557a3b, 0x9c2f2f];
  const tMove = tStop + 6.5;
  qCols.forEach((c, i) => {
    const s0 = path.nearestS(-9.2 - i * 5.6, LN);
    const qm = DT.motion(0, 0, s0).waitUntil(tMove + (qCols.length - 1 - i) * 0.7).speedTo(DT.mph(15), 25).speedTo(DT.mph(25), 40).cruise(300);
    W.actor(DT.vehicle({ color: c, type: i === 2 ? 'van' : 'car' }), path, qm);
  });
  // car waiting in the side road turns right through the clear box
  const sp = DT.path(emergeRightFrom(30)), sS = sp.nearestS(-LN, SIDE_STOP_Z);
  const sm = DT.motion(0, 0, sS).waitUntil(tStop + 1.2).speedTo(DT.mph(12), 12).speedTo(DT.mph(25), 40).cruise(200);
  W.actor(DT.vehicle({ color: 0xe0c04a }), sp, sm, { signals: [[0, 'right'], [sm.timeAt(sS + 20), null]] });
  const tGo = tMove + 2.6;
  m.waitUntil(tGo).speedTo(DT.mph(12), 12).speedTo(DT.mph(22), 40).cruise(200);
  const me = W.actor(DT.vehicle({ color: 0xd32f2f, learner: true, showSignal: true }), path, m);
  return { duration: Math.ceil(m.timeAt(path.nearestS(-45, LN))), focus: me, camera: 'above', overview: { x: 4, z: 6, dist: 60, pitch: 0.9, yaw: -0.9 },
    steps: [
      { t: 0, text: 'You are heading west. The traffic ahead is queuing across a <b>yellow box junction</b>.' },
      { t: tStop - 2, tag: 'L', text: 'Is your exit clear? No — there is no room for your car beyond the box.' },
      { t: tStop, tag: 'Stop', text: '<b>Do not enter the box</b> unless your exit road or lane is clear. Wait behind the yellow lines.' },
      { t: tStop + 1.2, text: 'Because you kept the box clear, the car in the side road can turn right.' },
      { t: tMove, text: 'The queue moves on.' },
      { t: tGo, tag: 'Go', text: 'Now there is room on the far side: drive through the box.' },
    ] };
}

window.SCENES = [
  { id: 'left', title: 'Emerging left (STOP)', summary: 'Turning left out of a side road with a <b>STOP</b> sign: you must stop at the line.', build: emergeLeft },
  { id: 'right', title: 'Emerging right (give way)', summary: 'Turning right out of a side road: wait for a gap in <b>both</b> directions.', build: emergeRight },
  { id: 'in', title: 'Turning right into a side road', summary: 'Turning right off the main road: position, wait for oncoming traffic and people crossing.', build: turnRightIn },
  { id: 'box', title: 'Yellow box junction', summary: 'Only enter the box when your exit is clear.', build: boxJunction },
];
})();
