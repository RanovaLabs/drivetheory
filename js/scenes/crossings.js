/* Pedestrian crossing scenes. Road runs north-south (x = 0 centre), crossing at z = 0.
 * Learner drives north in the left lane (x = -1.825). */
(function () {
const C = DT.COL, HW = 3.65, LN = 1.825, V30 = DT.mph(30);
// ZL / SL: give way line at the zebra / stop line at the lights, metres from the middle of the crossing. GAP: room a waiting car leaves behind its line.
const ZL = 3.3, SL = 4.3, GAP = 1.3;

function build(W, kind) {
  W.road([0, -280], [0, 280], 2 * HW, { pave: 3.2 });
  W.dash([[0, 21], [0, 280]], 0.12, 3, 6); W.dash([[0, -21], [0, -280]], 0.12, 3, 6);
  // zig-zags both sides of the crossing: kerb side and centre
  for (const sgn of [1, -1]) for (const x of [-HW + 0.3, 0, HW - 0.3]) W.zigzag(sgn * ((kind === 'zebra' ? ZL : SL) + 0.6), sgn * 20.5, x);
  if (kind === 'zebra') {
    for (let k = 0; k < 6; k++) W.rect(-3.05 + k * 1.2, 0, 0.6, 3.0, 0, C.white, 3);
    W.dash([[-HW, ZL], [0, ZL]], 0.2, 0.6, 0.3); W.dash([[0, -ZL], [HW, -ZL]], 0.2, 0.6, 0.3);
    W.belisha(-HW - 0.6, 0); W.belisha(HW + 0.6, 0);
  } else {
    W.dash([[-HW, 1.5], [HW, 1.5]], 0.2, 0.2, 0.45); W.dash([[-HW, -1.5], [HW, -1.5]], 0.2, 0.2, 0.45);
    W.line([-HW, SL], [0, SL], 0.3); W.line([0, -SL], [HW, -SL], 0.3);
    // tactile paving at the dropped kerbs
    W.rect(-HW - 0.9, 0, 1.2, 3.0, 0, 0xc98a7a, 2); W.rect(HW + 0.9, 0, 1.2, 3.0, 0, 0xc98a7a, 2);
  }
  if (kind === 'zebra') { W.rect(-HW - 0.9, 0, 1.2, 3.0, 0, 0xc98a7a, 2); W.rect(HW + 0.9, 0, 1.2, 3.0, 0, 0xc98a7a, 2); }
  for (const z of [-90, -70, -50, -30, 30, 50, 70, 90, 110]) { W.house(-15, z, 90, { w: 10, d: 9 }); W.house(15, z + 8, 270, { w: 10, d: 9 }); }
  for (const z of [-60, 40, 120]) { W.lamppost(-HW - 2.2, z, 1); W.lamppost(HW + 2.2, z + 25, -1); }
  W.trees(30, -60, 60, -240, 240, (x, z) => Math.abs(x) > 24, 5);
  W.sign(DT.SIGN.zebraPed(), -HW - 1.2, 34, 0, { w: 0.8 });
}
function pedWalk(W, pts, look, plan) { // plan: function(motion) building the timetable
  const p = DT.person(look), path = DT.path(pts), m = plan(path); return { a: W.actor(p, path, m, { walker: true }), path, m };
}

function zebra(W) {
  build(W, 'zebra');
  const path = DT.path([[-LN, 220], [-LN, -280]]), sLine = path.nearestS(-LN, ZL + GAP + 2.15);
  const m = DT.motion(V30, 0, 90).cruiseTo(path.nearestS(-LN, 85)).speedToAt(DT.mph(10), sLine - 12).stopAt(sLine);
  const tStop = m.t;
  // pedestrian walks along the pavement, waits at the kerb, then crosses when the car has stopped
  const pts = [[-HW - 1.6, 26], [-HW - 1.6, 1.6], [-HW - 0.7, 0.4], [HW + 0.7, 0.4], [HW + 1.6, -1.6], [HW + 1.6, -60]];
  const P = pedWalk(W, pts, { top: 0x2f8f6f }, (pp) => {
    const sKerb = pp.nearestS(-HW - 0.7, 0.4), sFar = pp.nearestS(HW + 0.7, 0.4);
    const pm = DT.motion(1.3, 0, sKerb - 1.3 * 6).cruiseTo(sKerb - 0.4).speedTo(0, 0.4).waitUntil(tStop - 0.8).accelTo(1.3, 1.2).cruise(400);
    pm.tFar = pm.timeAt(sFar); return pm;
  });
  const tClear = P.m.tFar, tGo = tClear + 1.8; // on the far pavement, then a moment more
  m.waitUntil(tGo).speedTo(DT.mph(12), 12).speedTo(V30, 60).cruise(200);
  // a car coming the other way also stops
  const op = DT.path([[LN, -240], [LN, 280]]), oLine = op.nearestS(LN, -(ZL + GAP + 2.15));
  const om = DT.motion(V30, 0, op.nearestS(LN, -150)).cruiseTo(op.nearestS(LN, -70)).stopAt(oLine + 0.0);
  const oStop = om.t; om.waitUntil(Math.max(oStop, tGo + 0.5)).speedTo(V30, 60).cruise(300);
  W.actor(DT.vehicle({ color: 0x3b6ea5 }), op, om);
  const me = W.actor(DT.vehicle({ color: 0xd32f2f, learner: true }), path, m);
  const Tz = (z) => m.timeAt(path.nearestS(-LN, z));
  return { duration: Math.ceil(Tz(-60)), focus: me, camera: 'above', overview: { x: 0, z: 8, dist: 48, pitch: 0.8, yaw: 0.7 },
    steps: [
      { t: 0, text: 'A zebra crossing ahead: flashing amber <b>Belisha beacons</b>, black and white stripes, zig-zag lines.' },
      { t: 2, text: 'Someone is walking towards the crossing. Be ready to slow down or stop.' },
      { t: Tz(80), tag: 'M', text: 'Check your mirrors, then slow down early and smoothly.' },
      { t: tStop - 1.5, tag: 'Stop', text: 'You <b>should give way</b> to people waiting to cross, and you <b>must give way</b> once they step onto the crossing.' },
      { t: tStop, text: 'Stop at the broken give way line. Don’t wave them across — just wait patiently.' },
      { t: tClear - 2, text: 'Wait until they have cleared the crossing. There’s no island, so it’s one crossing.' },
      { t: tGo, tag: 'Go', text: 'Clear: check again for anyone else approaching, then move off.' },
    ] };
}

function lightsCrossing(kind) {
  return (W) => {
    build(W, kind);
    const puffin = kind === 'puffin';
    const A = W.trafficLight(-HW - 0.75, 2.6, [0, 180], { ped: { face: puffin ? 168 : 270 }, button: true });
    const B = W.trafficLight(HW + 0.75, -2.6, [180, 0], { ped: { face: puffin ? -12 : 90 }, button: true });
    const path = DT.path([[-LN, 220], [-LN, -280]]), sLine = path.nearestS(-LN, SL + GAP + 2.15);
    const m = DT.motion(V30, 0, 100).cruiseTo(path.nearestS(-LN, 66)).stopAt(sLine);
    const tStop = m.t;
    const v = puffin ? 0.75 : 1.2;
    const pts = [[-HW - 1.6, 14], [-HW - 1.6, 1.4], [-HW - 0.7, 0.4], [HW + 0.7, 0.4], [HW + 1.6, -1.6], [HW + 1.6, -60]];
    const tAmber = 4, tRed = 7, tWalk = 8.2;
    const P = pedWalk(W, pts, puffin ? { top: 0x8a6d4a, legs: 0x555555, hair: 0xdddddd, stick: true } : { top: 0x2f6fb3 }, (pp) => {
      const sKerb = pp.nearestS(-HW - 0.7, 0.4);
      const pm = DT.motion(0, 0, sKerb - 0.2).waitUntil(tWalk).accelTo(v, 1.0).cruise(400);
      pm.tFar = pm.timeAt(pp.nearestS(HW + 0.7, 0.4)); return pm;
    });
    const tClear = P.m.tFar;
    let sched, tGo, steps;
    if (!puffin) {
      const tFlash = tRed + 7, tGreen = tFlash + 6;
      sched = [[0, 'green', 'red'], [tAmber, 'amber', 'red'], [tRed, 'red', 'green'], [tFlash, 'flash', 'flash'], [tGreen, 'green', 'red']];
      tGo = Math.max(tFlash, tClear + 1.8);
      steps = [
        { t: 0, text: 'A <b>pelican</b> crossing: traffic lights, a solid stop line and two rows of studs.' },
        { t: 1, text: 'A pedestrian presses the button. The lights will change soon.' },
        { t: tAmber, tag: 'Amber', text: 'Steady <b>amber</b>: stop, unless you are so close that stopping might cause a crash.' },
        { t: tRed, tag: 'Red', text: '<b>Red</b>: you must stop at the white line. The green man shows for people crossing.' },
        { t: tFlash, tag: 'Flash', text: '<b>Flashing amber</b> (pelican only): you must give way to anyone still on the crossing.' },
        { t: tGo, tag: 'Go', text: 'Flashing amber and the crossing is clear: you may go, with care.' },
      ];
    } else {
      const tRedEnd = tClear + 1.5, tGreen = tRedEnd + 2;
      sched = [[0, 'green', 'red'], [tAmber, 'amber', 'red'], [tRed, 'red', 'green'], [tRed + 6, 'red', 'off'], [tRedEnd, 'redamber', 'red'], [tGreen, 'green', 'red']];
      tGo = tGreen + 0.3;
      steps = [
        { t: 0, text: 'A <b>puffin</b> crossing. The red and green man are on the <b>near</b> side, above the button.' },
        { t: 1, text: 'Someone presses the button and waits.' },
        { t: tAmber, tag: 'Amber', text: 'Steady amber: stop if you safely can.' },
        { t: tRed, tag: 'Red', text: 'Red: stop at the line. Sensors watch the crossing.' },
        { t: tRed + 6, text: 'The person is slow, so the <b>sensors keep the lights on red</b> until they are across. There is no flashing amber.' },
        { t: tRedEnd, tag: 'R+A', text: '<b>Red and amber</b> together: still stop. Get ready to go, but don’t move yet.' },
        { t: tGreen, tag: 'Green', text: '<b>Green</b>: go if the way is clear.' },
      ];
      // sensor zone over the crossing: lights up while someone is on it
      const zone = new THREE.Mesh(new THREE.BoxGeometry(2 * HW + 1.4, 1.6, 3.0), new THREE.MeshBasicMaterial({ color: 0x40c4ff, transparent: true, opacity: 0.0, depthWrite: false }));
      zone.position.set(0, 0.8, 0); W.add(zone);
      W.updaters.push((t) => { const on = t > tWalk && t < tClear + 0.6; zone.material.opacity = on ? 0.16 : 0.0; });
    }
    W.lightSchedule([A, B], sched.map(q => q[2] === 'off' ? [q[0], q[1], 'red'] : q));
    m.waitUntil(tGo).speedTo(DT.mph(12), 12).speedTo(V30, 60).cruise(200);
    const op = DT.path([[LN, -240], [LN, 280]]), oLine = op.nearestS(LN, -(SL + GAP + 2.15));
    const om = DT.motion(V30, 0, op.nearestS(LN, -110)).cruiseTo(op.nearestS(LN, -50)).stopAt(oLine);
    om.waitUntil(Math.max(om.t, tGo + 0.4)).speedTo(V30, 60).cruise(300);
    W.actor(DT.vehicle({ color: 0x3b6ea5 }), op, om);
    const me = W.actor(DT.vehicle({ color: 0xd32f2f, learner: true }), path, m);
    return { duration: Math.ceil(m.timeAt(path.nearestS(-LN, -50))), focus: me, camera: 'above', overview: { x: 0, z: 8, dist: 46, pitch: 0.7, yaw: 0.75 }, steps };
  };
}

window.SCENES = [
  { id: 'zebra', title: 'Zebra crossing', summary: 'No lights: give way to people waiting, and you <b>must</b> give way once they are on the crossing.', build: zebra },
  { id: 'pelican', title: 'Pelican crossing', summary: 'Lights with a <b>flashing amber</b> phase: give way to anyone still crossing, then go if clear.', build: lightsCrossing('pelican') },
  { id: 'puffin', title: 'Puffin crossing', summary: 'Sensors keep the lights red while people cross. Normal light sequence, <b>no flashing amber</b>.', build: lightsCrossing('puffin') },
];
})();
