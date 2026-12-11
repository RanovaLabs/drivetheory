/* Large vehicles, buses and trams (Highway Code rules 221–224). */
(function () {
const K = DT.kit, LN = K.LN, HW = K.HW;

function lorryTurn(W) {
  const zj = -40;
  K.street(W, { z0: 320, z1: -420 }); K.sideRoad(W, 'left', zj, 160);
  K.town(W, { z0: 300, z1: -400, seed: 61, skip: (sx, z) => sx < 0 && Math.abs(z - zj) < 24 });
  // the lorry swings out towards the centre before turning left, using a wide arc
  const R = 9.5, cx = -0.6 - R, cz = zj + LN + R;
  const lp = DT.path([[-LN, 400], [-LN, zj + 50], ...K.lanePath([[-LN, zj + 50], [-0.6, cz + 2]]).p.slice(1), [-0.6, cz], ...DT.arc(cx, cz, R, 0, -90, 0.4), [-600, zj + LN]]);
  const ls = (z) => lp.nearestS(-LN, z), sArcL = lp.nearestS(-0.6, cz);
  const lm = DT.motion(DT.mph(20), 0, ls(115)).cruiseTo(ls(zj + 70)).speedToAt(DT.mph(7), sArcL - 4).cruise(26).speedTo(DT.mph(15), 40).cruise(400);
  const tSig = lm.timeAt(ls(zj + 90)), tArc = lm.timeAt(sArcL);
  const lorry = W.actor(DT.vehicle({ type: 'lorry', color: 0x1565c0, trailer: 0xf2f2f2 }), lp, lm, { signals: [[0, null], [tSig, 'left'], [lm.timeAt(sArcL + 28), null]] });
  // you follow, stop well back while it turns, then go ahead
  const path = K.north(-LN, 400), s = (z) => 400 - z, zHold = zj + 26;
  const m = DT.motion(DT.mph(20), 0, s(115 + 7 + 2.15 + 22)).cruiseTo(s(zj + 92)).stopAt(s(zHold));
  const tClear = lm.timeAt(sArcL + 22);
  m.waitUntil(Math.max(m.t + 1, tClear)).accelTo(DT.mph(25), 1.8).cruise(400);
  const me = K.me(W, path, m);
  return { duration: Math.ceil(tClear + 7), focus: me, camera: 'above', overview: { x: -7, z: zj + 2, yaw: 0.7, pitch: 0.7, dist: 46 },
    steps: [
      { t: 0, text: 'You are following a long lorry. Stay well back — if you can’t see its mirrors, the driver can’t see you.' },
      { t: tSig, tag: 'Signal', text: 'The lorry signals <b>left</b>…' },
      { t: tSig + 2.5, text: '…but moves out towards the centre of the road. Long vehicles need room to get round corners.' },
      { t: tArc - 0.5, tag: 'Wait', text: 'Don’t try to squeeze up the inside: the gap on its left will close as it turns (rule 221).' },
      { t: tArc + 3, text: 'The trailer cuts across the corner, close to the kerb.' },
      { t: tClear, text: 'The lorry is clear of the junction. Carry on ahead.' },
    ] };
}

function blindSpots(W) {
  K.country(W, { z0: 420, z1: -1200, hw: HW, seed: 62 });
  const lp = K.north(-LN, 600), v = DT.mph(40);
  const lm = DT.motion(v, 0, 600 - 160).cruise(3000);
  const lorry = W.actor(DT.vehicle({ type: 'lorry', color: 0xf57c00, trailer: 0xeceff1 }), lp, lm);
  // blind areas around the lorry (UK: driver sits on the right)
  const o = lorry.obj, Lh = 7, mk = (w, l, x, z, op = 0.3) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, l), new THREE.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: op, depthWrite: false })); b.position.set(x, 0.1, z); b.renderOrder = 6; o.add(b); return b; };
  const zones = [mk(2.6, 2.2, 0, -Lh - 1.1), mk(2.2, 9, -2.35, -Lh + 4.5), mk(2.6, 14, 0, Lh + 7), mk(1.4, 3, 2.0, -Lh + 1.5, 0.22)];
  // you: too close behind, then drop back to a safe distance
  const path = K.north(-LN, 600);
  const s0 = 600 - (160 + 7 + 2.15 + 6); // 6 m (about 7 yards) behind the lorry's tail
  const ramp = 30, vB = DT.mph(32);
  const m = DT.motion(v, 0, s0).cruiseFor(5).speedTo(vB, ramp).cruiseFor(6.8).speedTo(v, ramp).cruise(3000);
  const me = K.me(W, path, m);
  const lab = K.dynLabel(W, 9);
  W.updaters.push(() => { const g = (me.z - 2.15) - (lorry.z + 7), sec = g / Math.max(0.1, me.v); lab.position.set(-LN, 6, me.z - g / 2 - 2); lab.set(`${Math.round(DT.toYd(g))} yards · ${sec.toFixed(1)} s`, sec >= 1.95 ? 'rgba(30,142,62,.92)' : 'rgba(198,40,40,.92)'); });
  return { duration: 22, focus: me, camera: 'above', overview: { follow: true, yaw: 0.85, pitch: 0.62, dist: 52, target: () => ({ x: -LN, z: (lorry.z + me.z) / 2 }) },
    steps: [
      { t: 0, text: 'The red areas are the lorry driver’s <b>blind spots</b>: in front, down the left side, and right behind.' },
      { t: 1.5, tag: 'Too close', text: 'You are right behind it, in a blind spot. The driver can’t see you — and you can’t see the road ahead.' },
      { t: 5, tag: 'Drop back', text: 'Ease off and drop back. Rule of thumb: if you can’t see the lorry’s mirrors, its driver can’t see you.' },
      { t: 15.6, tag: '2 s+', text: 'Now at least two seconds back you can see past it, and you’d have time to react if it stopped.' },
      { t: 18, text: 'Overtaking a long vehicle takes much longer than passing a car. Only do it on a long, clear stretch.' },
    ] };
}

window.SCENES = [
  { id: 'turn', title: 'Long lorry turning left', summary: 'Long vehicles swing out before turning. <b>Hang back</b> and never go up the inside.', build: lorryTurn },
  { id: 'blind', title: 'Blind spots', summary: 'If you can’t see the lorry’s mirrors, the driver can’t see you.', build: blindSpots },
];

window.LESSON = {
  id: 'large',
  lead: 'Lorries, buses and coaches are long, heavy and have big blind spots. They need more room at junctions, take longer to stop and to overtake, and their drivers can’t see everything around them.',
  keys: [
    ['Give them room:', 'a long vehicle may move out to the right before turning left, or to the left before turning right. Don’t squeeze past.'],
    ['Blind spots:', 'directly in front, down the passenger (left) side, and right behind. Stay where the driver can see you.'],
    ['Following:', 'keep well back so you can see the road ahead and the driver can see you in the mirrors.'],
    ['Buses:', 'give way to buses signalling to pull out from stops if it is safe. Watch for passengers crossing in front of them.'],
  ],
  body: `
  <h2>Sharing the road with big vehicles</h2>
  <div class="cols">
    <div>
      <h3>Overtaking a large vehicle</h3>
      <p>Drop back before you overtake so you can see further ahead. Lorries are long — you need a much longer clear stretch than for a car. Expect turbulence and spray (in the wet) as you pass.</p>
      <h3>Being overtaken</h3>
      <p>When a long vehicle overtakes you, help by keeping a steady speed and leaving a gap for it to move back in.</p>
    </div>
    <div>
      <h3>Trams</h3>
      <p>Trams can’t steer round you and move quietly. Never drive on tram lanes marked for trams only, take care crossing tram tracks (especially on two wheels or in the wet), and never park where you would block a tram.</p>
      <h3>Hills and stopping</h3>
      <p>Heavy vehicles are slow uphill and need much longer to stop. Don’t cut in front of them at junctions or roundabouts.</p>
    </div>
  </div>`,
  quiz: [
    { q: 'A long lorry ahead is signalling left but has moved out to the right. What should you do?', options: ['Overtake on the left', 'Hang back and give it room to turn', 'Sound your horn', 'Overtake on the right'], answer: 1, explain: 'Rule 221: large vehicles may need to swing out to turn. Don’t try to pass on the inside.' },
    { q: 'You are following a lorry. Why should you keep well back?', options: ['To save fuel', 'So you can see the road ahead and the driver can see you', 'To let cars overtake you', 'Lorries are always slow'], answer: 1, explain: 'Being too close puts you in the driver’s blind spot and blocks your view ahead.' },
    { q: 'Where are a lorry driver’s main blind spots?', options: ['Only behind', 'In front, down the passenger side, and behind', 'Only the driver’s side', 'There are none with modern mirrors'], answer: 1, explain: 'Close in front of the cab, down the nearside, and directly behind are hard for the driver to see.' },
    { q: 'A bus at a stop is signalling to pull out. What should you do?', options: ['Overtake quickly', 'Give way to it if it is safe', 'Flash your lights to hurry it', 'Stop and wave it out'], answer: 1, explain: 'Rule 223: give way to buses signalling to pull away from stops, if it is safe.' },
    { q: 'Why is overtaking a lorry harder than overtaking a car?', options: ['Lorries are faster', 'Lorries are longer, so you need more time and space', 'It is illegal to overtake lorries', 'Lorries never move left'], answer: 1, explain: 'You need a much longer clear stretch of road.' },
    { q: 'What should you do when crossing tram lines?', options: ['Cross them at a shallow angle on a bike', 'Take care, especially in the wet; cross at a sharp angle', 'Drive along them', 'Stop on them to let trams pass'], answer: 1, explain: 'Tram lines are slippery in the wet; cross them carefully and never stop on them.' },
  ],
  sources: [
    ['https://www.gov.uk/guidance/the-highway-code/road-users-requiring-extra-care-204-to-225', 'The Highway Code — Other road users: large vehicles, buses and trams (rules 221–224)'],
    ['https://www.gov.uk/guidance/the-highway-code/using-the-road-159-to-203', 'The Highway Code — Turning left (rule 182)'],
  ],
};
})();
