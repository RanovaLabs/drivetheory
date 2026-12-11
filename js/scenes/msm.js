/* Mirrors – signal – manoeuvre (Highway Code rules 159–161). */
(function () {
const K = DT.kit, LN = K.LN, HW = K.HW, V30 = DT.mph(30);

function movingOff(W) {
  K.street(W, { z0: 260, z1: -420 }); K.town(W, { z0: 230, z1: -380 });
  const xp = -HW + 1.0; // parked against the kerb
  const path = K.lanePath([[xp, 0], [xp, -3], [-LN, -26], [-LN, -500]]);
  const tGo = 9.2;
  const m = DT.motion(0, 0, 0).waitUntil(tGo).accelTo(DT.mph(20), 1.7).cruise(400);
  const me = K.me(W, path, m, { signals: [[0, null], [7.6, 'right'], [12.2, null]] });
  // a car comes up behind and passes — you must let it go
  const op = K.north(-0.4, 300), v = DT.mph(28), tPass = 5.2;
  K.car(W, op, DT.motion(v, 0, 300 - 2 - v * tPass).cruise(800), { color: 0xeeeeee });
  K.car(W, K.south(LN, -420), DT.motion(V30, 0, 160).cruise(900), { color: 0x2e7d32 });
  K.parked(W, xp, 14, 0, { color: 0x37474f }); K.parked(W, xp, 40, 0, { color: 0x8d6e63 });
  K.mirrors(W, me, [[1.2, 3.2, 'mirrors'], [3.2, 4.8, 'blindR'], [6.0, 7.2, 'mirrors'], [7.2, 7.6, 'blindR'], [8.4, 9.2, 'blindR']]);
  return { duration: 17, focus: me, camera: 'above', overview: { x: -2, z: 6, yaw: 0.55, pitch: 0.62, dist: 34 },
    steps: [
      { t: 0, text: 'You are parked at the kerb. Engine on, in first gear, handbrake still on.' },
      { t: 1.2, tag: 'M', text: '<b>Mirrors</b>: check the interior mirror, then the right door mirror (blue areas).' },
      { t: 3.2, tag: 'Look', text: 'Mirrors miss the <b>blind spot</b> (red). Look over your right shoulder before moving off.' },
      { t: 4.2, text: 'A car is coming. Wait — moving off now would make it brake or swerve.' },
      { t: 6.0, tag: 'M', text: 'It has passed. Check the mirrors again: all clear.' },
      { t: 7.6, tag: 'S', text: '<b>Signal</b> right if it would help anyone: another driver, a cyclist or a pedestrian.' },
      { t: 8.4, tag: 'Look', text: 'One last look over your right shoulder, just before you go.' },
      { t: tGo, tag: 'M', text: '<b>Manoeuvre</b>: handbrake off, move off smoothly and join the lane.' },
      { t: 12.2, text: 'Cancel the signal once you are in position.' },
    ] };
}

function turnLeft(W) {
  const zj = -40;
  K.street(W, { z0: 300, z1: -420 });
  K.sideRoad(W, 'left', zj, 140);
  K.town(W, { z0: 260, z1: -380, skip: (sx, z) => sx < 0 && Math.abs(z - zj) < 22 });
  for (let x = -40; x > -150; x -= 14) { W.house(x, zj - 16, 0, { w: 9, d: 8 }); W.house(x - 6, zj + 16, 180, { w: 9, d: 8 }); }
  W.sign(DT.SIGN.text('jn', [{ t: 'Elm Road', size: 64 }], '#fff', '#111', 512, 160), -HW - 4.5, zj + 9, 0, { w: 1.6, ph: 0.5, h: 1.0 });
  const path = K.leftTurn(zj, 6), cz = zj + LN + 6, sArc = path.nearestS(-LN, cz);
  const s = (z) => path.nearestS(-LN, z);
  const m = DT.motion(V30, 0, s(170)).cruiseTo(s(22)).speedToAt(DT.mph(12), sArc - 7).stopAt(sArc - 0.5);
  const tStop = m.t;
  // a pedestrian walking north along the pavement reaches the side road and starts to cross as you arrive
  const xw = -5.3, vw = 1.35, sKerb = 30 - 7.6, sFar = 30 + HW + 0.6;
  const s0w = sKerb - vw * (tStop - 2.2);
  const ped = K.walker(W, [[xw, zj + 30], [xw, zj - 60]], { top: 0x7b1fa2 }, () => DT.motion(vw, 0, s0w).cruise(300));
  const tGo = ped.m.timeAt(sFar) + 0.3;
  m.waitUntil(tGo).accelTo(DT.mph(10), 1.6).cruise(20).speedTo(DT.mph(20), 40).cruise(300);
  const tM = m.timeAt(s(75)), tS = m.timeAt(s(52)), tP = m.timeAt(s(38)), tSp = m.timeAt(s(23)), tL = m.timeAt(sArc - 12);
  const tOut = m.timeAt(sArc + 18);
  const me = K.me(W, path, m, { signals: [[0, null], [tS, 'left'], [tOut, null]] });
  K.mirrors(W, me, [[tM, tM + 1.6, 'mirrors'], [tL + 0.6, tL + 1.6, 'blindL']]);
  K.car(W, K.south(LN, -420), DT.motion(V30, 0, 120).cruise(900), { color: 0xf5f5f5 });
  const fm = DT.motion(V30, 0, s(250)).cruiseTo(s(55)).stopAt(sArc - 7.4);
  fm.waitUntil(Math.max(fm.t, tGo + 1.8)).accelTo(DT.mph(10), 1.6).cruise(20).speedTo(DT.mph(20), 40).cruise(300);
  K.car(W, path, fm, { color: 0x546e7a, signals: [[0, null], [fm.timeAt(s(40)), 'left'], [fm.timeAt(sArc + 18), null]] });
  return { duration: Math.ceil(tOut + 3), focus: me, camera: 'above', overview: { x: -5, z: zj + 6, yaw: 0.75, pitch: 0.62, dist: 38 },
    steps: [
      { t: 0, text: 'You want to turn left into Elm Road. Use the full routine: <b>M–S–M</b>, and inside the manoeuvre <b>P–S–L</b>.' },
      { t: tM, tag: 'M', text: '<b>Mirrors</b>: interior mirror, then the left door mirror for cyclists coming up on your left.' },
      { t: tS, tag: 'S', text: '<b>Signal</b> left in good time — not so early it could be confused with an earlier turning.' },
      { t: tP, tag: 'P', text: '<b>Position</b>: keep well to the left.' },
      { t: tSp, tag: 'S', text: '<b>Speed</b>: brake gently and pick the right gear for the turn.' },
      { t: tL, tag: 'L', text: '<b>Look</b> into the new road, and check the left blind spot for cyclists.' },
      { t: tStop - 0.6, text: 'Someone has started to cross Elm Road. You <b>must give way</b> to people crossing the road you are turning into (rule H2).' },
      { t: tGo, tag: 'M', text: 'Clear. Make the turn at a walking pace, staying on your side of the new road.' },
      { t: tOut, text: 'Signal off. Check your mirrors and build up speed.' },
    ] };
}

window.SCENES = [
  { id: 'off', title: 'Moving off', summary: 'Mirrors, <b>blind spot</b>, signal if it helps, then go — only when it is safe.', build: movingOff },
  { id: 'left', title: 'Turning left', summary: 'Mirrors – signal – manoeuvre, with <b>position – speed – look</b> as you turn.', build: turnLeft },
];

window.LESSON = {
  id: 'msm',
  lead: 'Every time you change speed or direction you follow the same routine: <b>Mirrors – Signal – Manoeuvre</b>. It makes sure you know what is around you before you act, and that other road users know what you are about to do.',
  keys: [
    ['Mirrors:', 'check them early, so you know where everyone is and how fast they are going.'],
    ['Signal:', 'if it would help someone — a driver, a cyclist, a pedestrian — signal clearly and in good time.'],
    ['Manoeuvre:', 'Position, Speed, Look. Get into position, slow to the right speed, then look before you commit.'],
    ['Blind spots:', 'mirrors cannot show everything. Look over your shoulder before moving off or changing lanes.'],
  ],
  body: `
  <h2>The routine in detail</h2>
  <div class="cols">
    <div>
      <h3>Mirrors</h3>
      <p>Use your mirrors often, and always before you signal, change direction or change speed. Ask yourself what the people behind you will do and whether your plan will make anyone brake or swerve.</p>
      <h3>Signal</h3>
      <p>A signal warns others and tells them what you plan to do. Give it in good time, make sure it isn't misleading (for example, signalling just before a side road you don't mean to take) and cancel it afterwards. A signal never gives you the right to go: you still have to make sure it is safe.</p>
    </div>
    <div>
      <h3>Manoeuvre: Position, Speed, Look</h3>
      <p><b>Position</b> the car correctly for the turn or lane. Adjust your <b>speed</b> and choose the gear. <b>Look</b> into the road or space you are moving into, then decide whether to go or wait.</p>
      <h3>Blind spots</h3>
      <p>The areas just behind your shoulders are not covered by the mirrors. A cyclist or motorcyclist can easily be there. Take a quick sideways look before you move off, change lanes or join a road.</p>
    </div>
  </div>
  <div class="callout">Your driving examiner watches for <b>timing</b>: mirrors before the signal, and the signal before you slow down or turn. Doing them in the wrong order is a common fault.</div>`,
  quiz: [
    { q: 'What is the correct order before you change direction?', options: ['Signal, mirrors, manoeuvre', 'Mirrors, signal, manoeuvre', 'Manoeuvre, mirrors, signal', 'Mirrors, manoeuvre, signal'], answer: 1, explain: 'Mirrors first, so you know it is safe to signal; then signal; then manoeuvre (rule 161).' },
    { q: 'Why should you look over your shoulder before moving off?', options: ['To check the car behind is parked', 'To check the blind spot your mirrors cannot see', 'To check your passenger', 'It is not needed if you use your mirrors'], answer: 1, explain: 'Mirrors leave blind spots, where a cyclist or motorcyclist may be hidden.' },
    { q: 'What does PSL stand for inside the manoeuvre?', options: ['Park, Steer, Leave', 'Position, Speed, Look', 'Pause, Signal, Look', 'Pull, Slow, Lean'], answer: 1, explain: 'Position, Speed, Look: get in the right place, at the right speed, and look before committing.' },
    { q: 'You signal left to turn. Does that give you priority?', options: ['Yes, everyone must let you go', 'Only over cyclists', 'No, a signal only tells others what you plan to do', 'Only at junctions'], answer: 2, explain: 'A signal does not give you priority. Make sure it is safe before you act.' },
    { q: 'You are turning left. A pedestrian is crossing the road you are turning into. What should you do?', options: ['Sound your horn', 'Give way to them', 'Turn quickly before they reach the middle', 'Flash your headlights'], answer: 1, explain: 'Give way to pedestrians crossing or waiting to cross the road you are turning into (Highway Code rule H2).' },
    { q: 'When might a signal be misleading?', options: ['When you signal just before a side road you are not taking', 'When you cancel it after turning', 'When you signal in good time', 'When there is nobody about'], answer: 0, explain: 'Signalling left just before an earlier side road could make someone think you are turning there.' },
  ],
  sources: [
    ['https://www.gov.uk/guidance/the-highway-code/general-rules-techniques-and-advice-for-all-drivers-and-riders-103-to-158', 'The Highway Code — General rules for drivers (rules 103–158), signals'],
    ['https://www.gov.uk/guidance/the-highway-code/using-the-road-159-to-203', 'The Highway Code — Using the road (rules 159–161 and H2)'],
  ],
};
})();
