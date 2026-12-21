/* Breakdowns and incidents (Highway Code rules 274–287, Annex 7 first aid). */
(function () {
const K = DT.kit, LN = K.LN, HW = K.HW, C = DT.COL;

/* a person who gets out of a stopped car at tOut; hidden until then */
function getOut(W, a, tOut) { W.updaters.push((t) => { a.obj.visible = t >= tOut; }); return a; }

function roadside(W) {
  K.country(W, { z0: 700, z1: -700, hw: HW, seed: 111 });
  const xIn = -HW + 1.05, zStop = 0, zTri = zStop + 2.15 + 45; // 45 metres (49 yards) behind the back of the car
  const path = K.lanePath([[-LN, 700], [-LN, zStop + 42], [xIn, zStop + 14], [xIn, -700]]), s = (x, z) => path.nearestS(x, z);
  const m = DT.motion(DT.mph(30), 0, s(-LN, 130)).cruiseTo(s(-LN, 60)).speedToAt(DT.mph(10), s(xIn, zStop + 12)).stopAt(s(xIn, zStop));
  const tStop = m.t; m.wait(200);
  const me = K.me(W, path, m, { signals: [[0, null], [1.2, 'left'], [tStop - 0.3, 'hazard']] });
  K.mirrors(W, me, [[0.2, 1.4, 'mirrors']]);
  // you get out of the passenger (kerb) side, walk back along the verge and place the triangle
  const tOut = tStop + 2.5, xV = -HW - 1.25, v = 1.9;
  const wk = K.walker(W, [[xIn - 1.15, zStop + 0.3], [xV, zStop + 2.5], [xV, zTri - 0.5], [-HW + 0.45, zTri], [xV - 0.2, zTri - 1.2], [xV - 0.3, zTri - 6]],
    { top: 0xf2c200, hiVis: true }, (p) => DT.motion(0, 0, 0).waitUntil(tOut).accelTo(v, 1.2).cruiseTo(p.length - 0.8).stopAt(p.length));
  getOut(W, wk, tOut);
  const tPlace = wk.m.timeAt(DT.path([[xIn - 1.15, zStop + 0.3], [xV, zStop + 2.5], [xV, zTri - 0.5], [-HW + 0.45, zTri]]).length);
  const tri = K.warningTriangle(W, -HW + 0.45, zTri, 0);
  W.updaters.push((t) => { tri.visible = t >= tOut + 0.4; if (t < tPlace) { tri.position.set(wk.x + 0.32, 0.45, wk.z); tri.scale.setScalar(0.85); } else { tri.position.set(-HW + 0.45, 0, zTri); tri.scale.setScalar(1); } });
  K.callouts(W, [[tPlace, 999, 'Warning triangle', -HW + 0.45, 0.6, zTri, 0xff5252]], 10);
  const lab = K.dynLabel(W, 14);
  W.updaters.push((t) => { lab.visible = t >= tPlace; lab.position.set(-HW + 0.4, 3.2, (zStop + 2.15 + zTri) / 2); lab.set('45 metres · 49 yards', 'rgba(198,40,40,.92)'); });
  for (let z = zStop + 2.4; z < zTri; z += 1.5) { const d = K.zone(W, -HW + 0.45, z, 0.16, 0.7, 0xffffff, 0.6, 0.02); W.updaters.push((t) => { d.visible = t >= tPlace; }); }
  // a driver coming up behind sees the triangle early and gives the car plenty of room
  const tPass = tPlace + 7, pp = K.lanePath([[-LN, 1200], [-LN, zTri + 70], [LN - 0.35, zStop + 28], [LN - 0.35, zStop - 14], [-LN, zStop - 50], [-LN, -1200]]), ps = (x, z) => pp.nearestS(x, z);
  const v50 = DT.mph(50), sAt = ps(-LN, zTri + 260);
  const om = DT.motion(v50, tPass - 260 / v50 - 4.5, sAt).cruiseTo(ps(-LN, zTri + 120)).speedTo(DT.mph(30), 90).cruise(70).speedTo(DT.mph(45), 90).cruise(2000);
  K.car(W, pp, om, { color: 0x2e5fa8, signals: [[0, null], [om.timeAt(ps(-LN, zTri + 90)), 'right'], [om.timeAt(ps(LN - 0.35, zStop + 30)), null]] });
  const tCar = om.timeAt(ps(-LN, zTri + 40));
  return { duration: Math.ceil(Math.max(tCar + 6, wk.m.t + 2)), focus: me, camera: 'above', behind: false, // the triangle goes down behind the car
    overview: { target: (t) => t < tOut ? { x: me.x, z: me.z + 6 } : { x: -2, z: DT.lerp(zStop + 8, (zStop + zTri) / 2, DT.smoothstep(tOut, tOut + 6, t)) }, yaw: (t) => t < tOut ? 0.95 : 1.2, pitch: (t) => t < tOut ? 0.55 : 0.78, dist: (t) => t < tOut ? 32 : 50 },
    steps: [
      { t: 0, text: 'Your car starts to lose power on a country road. Don’t stop in the road if you can help it.' },
      { t: 1.2, tag: 'MSM', text: 'Mirrors and signal left. Pull in as far to the left as you safely can — not on a bend or the brow of a hill.' },
      { t: tStop, tag: 'Hazards', text: 'Stopped. Switch on your <b>hazard warning lights</b> so others can see you are a hazard.' },
      { t: tOut, tag: 'Out', text: 'Everyone gets out on the side away from traffic. Wear something bright if you have it.' },
      { t: tOut + 4, text: 'Walk back along the verge, carrying the warning triangle facing the traffic.' },
      { t: tPlace, tag: 'Triangle', text: 'Place the triangle at least <b>45 metres (49 yards)</b> behind the car, on the same side of the road.' },
      { t: tPlace + 2.2, text: 'Then keep well away from the road while you wait or call for help. Approaching drivers get early warning.' },
      { t: Math.max(tCar - 1, tPlace + 5), text: 'Another driver sees the triangle and the hazard lights in good time, slows and gives the car plenty of room.' },
    ] };
}

/* three-lane motorway with a hard shoulder (northbound carriageway on the west side) */
function motorwayBase(W, ZN, ZS) {
  for (const s of [-1, 1]) {
    W.ribbon([[s * 8.875, ZN], [s * 8.875, ZS]], 14.75, C.road, 2);
    W.dash([[s * 5.65, ZN], [s * 5.65, ZS]], 0.15, 2, 7); W.dash([[s * 9.3, ZN], [s * 9.3, ZS]], 0.15, 2, 7);
    W.line([s * 2.0, ZN], [s * 2.0, ZS], 0.15); W.line([s * 12.95, ZN], [s * 12.95, ZS], 0.2);
  }
  W.ribbon([[0, ZN], [0, ZS]], 3.0, C.island, 3); W.barrier([[0, ZN], [0, ZS]]);
  W.ribbon([[-19.5, ZN], [-19.5, ZS]], 6.5, C.verge, 1); W.barrier([[-17.2, ZN], [-17.2, ZS]]);
  W.trees(220, -130, 130, ZS, ZN, (x) => Math.abs(x) > 26, 112);
}
function hardShoulder(W) {
  const ZN = 900, ZS = -1400, L1 = -11.125, L2 = -7.475, L3 = -3.825, HS = -15.0;
  motorwayBase(W, ZN, ZS);
  const zStop = 0, path = K.lanePath([[L1, ZN + 300], [L1, zStop + 300], [HS, zStop + 210], [HS, ZS]]), s = (x, z) => path.nearestS(x, z);
  const m = DT.motion(DT.mph(60), 0, s(L1, zStop + 520)).cruiseTo(s(HS, zStop + 200)).speedTo(DT.mph(30), 120).speedToAt(DT.mph(8), s(HS, zStop + 8)).stopAt(s(HS, zStop));
  const tStop = m.t; m.wait(300);
  const tSig = m.timeAt(s(L1, zStop + 420));
  const me = K.me(W, path, m, { signals: [[0, null], [tSig, 'left'], [tStop - 0.3, 'hazard']] });
  K.mirrors(W, me, [[tSig - 1.6, tSig, 'mirrors']]);
  const tOut = tStop + 2.5;
  const wk = K.walker(W, [[HS - 1.15, zStop + 0.2], [-16.6, zStop + 1.5], [-17.9, zStop + 3.5], [-20.5, zStop + 14], [-21.5, zStop + 22]],
    { top: 0xf2c200, hiVis: true }, (p) => DT.motion(0, 0, 0).waitUntil(tOut).accelTo(1.5, 1).cruiseTo(p.length - 0.8).stopAt(p.length));
  getOut(W, wk, tOut);
  // traffic keeps flowing at speed past the hard shoulder
  const lane = (x) => DT.path([[x, ZN + 2400], [x, ZS - 900]]);
  // [lane, mph, type, colour, z at t = 0] — you start at z = 520 in lane 1 at 60 mph
  const flow = [[L1, 56, 'lorry', 0xe0e0e0, 700], [L1, 66, 'car', 0x37474f, 620], [L1, 64, 'van', 0xffffff, 380], [L2, 66, 'car', 0x1565c0, 540], [L2, 68, 'car', 0xb0bec5, 700], [L2, 64, 'lorry', 0x2e7d32, 460],
    [L3, 72, 'car', 0x212121, 600], [L3, 70, 'car', 0x8e2424, 820], [L2, 62, 'lorry', 0x5d4037, 1000], [L1, 58, 'lorry', 0x90a4ae, 1150], [L3, 70, 'car', 0xeeeeee, 1250],
    [L1, 60, 'van', 0xc62828, 1480], [L2, 68, 'car', 0x455a64, 1560], [L3, 72, 'car', 0x0d47a1, 1700], [L1, 56, 'lorry', 0xf5f5f5, 1820], [L2, 66, 'car', 0x9e9e9e, 1950], [L3, 70, 'car', 0x263238, 2150], [L1, 62, 'car', 0x6d4c41, 2250], [L2, 60, 'lorry', 0x1b5e20, 2400], [L3, 71, 'car', 0xb71c1c, 2600], [L1, 58, 'lorry', 0x424242, 2750], [L2, 67, 'car', 0xe0e0e0, 2900]];
  for (const [x, mph, type, color, z0] of flow) { const p = lane(x); W.actor(DT.vehicle({ type, color }), p, DT.motion(DT.mph(mph), 0, p.nearestS(x, z0))); }
  for (const [x, mph, z, c] of [[-L1, 62, -200, 0xcccccc], [-L2, 68, -600, 0x3b6ea5], [-L3, 70, 100, 0x222222]]) { const p = DT.path([[x, ZS - 900], [x, ZN + 900]]); W.actor(DT.vehicle({ color: c }), p, DT.motion(DT.mph(mph), 0, p.nearestS(x, z))); }
  const lab = W.label('Behind the barrier', -21.5, 3.2, zStop + 22, { bg: 'rgba(30,142,62,.92)', scale: 7 });
  W.updaters.push((t) => { lab.visible = t >= wk.m.t - 0.5; });
  return { duration: Math.ceil(wk.m.t + 7), focus: me, camera: 'above',
    overview: { target: (t) => t < tOut ? { x: me.x + 3, z: me.z - 10 } : { x: -15, z: zStop + 8 }, yaw: -2.3, pitch: (t) => t < tOut ? 0.5 : 0.6, dist: (t) => t < tOut ? 60 : 44 },
    steps: [
      { t: 0, text: 'A warning light comes on and the engine starts to fail on the motorway.' },
      { t: tSig - 1.6, tag: 'MSM', text: 'Check your mirrors, signal left and move onto the <b>hard shoulder</b> — or leave at the next exit if you can.' },
      { t: m.timeAt(s(HS, zStop + 200)), text: 'Slow down on the hard shoulder and stop as far to the left as you can, with the wheels turned to the left.' },
      { t: tStop, tag: 'Hazards', text: 'Switch on your <b>hazard warning lights</b> (and sidelights at night or in poor visibility).' },
      { t: tOut, tag: 'Out', text: 'Get out by the <b>left-hand door</b> and make sure your passengers do the same. Leave animals in the car.' },
      { t: tOut + 4, text: 'Go behind the barrier, well away from the traffic. Don’t try even simple repairs.' },
      { t: wk.m.t, tag: 'Call', text: 'Call for help: an emergency phone or your mobile. <b>Never</b> put a warning triangle on a motorway.' },
    ] };
}

window.SCENES = [
  { id: 'roadside', title: 'Breakdown on an ordinary road', summary: 'Hazard lights on, then a warning triangle at least <b>49 yards (45 metres)</b> behind.', build: roadside },
  { id: 'motorway', title: 'Breakdown on a motorway', summary: 'Hard shoulder, left-hand door, <b>behind the barrier</b>. No warning triangle.', build: hardShoulder },
];

window.LESSON = {
  id: 'incidents',
  lead: 'Breakdowns and crashes happen to every driver sooner or later. The aim is simple: <b>get yourself and others out of danger, warn other traffic, and get help</b> — in that order.',
  keys: [
    ['Hazard lights:', 'use them when your vehicle is stopped and causing an obstruction — or briefly on a motorway to warn of a hazard ahead.'],
    ['Warning triangle:', 'at least 49 yards (45 metres) behind your vehicle, on the same side of the road. Never on a motorway.'],
    ['Motorway:', 'hard shoulder or emergency area, out by the left door, wait behind the barrier and away from traffic.'],
    ['At a crash:', 'make the area safe first — warn traffic, switch off engines, no smoking — then call 999 or 112.'],
  ],
  body: `
  <h2>Where you break down changes what you do</h2>
  <table class="data">
    <tr><th>Where</th><th>What to do</th></tr>
    <tr><td>Ordinary road</td><td>Pull off the road if possible. Hazard lights on. Triangle at least 49 yards (45 metres) behind, unless that would be unsafe. Keep away from traffic.</td></tr>
    <tr class="hl"><td>Motorway with a hard shoulder</td><td>Stop on the hard shoulder, far left, wheels turned left. Out by the left door. Wait behind the barrier. Use an emergency phone or mobile.</td></tr>
    <tr><td>Motorway with no hard shoulder</td><td>Try to reach an <b>emergency area</b> (orange surface, blue sign). If you stop in a live lane and can’t get out safely, keep your seat belt on, hazard lights on, and call 999.</td></tr>
    <tr><td>Level crossing</td><td>Get everyone out and clear of the crossing, phone the signal operator, and move the vehicle only if there is time.</td></tr>
  </table>
  <div class="cols">
    <div>
      <h3>Red X signs</h3>
      <p>A red X above a lane means it is closed — often to protect a broken-down vehicle or people working. You must not drive in that lane.</p>
      <h3>Rejoining the motorway</h3>
      <p>Build up speed on the hard shoulder and watch for a safe gap. Remember other vehicles may be stopped on it.</p>
    </div>
    <div>
      <h3>First aid: DR ABC</h3>
      <p><b>D</b>anger — make sure you are safe. <b>R</b>esponse — try to get one. <b>A</b>irway — keep it open. <b>B</b>reathing — check for normal breathing. <b>C</b>ompressions — if not breathing, start CPR: about 2 inches deep at 100–120 a minute.</p>
      <p>Don’t move casualties unless they are in danger, and don’t remove a motorcyclist’s helmet unless it is essential. Cool burns with clean, cool water for at least 10 minutes.</p>
    </div>
  </div>`,
  quiz: [
    { q: 'You break down on a two-way road. How far behind your vehicle should you place a warning triangle?', options: ['At least 5 yards', 'At least 49 yards (45 metres)', 'At least 150 yards', 'Next to the car'], answer: 1, explain: 'Rule 274: place it at least 45 metres (49 yards) behind your vehicle on the same side of the road.' },
    { q: 'Where should you never use a warning triangle?', options: ['On a country road', 'On a motorway', 'In a lay-by', 'On a bend'], answer: 1, explain: 'Rule 274: do not use a warning triangle on a motorway — walking on the hard shoulder is too dangerous.' },
    { q: 'Your car breaks down on a motorway with a hard shoulder. Where should you wait?', options: ['In the car with your seat belt on', 'Behind the barrier, away from the traffic', 'Next to the car on the hard shoulder', 'In front of the car'], answer: 1, explain: 'Rule 275: get out by the left-hand door and wait well away from the carriageway and hard shoulder.' },
    { q: 'What does a red X above a motorway lane mean?', options: ['Slow down', 'The lane is closed — don’t drive in it', 'Lorries only', 'An exit is coming up'], answer: 1, explain: 'A red X shows a lane closure. Driving in it is an offence.' },
    { q: 'You arrive first at a crash. What should you do first?', options: ['Move the injured to the side of the road', 'Make sure the area is safe and warn other traffic', 'Give everyone a drink', 'Take photos'], answer: 1, explain: 'Rule 283: use hazard lights, warn other traffic, switch off engines and stop anyone smoking. Then call 999 or 112.' },
    { q: 'A motorcyclist is injured and unconscious. Should you remove their helmet?', options: ['Yes, always', 'Only if it is essential, for example to keep their airway open', 'Yes, so they can breathe', 'Only if they ask'], answer: 1, explain: 'Rule 283: don’t remove a motorcyclist’s helmet unless it is essential.' },
  ],
  sources: [
    ['https://www.gov.uk/guidance/the-highway-code/breakdowns-and-incidents-274-to-287', 'The Highway Code — Breakdowns and incidents (rules 274–287)'],
    ['https://www.gov.uk/guidance/the-highway-code/annex-7-first-aid-on-the-road', 'The Highway Code — Annex 7: First aid on the road'],
  ],
};
})();
