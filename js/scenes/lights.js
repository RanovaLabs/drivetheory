/* Traffic lights (Highway Code rules 175–178 and "Light signals controlling traffic"). Crossroads at z = 0. */
(function () {
const K = DT.kit, LN = K.LN, HW = K.HW, V30 = DT.mph(30);
const dress = (W, hw = HW) => {
  const o = hw + 2.8;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let k = 0; k < 7; k++) {
    W.house(sx * (o + 9), sz * (o + 14 + k * 13), sx < 0 ? 90 : 270, { w: 10, d: 8 }); W.house(sx * (o + 14 + k * 13), sz * (o + 9), sz < 0 ? 180 : 0, { w: 10, d: 8 });
  }
  for (const z of [60, 110, -60, -110]) { W.lamppost(-hw - 0.5, z, 1); W.lamppost(hw + 0.5, z + 20, -1); }
  W.trees(40, -200, 200, -200, 200, (x, z) => Math.abs(x) > 110 && Math.abs(z) > 110, 12);
};
const stopZ = (d) => d + 0.3 + 2.15; // centre of a car waiting at a stop line at z = d (northbound)
/* a car on an east-west / north-south straight that waits at its stop line until `go`, optional */
function crossCar(W, dir, lane, sStop, s0, go, color, v = V30) {
  const pts = { eb: [[-400, lane], [400, lane]], wb: [[400, lane], [-400, lane]], sb: [[lane, -400], [lane, 400]], nb: [[lane, 400], [lane, -400]] }[dir];
  const path = DT.path(pts), m = DT.motion(v, 0, s0);
  if (sStop !== null) { m.cruiseTo(sStop - 30).stopAt(sStop); m.waitUntil(Math.max(m.t, go)).accelTo(DT.mph(28), 2.2).cruise(800); } else m.cruise(900);
  return K.car(W, path, m, { color });
}

function sequence(W) {
  const { d } = K.crossroads(W, 0); dress(W);
  const L = K.signalSet(W, 0, d);
  const path = K.north(-LN, 300), s = (z) => 300 - z;
  const tA = (150 - 60) / V30;
  const m = DT.motion(V30, 0, s(150)).cruiseTo(s(60)).cruise(V30 * 0.7).stopAt(s(stopZ(d)));
  const tStopped = m.t, tR = tA + 3, tEWg = tR + 3.5, tEWa = tEWg + 6.5, tEWr = tEWa + 3, tRA = tEWr + 1.5, tG = tRA + 2;
  m.waitUntil(tG + 1.2).accelTo(DT.mph(28), 2.0).cruise(600);
  K.schedule(W, [...L.nb, ...L.sb], [[0, 'green'], [tA, 'amber'], [tR, 'red'], [tRA, 'redamber'], [tG, 'green']]);
  K.schedule(W, [...L.eb, ...L.wb], [[0, 'red'], [tR + 1.5, 'redamber'], [tEWg, 'green'], [tEWa, 'amber'], [tEWr, 'red']]);
  const me = K.me(W, path, m);
  // cross traffic: two cars from the west wait then go; one from the east flows through on green
  const sE = 400 - stopZ(d); // eb stop: x = -stopZ
  crossCar(W, 'eb', -LN, sE, 400 - 90, tEWg, 0xeeeeee);
  crossCar(W, 'eb', -LN, sE - 7, 400 - 125, tEWg + 1.4, 0x37474f);
  crossCar(W, 'wb', LN, null, 400 - (d + 6) - V30 * (tEWg + 2.2), 0, 0x1565c0);
  crossCar(W, 'sb', LN, 400 - stopZ(d), 400 - 150, tG + 1.0, 0x6d4c41);
  return { duration: Math.ceil(tG + 9), focus: me, camera: 'above', overview: { x: -2, z: 12, yaw: 0.5, pitch: 0.55, dist: 44 },
    steps: [
      { t: 0, tag: 'Green', text: '<b>Green</b>: you may go on if the way is clear. Be ready to stop if the lights change.' },
      { t: tA, tag: 'Amber', text: '<b>Amber</b> alone means <b>stop</b> at the white line. You may go on only if you have crossed the line or are so close that stopping might cause a crash.' },
      { t: tA + 1.2, text: 'You are about 60 yards away at 30 mph — plenty of room. Mirrors, then brake smoothly.' },
      { t: tR, tag: 'Red', text: '<b>Red</b>: you must stop behind the white stop line.' },
      { t: tEWg, text: 'Traffic on the crossroad now has green.' },
      { t: tRA, tag: 'R+A', text: '<b>Red and amber</b> together also mean <b>stop</b>. Don’t move until green shows. Get ready (handbrake, gear).' },
      { t: tG, tag: 'Green', text: '<b>Green</b>: go — but only if the junction is clear. Look for anyone still crossing.' },
    ] };
}

function filter(W) {
  const { d } = K.crossroads(W, 0); dress(W);
  const L = K.signalSet(W, 0, d);
  const arr = [K.arrowLamp(W, -HW - 0.7, d, 0, 'left'), K.arrowLamp(W, HW + 0.7, -HW - 1.2, 0, 'left')];
  const path = K.leftTurn(0, 4 + LN, 300), s = (z) => 300 - z, sArc = path.nearestS(-LN, LN + 4 + LN);
  const m = DT.motion(V30, 0, s(150)).cruiseTo(s(70)).speedToAt(DT.mph(10), sArc - 2).cruise(18).speedTo(DT.mph(25), 50).cruise(500);
  const tF = m.timeAt(s(70)) - 1.5, tOff = m.timeAt(sArc + 22) + 1;
  const tLeft = m.timeAt(s(110));
  K.schedule(W, [...L.nb, ...L.sb, ...L.wb], [[0, 'red']]);
  K.schedule(W, L.eb, [[0, 'green']]);
  W.updaters.push((t) => arr.forEach(a => a.set(t >= tF && t < tOff)));
  const me = K.me(W, path, m, { signals: [[0, null], [tLeft, 'left'], [m.timeAt(sArc + 16), null]] });
  // eastbound traffic keeps flowing in its own lane; the queue going ahead waits on red
  crossCar(W, 'eb', -LN, null, 400 - 70, 0, 0xeeeeee); crossCar(W, 'eb', -LN, null, 400 - 160, 0, 0x2e7d32); crossCar(W, 'eb', -LN, null, 400 - 250, 0, 0x37474f);
  crossCar(W, 'sb', LN, 400 - stopZ(d), 400 - 80, 999, 0x6d4c41);
  crossCar(W, 'wb', LN, 400 - stopZ(d), 400 - 60, 999, 0x1565c0);
  return { duration: Math.ceil(tOff + 4), focus: me, camera: 'above', overview: { x: -6, z: 10, yaw: 0.6, pitch: 0.62, dist: 46 },
    steps: [
      { t: 0, text: 'You want to turn <b>left</b>. The main light is red.' },
      { t: tLeft, tag: 'MSM', text: 'Mirrors, then signal left in good time.' },
      { t: tF, tag: 'Arrow', text: 'A <b>green filter arrow</b> lights up. You may go in the direction of the arrow, even though the main light is still red.' },
      { t: tF + 3, text: 'Only use the arrow if you are going that way, and only if the way is clear. Watch for pedestrians.' },
      { t: m.timeAt(sArc), text: 'Turn into the left-hand lane of the new road at a safe speed.' },
      { t: tOff, text: 'Traffic going ahead or turning right must still wait for green.' },
    ] };
}

function asl(W) {
  const hw = 4.5, { d } = K.crossroads(W, 0, { hw }); dress(W, hw);
  const L = K.signalSet(W, 0, d, hw), dCar = d + 5, xL = -1.5, xC = -hw + 0.75;
  W.rect(-hw / 2, d + 2.5, hw, 4.7, 0, 0x2e7d32, 2, { color: 0x3d8f45 });
  W.line([-hw, dCar], [0, dCar], 0.3);
  W.line([-hw + 1.5, dCar], [-hw + 1.5, dCar + 50], 0.12);
  const bike = DT.canvasTex('bikedecal', 256, 256, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 12; c.beginPath(); c.arc(70, 160, 46, 0, 7); c.stroke(); c.beginPath(); c.arc(186, 160, 46, 0, 7); c.stroke(); c.beginPath(); c.moveTo(70, 160); c.lineTo(118, 90); c.lineTo(186, 160); c.moveTo(118, 90); c.lineTo(160, 90); c.lineTo(132, 160); c.stroke(); });
  W.decal(bike, -hw / 2, d + 2.5, 270, 3.2, 2.4); W.decal(bike, xC, dCar + 20, 270, 1.3, 1.0);
  const path = K.north(xL, 300), s = (z) => 300 - z;
  const m = DT.motion(DT.mph(25), 0, s(110)).cruiseTo(s(50)).stopAt(s(stopZ(dCar)));
  const tStop = m.t, tG = tStop + 9;
  m.waitUntil(tG + 2.2).accelTo(DT.mph(12), 1.4).cruise(400);
  K.schedule(W, [...L.nb, ...L.sb], [[0, 'red'], [tG - 2, 'redamber'], [tG, 'green']]);
  K.schedule(W, [...L.eb, ...L.wb], [[0, 'green'], [tG - 6, 'amber'], [tG - 3, 'red']]);
  const me = K.me(W, path, m);
  const cp = K.lanePath([[xC, 300], [xC, dCar + 4], [-2.2, d + 1.6], [-2.2, -400]]);
  const sBox = cp.nearestS(-2.2, d + 0.3 + 0.9);
  const cm = DT.motion(5.2, 0, cp.nearestS(xC, 95)).cruiseTo(sBox - 8).stopAt(sBox);
  cm.waitUntil(tG + 0.4).accelTo(5.8, 1.0).cruise(400);
  const cyc = W.actor(K.cyclist({ top: 0xe53935 }), cp, cm);
  crossCar(W, 'eb', -LN * 1.2, null, 400 - 40, 0, 0xeeeeee); crossCar(W, 'wb', LN * 1.2, null, 400 - 90, 0, 0x37474f);
  return { duration: Math.ceil(tG + 10), focus: me, camera: 'above', overview: { x: -2, z: d + 8, yaw: 0.45, pitch: 0.6, dist: 32 },
    steps: [
      { t: 0, text: 'This junction has an <b>advanced stop line</b>: a box for cyclists in front of the traffic.' },
      { t: tStop - 1, tag: 'Red', text: 'At red you must stop at the <b>first</b> white line. Don’t stop in the box.' },
      { t: tStop + 1.5, text: 'A cyclist rides up the cycle lane on your left and into the box. Leave them space.' },
      { t: tG - 2, tag: 'R+A', text: 'Red and amber: stop, get ready.' },
      { t: tG, tag: 'Green', text: 'Green. Give the cyclist time to move off first.' },
      { t: tG + 2.2, text: 'Follow at a safe distance; only overtake when it is safe, leaving at least 5 feet.' },
    ] };
}

window.SCENES = [
  { id: 'seq', title: 'The light sequence', summary: 'Red → red and amber → green → amber → red. <b>Amber means stop</b> unless stopping would be unsafe.', build: sequence },
  { id: 'filter', title: 'Green filter arrow', summary: 'A green arrow lets you go <b>in that direction only</b>, even if the main light is red.', build: filter },
  { id: 'asl', title: 'Advanced stop line', summary: 'At red, stop at the <b>first</b> white line; the box is for cyclists.', build: asl },
];

window.LESSON = {
  id: 'lights',
  lead: 'Traffic lights follow the same sequence everywhere in the UK. Knowing what comes next — and that <b>amber means stop</b> — lets you plan ahead instead of braking hard or racing the lights.',
  keys: [
    ['Red:', 'stop and wait behind the white stop line.'],
    ['Red and amber:', 'still stop. Don’t go until green shows.'],
    ['Green:', 'go if the way is clear. Take care if turning, and give way to pedestrians crossing.'],
    ['Amber:', 'stop at the line — unless you have crossed it or are so close that pulling up might cause a crash.'],
  ],
  body: `
  <h2>The sequence</h2>
  <table class="data">
    <tr><th>Light</th><th>Meaning</th></tr>
    <tr><td>🔴 Red</td><td>Stop. Wait behind the stop line.</td></tr>
    <tr><td>🔴🟠 Red and amber</td><td>Stop. Do not pass through or start until green shows.</td></tr>
    <tr><td>🟢 Green</td><td>You may go on if the way is clear.</td></tr>
    <tr><td>🟠 Amber</td><td>Stop at the stop line. You may go on if the amber appears after you have crossed the line, or you are so close that pulling up might cause a collision.</td></tr>
  </table>
  <div class="cols">
    <div>
      <h3>Green filter arrows</h3>
      <p>A green arrow shows you may go in that direction even if the full green light is not showing. Don’t sit in a lane with a filter if you are going another way — you may block people who could use it.</p>
      <h3>Lights not working</h3>
      <p>If the lights are out of order, treat the junction as an unmarked junction: proceed with great care, and be ready to give way.</p>
    </div>
    <div>
      <h3>Advanced stop lines</h3>
      <p>Some junctions have a box for cyclists in front of the main stop line. At red you must stop at the first white line. If you have already crossed it when the lights turn red, you must stop at the second line. Allow cyclists time and space to move off.</p>
      <h3>Green doesn’t mean “go no matter what”</h3>
      <p>Never go on green if the junction is blocked, or if you would end up stuck across it.</p>
    </div>
  </div>`,
  quiz: [
    { q: 'What comes after red at a set of UK traffic lights?', options: ['Green', 'Amber', 'Red and amber together', 'Flashing amber'], answer: 2, explain: 'Red → red and amber → green → amber → red.' },
    { q: 'The lights turn amber as you approach. You are well back from the line. What should you do?', options: ['Speed up to get through', 'Stop at the stop line', 'Carry on at the same speed', 'Sound your horn'], answer: 1, explain: 'Amber means stop, unless you have crossed the line or are so close that stopping might cause a collision.' },
    { q: 'What does red and amber showing together mean?', options: ['Go if the way is clear', 'Stop — do not go until green shows', 'Proceed with caution', 'The lights are faulty'], answer: 1, explain: 'Red and amber also means stop. Do not pass through or start until green shows.' },
    { q: 'The main light is red but a green arrow pointing left is showing. You want to go ahead. What should you do?', options: ['Go ahead', 'Wait for the main green light', 'Turn left instead', 'Move into the cycle box'], answer: 1, explain: 'A filter arrow only allows traffic going in the direction of the arrow.' },
    { q: 'At an advanced stop line, where must you stop at red?', options: ['In the cycle box', 'At the first white line', 'At the second white line', 'Anywhere before the lights'], answer: 1, explain: 'Rule 178: stop at the first white line; the area between is for cyclists.' },
    { q: 'The lights are green but the junction ahead is blocked. What should you do?', options: ['Go and wait in the junction', 'Wait until there is room to clear the junction', 'Sound your horn', 'Find a way round'], answer: 1, explain: 'Don’t enter a junction unless your exit is clear, even on green.' },
  ],
  sources: [
    ['https://www.gov.uk/guidance/the-highway-code/using-the-road-159-to-203', 'The Highway Code — Traffic lights (rules 175–178)'],
    ['https://www.gov.uk/guidance/the-highway-code/light-signals-controlling-traffic', 'The Highway Code — Light signals controlling traffic'],
  ],
};
})();
