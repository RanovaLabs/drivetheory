/* Safety and your vehicle: walk-round checks, tyres, eco-safe driving (Highway Code Annex 6). */
(function () {
const K = DT.kit, LN = K.LN, HW = K.HW;

function walkround(W) {
  K.street(W, { z0: 160, z1: -160 }); K.town(W, { z0: 140, z1: -140, seed: 121, skip: (sx, z) => sx < 0 && Math.abs(z) < 40 });
  const cx = -HW - 2.8 - 5.2; // driveway beside the pavement
  W.rect(cx, 0, 5.2, 9, 0, 0x8f8a82, 2);
  W.house(cx - 14, 0, 90, { w: 10, d: 8 }); W.hedge([cx - 4, 22], [cx - 4, 6]); W.hedge([cx - 4, -6], [cx - 4, -22]);
  K.parked(W, cx, 0, 0, { color: 0xd32f2f, learner: true });
  // the walk: an ellipse round the car, starting at the front
  const pts = []; for (let k = 0; k <= 72; k++) { const th = k / 72 * Math.PI * 2; pts.push([cx - 1.75 * Math.sin(th), -3.15 * Math.cos(th)]); }
  const wk = K.walker(W, pts, { top: 0x2f6fb3 }, (p) => DT.motion(0, 0, 0).waitUntil(1.0).accelTo(0.75, 0.8).cruiseTo(p.length - 0.6).stopAt(p.length));
  const at = (th) => wk.m.timeAt(wk.path.nearestS(cx - 1.75 * Math.sin(th), -3.15 * Math.cos(th)));
  const T0 = 0.2, T1 = at(0.55), T2 = at(1.35), T3 = at(2.3), T4 = at(Math.PI), T5 = at(3.95), T6 = at(4.9), T7 = at(5.75), TE = wk.m.t;
  K.callouts(W, [
    [T0, T1, 'Bonnet: oil, coolant, brake fluid', cx, 0.95, -1.75],
    [T1, T2, 'Tread at least 1.6 mm', cx - 0.92, 0.36, -1.38],
    [T2, T3, 'Mirrors and windows clean', cx - 1.0, 1.05, -0.55],
    [T3, T4, 'No cuts or bulges in the tyre', cx - 0.92, 0.36, 1.38],
    [T4, T5, 'Lights, brake lights, plate', cx - 0.62, 0.78, 2.18],
    [T5, T6, 'Pressures: check when cold', cx + 0.92, 0.36, 1.38],
    [T6, T7, 'Enough fuel for the trip', cx + 0.93, 0.95, 1.15],
    [T7, TE + 6, 'Screen clear, wipers work', cx, 1.15, -0.75],
  ], 5.4);
  return { duration: Math.ceil(TE + 5), focus: wk, camera: 'above',
    overview: { target: () => ({ x: cx, z: 0 }), yaw: () => Math.atan2(wk.x - cx, wk.z) + 0.55, pitch: 0.5, dist: 10.5 },
    steps: [
      { t: T0, tag: 'Bonnet', text: 'Before a long journey, check under the bonnet: <b>engine oil</b>, <b>coolant</b>, <b>brake fluid</b> and <b>screen wash</b>. Your handbook shows where each one is.' },
      { t: T1, tag: 'Tread', text: 'Car tyres must have at least <b>1.6 mm</b> of tread across the central three-quarters of the tread, all the way round.' },
      { t: T2, text: 'Keep windows, mirrors and lights clean so you can see and be seen.' },
      { t: T3, tag: 'Tyres', text: 'Look for cuts, bulges or anything stuck in the tyre. A bulge means the tyre must be replaced.' },
      { t: T4, tag: 'Lights', text: 'Check the lights, indicators and brake lights work, and the number plate is clean and readable.' },
      { t: T5, tag: 'Pressure', text: 'Check tyre pressures when the tyres are <b>cold</b>, using the figures in the handbook. Wrong pressures affect braking and steering.' },
      { t: T6, text: 'Make sure you have enough fuel — running out on a motorway is dangerous.' },
      { t: T7, text: 'Finally: windscreen clean and free of chips in your line of sight, wipers and washers working.' },
    ] };
}

function eco(W) {
  const zc = 0, { d } = K.crossroads(W, zc);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let k = 0; k < 7; k++) { W.house(sx * (HW + 11.8), sz * (HW + 17 + k * 13), sx < 0 ? 90 : 270, { w: 10, d: 8 }); W.house(sx * (HW + 17 + k * 13), sz * (HW + 11.8), sz < 0 ? 180 : 0, { w: 10, d: 8 }); }
  for (let z = 30; z < 300; z += 36) { W.lamppost(-HW - 2.3, z, 1); W.lamppost(HW + 2.3, z + 18, -1); }
  const L = K.signalSet(W, zc, d), zS = d + 0.3 + 2.15, v30 = DT.mph(30);
  const path = K.north(-LN, 420), s = (z) => 420 - z;
  // plan ahead: ease off early and roll up to the lights, which change before you get there
  const m = DT.motion(v30, 0, s(270)).cruiseTo(s(155)).speedToAt(DT.mph(11), s(zS + 2));
  const tG = m.timeAt(s(zS + 14)); m.accelTo(v30, 0.9).cruise(600);
  K.schedule(W, [...L.nb, ...L.sb], [[0, 'red'], [tG - 2, 'redamber'], [tG, 'green']]);
  K.schedule(W, [...L.eb, ...L.wb], [[0, 'green'], [tG - 6, 'amber'], [tG - 3, 'red']]);
  for (const [dir, lane, tx, col] of [['eb', -LN, 3, 0xeeeeee], ['eb', -LN, 9.5, 0x37474f], ['wb', LN, 5.5, 0x2e7d32], ['wb', LN, tG - 7.5, 0x1565c0]]) {
    const p = DT.path(dir === 'eb' ? [[-500, lane], [500, lane]] : [[500, lane], [-500, lane]]); const v = 13; K.car(W, p, DT.motion(v, 0, 500 - v * tx), { color: col });
  }
  const me = K.me(W, path, m);
  const tEase = m.timeAt(s(155));
  const lab = K.dynLabel(W, 15);
  W.updaters.push((t) => { lab.position.set(me.x, 5, me.z); lab.visible = t > tEase - 0.2 && t < tG + 1.5; lab.set(t < tG ? 'Off the pedal — in gear, no fuel used' : 'Still rolling — no stop, no restart', 'rgba(30,142,62,.92)'); });
  return { duration: Math.ceil(tG + 7), focus: me, camera: 'above', overview: { follow: true, target: () => ({ x: 0, z: Math.max(me.z - 15, 2) }), yaw: 0.45, pitch: 0.72, dist: 50 },
    steps: [
      { t: 0, text: 'Eco-safe driving means planning ahead. The lights ahead are red — there’s no point hurrying up to them.' },
      { t: tEase, tag: 'Ease off', text: 'Come off the accelerator early and stay in gear. Most modern cars use no fuel while slowing like this.' },
      { t: tEase + 4, text: 'Slow down smoothly, using the brakes gently if you need to. Be ready to stop if the lights stay red.' },
      { t: tG, tag: 'Green', text: 'The lights change before you reach them, so you keep rolling. Less fuel, less brake wear, less pollution.' },
      { t: tG + 2, text: 'Build up speed gently and change up a gear in good time.' },
    ] };
}

window.SCENES = [
  { id: 'walk', title: 'Walk-round checks', summary: 'Tyres, lights, fluids and glass — the checks to do <b>before you set off</b>.', build: walkround },
  { id: 'eco', title: 'Eco-safe driving', summary: 'Plan ahead and <b>ease off early</b> instead of rushing up to the lights.', build: eco },
];

window.LESSON = {
  id: 'vehicle',
  lead: 'You are responsible for making sure your vehicle is <b>roadworthy</b> every time you drive it. Simple checks before a journey catch most problems — and two of them will come up at the start of your driving test as “show me, tell me” questions.',
  keys: [
    ['Tyres:', 'at least 1.6 mm of tread across the central three-quarters, all the way round; no cuts or bulges; correct pressure, checked cold.'],
    ['Fluids:', 'engine oil, coolant, brake fluid and screen wash, between the min and max marks.'],
    ['Lights:', 'all lights, indicators and brake lights clean and working. Number plates clean.'],
    ['Warning lights:', 'if one comes on, find out what it means — a red one usually means stop as soon as it is safe.'],
  ],
  body: `
  <h2>An easy way to remember the checks: POWDER</h2>
  <table class="data">
    <tr><th>Letter</th><th>Check</th></tr>
    <tr><td>P — Petrol</td><td>Enough fuel (or charge) for the journey.</td></tr>
    <tr><td>O — Oil</td><td>Engine oil between the marks on the dipstick, with the engine off and the car on level ground.</td></tr>
    <tr><td>W — Water</td><td>Coolant level in the header tank, and screen wash topped up.</td></tr>
    <tr><td>D — Damage</td><td>Look for damage to the body, glass, mirrors and wipers.</td></tr>
    <tr><td>E — Electrics</td><td>Lights, indicators, horn, brake lights.</td></tr>
    <tr class="hl"><td>R — Rubber</td><td>Tyres: tread depth, pressure, cuts and bulges. Wiper blades too.</td></tr>
  </table>
  <div class="cols">
    <div>
      <h3>Brakes and steering</h3>
      <p>If the brakes feel spongy or the car pulls to one side, get them checked straight away. With ABS, keep firm pressure on the brake pedal in an emergency — it lets you keep steering.</p>
      <h3>Security</h3>
      <p>Lock your car, close the windows and take the keys with you. Keep valuables out of sight.</p>
    </div>
    <div>
      <h3>Eco-safe driving</h3>
      <p>Plan ahead, accelerate gently, change up early and ease off in good time. Keep tyres at the right pressure, take off roof boxes when you don’t need them, and switch off the engine if you’ll be waiting a long time.</p>
      <p>Your car’s catalytic converter reduces harmful exhaust gases. The MOT test checks emissions.</p>
    </div>
  </div>`,
  quiz: [
    { q: 'What is the legal minimum tread depth for car tyres?', options: ['1 mm', '1.6 mm', '2 mm', '3 mm'], answer: 1, explain: 'At least 1.6 mm across the central three-quarters of the tread, all the way round.' },
    { q: 'When should you check your tyre pressures?', options: ['After a long drive', 'When the tyres are cold', 'Only at the MOT', 'When the car is loaded and hot'], answer: 1, explain: 'Pressures rise as tyres warm up, so check them cold using the handbook figures.' },
    { q: 'A tyre has a bulge in its side wall. What should you do?', options: ['Pump it up harder', 'Have it replaced before driving on it', 'Drive slowly until the next service', 'Nothing, it’s cosmetic'], answer: 1, explain: 'A bulge means internal damage. The tyre could fail suddenly.' },
    { q: 'How can you drive in a more eco-friendly way?', options: ['Brake late and hard', 'Plan ahead and ease off early', 'Keep the engine running when parked', 'Use low gears for longer'], answer: 1, explain: 'Smooth, planned driving saves fuel and reduces emissions and brake wear.' },
    { q: 'Your car has ABS. How should you brake in an emergency?', options: ['Pump the brake pedal', 'Press firmly and keep the pressure on', 'Use the handbrake', 'Brake gently'], answer: 1, explain: 'ABS stops the wheels locking, so you can keep steering while braking firmly.' },
    { q: 'What does a catalytic converter do?', options: ['Improves fuel economy', 'Reduces harmful exhaust gases', 'Makes the engine quieter', 'Charges the battery'], answer: 1, explain: 'It converts some harmful exhaust gases into less harmful ones.' },
  ],
  sources: [
    ['https://www.gov.uk/guidance/the-highway-code/annex-6-vehicle-maintenance-safety-and-security', 'The Highway Code — Annex 6: Vehicle maintenance, safety and security'],
    ['https://www.gov.uk/government/publications/car-show-me-tell-me-vehicle-safety-questions', 'GOV.UK — Car “show me, tell me” vehicle safety questions'],
  ],
};
})();
