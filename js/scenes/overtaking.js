/* Overtaking (Highway Code rules 162–169, 129, 163). */
(function () {
const K = DT.kit, LN = K.LN;

const overtakeRun = K.overtake;

function tractor(W) {
  K.country(W, { z0: 400, z1: -1100, seed: 8 });
  W.sign(DT.SIGN.nsl(), -K.HW - 1.5, 360, 0, { w: 0.75 });
  const vS = DT.mph(15), tOut = 9.5;
  const r = overtakeRun(W, { make: K.tractor, vSlow: vS, zSlow0: 200, xSlow: -LN, gap0: 18, tOut, vPass: DT.mph(48), acc: 2.1, xFollow: -LN, xPass: LN, outLen: 28, inLen: 40, clear: 16 });
  const me = K.me(W, r.path, r.m, { signals: [[0, null], [tOut - 1.6, 'right'], [r.tIn + 0.6, null]] });
  // oncoming traffic: one passes before you go, the next is far enough away
  K.car(W, K.south(LN, -1100), DT.motion(DT.mph(50), 0, 1100 + (r.zL0 - 22.4 * 5.2) - 0).cruise(3000), { color: 0x263238 });
  const tMeet2 = r.tIn + 6;
  const zMe2 = -(r.m.at(tMeet2).s - r.m.at(0).s) + r.zL0;
  K.car(W, K.south(LN, -1400), DT.motion(DT.mph(50), 0, 1400 + zMe2 - 22.4 * tMeet2).cruise(3000), { color: 0xeeeeee });
  K.mirrors(W, me, [[tOut - 3.4, tOut - 1.8, 'mirrors'], [tOut - 0.6, tOut, 'blindR'], [r.tBack - 1.2, r.tBack, 'mirrors']]);
  return { duration: Math.ceil(r.tIn + 6), focus: me, camera: 'above', overview: { follow: true, yaw: 0.5, pitch: 0.55, dist: 48 },
    steps: [
      { t: 0, text: 'A tractor doing 15 mph on a country road. Stay well back so you can see past it.' },
      { t: 2.5, tag: '?', text: 'Before overtaking ask: is it <b>necessary</b>, is it <b>legal</b>, is it <b>safe</b>?' },
      { t: 4, text: 'A car is coming the other way. Not safe yet — wait.' },
      { t: tOut - 3.4, tag: 'M', text: 'The road ahead is clear and straight. <b>Mirrors</b>: is anyone already overtaking you?' },
      { t: tOut - 1.6, tag: 'S', text: '<b>Signal</b> right to tell others you are moving out.' },
      { t: tOut, tag: 'M', text: 'Final look, then move out and accelerate briskly past. Don’t exceed the speed limit.' },
      { t: tOut + 2.5, text: 'Give the tractor at least as much room as you would a car.' },
      { t: r.tBack - 1.2, tag: 'M', text: 'Check your left mirror: when you can see the tractor in it, you are far enough ahead.' },
      { t: r.tBack, text: 'Move back to the left smoothly. <b>Don’t cut in.</b>' },
      { t: r.tIn + 0.6, text: 'Cancel the signal. The next car coming the other way is well clear.' },
    ] };
}

function cyclist(W) {
  K.street(W, { z0: 320, z1: -520, centre: 'double' }); K.town(W, { z0: 280, z1: -480, seed: 9 });
  W.sign(DT.SIGN.speed(30), -K.HW - 1.2, 260, 0, { w: 0.75 });
  const vS = DT.mph(11), tOut = 6.5, xC = -K.HW + 0.85;
  const gap = 1.5, xPass = xC + 0.3 + gap + 0.9;
  const r = overtakeRun(W, { make: () => K.cyclist({ top: 0x00897b }), vSlow: vS, zSlow0: 140, xSlow: xC, gap0: 12, tOut, vPass: DT.mph(22), acc: 1.4, xFollow: -LN, xPass, outLen: 24, inLen: 26, clear: 9 });
  const me = K.me(W, r.path, r.m, { signals: [[0, null], [tOut - 1.6, 'right'], [r.tIn, null]] });
  // live gap label: side-to-side space between you and the cyclist
  const lab = K.dynLabel(W, 6), zoneM = K.zone(W, 0, 0, gap, 4, 0x00e676, 0.35, 0.05);
  W.updaters.push(() => {
    const side = Math.abs(me.x - r.slow.x) - 0.9 - 0.3, along = Math.abs(me.z - r.slow.z);
    const show = along < 7 && side > 0.6; lab.visible = zoneM.visible = show;
    if (show) { lab.position.set((me.x + r.slow.x) / 2, 3.2, r.slow.z); const ft = DT.toFt(side); lab.set(`Gap ${ft.toFixed(1)} ft`, ft >= 4.9 ? 'rgba(30,142,62,.92)' : 'rgba(198,40,40,.92)'); zoneM.scale.x = side / gap; zoneM.position.set(r.slow.x + 0.3 + side / 2, 0.1, r.slow.z); }
  });
  K.car(W, K.south(LN, -520), DT.motion(DT.mph(28), 0, 520 + r.zL0 - (vS + DT.mph(28)) * 3.5).cruise(3000), { color: 0x6d4c41 });
  return { duration: Math.ceil(r.tIn + 5), focus: me, camera: 'above', overview: { follow: true, yaw: 0.35, pitch: 0.7, dist: 30 },
    steps: [
      { t: 0, text: 'A cyclist is riding at about 11 mph. There are <b>double white lines</b> with the solid line on your side.' },
      { t: 2, text: 'Normally you must not cross a solid line on your side — but you <b>may</b> to pass a cyclist going at 10 mph or less, if it is safe.' },
      { t: 3.5, text: 'Wait until the car coming the other way has passed.' },
      { t: tOut - 2.4, tag: 'M', text: 'Mirrors, then signal right.' },
      { t: tOut, tag: 'M', text: 'Move out wide. At speeds up to 30 mph leave <b>at least 5 feet</b>; more at higher speeds.' },
      { t: r.tBack - 1.6, text: 'Pass slowly and smoothly. Watch for the cyclist moving out to avoid a drain or pothole.' },
      { t: r.tBack, text: 'Only move back in when you are well past. Don’t cut across them.' },
    ] };
}

window.SCENES = [
  { id: 'tractor', title: 'Overtaking a tractor', summary: 'Wait for a safe gap, then <b>mirrors – signal – manoeuvre</b>, pass briskly and don’t cut in.', build: tractor },
  { id: 'cyclist', title: 'Passing a cyclist', summary: 'Leave <b>at least 5 feet</b> at up to 30 mph — even across a solid white line if they are doing 10 mph or less.', build: cyclist },
];

window.LESSON = {
  id: 'overtaking',
  lead: 'Overtaking is one of the riskiest things you will do, because for a few seconds you are on the side of the road meant for oncoming traffic. Only overtake when it is <b>necessary, legal and safe</b>, and get back to the left without cutting in.',
  keys: [
    ['Before:', 'mirrors, check nobody is overtaking you, look well ahead for oncoming traffic, junctions and bends.'],
    ['During:', 'signal, move out, pass quickly without breaking the speed limit, give plenty of room.'],
    ['After:', 'move back when you can see the vehicle in your left mirror — never cut in.'],
    ['Cyclists:', 'at least 5 feet at up to 30 mph; horses and horse-drawn vehicles at least 6½ feet, at 10 mph or less. (The Highway Code gives these as 1.5 and 2 metres.)'],
  ],
  body: `
  <h2>When you must not overtake</h2>
  <div class="cols">
    <div>
      <ul>
        <li>If you would have to cross or straddle <b>double white lines</b> with a solid line nearest you (except to pass a stationary vehicle, or a cyclist, horse or road works vehicle going at 10 mph or less).</li>
        <li>Where you see a <b>No overtaking</b> sign.</li>
        <li>On the approach to a pedestrian crossing (the zig-zag area).</li>
        <li>Approaching a junction, a bend, the brow of a hill or a hump bridge — anywhere you can’t see far enough ahead.</li>
      </ul>
    </div>
    <div>
      <ul>
        <li>Where the road narrows, or when a school crossing patrol is working.</li>
        <li>When you would force someone to swerve or slow down.</li>
        <li>In stationary or queuing traffic, unless it is safe and you are moving slowly.</li>
        <li>When a vehicle is signalling right (it may be turning) — overtake on the left only if it is safe.</li>
      </ul>
    </div>
  </div>
  <h2>Being overtaken</h2>
  <p>Keep a steady course and speed, and slow down if you need to let the other vehicle in. Never speed up to stop someone getting past.</p>
  <div class="callout">Large vehicles take much longer to pass. Hang back so the driver can see you in their mirrors, and so you can see the road ahead.</div>`,
  quiz: [
    { q: 'What should you ask yourself before overtaking?', options: ['Is my car faster?', 'Is it necessary, legal and safe?', 'Will the driver behind follow me?', 'Is there a junction to turn into?'], answer: 1, explain: 'Only overtake when it is necessary, legal and safe (rules 162–163).' },
    { q: 'How much room should you leave when overtaking a cyclist at up to 30 mph?', options: ['At least 2 feet', 'At least 5 feet', 'At least 1 car length', 'Half a lane'], answer: 1, explain: 'Rule 163: at least 5 feet (1.5 metres) at speeds up to 30 mph, and more at higher speeds.' },
    { q: 'Double white lines: the line nearest you is solid. When may you cross it?', options: ['Never', 'To overtake a slow car', 'To pass a cyclist travelling at 10 mph or less', 'When the road is clear'], answer: 2, explain: 'Rule 129 allows crossing to pass a stationary vehicle, or a cyclist, horse or road maintenance vehicle at 10 mph or less, if safe.' },
    { q: 'When is it safe to move back to the left after overtaking?', options: ['As soon as your front is past', 'When you can see the overtaken vehicle in your left mirror', 'After counting to two', 'When the other driver flashes their lights'], answer: 1, explain: 'Wait until you can see the vehicle in your mirror so you don’t cut in.' },
    { q: 'Someone is overtaking you. What should you do?', options: ['Speed up', 'Keep a steady course and speed, slowing if necessary to let them in', 'Move towards the centre', 'Brake hard'], answer: 1, explain: 'Rule 168: never obstruct drivers who wish to pass. Slow down if necessary.' },
    { q: 'How much room should you leave when passing a horse rider?', options: ['At least 6½ feet, at 10 mph or less', 'At least 3 feet at 20 mph', '5 feet at 30 mph', 'Any gap is fine if you sound your horn'], answer: 0, explain: 'Rule 215: pass wide and slow — at least 6½ feet (2 metres) at 10 mph or less, and don’t sound your horn.' },
  ],
  sources: [
    ['https://www.gov.uk/guidance/the-highway-code/using-the-road-159-to-203', 'The Highway Code — Overtaking (rules 162–169)'],
    ['https://www.gov.uk/guidance/the-highway-code/general-rules-techniques-and-advice-for-all-drivers-and-riders-103-to-158', 'The Highway Code — Lines and lane markings (rule 129)'],
  ],
};
})();
