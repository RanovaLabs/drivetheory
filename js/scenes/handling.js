/* Vehicle handling: single-track roads, fords, skids, hills (Highway Code rules 117–122, 154–155, 252). */
(function () {
const T = THREE, K = DT.kit, LN = K.LN, C = DT.COL, S = DT.SIGN;
/* red-bordered warning triangle sign face with a drawn symbol */
const warnTri = (key, draw) => DT.canvasTex('hw' + key, 256, 256, (c) => {
  c.fillStyle = '#d32f2f'; c.beginPath(); c.moveTo(128, 10); c.lineTo(248, 228); c.lineTo(8, 228); c.closePath(); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(128, 50); c.lineTo(214, 206); c.lineTo(42, 206); c.closePath(); c.fill(); c.fillStyle = '#111'; c.strokeStyle = '#111'; draw(c);
});
const fordSign = () => warnTri('ford', (c) => { c.lineWidth = 9; for (const y of [150, 172]) { c.beginPath(); for (let x = 70; x <= 186; x += 2) c.lineTo(x, y + Math.sin((x - 70) / 12) * 6); c.stroke(); } c.fillRect(84, 112, 88, 14); });
const iceSign = () => warnTri('ice', (c) => { c.lineWidth = 8; c.lineCap = 'round'; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; c.beginPath(); c.moveTo(128 - Math.cos(a) * 46, 150 - Math.sin(a) * 46); c.lineTo(128 + Math.cos(a) * 46, 150 + Math.sin(a) * 46); c.stroke(); } });

/* ---------- 1. single-track road with a passing place ---------- */
function lane(W) {
  const hw = 1.7, zP = -20;
  K.country(W, { hw, centre: 'none', edge: false, z0: 320, z1: -600, seed: 151, gap: (sx, z) => sx < 0 && z <= 30 && z >= -30 });
  W.poly([[-hw + 0.05, zP + 22], [-hw - 2.8, zP + 13], [-hw - 2.8, zP - 13], [-hw + 0.05, zP - 22]], C.road2, 2); // the passing place
  W.sign(S.text('pp', [{ t: 'Passing', size: 64 }, { t: 'Place', size: 64 }], '#fff', '#111', 384, 256), -hw - 3.4, zP + 15, 0, { w: 1.1, ph: 0.75, h: 1.4 });
  W.sign(S.text('pp', [{ t: 'Passing', size: 64 }, { t: 'Place', size: 64 }], '#fff', '#111', 384, 256), -hw - 3.4, zP - 15, 180, { w: 1.1, ph: 0.75, h: 1.4 });
  W.sign(S.text('str', [{ t: 'Single track road', size: 46 }, { t: 'with passing places', size: 40 }], '#fff', '#111', 512, 200), -hw - 1.6, 150, 0, { w: 1.6, ph: 0.62, h: 1.5 });
  const xIn = -hw - 1.35, path = K.lanePath([[0, 400], [0, zP + 24], [xIn, zP + 9], [xIn, zP - 8], [0, zP - 26], [0, -900]]);
  const s = (z) => path.nearestS(0, z), sIn = path.nearestS(xIn, zP - 4);
  const m = DT.motion(DT.mph(25), 0, s(150)).cruiseTo(s(zP + 60)).speedToAt(DT.mph(15), s(zP + 22)).stopAt(sIn);
  const tSee = 1.0, tSig = m.timeAt(s(zP + 48)), tStop = m.t;
  // the oncoming car reaches the passing place 2.5 s after you stop in it
  const vO = 7.5, zO0 = zP - vO * (tStop + 2.5), op = K.south(0, -900, 400);
  const oc = K.car(W, op, DT.motion(vO, 0, zO0 + 900).cruise(2000), { color: 0x546e7a });
  const tGo = tStop + 2.5 + 30 / vO;
  m.waitUntil(tGo).accelTo(DT.mph(20), 1.5).cruise(900);
  const me = K.me(W, path, m, { signals: [[0, null], [tSig, 'left'], [tStop + 0.4, null], [tGo - 1.6, 'right'], [m.timeAt(path.nearestS(0, zP - 30)), null]] });
  K.mirrors(W, me, [[tSig - 1.2, tSig, 'mirrors'], [tGo - 2.2, tGo - 0.6, 'all']]);
  K.callouts(W, [[tSee, tSig + 1, 'Passing place on your left', -hw - 1.4, 0.3, zP], [tStop, tGo, 'Wait here — never park in one', xIn, 1.7, zP - 4]], 9);
  return { duration: Math.ceil(tGo + 7), focus: me, camera: 'above',
    overview: { target: () => ({ x: -1, z: Math.max(me.z - 10, Math.min(zP - 4, (me.z + oc.z) / 2)) }), yaw: 0.6, pitch: 0.5, dist: 30 },
    steps: [
      { t: 0, text: 'A <b>single-track road</b>: only wide enough for one vehicle. Passing places let vehicles get by each other.' },
      { t: tSee, tag: 'Look', text: 'A car is coming the other way. There’s a passing place on your left, just ahead.' },
      { t: tSig, tag: 'MSM', text: 'Mirrors, signal left and slow down. Pull into a passing place <b>on your left</b>.' },
      { t: tStop, tag: 'Wait', text: 'Wait in the passing place while the other car comes through. If the passing place were on your right, you would wait <b>opposite</b> it.' },
      { t: tStop + 3, text: 'Passing places are also for letting a driver behind you overtake. Never park in one.' },
      { t: tGo - 2.2, tag: 'Move off', text: 'Check mirrors and your blind spot, signal right and pull back out when it’s clear.' },
    ] };
}

/* ---------- 2. ford: slowly through, then test the brakes ---------- */
function ford(W) {
  const hw = 3.0, zF = -10, len = 10;
  K.country(W, { hw, z0: 320, z1: -600, seed: 152, gap: (sx, z) => z <= 30 && z >= -30 });
  W.ribbon([[-120, zF], [120, zF]], len + 2, 0x3d6f94, 1); // the stream crossing the road
  const water = new T.Mesh(new T.PlaneGeometry(2 * hw + 0.6, len), new T.MeshStandardMaterial({ color: 0x2f6f9e, transparent: true, opacity: 0.85, roughness: 0.08, metalness: 0.35 }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0.14, zF); water.renderOrder = 6; W.add(water); // water flowing over the road
  for (const sx of [-1, 1]) W.ribbon([[sx * (hw + 0.3), zF - len / 2 - 1], [sx * (hw + 3), zF - len / 2 - 1]], 0.3, 0x9a8f7e, 2);
  // depth gauge: white post with black marks, on the near bank
  const g = new T.Group(); const post = new T.Mesh(new T.BoxGeometry(0.16, 1.9, 0.06), DT.lit(0xffffff)); post.position.y = 0.95; g.add(post);
  for (let k = 0; k < 6; k++) { const mk = new T.Mesh(new T.BoxGeometry(0.17, 0.035, 0.065), DT.lit(0x111111)); mk.position.y = 0.3 + k * 0.25; g.add(mk); }
  g.position.set(-hw - 0.5, 0, zF + len / 2 - 0.4); W.add(DT.shadows(g));
  W.sign(fordSign(), -hw - 1.3, zF + 80, 0, { w: 1.0, h: 2.0 }); W.sign(S.text('fordp', [{ t: 'Ford', size: 80 }], '#fff', '#111', 320, 140), -hw - 1.3, zF + 80, 0, { w: 0.8, ph: 0.35, h: 1.3 });
  const path = K.north(-LN, 400), s = (z) => 400 - z, v5 = DT.mph(5), v20 = DT.mph(20), v12 = DT.mph(12);
  const m = DT.motion(DT.mph(40), 0, s(220)).cruiseTo(s(zF + 90)).speedToAt(v5, s(zF + len / 2 + 3));
  const tSlow = m.timeAt(s(zF + 90)), tIn = m.t; m.cruiseTo(s(zF - len / 2 - 2.5)); const tOut = m.t;
  m.accelTo(v20, 1.3).cruise(12); const tB1 = m.t; m.speedTo(v12, 9).accelTo(v20, 1.3).cruise(10); const tB2 = m.t; m.speedTo(v12, 9); const tDone = m.t; m.accelTo(DT.mph(35), 1.5).cruise(900);
  const me = K.me(W, path, m);
  K.callouts(W, [[tSlow, tIn + 1, 'Depth gauge: is it too deep?', -hw - 0.5, 1.9, zF + len / 2 - 0.4]], 9);
  const lab = K.dynLabel(W, 15);
  W.updaters.push((t) => { lab.position.set(me.x, 3.6, me.z); lab.visible = (t >= tIn && t < tOut) || (t >= tB1 - 0.3 && t < tDone + 1.5);
    lab.set(t < tOut ? 'Low gear · slow and steady · about 5 mph' : 'Testing the brakes', t < tOut ? 'rgba(21,101,192,.92)' : 'rgba(198,40,40,.92)'); });
  return { duration: Math.ceil(tDone + 5), focus: me, camera: 'above',
    overview: { target: () => ({ x: 0, z: Math.max(me.z - 10, zF - 40) }), yaw: 0.55, pitch: 0.5, dist: 32 },
    steps: [
      { t: 0, text: 'The warning sign shows a <b>ford</b> ahead: a stream flows across the road.' },
      { t: tSlow, tag: 'Slow', text: 'Slow right down. Check the depth gauge — if the water looks too deep, find another route.' },
      { t: tIn, tag: 'Through', text: 'Drive through <b>slowly in a low gear</b>, keeping the engine speed up so water can’t get into the exhaust. Don’t make a bow wave.' },
      { t: tOut, text: 'Out of the water. Wet brakes may not work properly.' },
      { t: tB1 - 0.3, tag: 'Brakes', text: 'Test your brakes at the first safe chance: <b>press the pedal gently</b> a few times to dry them (rule 121).' },
      { t: tDone, text: 'The brakes work normally again. Carry on at a safe speed.' },
    ] };
}

/* ---------- 3. skid on ice: release the brake, steer into the skid ---------- */
function skid(W) {
  const zI = -10, hw = 3.3;
  K.country(W, { hw, z0: 320, z1: -600, seed: 153, trees: 110 });
  const ice = K.zone(W, -LN, zI - 6, 3.3, 40, 0xeaf6ff, 0.5, 0.015); ice.material.color.setHex(0xeaf6ff);
  W.sign(iceSign(), -hw - 1.3, zI + 110, 0, { w: 1.0, h: 2.0 }); W.sign(S.text('ice', [{ t: 'Ice', size: 80 }], '#fff', '#111', 320, 140), -hw - 1.3, zI + 110, 0, { w: 0.8, ph: 0.35, h: 1.3 });
  const path = K.lanePath([[-LN, 400], [-LN, zI + 8], [-LN + 0.7, zI - 14], [-LN + 0.5, zI - 24], [-LN, zI - 46], [-LN, -900]]);
  const s = (z) => path.nearestS(-LN, z), v40 = DT.mph(40);
  const m = DT.motion(v40, 0, s(200)).cruiseTo(s(zI + 14)); const tBrake = m.t;
  m.accelTo(v40 - 3.2, 3.6); const tSlide = m.t; // harsh braking on the ice: the rear steps out
  m.accelTo(v40 - 3.36, 0.1); const tRec = m.t; // brake released (no brake lights), steering into the skid
  m.speedTo(DT.mph(20), 70); const tOk = m.t; m.cruise(900);
  const me = K.me(W, path, m);
  // yaw of the body relative to its travel: nose swings left as the rear slides right, then comes back as you steer right
  const off = (t) => t < tBrake ? 0 : t < tSlide ? -0.38 * DT.smoothstep(tBrake, tSlide, t) : -0.38 * (1 - DT.smoothstep(tSlide, tRec + 1.1, t)) + 0.06 * Math.sin(Math.PI * DT.clamp((t - tRec - 0.6) / 1.2, 0, 1));
  W.updaters.push((t) => { me.obj.rotation.y = -(me.h + off(t)); });
  const lab = K.dynLabel(W, 15);
  W.updaters.push((t) => { lab.position.set(me.x, 3.6, me.z); lab.visible = t >= tBrake && t < tOk + 1;
    if (t < tSlide) lab.set('Braked too hard — rear slides right', 'rgba(198,40,40,.92)');
    else if (t < tRec + 1.4) lab.set('Brake off · steer RIGHT, into the skid', 'rgba(230,140,0,.95)');
    else lab.set('Back in control — slow down gently', 'rgba(30,142,62,.92)'); });
  return { duration: Math.ceil(tOk + 4), focus: me, camera: 'above', env: { top: 0x8e9cab, horizon: 0xe2e8ee, ground: 0xc9d2d8, fog: [140, 900], sun: 0.9, hemi: 0.75, exposure: 0.95, sunCol: 0xf2f6ff, clouds: 0, wet: true },
    overview: { follow: true, target: () => ({ x: 0, z: me.z - 6 }), yaw: 0.35, pitch: 0.62, dist: 26 },
    steps: [
      { t: 0, text: 'A frosty morning. The sign warns of <b>ice</b>. Shaded country roads can stay icy all day.' },
      { t: 1.5, text: 'Drive slowly in as high a gear as possible, and leave up to <b>ten times</b> the normal gap.' },
      { t: tBrake, tag: 'Skid', text: 'Braking too hard on ice locks the wheels. The rear of the car slides to the right.' },
      { t: tSlide, tag: 'Recover', text: '<b>Release the brake</b> and steer smoothly <b>to the right</b> — the same way as the rear is sliding (rule 119).' },
      { t: tRec + 1.4, text: 'The car straightens. Ease off and slow down gently — skids are caused by harsh braking, steering or accelerating.' },
    ] };
}

window.SCENES = [
  { id: 'lane', title: 'Single-track road', summary: 'Pull into a <b>passing place on your left</b>, or wait opposite one on your right.', build: lane },
  { id: 'ford', title: 'Driving through a ford', summary: 'Slowly in a low gear, then <b>test your brakes</b> straight afterwards.', build: ford },
  { id: 'skid', title: 'Skidding on ice', summary: 'Release the brake and <b>steer into the skid</b>.', build: skid },
];

window.LESSON = {
  id: 'handling',
  lead: 'Vehicle handling is about keeping control whatever the road throws at you: steep hills, narrow lanes, water and ice. Most loss of control comes from going <b>too fast for the conditions</b>, or braking, steering or accelerating <b>too harshly</b>.',
  keys: [
    ['Skids:', 'release the brake or ease off the accelerator, then steer into the skid. If the rear slides right, steer right.'],
    ['Hills:', 'going down, use a lower gear so the engine helps you brake. Never coast in neutral or with the clutch down.'],
    ['Water:', 'drive through floods and fords slowly in a low gear, then test your brakes as soon as it is safe.'],
    ['Single-track roads:', 'pull into a passing place on your left, or wait opposite one on your right. Never park in one.'],
  ],
  body: `
  <h2>Hills</h2>
  <div class="cols">
    <div>
      <h3>Going downhill</h3>
      <p>On a steep hill downwards, change to a <b>lower gear</b> before you start down. The engine then holds the car back (<b>engine braking</b>), so you don’t overheat the brakes by using them all the way down.</p>
      <p><b>Coasting</b> — rolling in neutral or with the clutch held down — is dangerous (rule 122): you lose engine braking, speed builds up quickly, the footbrake has to work harder, steering is less responsive and it’s harder to pick the right gear.</p>
    </div>
    <div>
      <h3>Going uphill and parking</h3>
      <p>Going up, you may need a lower gear to keep the car pulling. You need less braking to slow down and more power to get going.</p>
      <p>Parking on a hill (rule 252): park close to the kerb and apply the handbrake firmly. <b>Facing uphill:</b> select a forward gear and turn the steering <b>away from</b> the kerb. <b>Facing downhill:</b> select reverse and turn the steering <b>towards</b> the kerb. In an automatic, use “park”.</p>
    </div>
  </div>
  <h2>Skids, ABS and braking</h2>
  <table class="data">
    <tr><th>Situation</th><th>What to do</th></tr>
    <tr class="hl"><td>The car skids</td><td>Remove the cause: release the brake fully or ease off the accelerator. Steer smoothly into the skid — if the rear slides to the right, steer right.</td></tr>
    <tr><td>Emergency stop with ABS</td><td>Press the brake firmly and keep pressing. ABS stops the wheels locking so you can still steer. It does not shorten the stopping distance on loose or wet roads.</td></tr>
    <tr><td>Ice or snow</td><td>Highest gear you can, gentle on every control, up to ten times the normal gap. Brake gently before a bend, not on it.</td></tr>
    <tr><td>Aquaplaning (steering feels light in heavy rain)</td><td>Ease off the accelerator and slow down gradually. Don’t brake or steer suddenly.</td></tr>
  </table>
  <div class="cols">
    <div>
      <h3>Floods and fords</h3>
      <p>Check the depth before you go in — if in doubt, don’t. Drive slowly in a low gear with the engine speed up, and don’t create a bow wave. Afterwards, test your brakes by pressing the pedal gently a few times (rule 121).</p>
      <h3>Country roads</h3>
      <p>Expect sharp bends, slow farm vehicles, horses, walkers and animals in the road. On single-track roads, pull into a passing place on your left, or wait opposite one on your right, and let drivers behind overtake (rule 155).</p>
    </div>
    <div>
      <h3>Driver assistance and cruise control</h3>
      <p>Cruise control, lane-keeping and parking aids help, but you are still in charge. Don’t rely on them or let your concentration drop, and switch cruise control off when traffic is heavy or the road is slippery.</p>
      <h3>Strong winds</h3>
      <p>High-sided vehicles, cyclists, motorcyclists and horse riders can be blown off course. Give them extra room, and take care on exposed roads and bridges.</p>
    </div>
  </div>`,
  quiz: [
    { q: 'The rear of your car skids to the right. What should you do?', options: ['Brake harder', 'Release the brake and steer to the right', 'Steer to the left', 'Pull the handbrake'], answer: 1, explain: 'Rule 119: remove the cause and steer into the skid — rear sliding right, steer right.' },
    { q: 'You have just driven through a ford. What should you do first?', options: ['Test your brakes', 'Switch on your fog lights', 'Speed up to dry the engine', 'Check the tyre pressures'], answer: 0, explain: 'Wet brakes may not work properly. Test them gently at the first safe opportunity (rule 121).' },
    { q: 'Why is coasting downhill dangerous?', options: ['It uses more fuel', 'You lose engine braking and some control', 'It damages the tyres', 'It drains the battery'], answer: 1, explain: 'Coasting removes engine braking; speed builds and the brakes and steering are less effective (rule 122).' },
    { q: 'On a single-track road a car is coming towards you. The passing place is on your right. What should you do?', options: ['Drive into the passing place', 'Wait opposite the passing place', 'Reverse to the last junction', 'Flash your headlights and carry on'], answer: 1, explain: 'Pull into a passing place on your left, or wait opposite one on your right (rule 155).' },
    { q: 'How should you control your speed going down a long, steep hill?', options: ['Select a lower gear and use the brakes as needed', 'Select neutral', 'Hold the clutch down', 'Use the handbrake'], answer: 0, explain: 'A lower gear gives engine braking, so the footbrake doesn’t overheat.' },
    { q: 'You park facing downhill next to a kerb. Which way should the steering wheel be turned?', options: ['Towards the kerb', 'Away from the kerb', 'Straight ahead', 'It doesn’t matter'], answer: 0, explain: 'Rule 252: facing downhill, turn the wheel towards the kerb and select reverse gear.' },
  ],
  sources: [
    ['https://www.gov.uk/guidance/the-highway-code/general-rules-techniques-and-advice-for-all-drivers-and-riders-103-to-158', 'The Highway Code — General rules, techniques and advice (rules 103–158, including 117–122 and 155)'],
    ['https://www.gov.uk/guidance/the-highway-code/waiting-and-parking-238-to-252', 'The Highway Code — Waiting and parking (rule 252: parking on hills)'],
    ['https://www.gov.uk/guidance/the-highway-code/driving-in-adverse-weather-conditions-226-to-237', 'The Highway Code — Driving in adverse weather conditions'],
  ],
};
})();
