/* Motorway scenes. Three-lane motorway running north-south; northbound carriageway on the west (x < 0).
 * Lane 1 (left) x = -11.125, lane 2 x = -7.475, lane 3 x = -3.825, hard shoulder x = -14.6. */
(function () {
const C = DT.COL, L1 = -11.125, L2 = -7.475, L3 = -3.825, HS = -14.6, ZN = 760, ZS = -1500;
const LANES = [L1, L2, L3];

function base(W, leftEdge) {
  for (const s of [-1, 1]) {
    W.ribbon([[s * 8.875, ZN], [s * 8.875, ZS]], 14.75, C.road, 2);
    W.dash([[s * 5.65, ZN], [s * 5.65, ZS]], 0.15, 2, 7); W.dash([[s * 9.3, ZN], [s * 9.3, ZS]], 0.15, 2, 7);
    W.line([s * 2.0, ZN], [s * 2.0, ZS], 0.15);
  }
  W.ribbon([[0, ZN], [0, ZS]], 3.0, C.island, 3);
  W.barrier([[0, ZN], [0, ZS]]);
  W.line([12.95, ZN], [12.95, ZS], 0.2);
  // northbound left edge: solid where there is a hard shoulder, broken where a slip lane joins or leaves
  for (const [z0, z1, kind] of leftEdge) { if (kind === 'solid') W.line([-12.95, z0], [-12.95, z1], 0.2); else W.dash([[-12.95, z0], [-12.95, z1]], 0.3, 4, 2); }
  W.trees(220, -120, 120, ZS, ZN, (x, z) => Math.abs(x) > 26, 11);
}
function slipRibbon(W, pts) {
  W.ribbon(pts, 3.9, C.road, 2); W.ribbon(DT.offset(pts, -2.0), 0.15, C.white, 3); W.ribbon(DT.offset(pts, 2.0), 0.15, C.white, 3);
}
const lanePath = (x) => DT.path([[x, ZN + 200], [x, ZS - 400]]);
function traffic(W, x, mph, zAt0, color, type) { const p = lanePath(x); return W.actor(DT.vehicle({ color, type }), p, DT.motion(DT.mph(mph), 0, p.nearestS(x, zAt0))); }

function joining(W) {
  base(W, [[ZN, 238, 'solid'], [215, 98, 'broken'], [62, ZS, 'solid']]);
  const slip = DT.smooth([[-80, 700], [-62, 560], [-40, 420], [-25, 320], [-17, 255], [-14.6, 215]], 1);
  slipRibbon(W, slip);
  W.poly([[-16.25, 215], [-12.95, 215], [-12.95, 98], [-12.95, 60], [-16.25, 98]], C.road, 2);
  const path = DT.path([...DT.smooth([[-80, 700], [-62, 560], [-40, 420], [-25, 320], [-17.6, 262], [-15.1, 222], [-14.6, 185], [-14.6, 143]], 1).slice(0, -1), ...Array.from({ length: 71 }, (_, k) => [-14.6 + (L1 + 14.6) * DT.smoothstep(0, 70, k), 142 - k]), [L1, ZS - 300]]);
  const S = (z) => path.nearestS(path.p.reduce((b, q) => Math.abs(q[1] - z) < Math.abs(b[1] - z) ? q : b)[0], z);
  const m = DT.motion(DT.mph(40)).speedToAt(DT.mph(56), S(230)).cruiseTo(S(70)).speedTo(DT.mph(62), 140).cruise(1400);
  const tSig = m.timeAt(S(250)), tAlong = m.timeAt(S(190)), tMerge = m.timeAt(S(118)), tIn = m.timeAt(S(74));
  // car in lane 1 that will be alongside when we are in the acceleration lane
  const pX = lanePath(L1); W.actor(DT.vehicle({ color: 0xf2f2f2 }), pX, DT.motion(DT.mph(70), tAlong, pX.nearestS(L1, 188)));
  W.actor(DT.vehicle({ color: 0x2e5fa8, type: 'van' }), pX, DT.motion(DT.mph(66), tAlong, pX.nearestS(L1, 188 + 150)));
  traffic(W, L1, 56, -120, 0x2b6e3f, 'lorry');
  traffic(W, L2, 68, 300, 0x888888); traffic(W, L3, 70, 520, 0x7a1f1f);
  for (const [x, mph, z, c, ty] of [[-L1, 60, -300, 0xcccccc, 'lorry'], [-L2, 68, -600, 0x3b6ea5], [-L3, 70, -100, 0x222222], [-L1, 62, -900, 0x9c7f2f, 'van']]) {
    const p = DT.path([[x, ZS - 400], [x, ZN + 400]]); W.actor(DT.vehicle({ color: c, type: ty }), p, DT.motion(DT.mph(mph), 0, p.nearestS(x, z)));
  }
  const me = W.actor(DT.vehicle({ color: 0xd32f2f, learner: true, showSignal: true }), path, m, { signals: [[tSig, 'right'], [tIn + 0.8, null]] });
  return { duration: Math.ceil(tIn + 9), focus: me, camera: 'follow', overview: { follow: true, yaw: -0.6, pitch: 0.75, dist: 85 },
    steps: [
      { t: 0, text: 'On the slip road. Use it to <b>build up speed</b> to match the traffic in lane 1.' },
      { t: tSig - 1, tag: 'M', text: 'Check your mirrors and glance over your right shoulder.' },
      { t: tSig, tag: 'S', text: 'Signal <b>right</b>.' },
      { t: tAlong, tag: 'Give way', text: 'A car is alongside in lane 1. <b>Give priority</b> to traffic already on the motorway — adjust your speed, don’t force your way in.' },
      { t: tMerge, tag: 'Join', text: 'There’s a safe gap: merge smoothly into lane 1. Don’t cross the solid line at the end of the slip road.' },
      { t: tIn + 0.8, text: 'Cancel your signal. Stay in lane 1 long enough to get used to the speed before thinking about overtaking.' },
    ] };
}

function overtaking(W) {
  base(W, [[ZN, ZS, 'solid']]);
  const v = DT.mph(65), vL = DT.mph(56), dv = v - vL, z0 = 620, g0 = 78;
  const t1 = (g0 - 54) / dv, t2 = (g0 + 42) / dv, dur = t2 + 9;
  const zOf = (t) => z0 - v * t;
  // z decreases as time goes on: each lane change takes 4 seconds of travel
  const xAt2 = (z) => { const a = DT.smoothstep(0, 1, (zOf(t1) - z) / (v * 4)), b = DT.smoothstep(0, 1, (zOf(t2) - z) / (v * 4)); return L1 + (L2 - L1) * (a - b); };
  const path = DT.northPath(z0, ZS - 200, xAt2, 1.5);
  const m = DT.motion(v).cruise(3000);
  const lorry = lanePath(L1); W.actor(DT.vehicle({ type: 'lorry', color: 0x2b6e3f, trailer: 0xdfe3e8 }), lorry, DT.motion(vL, 0, lorry.nearestS(L1, z0 - g0)));
  traffic(W, L3, 70, z0 + 40, 0x222222);
  traffic(W, L1, 64, z0 + 160, 0x3b6ea5);
  for (const [x, mph, z, c, ty] of [[-L1, 58, -200, 0xcccccc, 'lorry'], [-L2, 68, 100, 0x9c2f2f], [-L3, 70, -400, 0x444444], [-L2, 66, -900, 0x2f7f6f]]) {
    const p = DT.path([[x, ZS - 400], [x, ZN + 400]]); W.actor(DT.vehicle({ color: c, type: ty }), p, DT.motion(DT.mph(mph), 0, p.nearestS(x, z)));
  }
  const me = W.actor(DT.vehicle({ color: 0xd32f2f, learner: true, showSignal: true }), path, m,
    { signals: [[t1 - 1.6, 'right'], [t1 + 4.2, null], [t2 - 1.6, 'left'], [t2 + 4.2, null]] });
  return { duration: Math.ceil(dur), focus: me, camera: 'follow', overview: { follow: true, yaw: -0.5, pitch: 0.7, dist: 75 },
    steps: [
      { t: 0, text: 'Keep to <b>lane 1</b> (the left lane) unless you are overtaking. A slower lorry is ahead.' },
      { t: t1 - 3, tag: 'M', text: 'Plan early: check your mirrors for traffic coming up fast in lanes 2 and 3, and your blind spot.' },
      { t: t1 - 1.6, tag: 'S', text: 'Signal <b>right</b> in good time.' },
      { t: t1, tag: 'M', text: 'Move into lane 2 smoothly when it is safe. Cancel the signal.' },
      { t: t1 + 6, text: 'Pass the lorry without lingering alongside it. Never overtake on the left (unless traffic is queuing in lanes).' },
      { t: t2 - 1.6, tag: 'S', text: 'When you can see the lorry in your interior mirror, signal <b>left</b>…' },
      { t: t2, tag: 'M', text: '…and move back into lane 1 without cutting in.' },
      { t: t2 + 4.2, text: 'Back in lane 1. Lorries over 7.5 tonnes may not use lane 3 of a three-lane motorway.' },
    ] };
}

function leaving(W) {
  const zExit = -560;
  base(W, [[ZN, zExit, 'solid'], [zExit - 20, zExit - 110, 'broken'], [zExit - 140, ZS, 'solid']]);
  const slip = DT.smooth([[HS, zExit - 100], [HS, zExit - 120], [-19, zExit - 170], [-30, zExit - 230], [-52, zExit - 300], [-88, zExit - 370], [-130, zExit - 430]], 1);
  slipRibbon(W, slip);
  // countdown markers 300, 200, 100 yards before the start of the exit; direction signs
  [[3, 300], [2, 200], [1, 100]].forEach(([n, yd]) => W.sign(DT.SIGN.countdown(n), -17.4, zExit + DT.yd(yd), 0, { w: 0.55, ph: 1.4, h: 1.2 }));
  W.sign(DT.SIGN.blueText('Junction 5', '½ mile'), -18.5, zExit + DT.yd(880), 0, { w: 3.2, ph: 1.6, h: 2.4 });
  W.sign(DT.SIGN.blueText('Exit', '5'), -17.8, zExit - 30, 0, { w: 2.0, ph: 1.0, h: 2.0 });
  const z0 = 520, xAt = (z) => L2 + (L1 - L2) * DT.smoothstep(0, 1, (380 - z) / 90) + (HS - L1) * DT.smoothstep(0, 1, (zExit - 10 - z) / 70);
  const main = DT.northPath(z0, zExit - 100, xAt, 1.5);
  const path = DT.path([...main.p, ...slip.slice(2)]);
  const S = (z) => { let best = 0, bd = 1e9; for (let i = 0; i < path.p.length; i++) { const d = Math.abs(path.p[i][1] - z); if (d < bd) { bd = d; best = path.c[i]; } } return best; };
  const m = DT.motion(DT.mph(68)).cruiseTo(S(zExit - 40)).speedTo(DT.mph(45), 150).speedTo(DT.mph(30), 140).cruise(200);
  const t = (z) => m.timeAt(S(z));
  traffic(W, L2, 70, z0 + 70, 0x3b6ea5); traffic(W, L3, 70, z0 - 120, 0x222222); traffic(W, L1, 60, z0 - 330, 0xcccccc, 'van');
  for (const [x, mph, z, c, ty] of [[-L1, 58, -300, 0xcccccc, 'lorry'], [-L2, 68, 100, 0x9c2f2f], [-L3, 70, -800, 0x444444]]) {
    const p = DT.path([[x, ZS - 400], [x, ZN + 400]]); W.actor(DT.vehicle({ color: c, type: ty }), p, DT.motion(DT.mph(mph), 0, p.nearestS(x, z)));
  }
  const t300 = t(zExit + DT.yd(300));
  const me = W.actor(DT.vehicle({ color: 0xd32f2f, learner: true, showSignal: true }), path, m,
    { signals: [[t(410), 'left'], [t(275), null], [t300, 'left'], [t(zExit - 200), null]] });
  return { duration: Math.ceil(t(zExit - 330)), focus: me, camera: 'follow', overview: { follow: true, yaw: -0.6, pitch: 0.75, dist: 90 },
    steps: [
      { t: 0, text: 'You’re in lane 2 and want to leave at the next junction. The first sign is half a mile before it.' },
      { t: t(420), tag: 'M', text: 'Check mirrors, signal left and move into <b>lane 1 in good time</b>.' },
      { t: t(275), text: 'In lane 1, cancel the signal. Watch for the countdown markers.' },
      { t: t300, tag: 'S', text: '<b>300-yard</b> marker (three bars): signal left now.' },
      { t: t(zExit + DT.yd(200)), text: '200 yards…' },
      { t: t(zExit + DT.yd(100)), text: '100 yards…' },
      { t: t(zExit - 20), tag: 'P', text: 'Move into the exit lane. Don’t slow down on the main carriageway — keep your speed until you are on the slip road.' },
      { t: t(zExit - 60), tag: 'Speed', text: 'Now slow down. Check your speedometer: after a long time at 70, 40 mph can feel much slower than it is.' },
    ] };
}

window.SCENES = [
  { id: 'join', title: 'Joining from a slip road', summary: 'Build up speed on the slip road, <b>give priority</b> to traffic already on the motorway, and merge into a safe gap.', build: joining },
  { id: 'overtake', title: 'Lane discipline & overtaking', summary: 'Keep left unless overtaking; overtake on the <b>right</b>, then move back when it’s safe.', build: overtaking },
  { id: 'leave', title: 'Leaving at a junction', summary: 'Get into lane 1 early, signal at the <b>300-yard</b> countdown marker, slow down on the slip road.', build: leaving },
];
})();
