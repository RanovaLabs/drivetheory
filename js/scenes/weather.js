/* Bad weather and night driving (Highway Code rules 226–237, 113–116). */
(function () {
const K = DT.kit, LN = K.LN, HW = K.HW;

function rain(W) {
  K.country(W, { z0: 400, z1: -2400, hw: HW, seed: 101, trees: 300 });
  const v = DT.mph(50), path = K.north(-LN, 600);
  const lead = K.car(W, path, DT.motion(v, 0, 600 - 300 + v * 1.6 + 4.3).cruise(4000), { color: 0x455a64, v: { beams: true }, beams: [[0, 'dip']] });
  // you start about 1.6 s behind, ease off to 4 s
  const ramp = 40, vB = DT.mph(40), m = DT.motion(v, 0, 600 - 300).cruiseFor(5).speedTo(vB, ramp);
  const tR = ramp / ((v + vB) / 2), lost = 2 * (v * tR - ramp), need = v * 2.4 - lost, tC = need / (v - vB);
  m.cruiseFor(tC).speedTo(v, ramp).cruise(4000);
  const me = K.me(W, path, m, { v: { beams: true }, beams: [[0, 'dip']] });
  const lab = K.dynLabel(W, 16);
  W.updaters.push(() => { const g = (me.z - 2.15) - (lead.z + 2.15), sec = g / Math.max(0.1, me.v); lab.position.set(-LN, 7, (me.z + lead.z) / 2); lab.set(`Gap ${sec.toFixed(1)} s · ${Math.round(DT.toYd(g))} yards`, sec >= 3.9 ? 'rgba(30,142,62,.92)' : 'rgba(198,40,40,.92)'); });
  const tDone = 5 + 2 * tR + tC;
  return { duration: Math.ceil(tDone + 4), focus: me, env: 'overcast', camera: 'above', overview: { target: () => ({ x: -LN, z: (me.z + lead.z) / 2 }), yaw: 0.3, pitch: 0.26, dist: 78 },
    steps: [
      { t: 0, tag: 'Rain', text: 'Heavy rain. Stopping distances are <b>at least double</b> on a wet road, so a two-second gap isn’t enough.' },
      { t: 2, tag: 'Lights', text: 'Use <b>dipped headlights</b> when visibility is reduced — so others can see you.' },
      { t: 5, tag: 'Ease off', text: 'Ease off the accelerator and let the gap grow. Don’t brake hard on a wet road.' },
      { t: tDone, tag: '4 s', text: 'Now <b>four seconds</b> behind: about the right gap in the wet.' },
      { t: tDone + 1.5, text: 'If the steering suddenly feels light, you may be <b>aquaplaning</b>: ease off, don’t brake or steer sharply.' },
    ] };
}

function fog(W) {
  K.country(W, { z0: 400, z1: -1400, hw: HW, seed: 102 });
  for (let z = 300; z > -1300; z -= 60) W.sign(DT.canvasTex('marker', 32, 128, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 32, 128); c.fillStyle = '#111'; c.fillRect(0, 20, 32, 14); c.fillStyle = '#ff3b1f'; c.fillRect(8, 24, 16, 6); }), -HW - 0.6, z, 0, { w: 0.15, ph: 0.9, h: 0.5 });
  const path = K.north(-LN, 600), s = (z) => 600 - z, v30 = DT.mph(30), v20 = DT.mph(20);
  const lead = K.car(W, path, DT.motion(v20, 0, s(100)).cruise(4000), { color: 0x6d4c41, v: { beams: true }, beams: [[0, 'fog']] });
  const m = DT.motion(DT.mph(35), 0, s(200)).cruiseFor(2).speedTo(v20, 50);
  const tSlow = m.t; m.cruise(2000);
  const me = K.me(W, path, m, { v: { beams: true }, beams: [[0, 'dip'], [3, 'fog']] });
  const lab = K.dynLabel(W, 10);
  W.updaters.push(() => { const g = (me.z - 2.15) - (lead.z + 2.15); lab.position.set(-LN, 5, me.z - 6); lab.set(`Car ahead: ${Math.round(DT.toYd(g))} yards`); lab.visible = g < 110; });
  return { duration: Math.ceil(tSlow + 12), focus: me, env: 'fog', camera: 'follow',
    steps: [
      { t: 0, tag: 'Fog', text: 'Thick fog: you can see only about 100 yards. Slow down so you can stop within the distance you can see.' },
      { t: 3, tag: 'Lights', text: 'Use dipped headlights. Use <b>fog lights</b> when visibility is seriously reduced — generally under 100 metres (about 110 yards).' },
      { t: tSlow - 1, text: 'Red tail lights appear out of the fog. Don’t hang on to them — you’d be too close to stop.' },
      { t: tSlow + 2, text: 'Check your speed often: fog makes you feel slower than you are.' },
      { t: tSlow + 6, text: 'Switch fog lights off as soon as visibility improves — they can dazzle others and hide your brake lights.' },
    ] };
}

function night(W) {
  K.country(W, { z0: 400, z1: -1900, hw: HW, seed: 103 });
  for (let z = 300; z > -1800; z -= 18) { const g = DT.glow(0xffffff, 0.35); g.position.set(0, 0.06, z); W.add(g); } // cat's eyes
  const path = K.north(-LN, 600), s = (z) => 600 - z, v = DT.mph(45);
  const m = DT.motion(v, 0, s(300)).cruise(4000);
  const tMeet = 14, zMeet = 300 - v * tMeet;
  const op = K.south(LN, -1900); K.car(W, op, DT.motion(v, 0, 1900 + zMeet - v * tMeet).cruise(4000), { color: 0x9e9e9e, v: { beams: true }, beams: [[0, 'main'], [tMeet - 5.2, 'dip'], [tMeet + 0.6, 'main']] });
  const me = K.me(W, path, m, { v: { beams: true }, beams: [[0, 'main'], [tMeet - 5.6, 'dip'], [tMeet + 0.4, 'main']] });
  return { duration: tMeet + 8, focus: me, env: 'night', camera: 'follow',
    steps: [
      { t: 0, tag: 'Main', text: 'An unlit country road at night. Use <b>main beam</b> to see further — when no one is ahead or coming towards you.' },
      { t: tMeet - 8, text: 'Headlights appear in the distance: a car is coming the other way.' },
      { t: tMeet - 5.6, tag: 'Dip', text: '<b>Dip</b> your headlights so you don’t dazzle the other driver.' },
      { t: tMeet - 2.5, text: 'If you are dazzled, slow down and look towards the left-hand edge of the road.' },
      { t: tMeet + 0.4, tag: 'Main', text: 'Once it has passed, you can switch back to main beam.' },
      { t: tMeet + 3, text: 'Drive so you can stop within the distance lit by your headlights. Watch for pedestrians and cyclists — they are hard to see.' },
    ] };
}

window.SCENES = [
  { id: 'rain', title: 'Rain', summary: 'Stopping distances at least <b>double</b>: leave a <b>four-second</b> gap.', build: rain },
  { id: 'fog', title: 'Fog', summary: 'Slow down, dipped headlights, fog lights when you can see <b>less than about 110 yards</b>.', build: fog },
  { id: 'night', title: 'Night', summary: '<b>Main beam</b> on empty roads; <b>dip</b> for oncoming traffic and when following.', build: night },
];

window.LESSON = {
  id: 'weather',
  lead: 'Rain, fog, ice and darkness all cut how far you can see and how quickly you can stop. The fix is always the same: <b>slow down, leave more room, and make sure you can be seen</b>.',
  keys: [
    ['Rain:', 'stopping distances are at least double. Leave at least a four-second gap.'],
    ['Ice and snow:', 'stopping distances can be ten times longer. Use the highest gear you can, brake and steer gently.'],
    ['Fog:', 'use dipped headlights; use fog lights when visibility is under about 110 yards (100 metres); switch them off when it clears.'],
    ['Night:', 'use main beam on unlit roads when you won’t dazzle anyone; dip for oncoming traffic and when following.'],
  ],
  body: `
  <h2>Weather at a glance</h2>
  <table class="data">
    <tr><th>Condition</th><th>Stopping distance</th><th>Key actions</th></tr>
    <tr><td>Dry</td><td>Normal</td><td>Two-second gap.</td></tr>
    <tr><td>Wet</td><td>At least double</td><td>Four-second gap; dipped headlights; watch for aquaplaning.</td></tr>
    <tr><td>Icy or snowy</td><td>Up to ten times</td><td>Clear all windows and lights; gentle on every control; high gear.</td></tr>
    <tr><td>Fog</td><td>You must be able to stop within the distance you can see</td><td>Dipped headlights, fog lights if visibility is seriously reduced, slow down.</td></tr>
  </table>
  <div class="cols">
    <div>
      <h3>Windy weather</h3>
      <p>High-sided vehicles, cyclists, motorcyclists and horse riders can be blown off course. Give them extra room, especially on exposed roads and bridges.</p>
      <h3>Floods</h3>
      <p>Don’t drive into deep water. If you must go through shallow water, go slowly in first gear, then test your brakes afterwards.</p>
    </div>
    <div>
      <h3>Lights at night</h3>
      <p>You must use headlights at night (between sunset and sunrise) on roads without street lights, or with lights more than 200 yards apart. Make sure all lights are clean and working.</p>
      <h3>Dazzle</h3>
      <p>If oncoming headlights dazzle you, slow down or stop. Don’t look directly at them — look to the left edge of the road.</p>
    </div>
  </div>`,
  quiz: [
    { q: 'How much longer can stopping distances be on a wet road?', options: ['The same', 'At least double', 'Ten times', 'Half'], answer: 1, explain: 'Rule 227: in wet weather stopping distances will be at least double those on dry roads.' },
    { q: 'How much longer can stopping distances be on ice?', options: ['Double', 'Up to ten times', 'Three times', 'The same with ABS'], answer: 1, explain: 'Rule 230: braking distances can increase by up to ten times.' },
    { q: 'When should you use fog lights?', options: ['Whenever it is raining', 'When visibility is seriously reduced, generally under about 110 yards (100 metres)', 'At night on unlit roads', 'Never on a motorway'], answer: 1, explain: 'Rule 236: use fog lights when visibility is seriously reduced, and switch them off when it improves.' },
    { q: 'Your steering suddenly feels very light in heavy rain. What is happening?', options: ['A puncture', 'Aquaplaning — the tyres are on a layer of water', 'Power steering failure', 'Brake fade'], answer: 1, explain: 'Ease off the accelerator and let the car slow down; don’t brake or steer sharply.' },
    { q: 'An oncoming car is approaching at night. Your headlights are on main beam. What should you do?', options: ['Keep main beam on', 'Dip your headlights', 'Switch off your lights', 'Flash your lights'], answer: 1, explain: 'Rule 115: dip your headlights so you don’t dazzle other road users.' },
    { q: 'You are dazzled by oncoming headlights. What should you do?', options: ['Look straight at them', 'Slow down or stop, and look towards the left edge of the road', 'Switch to main beam', 'Speed up to pass them quickly'], answer: 1, explain: 'Slow down or stop if necessary and avoid looking at the lights.' },
  ],
  sources: [
    ['https://www.gov.uk/guidance/the-highway-code/driving-in-adverse-weather-conditions-226-to-237', 'The Highway Code — Driving in adverse weather conditions (rules 226–237)'],
    ['https://www.gov.uk/guidance/the-highway-code/general-rules-techniques-and-advice-for-all-drivers-and-riders-103-to-158', 'The Highway Code — Lighting requirements (rules 113–116)'],
  ],
};
})();
