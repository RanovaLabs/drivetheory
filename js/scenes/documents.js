/* Documents and the law (Highway Code Annex 3). */
(function () {
const K = DT.kit, LN = K.LN, HW = K.HW;

function learner(W) {
  K.street(W, { z0: 420, z1: -620 }); K.town(W, { z0: 400, z1: -600, seed: 131 });
  for (const [z, c] of [[200, 0x37474f], [120, 0x9e9e9e], [-40, 0x1565c0], [-180, 0x8d6e63]]) K.parked(W, HW - 1.0, z, 180, { color: c });
  const path = K.north(-LN, 420), v = DT.mph(25), m = DT.motion(v, 0, 420 - 300).cruise(1200);
  const me = K.me(W, path, m);
  const items = [[1, 'Provisional licence'], [5, 'L plates front and back'], [9, 'Supervisor: 21+, 3 years’ full licence'], [13.5, 'Insured for you to drive'], [18, 'Taxed — and an MOT if over 3 years old']];
  const lab = K.dynLabel(W, 11);
  W.updaters.push((t) => { let cur = null; for (const q of items) if (t >= q[0]) cur = q; lab.visible = !!cur; if (cur) { lab.position.set(me.x, 4.4, me.z); lab.set('✓ ' + cur[1], 'rgba(30,142,62,.92)'); } });
  return { duration: 23, focus: me, camera: 'above', overview: { follow: true, yaw: 0.75, pitch: 0.42, dist: 19 },
    steps: [
      { t: 0, text: 'A learner driver on a practice drive. Before you go, everything needs to be in order.' },
      { t: 1, tag: 'Licence', text: 'You need a <b>provisional driving licence</b>. You can start driving a car at 17.' },
      { t: 5, tag: 'L plates', text: 'Red <b>L plates</b> (or D plates in Wales) on the front and back, clearly visible.' },
      { t: 9, tag: 'Supervisor', text: 'Your supervisor must be at least <b>21</b> and have held a full licence for that type of car for <b>3 years</b>.' },
      { t: 13.5, tag: 'Insurance', text: 'You must be <b>insured</b> to drive the car — check the policy covers a learner.' },
      { t: 18, tag: 'Tax & MOT', text: 'The car must be <b>taxed</b>, and have a valid <b>MOT</b> certificate once it is 3 years old.' },
    ] };
}

function police(W) {
  K.street(W, { z0: 420, z1: -620 }); K.town(W, { z0: 400, z1: -600, seed: 132, skip: (sx, z) => false });
  const xIn = -HW + 1.25, zStop = -20;
  const path = K.lanePath([[-LN, 420], [-LN, zStop + 40], [xIn, zStop + 14], [xIn, -700]]), s = (x, z) => path.nearestS(x, z);
  const v = DT.mph(30), m = DT.motion(v, 0, s(-LN, 190)).cruiseTo(s(-LN, zStop + 62)).speedToAt(DT.mph(12), s(xIn, zStop + 12)).stopAt(s(xIn, zStop));
  const tStop = m.t; m.wait(200);
  const tSee = 2.0, tSig = m.timeAt(s(-LN, zStop + 70));
  const me = K.me(W, path, m, { signals: [[0, null], [tSig, 'left'], [tStop + 0.5, null]] });
  K.mirrors(W, me, [[tSee, tSee + 1.4, 'mirrors']]);
  // police car closes up, lights on, signals left and stops behind you
  const zP = zStop + 9.5, pp = K.lanePath([[-LN, 600], [-LN, zP + 38], [xIn, zP + 12], [xIn, -700]]), ps = (x, z) => pp.nearestS(x, z);
  // the police car closes from about 50 yards to 20 yards behind, then follows you in and stops behind you
  const gapAt = (t) => DT.lerp(46, 19, DT.smoothstep(0.3, 5, t)) - (19 - 9.5) * DT.smoothstep(tStop - 4, tStop + 1.5, t);
  const pmAt = (t) => { const g = m.at(t), mine = path.at(g.s), dg = (gapAt(t + 0.05) - gapAt(t - 0.05)) / 0.1; return { s: pp.nearestS(mine.x, mine.z + gapAt(t)), v: Math.max(0, g.v - dg), a: g.a }; };
  const pol = W.actor(DT.vehicle({ type: 'police', color: 0xf5f5f5, blueOn: (t) => t > tSee - 0.5 }), pp, { segs: m.segs, at: pmAt }, { signals: [[0, null], [tSee + 1.5, 'left']] });
  const tOff = tStop + 3;
  const off = K.walker(W, [[xIn + 1.2, zP - 0.6], [xIn + 1.55, zP - 4], [xIn + 1.5, zStop + 0.2]], { top: 0x14161a, hiVis: true }, (p) => DT.motion(0, 0, 0).waitUntil(tOff).accelTo(1.3, 1).cruiseTo(p.length - 0.6).stopAt(p.length));
  W.updaters.push((t) => { off.obj.visible = t >= tOff; });
  const lab = K.dynLabel(W, 12);
  W.updaters.push((t) => { lab.visible = t > off.m.t; lab.position.set(xIn + 0.5, 4.6, zStop); lab.set('Licence · Insurance · MOT', 'rgba(25,80,220,.92)'); });
  return { duration: Math.ceil(off.m.t + 8), focus: me, camera: 'above', overview: { follow: true, target: () => ({ x: me.x, z: me.z + 7 }), yaw: 0.8, pitch: 0.5, dist: 30 },
    steps: [
      { t: 0, text: 'You are driving through town at 30 mph.' },
      { t: tSee, tag: 'Police', text: 'A police car behind you switches on its <b>blue lights</b> and flashes its headlights, then signals left.' },
      { t: tSig, tag: 'MSM', text: 'That means “pull over”. Mirrors, signal left and stop as soon as it is safe.' },
      { t: tStop, tag: 'Stop', text: 'Stop, switch off the engine and stay calm. Keep your hands where they can be seen.' },
      { t: tOff, text: 'An officer may ask to see your <b>driving licence</b>, <b>insurance certificate</b> and <b>MOT certificate</b>.' },
      { t: off.m.t + 1, tag: '7 days', text: 'If you don’t have them with you, you may be asked to take them to a police station within <b>7 days</b>.' },
    ] };
}

window.SCENES = [
  { id: 'learner', title: 'Learning to drive', summary: 'Licence, L plates, a qualified supervisor, insurance, tax and MOT.', build: learner },
  { id: 'police', title: 'Stopped by the police', summary: 'Pull over safely. You may need to show your documents within <b>7 days</b>.', build: police },
];

window.LESSON = {
  id: 'documents',
  lead: 'Before you drive on a public road you need the right <b>licence</b>, the car needs <b>insurance</b>, <b>tax</b> and (if it is over 3 years old) an <b>MOT</b>. The theory test checks you know who is responsible for what.',
  keys: [
    ['Licence:', 'a provisional licence to learn; you can drive a car from 17. Tell the DVLA if you change your name or address.'],
    ['Insurance:', 'at least third-party cover is the legal minimum. Driving uninsured can mean 6–8 penalty points, an unlimited fine and the car being seized.'],
    ['Tax and MOT:', 'the car must be taxed. Cars need an MOT every year once they are 3 years old.'],
    ['New drivers:', 'if you get 6 or more penalty points within 2 years of passing, your licence is revoked.'],
  ],
  body: `
  <h2>Who needs what</h2>
  <table class="data">
    <tr><th>Document</th><th>What it is for</th></tr>
    <tr><td>Driving licence</td><td>Shows you are allowed to drive that type of vehicle. Photocard licences must be renewed every 10 years.</td></tr>
    <tr class="hl"><td>Insurance certificate</td><td>Third party (minimum), third party fire and theft, or comprehensive. Covers injury and damage you cause to others.</td></tr>
    <tr><td>MOT certificate</td><td>Shows the car met minimum road safety and emissions standards at the test. Needed every year from the third anniversary of registration.</td></tr>
    <tr><td>Vehicle tax</td><td>Must be paid unless the car is declared off the road (SORN).</td></tr>
    <tr><td>V5C (log book)</td><td>Registration certificate. Shows the registered keeper — not necessarily the owner.</td></tr>
  </table>
  <div class="cols">
    <div>
      <h3>Learning</h3>
      <ul>
        <li>Display L plates (or D plates in Wales) front and back.</li>
        <li>Your supervisor must be 21 or over and have held a full licence for 3 years.</li>
        <li>Learners can drive on motorways only with an approved driving instructor in a car with dual controls.</li>
        <li>Your theory test pass certificate lasts 2 years.</li>
      </ul>
    </div>
    <div>
      <h3>After you pass</h3>
      <ul>
        <li>You don’t have to display P plates, but you can.</li>
        <li>6 penalty points within 2 years of passing and you lose your licence — you would have to retake both tests.</li>
        <li>Pass Plus is an optional extra course that can help with insurance costs.</li>
      </ul>
    </div>
  </div>
  <h2>Eyesight and health</h2>
  <p>You must be able to read a car number plate from <b>about 65 feet (20 metres)</b> in good daylight — with glasses or contact lenses if you need them, and you must wear them every time you drive. This is checked at the start of the practical test. You must tell the DVLA about medical conditions that could affect your driving, such as epilepsy, diabetes treated with insulin, or a sight problem in both eyes.</p>`,
  quiz: [
    { q: 'How old must your supervisor be when you are learning to drive a car?', options: ['18', '21', '25', '30'], answer: 1, explain: 'They must be at least 21 and have held a full licence for that type of vehicle for 3 years.' },
    { q: 'When does a car need its first MOT?', options: ['After 1 year', 'When it is 3 years old', 'After 5 years', 'Only when you sell it'], answer: 1, explain: 'In Great Britain cars need an MOT by the third anniversary of registration, then every year.' },
    { q: 'What is the minimum legal insurance cover?', options: ['Comprehensive', 'Third party', 'Third party, fire and theft', 'None if the car is new'], answer: 1, explain: 'Third-party insurance is the legal minimum. It covers injury and damage to others.' },
    { q: 'You passed your test 1 year ago. How many penalty points would lead to your licence being revoked?', options: ['3', '6', '9', '12'], answer: 1, explain: 'New drivers who reach 6 points within 2 years of passing have their licence revoked.' },
    { q: 'You are stopped by the police and don’t have your documents. How long do you have to produce them?', options: ['24 hours', '7 days', '14 days', '28 days'], answer: 1, explain: 'You can be asked to take them to a police station within 7 days.' },
    { q: 'What does the V5C registration certificate show?', options: ['The car’s MOT history', 'The registered keeper of the vehicle', 'Your insurance cover', 'The service history'], answer: 1, explain: 'The V5C (log book) records the registered keeper, who may not be the legal owner.' },
    { q: 'From how far must you be able to read a car number plate in good daylight?', options: ['about 33 feet (10 metres)', 'about 65 feet (20 metres)', 'about 98 feet (30 metres)', 'about 164 feet (50 metres)'], answer: 1, explain: 'The legal eyesight standard: a number plate from about 65 feet (20 metres), using glasses or contact lenses if you need them.' },
  ],
  sources: [
    ['https://www.gov.uk/guidance/the-highway-code/annex-3-motor-vehicle-documentation-and-learner-driver-requirements', 'The Highway Code — Annex 3: Motor vehicle documentation and learner driver requirements'],
    ['https://www.gov.uk/driving-lessons-learning-to-drive', 'GOV.UK — Driving lessons and learning to drive'],
    ['https://www.gov.uk/penalty-points-endorsements/new-drivers', 'GOV.UK — Penalty points: new drivers'],
  ],
};
})();
