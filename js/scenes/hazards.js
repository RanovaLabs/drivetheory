/* Hazard perception (Highway Code rules 204–225; DVSA hazard perception test). */
(function () {
const K = DT.kit, V30 = DT.mph(30);
/* a pulsing "clue" marker: a ring on the ground plus a label, shown from t0 to t1, following fn() → {x, z} */
function clue(W, txt, t0, t1, fn, color = 0xffb300) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.25, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.renderOrder = 7; W.add(ring);
  const lab = W.label(txt, 0, 3.0, 0, { bg: color === 0xffb300 ? 'rgba(230,140,0,.95)' : 'rgba(198,40,40,.95)', scale: 7.5 });
  W.updaters.push((t, rt) => { const on = t >= t0 && t < t1; ring.visible = lab.visible = on; if (!on) return; const p = fn(t); const k = 1 + 0.25 * Math.sin(rt * 6); ring.scale.set(k, k, k); ring.position.set(p.x, 0.1, p.z); lab.position.set(p.x, 3.0, p.z); });
}

function child(W) {
  const hw = 4.2, zH = -20, xL = -0.8;
  K.street(W, { hw, z0: 320, z1: -420 }); K.town(W, { hw, z0: 300, z1: -400, seed: 41 });
  const xp = -hw + 1.0;
  [80, 66, 40, 26, 12, zH + 5.6, zH - 5.6, -40, -54, -80, -110].forEach((z, i) => K.parked(W, xp, z, 0, { color: [0x37474f, 0xeeeeee, 0x8d6e63, 0x1565c0, 0x455a64, 0x7b8a8b][i % 6] }));
  [100, 70, 20, -30, -70].forEach((z, i) => K.parked(W, hw - 1.0, z, 180, { color: [0x9e9e9e, 0x263238, 0x6d4c41][i % 3] }));
  const path = K.north(xL, 400), s = (z) => 400 - z;
  const zSee = zH + 46, zStop = zH + 9.5;
  const m = DT.motion(V30, 0, s(170)).cruiseTo(s(zSee)).cruise(V30 * 0.75).speedTo(DT.mph(10), 14);
  const tSee = m.timeAt(s(zSee));
  m.stopAt(s(zStop)); const tStop = m.t;
  // ball rolls out between the parked cars, then a child runs after it
  const ball = DT.ball(); const bp = DT.path([[-hw - 1.2, zH], [hw + 2, zH]]);
  W.actor(ball, bp, DT.motion(0, 0, 0).waitUntil(tSee - 0.3).accelTo(3.2, 6).cruise(6.5).speedTo(0, 2.2));
  const cp = DT.path([[-hw - 1.6, zH + 0.3], [-2.0, zH + 0.3], [-hw - 1.6, zH + 0.3]]);
  const tRun = tSee + 1.0, sStopC = hw + 1.6 - 2.0 - 0.05;
  const cm = DT.motion(0, 0, 0).waitUntil(tRun).accelTo(2.6, 5).stopAt(sStopC).waitUntil(tStop + 1.8).accelTo(1.4, 2).cruise(30);
  const kid = W.actor(DT.person({ top: 0xfdd835, legs: 0x1e88e5, scale: 0.68, hair: 0x5d4037 }), cp, cm, { walker: true });
  const tBack = cm.timeAt(cp.length - 0.2);
  m.waitUntil(tBack + 1.5).accelTo(DT.mph(20), 1.6).cruise(400);
  const me = K.me(W, path, m);
  clue(W, 'Clue: ball!', tSee - 0.3, tRun + 0.6, () => ({ x: ball.position.x, z: zH }));
  clue(W, 'Hazard: child', tRun + 0.6, tBack, () => ({ x: kid.x, z: kid.z }), 0xe53935);
  return { duration: Math.ceil(tBack + 6), focus: me, camera: 'above', overview: { target: () => ({ x: -1.2, z: Math.max(me.z - 14, zH - 4) }), yaw: 0.5, pitch: 0.48, dist: 30 },
    steps: [
      { t: 0, text: 'A residential street with cars parked on both sides. 30 mph limit — but is 30 safe here?' },
      { t: 2, text: 'Keep scanning the gaps between parked cars and leave room in case a door opens.' },
      { t: tSee - 0.3, tag: 'Clue', text: 'A <b>ball</b> rolls into the road. Where there’s a ball, a child may follow.' },
      { t: tSee + 0.4, tag: 'Act', text: 'Ease off and <b>cover the brake</b> straight away — that early response is what the hazard perception test scores.' },
      { t: tRun + 0.6, tag: 'Hazard', text: 'A child runs out after it. Because you slowed early, you can stop in plenty of time.' },
      { t: tStop + 0.2, text: 'Wait. Don’t wave them across — let them get back to the pavement.' },
      { t: tBack + 1.5, text: 'They’re safe. Move off carefully: there may be more children.' },
    ] };
}

function bus(W) {
  const zB = -30;
  K.street(W, { z0: 320, z1: -520 }); K.town(W, { z0: 300, z1: -500, seed: 42 });
  W.text('BUS STOP', -K.LN, zB - 6, 0, 2.4, 8);
  W.ribbon([[-K.HW + 0.2, zB + 14], [-K.HW + 0.2, zB - 16]], 0.12, DT.COL.yellow, 3);
  const shelter = new THREE.Group(); const glass = new THREE.MeshStandardMaterial({ color: 0x9ec7d8, transparent: true, opacity: 0.35, roughness: 0.05 });
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 4), glass); back.position.set(-1.2, 1.1, 0); shelter.add(back);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 4.2), DT.lit(0x37474f)); roof.position.set(-0.6, 2.25, 0); shelter.add(roof);
  shelter.position.set(-K.HW - 1.6, 0, zB); W.add(DT.shadows(shelter));
  const xs = -K.HW + 1.35;
  const bp = K.lanePath([[xs, zB + 200], [xs, zB], [-K.LN, zB - 22], [-K.LN, -900]]), bs = (z) => bp.nearestS(xs, z);
  const path = K.north(-K.LN, 400), s = (z) => 400 - z;
  const m = DT.motion(V30, 0, s(200)).cruiseTo(s(zB + 70));
  const tSig = m.timeAt(s(zB + 70)) - 1.2;
  m.speedTo(DT.mph(12), 30); const zWait = zB + 5.5 + 2.15 + 7;
  m.stopAt(s(zWait)); const tStop = m.t;
  const tPull = tStop + 0.8;
  const bm = DT.motion(0, 0, bs(zB)).waitUntil(tPull).accelTo(DT.mph(22), 1.2).cruise(900);
  const busA = W.actor(DT.vehicle({ type: 'bus', color: 0xc62828 }), bp, bm, { signals: [[0, null], [tSig, 'right'], [bm.timeAt(bs(zB) + 26), null]] });
  // follow at a safe distance (about 2 seconds)
  m.waitUntil(tPull + 2.2).accelTo(DT.mph(20), 1.3).cruise(900);
  const me = K.me(W, path, m);
  W.actor(DT.person({ top: 0x6a1b9a, hair: 0xcccccc, stick: true }), DT.path([[-K.HW - 1.4, zB + 1.5], [-K.HW - 1.4, zB + 60]]), DT.motion(0, 0, 0).waitUntil(tSig - 1).accelTo(0.8, 1).cruise(80), { walker: true });
  K.car(W, K.south(K.LN, -520), DT.motion(V30, 0, 520 + zB - V30 * (tStop + 1)).cruise(2000), { color: 0x455a64 });
  clue(W, 'Clue: indicator', tSig, tPull + 1.0, () => ({ x: busA.x, z: busA.z - 4 }));
  return { duration: Math.ceil(tPull + 10), focus: me, camera: 'above', overview: { target: () => ({ x: -1.5, z: Math.max(me.z - 14, Math.min(zB, busA.z) - 6) }), yaw: 0.55, pitch: 0.48, dist: 34 },
    steps: [
      { t: 0, text: 'A bus is stopped at a bus stop ahead. Bus stops are hazards: people get on and off and cross the road.' },
      { t: tSig, tag: 'Clue', text: 'The doors close and the bus <b>signals right</b>. It wants to pull out.' },
      { t: tSig + 1.2, tag: 'Act', text: 'Check your mirrors and slow down. A car is coming the other way, so you couldn’t pass anyway.' },
      { t: tStop, text: 'Give way to buses signalling to pull out from a stop, <b>if you can do so safely</b> (rule 223).' },
      { t: tPull, text: 'The bus moves off.' },
      { t: tPull + 2.2, text: 'Follow it at a safe distance. Expect it to stop again at the next bus stop.' },
    ] };
}

window.SCENES = [
  { id: 'child', title: 'Ball and child', summary: 'Spot the <b>clue</b> (a ball) and act early: the developing hazard is the child who follows it.', build: child },
  { id: 'bus', title: 'Bus pulling out', summary: 'A bus signals to leave its stop: slow down and <b>let it out</b> if it is safe.', build: bus },
];

window.LESSON = {
  id: 'hazards',
  lead: 'A <b>hazard</b> is anything that might make you change speed or direction. Good drivers spot the <b>clues</b> early — a ball, a bus signalling, brake lights ahead — and act before the hazard develops.',
  keys: [
    ['Look well ahead:', 'scan near, middle and far distance, and check your mirrors regularly.'],
    ['Read the clues:', 'children near the road, a parked car with someone inside, a cyclist looking over their shoulder, pedestrians near a bus stop.'],
    ['Act early:', 'ease off, cover the brake, leave more room. Early action is smooth and safe.'],
    ['Expect the unexpected:', 'drive at a speed that lets you stop in the distance you can see to be clear.'],
  ],
  body: `
  <h2>The hazard perception test</h2>
  <div class="cols">
    <div>
      <p>After the multiple-choice questions you watch <b>14 video clips</b> filmed from a driver’s point of view. Each clip has at least one <b>developing hazard</b> — one clip has two. Click as soon as you see a hazard starting to develop.</p>
      <p>You can score up to <b>5 points</b> for each developing hazard: the earlier you respond, the higher your score. The pass mark for cars is <b>44 out of 75</b>.</p>
    </div>
    <div>
      <p>A <b>developing hazard</b> is something that would make you take action, like slowing down or changing direction — not just something you notice. In the ball clip above, the ball is the clue; the child running out is the developing hazard.</p>
      <div class="callout red">Clicking constantly or in a pattern scores <b>zero</b> for that clip. Click when you see a hazard begin, and maybe once more as it develops.</div>
      <p><a href="hazard-practice.html"><b>Try the hazard perception practice clips →</b></a></p>
    </div>
  </div>
  <h2>Common clues</h2>
  <table class="data">
    <tr><th>You see…</th><th>…so be ready for</th></tr>
    <tr><td>Brake lights ahead</td><td>Traffic slowing or stopping</td></tr>
    <tr><td>A ball, or children near the road</td><td>A child running out</td></tr>
    <tr><td>A bus at a stop</td><td>The bus pulling out; people crossing in front of it</td></tr>
    <tr><td>An ice-cream van</td><td>Children crossing without looking</td></tr>
    <tr><td>A parked car with someone in it, or wheels turned</td><td>A door opening, or the car pulling out</td></tr>
    <tr><td>A cyclist looking over their shoulder</td><td>The cyclist moving out or turning right</td></tr>
    <tr><td>A road sign warning of a junction, bend or school</td><td>Vehicles emerging; reduced view; children</td></tr>
  </table>`,
  quiz: [
    { q: 'A ball bounces into the road ahead. What should you do?', options: ['Steer around it', 'Slow down and be ready to stop for a child', 'Sound your horn', 'Keep going — it’s only a ball'], answer: 1, explain: 'A ball is a clue that a child may run out after it.' },
    { q: 'A bus is signalling to pull out from a bus stop. What should you do?', options: ['Speed up to pass it', 'Give way to it if you can do so safely', 'Flash your headlights', 'Sound your horn'], answer: 1, explain: 'Rule 223: give way to buses signalling to pull away from stops, if it is safe.' },
    { q: 'In the hazard perception test, what is the most you can score for each developing hazard?', options: ['3', '5', '10', '1'], answer: 1, explain: 'Up to 5 points for each developing hazard; the earlier you respond, the more you score.' },
    { q: 'What is the pass mark for the car hazard perception test?', options: ['43 out of 50', '44 out of 75', '50 out of 75', '60 out of 75'], answer: 1, explain: '44 out of 75. (The multiple-choice part is 43 out of 50.)' },
    { q: 'You see a parked car with its brake lights on and someone in the driver’s seat. What hazard could develop?', options: ['None', 'The car could pull out or a door could open', 'A cyclist could appear', 'Traffic lights could change'], answer: 1, explain: 'Someone in a parked car may open a door or pull out without seeing you.' },
    { q: 'Why should you leave about a car door’s width when passing parked cars?', options: ['To save fuel', 'In case a door opens or someone steps out', 'To let others overtake you', 'It is the law in all streets'], answer: 1, explain: 'Leave room for a door opening, and watch for pedestrians stepping out between vehicles.' },
  ],
  sources: [
    ['https://www.gov.uk/theory-test/hazard-perception-test', 'GOV.UK — Theory test: hazard perception test'],
    ['https://www.gov.uk/guidance/the-highway-code/using-the-road-159-to-203', 'The Highway Code — Using the road'],
    ['https://www.gov.uk/guidance/the-highway-code/road-users-requiring-extra-care-204-to-225', 'The Highway Code — Road users requiring extra care (rules 204–225)'],
  ],
};
})();
