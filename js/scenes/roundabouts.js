/* Roundabout scenes. A four-arm, two-lane roundabout with dual-carriageway arms.
 * Learner car enters from the south arm. Traffic goes clockwise (UK). */
(function () {
const C = DT.COL;
const R_IS = 14, R_MID = 18, R_OUT = 22;
// corner kerbs: curves of RC metres from the side of each arm (8 m from its middle) on to the edge of the roundabout, centred CX, CZ
const RC = 8.25, D = R_OUT + RC, CX = 8 + RC, CZ = Math.sqrt(D * D - CX * CX);

function build(W) {
  // circulating carriageway, island
  W.ring(0, 0, R_OUT, R_OUT + 3.2, C.pave, 1);
  W.disc(0, 0, R_OUT, C.road, 2);
  W.ring(0, 0, R_IS - 0.25, R_IS + 0.05, C.kerb, 3);
  W.disc(0, 0, R_IS - 0.25, C.island, 3);
  W.dash(DT.arc(0, 0, R_MID, 0, 360, 0.5), 0.13, 3, 3, C.white, 3);
  // low planting on the island
  [[0, 0, 1.1], [5, 4, 0.7], [-5, 3, 0.7], [2, -6, 0.75], [-4, -5, 0.65]].forEach(([x, z, s]) => W.tree(x, z, s));
  for (let k = 0; k < 4; k++) arm(W, k * 90);
  // houses and trees in the corners
  for (let k = 0; k < 4; k++) {
    const q = (p) => DT.rot(p, k * 90);
    [[-30, 45], [-55, 40], [-40, 75], [-75, 70]].forEach(([x, z], i) => { const p = q([x, z]); W.tree(p[0], p[1], 1 + (i % 2) * 0.3); });
    [[-32, 110], [-32, 135]].forEach(([x, z]) => { const p = q([x, z]); W.house(p[0], p[1], k * 90 + 90, { w: 9, d: 8 }); });
  }
}
function arm(W, deg) {
  const q = (p) => DT.rot(p, deg), qs = (pts) => pts.map(q), L = 220;
  const rect = (x0, x1, z0, z1, col, layer) => W.poly(qs([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]), col, layer);
  rect(-11.2, 11.2, 21, L, C.pave, 1);
  rect(-8, 8, 17, L, C.road, 2);
  for (const sx of [-1, 1]) {
    const a = Math.atan2(CZ, CX) * 180 / Math.PI, side = (pts) => qs(pts.map(([x, z]) => [sx * x, z])); // right-hand corner, mirrored for the left
    W.poly(side([[7.9, CZ], [7.9, 20.2], ...DT.arc(0, 0, R_OUT - 0.1, 68.6, a, 0.5), ...DT.arc(CX, CZ, RC, 180 + a, 180, 0.4)]), C.road, 2);
    W.ribbon(side(DT.arc(CX, CZ, RC - 1.6, 180, 180 + a, 0.4)), 3.2, C.pave, 1);
    W.kerb(side([[8.13, L], ...DT.arc(CX, CZ, RC - 0.13, 180, 180 + a, 0.4), ...DT.arc(0, 0, R_OUT + 0.13, a, 45, 0.4).slice(1)]));
  }
  rect(-1, 1, 26, L, C.island, 3);
  W.ribbon(qs([[-1.05, 26], [-1.05, L]]), 0.15, C.kerb, 3); W.ribbon(qs([[1.05, 26], [1.05, L]]), 0.15, C.kerb, 3);
  W.ribbon(qs(DT.arc(0, 26, 1.05, 180, 360, 0.2)), 0.15, C.kerb, 3);
  // markings: edge lines, lane lines
  for (const x of [-7.75, -1.3, 1.3, 7.75]) W.line(q([x, 24.5]), q([x, L]), 0.15);
  W.dash(qs([[-4.5, 28], [-4.5, L]]), 0.12, 3, 6); W.dash(qs([[4.5, 26], [4.5, L]]), 0.12, 3, 6);
  // give way: double broken line across the entry
  W.dash(qs([[-8.6, 22.55], [-1.1, 22.55]]), 0.22, 0.6, 0.3); W.dash(qs([[-8.4, 23.05], [-1.1, 23.05]]), 0.22, 0.6, 0.3);
  // give way triangles and lane arrows on the approach
  for (const x of [-6.25, -2.75]) { const p = q([x, 36]); W.givewayTriangle(p[0], p[1], deg); }
  for (const z of [55, 95]) { let p = q([-6.25, z]); W.arrow('aheadleft', p[0], p[1], deg, 1.4, 5.5); p = q([-2.75, z]); W.arrow('right', p[0], p[1], deg, 1.4, 5.5); }
  let p = q([-9.3, 24.5]); W.sign(DT.SIGN.giveway(), p[0], p[1], deg, { w: 0.95 });
  p = q([-9.6, 130]); W.sign(DT.SIGN.roundabout(), p[0], p[1], deg, { w: 1.1 });
  p = q([0, 25.4]); W.sign(DT.SIGN.keepleft(), p[0], p[1], deg, { w: 0.6, h: 1.1 });
  for (const z of [60, 140]) { p = q([-12.5, z]); W.lamppost(p[0], p[1], 1); p = q([12.5, z + 30]); W.lamppost(p[0], p[1], -1); }
}

/* routes from the south arm: curve in beside the kerb, round the island, curve out beside the kerb. Every turn starts after the give-way line.
 * Left lane: 10 m curves round the same centres as the kerbs. Right lane: 14 m curves on to the inner lane. */
const A = DT.arc, RL = D - 10, aL = Math.atan2(CZ, -CX) * 180 / Math.PI;             // left lane radius on the roundabout; angle where the entry curve joins it
const RI = 16, EX = -2.75 - 14, EZ = Math.sqrt(30 * 30 - EX * EX), aR = Math.atan2(EZ, EX) * 180 / Math.PI;
const XZ = -6.25 - 14, XX = Math.sqrt(30 * 30 - XZ * XZ), aX = 360 + Math.atan2(XZ, XX) * 180 / Math.PI;
const join = (...parts) => parts.reduce((o, p) => o.concat(o.length ? p.slice(1) : p), []);
const inL = [[-6.25, 170], ...A(-CX, CZ, 10, 0, aL - 180, 0.4)];
const ROUTES = {
  left: [...join(inL, A(0, 0, RL, aL, 270 - aL, 0.4), A(-CZ, CX, 10, 90 - aL, -90, 0.4)), [-170, 6.25]],
  ahead: [...join(inL, A(0, 0, RL, aL, 360 - aL, 0.4), A(-CX, -CZ, 10, 180 - aL, 0, 0.4)), [-6.25, -170]],
  right: [...join([[-2.75, 170], ...A(EX, EZ, 14, 0, aR - 180, 0.4)], A(0, 0, RI, aR, aX, 0.4), A(XX, XZ, 14, aX - 180, 90, 0.4)), [170, -6.25]],
};
const GW_STOP = 25.55; // car centre when its nose is on the give-way line

function scenario(kind) {
  return (W) => {
    build(W);
    const path = DT.path(ROUTES[kind]);
    const me = W.actor(DT.vehicle({ color: 0xd32f2f, learner: true, showSignal: true }), path, null);
    // other traffic: car from the east arm going straight over to the west, in the left lane
    const bPath = DT.path(ROUTES.ahead.map(p => DT.rot(p, 270)));
    const sStop = path.nearestS(kind === 'right' ? -2.75 : -6.25, GW_STOP);
    const m = DT.motion(DT.mph(28), 0, 45).cruiseTo(75).speedToAt(DT.mph(12), sStop - 22).stopAt(sStop);
    const tStop = m.t;
    const vB = DT.mph(16), sBpass = bPath.nearestS(-11.6, 16.2);
    const bMot = DT.motion(vB, tStop + 1.6, sBpass);           // other car clears our entry 1.6 s after we stop
    const B = W.actor(DT.vehicle({ color: 0xf2f2f2 }), bPath, bMot, { signals: [[0, null]] });
    const tGo = tStop + 2.6;
    m.waitUntil(tGo).speedTo(DT.mph(13), 14).speedTo(DT.mph(15), 30);
    const sExit = path.nearestS(kind === 'left' ? -40 : kind === 'ahead' ? -6.25 : 40, kind === 'left' ? 6.25 : kind === 'ahead' ? -40 : -6.25);
    m.cruiseTo(Math.max(m.s + 5, sExit - 10)).speedTo(DT.mph(30), 45).cruise(80);
    me.motion = m;
    // a second car already waiting to join from the north arm, and a car leaving to the east, for context
    const nPath = DT.path(ROUTES.left.map(p => DT.rot(p, 180)));
    const sN = nPath.nearestS(6.25, -GW_STOP);
    const nMot = DT.motion(0, 0, sN).waitUntil(tGo + 3.5).speedTo(DT.mph(15), 20).speedTo(DT.mph(25), 40).cruise(200);
    W.actor(DT.vehicle({ color: 0x2e5fa8 }), nPath, nMot, { signals: [[0, 'left'], [nMot.timeAt(sN + 45), null]] });

    const T = (x, z) => m.timeAt(path.nearestS(x, z));
    let signals, steps;
    if (kind === 'left') {
      signals = [[1.0, 'left'], [T(-40, 6.25), null]];
      steps = [
        { t: 0, tag: 'M', text: 'Check your mirrors as you approach.' },
        { t: 1.0, tag: 'S', text: 'Signal <b>left</b> on the approach — you are taking the first exit.' },
        { t: 2.0, tag: 'P', text: 'Get into the <b>left-hand lane</b> (the arrows show left and ahead).' },
        { t: T(-6.25, 50), tag: 'S', text: 'Slow down. Look <b>right</b>: traffic already on the roundabout has priority.' },
        { t: tStop, tag: 'L', text: 'A car is coming from your right, so you <b>give way</b> at the broken white line.' },
        { t: tGo, tag: 'Go', text: 'Gap is clear: go, staying in the left lane and keeping your left signal on.' },
        { t: T(-24, 6.6), text: 'Leave at the first exit and cancel your signal once you have left.' },
      ];
    } else if (kind === 'ahead') {
      const tL = T(-19.6, -4); signals = [[tL, 'left'], [T(-6.25, -38), null]];
      steps = [
        { t: 0, tag: 'M', text: 'Check your mirrors as you approach.' },
        { t: 1.0, tag: 'S', text: 'Going straight ahead: <b>no signal</b> on the approach.' },
        { t: 2.0, tag: 'P', text: 'Use the <b>left-hand lane</b> (unless signs or markings say otherwise).' },
        { t: T(-6.25, 50), tag: 'S', text: 'Slow down and look right for traffic already on the roundabout.' },
        { t: tStop, tag: 'L', text: 'Give way to the car coming from your right.' },
        { t: tGo, tag: 'Go', text: 'Clear: go, and keep to the left lane on the roundabout.' },
        { t: tL, tag: 'S', text: 'You have just passed the first exit: now signal <b>left</b> for your exit.' },
        { t: T(-6.25, -30), text: 'Leave at the second exit and cancel the signal.' },
      ];
    } else {
      const tSw = T(4.2, -15.4); signals = [[1.0, 'right'], [tSw, 'left'], [T(40, -6.25), null]];
      steps = [
        { t: 0, tag: 'M', text: 'Check your mirrors, including the right-hand mirror.' },
        { t: 1.0, tag: 'S', text: 'Signal <b>right</b> on the approach — you are going more than halfway round.' },
        { t: 2.0, tag: 'P', text: 'Get into the <b>right-hand lane</b> (the arrow shows right).' },
        { t: T(-2.75, 50), tag: 'S', text: 'Slow down and look right.' },
        { t: tStop, tag: 'L', text: 'Give way to traffic coming from your right.' },
        { t: tGo, tag: 'Go', text: 'Clear: go, and keep to the <b>right-hand lane</b> on the roundabout, still signalling right.' },
        { t: T(-14.5, -6.8), text: 'Keep checking mirrors as you pass the first and second exits.' },
        { t: tSw, tag: 'S', text: 'After passing the exit before yours, check mirrors and signal <b>left</b>.' },
        { t: T(13, -13.5), tag: 'P', text: 'Move to the left-hand lane when safe, ready to leave.' },
        { t: T(30, -6.3), text: 'Leave at the third exit and cancel your signal.' },
      ];
    }
    me.signals = signals;
    const dur = T(kind === 'right' ? 75 : kind === 'left' ? -75 : -6.25, kind === 'right' ? -6.25 : kind === 'left' ? 6.25 : -75);
    return { duration: Math.ceil(dur), focus: me, steps, camera: 'above', overview: { x: 0, z: 10, dist: 105, pitch: 1.0, yaw: 0.25 } };
  };
}

window.SCENES = [
  { id: 'left', title: 'Turning left (1st exit)', summary: 'Taking the <b>first exit</b>: signal left, left lane, stay left.', build: scenario('left') },
  { id: 'ahead', title: 'Going ahead (2nd exit)', summary: 'Going <b>straight ahead</b>: no signal on approach, left lane, signal left after passing the first exit.', build: scenario('ahead') },
  { id: 'right', title: 'Turning right (3rd exit)', summary: 'Going <b>right</b> (more than halfway): signal right, right lane, signal left after the exit before yours.', build: scenario('right') },
];
})();
