/* Level crossings (Highway Code rules 291–299). Road runs north-south, railway east-west at z = 0. */
(function () {
const K = DT.kit, LN = K.LN, HW = K.HW, T = THREE;

function railway(W) {
  W.rect(0, 0, 1200, 9.5, 90, 0x8a7f72, 1);   // ballast
  const rail = DT.lit(0xb0b4b8, { metalness: 0.85, roughness: 0.35 }), sleeper = DT.lit(0x6b5a48, { roughness: 1 });
  for (const zt of [-2.1, 2.1]) {
    for (const dz of [-0.72, 0.72]) { const r = new T.Mesh(new T.BoxGeometry(1200, 0.14, 0.08), rail); r.position.set(0, 0.16, zt + dz); W.add(r); }
    const sl = new T.InstancedMesh(new T.BoxGeometry(0.25, 0.1, 2.4), sleeper, 1200); const mm = new T.Matrix4();
    for (let k = 0; k < 1200; k++) { mm.makeTranslation(-600 + k, 0.05, zt); sl.setMatrixAt(k, mm); } sl.receiveShadow = true; W.add(sl);
  }
  // road surface over the crossing (rubber panels)
  W.rect(0, 0, 2 * HW, 9.5, 0, 0x3d3f44, 2);
  // railway fences along the line, leaving the road open
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) { const pts = [[sx * (HW + 3.2), sz * 5.6], [sx * 400, sz * 5.6]]; const f = new T.Mesh(new T.BoxGeometry(400 - HW - 3.2, 1.1, 0.05), DT.lit(0x4e5d3a, { roughness: 1 })); f.position.set(sx * (HW + 3.2 + (400 - HW - 3.2) / 2), 0.55, sz * 5.6); W.add(f); }
}
/* automatic half barrier + wig-wag lights for one approach. side: 'nb' (post at west kerb, z > 0) or 'sb' */
function halfBarrier(W, side) {
  const nb = side === 'nb', x = nb ? -HW - 0.6 : HW + 0.6, z = nb ? 5.2 : -5.2, face = nb ? 0 : 180;
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = -face * Math.PI / 180; W.add(g);
  const post = new T.Mesh(new T.CylinderGeometry(0.12, 0.14, 1.1, 12), DT.lit(0xf2f2f2)); post.position.y = 0.55; g.add(post);
  const pivot = new T.Group(); pivot.position.set(0, 1.0, 0); g.add(pivot);
  const tex = DT.canvasTex('boom', 512, 32, (c) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#fff' : '#d32f2f'; c.fillRect(i * 32, 0, 32, 32); } });
  const arm = new T.Mesh(new T.BoxGeometry(HW + 0.4, 0.12, 0.1), new T.MeshStandardMaterial({ map: tex, roughness: 0.5 })); arm.position.x = (HW + 0.4) / 2 + 0.1; pivot.add(arm);
  const tip = DT.glow(0xff2a1a, 0.6); tip.position.set(HW + 0.4, 0.1, 0); pivot.add(tip);
  // wig-wag signal on its own post
  const sp = new T.Group(); sp.position.set(-0.6, 0, 0.3); g.add(sp);
  const spPole = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 3.2, 10), DT.lit(0x222222)); spPole.position.y = 1.6; sp.add(spPole);
  const board = new T.Mesh(new T.BoxGeometry(1.2, 0.7, 0.06), DT.lit(0x111111)); board.position.set(0, 2.7, 0.06); sp.add(board);
  const stripe = new T.Mesh(new T.PlaneGeometry(1.24, 0.74), new T.MeshStandardMaterial({ map: DT.canvasTex('wwb', 128, 64, (c) => { c.fillStyle = '#111'; c.fillRect(0, 0, 128, 64); c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeRect(3, 3, 122, 58); }) })); stripe.position.set(0, 2.7, 0.095); sp.add(stripe);
  const lamp = (col, x, y) => { const m = new T.MeshStandardMaterial({ color: 0x220000, emissive: col, emissiveIntensity: 0 }); const l = new T.Mesh(new T.CircleGeometry(0.15, 20), m); l.position.set(x, y, 0.1); sp.add(l); const gl = DT.glow(col, 1.4); gl.position.set(x, y, 0.16); gl.visible = false; sp.add(gl); return { set(on) { m.emissiveIntensity = on ? 2.5 : 0.02; gl.visible = on; } }; };
  const L = lamp(0xff2a1a, -0.33, 2.8), R = lamp(0xff2a1a, 0.33, 2.8), A = lamp(0xffa800, 0, 2.48);
  const sign = new T.Mesh(new T.PlaneGeometry(1.1, 0.55), new T.MeshStandardMaterial({ map: DT.SIGN.wigwag(), transparent: true })); sign.position.set(0, 1.9, 0.08); sp.add(sign);
  return {
    set(state, rt, down) { // state: off | amber | red
      A.set(state === 'amber'); const ph = Math.floor(rt * 2.4) % 2; L.set(state === 'red' && ph === 0); R.set(state === 'red' && ph === 1);
      pivot.rotation.z = (1 - down) * 1.45; tip.visible = state === 'red' && Math.floor(rt * 2) % 2 === 0;
    },
  };
}
function crossing(W) {
  K.street(W, { z0: 340, z1: -340, pave: 0, edge: true, centre: 'none' });
  W.ribbon([[-HW - 1, 340], [-HW - 1, -340]], 2, DT.COL.verge, 1); W.ribbon([[HW + 1, 340], [HW + 1, -340]], 2, DT.COL.verge, 1);
  W.dash([[0, 16], [0, 340]], 0.12, 3, 6); W.dash([[0, -16], [0, -340]], 0.12, 3, 6); W.line([0, 6], [0, 16], 0.12); W.line([0, -6], [0, -16], 0.12);
  W.line([-HW, 6.6], [0, 6.6], 0.3); W.line([0, -6.6], [HW, -6.6], 0.3);
  W.text('KEEP', -LN, 13, 0, 2.2, 4.2); W.text('CLEAR', LN, -13, 180, 2.2, 4.2);
  railway(W);
  W.sign(DT.SIGN.gate(), -HW - 1.5, 160, 0, { w: 0.9 }); for (const [z, n] of [[120, 3], [90, 2], [60, 1]]) W.sign(DT.SIGN.countdown(n, true), -HW - 1.5, z, 0, { w: 0.45, ph: 1.1, h: 1.4 });
  W.trees(70, -160, 160, -300, 300, (x, z) => Math.abs(x) > 12 && Math.abs(z) > 12, 81);
  return [halfBarrier(W, 'nb'), halfBarrier(W, 'sb')];
}
/* sequence helper: returns {state, down} at time t */
function seq(tAm, tRed, tDown, tUp, tOff) {
  return (t) => { const st = t < tAm || t >= tOff ? 'off' : t < tRed ? 'amber' : 'red'; const down = t < tDown ? 0 : t < tDown + 5 ? DT.smoothstep(tDown, tDown + 5, t) : t < tUp ? 1 : t < tUp + 5 ? 1 - DT.smoothstep(tUp, tUp + 5, t) : 0; return { st, down }; };
}

function trains(W) {
  const bars = crossing(W);
  const zS = 6.6 + 0.3 + 2.15, path = K.north(-LN, 400), s = (z) => 400 - z;
  const tAm = 3.2, tRed = tAm + 3, tDown = tRed + 6;
  // train 1 eastbound on the far track, train 2 westbound on the near track
  const v = 30, t1 = tDown + 8, t2 = t1 + 7;
  const tr1 = W.actor(K.train(3), DT.path([[-1500, -2.1], [1500, -2.1]]), DT.motion(v, 0, 1500 - v * t1).cruise(4000));
  const tr2 = W.actor(K.train(4), DT.path([[1500, 2.1], [-1500, 2.1]]), DT.motion(v, 0, 1500 - v * t2).cruise(4000));
  const tClear = t2 + (4 * 20.5 + 12) / v, tUp = tClear + 1.5, tOff = tUp + 5;
  const sq = seq(tAm, tRed, tDown, tUp, tOff);
  W.updaters.push((t, rt) => { const q = sq(t); bars.forEach(b => b.set(q.st, rt, q.down)); });
  W.alarm = (t) => sq(t).st !== 'off' && t < tUp; // heard in js/sound.js
  const m = DT.motion(DT.mph(30), 0, s(120)).cruiseTo(s(75)).stopAt(s(zS));
  m.waitUntil(tOff + 0.8).accelTo(DT.mph(25), 1.8).cruise(400);
  const me = K.me(W, path, m);
  K.car(W, K.south(LN, -400), DT.motion(0, 0, 400 - zS).waitUntil(tOff + 1.2).accelTo(DT.mph(25), 1.8).cruise(500), { color: 0x455a64 });
  return { duration: Math.ceil(tOff + 6), focus: me, camera: 'above', overview: { x: 0, z: 6, yaw: 0.85, pitch: 0.42, dist: 52 },
    steps: [
      { t: 0, text: 'A level crossing with automatic half barriers. Countdown markers count down to it.' },
      { t: tAm, tag: 'Amber', text: 'A <b>steady amber</b> light: stop, unless you are so close you can’t stop safely.' },
      { t: tRed, tag: 'Red', text: '<b>Flashing red</b> lights and an alarm: you <b>must stop</b> at the white line. A train is coming.' },
      { t: tDown, text: 'The barriers come down. <b>Never zig-zag round them</b>.' },
      { t: t1, text: 'The first train passes…' },
      { t: t1 + 3.5, tag: '⚠', text: 'The lights keep flashing: <b>another train is coming</b>. Keep waiting.' },
      { t: t2, text: 'A second train, from the other direction.' },
      { t: tUp, text: 'Barriers go up and the lights go out.' },
      { t: tOff + 0.8, tag: 'Go', text: 'Go only when the lights are off and the barriers are fully up. Don’t stop on the crossing.' },
    ] };
}

function queue(W) {
  const bars = crossing(W); bars.forEach(b => b.set('off', 0, 0));
  const zS = 6.6 + 0.3 + 2.15, path = K.north(-LN, 400), s = (z) => 400 - z;
  // a queue of traffic beyond the crossing, moving slowly
  const qz = [-8.5, -15, -21.5, -28, -34.5]; // [0] is the back of the queue, nearest the crossing
  const tMove = 12;
  qz.forEach((z, i) => K.car(W, path, DT.motion(0, 0, s(z)).waitUntil(tMove + (4 - i) * 0.6).accelTo(DT.mph(15), 1.2).cruise(400), { color: [0x37474f, 0xeeeeee, 0x8d6e63, 0x1565c0, 0x546e7a][i] }));
  const m = DT.motion(DT.mph(25), 0, s(110)).cruiseTo(s(60)).stopAt(s(zS));
  m.waitUntil(tMove + 5.4).accelTo(DT.mph(15), 1.2).cruise(400);
  const me = K.me(W, path, m);
  return { duration: Math.ceil(tMove + 12), focus: me, camera: 'above', overview: { x: 0, z: -4, yaw: 0.8, pitch: 0.5, dist: 46 },
    steps: [
      { t: 0, text: 'The crossing lights are off — but traffic is queuing on the other side.' },
      { t: 5, tag: 'Wait', text: 'Don’t move onto the crossing unless you can see the road is clear on the other side. <b>Never stop on the rails.</b>' },
      { t: tMove, text: 'The queue starts to move.' },
      { t: tMove + 5.4, tag: 'Go', text: 'Now there is space for your whole car beyond the crossing. Go over without stopping.' },
    ] };
}

window.SCENES = [
  { id: 'trains', title: 'Barriers and two trains', summary: 'Amber, then flashing red: <b>stop</b>. If the lights keep flashing after a train, <b>another is coming</b>.', build: trains },
  { id: 'queue', title: 'Queue on the far side', summary: 'Never enter the crossing unless the exit is clear — <b>don’t stop on the rails</b>.', build: queue },
];

window.LESSON = {
  id: 'level',
  lead: 'A level crossing is where a road crosses a railway or tramway. Trains can’t stop quickly or steer, so the rules are strict: when the lights flash, <b>you must stop</b>.',
  keys: [
    ['Steady amber:', 'stop, unless you can’t do so safely.'],
    ['Flashing red:', 'you must stop and wait behind the white line. The barriers may come down.'],
    ['More trains:', 'if the lights keep flashing after a train has passed, another train is coming.'],
    ['Never:', 'zig-zag round half barriers, stop on the crossing, or reverse onto it.'],
  ],
  body: `
  <h2>Types of crossing</h2>
  <table class="data">
    <tr><th>Crossing</th><th>What to do</th></tr>
    <tr><td>Automatic half barriers / full barriers</td><td>Stop when the amber then red lights show. Wait until the barriers are up and lights off.</td></tr>
    <tr><td>Open crossings (no barriers, maybe no lights)</td><td>Give way to trains. Look both ways, listen, and make sure it’s clear before crossing.</td></tr>
    <tr><td>User-operated gates or barriers</td><td>Use the phone to call the signal operator if there is one. Open both gates, cross, then close them.</td></tr>
  </table>
  <div class="cols">
    <div>
      <h3>If you break down on a crossing</h3>
      <ol>
        <li>Get everyone out of the vehicle and off the crossing immediately.</li>
        <li>Use the railway telephone, if there is one, to tell the signal operator.</li>
        <li>Move the vehicle clear only if there is time before a train arrives.</li>
        <li>If the alarm sounds or the amber light comes on, leave the vehicle and get clear at once.</li>
      </ol>
    </div>
    <div>
      <h3>Signs on the approach</h3>
      <p>A red triangle with a gate means a crossing with barriers or gates; one with a steam train means no barriers. Countdown markers show the distance (3, 2 and 1 bars). Tramways have their own signals and lanes.</p>
    </div>
  </div>`,
  quiz: [
    { q: 'The amber light comes on at a level crossing as you approach. What should you do?', options: ['Speed up to cross', 'Stop, unless it is unsafe to do so', 'Carry on — only red means stop', 'Sound your horn'], answer: 1, explain: 'Steady amber means stop, as with traffic lights.' },
    { q: 'A train has passed but the red lights keep flashing. What does it mean?', options: ['The lights are faulty', 'Another train is coming', 'You may go', 'The barriers are stuck'], answer: 1, explain: 'If the lights continue to flash, another train is approaching. Keep waiting.' },
    { q: 'Why must you never zig-zag round half barriers?', options: ['It damages the barrier', 'A train could hit you — they can’t stop quickly', 'It is fine if no train is visible', 'Only lorries mustn’t'], answer: 1, explain: 'Trains approach very fast and cannot stop or swerve.' },
    { q: 'Traffic is queuing on the far side of a level crossing. What should you do?', options: ['Drive onto the crossing and wait', 'Wait before the crossing until there is room on the far side', 'Sound your horn', 'Overtake the queue'], answer: 1, explain: 'Rule 294: never stop on the crossing; only go when the exit is clear.' },
    { q: 'Your car breaks down on a level crossing. What should you do first?', options: ['Try to restart the engine', 'Get everyone out and clear of the crossing', 'Call a breakdown company', 'Push the car off'], answer: 1, explain: 'Get everyone out and off the crossing first, then use the railway telephone.' },
    { q: 'At a crossing with user-operated gates and a telephone, what should you do?', options: ['Open the gates and drive through', 'Phone the signal operator to check it is safe', 'Wait for a train', 'Sound your horn'], answer: 1, explain: 'Use the phone where provided, follow the operator’s instructions, and close the gates after you.' },
  ],
  sources: [
    ['https://www.gov.uk/guidance/the-highway-code/road-works-level-crossings-and-tramways-288-to-307', 'The Highway Code — Road works, level crossings and tramways (rules 288–307)'],
  ],
};
})();
