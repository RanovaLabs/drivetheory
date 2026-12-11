/* Attitude and alertness: tailgating, patience, tiredness (Highway Code rules 91, 126, 144–150). */
(function () {
const K = DT.kit, LN = K.LN, HW = K.HW;

function tailgate(W) {
  K.country(W, { z0: 1300, z1: -1500, hw: HW, seed: 151 });
  const Z0 = 1200, path = K.north(-LN, Z0), sOf = (z) => Z0 - z, v45 = DT.mph(45), zMe0 = 900;
  const lead = K.car(W, path, DT.motion(v45, 0, sOf(zMe0 - 4.3 - 40)).cruise(4000), { color: 0x6d4c41 });
  const m = DT.motion(v45, 0, sOf(zMe0)).cruiseFor(4).speedTo(DT.mph(38), 60).cruiseFor(9.5);
  const tOut = m.t;
  // the tailgater sits about 12 yards behind, then overtakes and cuts into the space you made
  const dBack = 4.3 + 11, zA = (path.at(m.at(tOut).s).z) + dBack;
  const own = DT.motion(m.at(tOut).v, tOut, sOf(zA)).speedTo(DT.mph(58), 55).cruise(600);
  let tB = tOut; for (let t = tOut; t < tOut + 20; t += 0.05) { if ((Z0 - own.at(t).s) < path.at(m.at(t).s).z - 4.3 - 5) { tB = t; break; } }
  const zB = Z0 - own.at(tB).s;
  const own2 = DT.motion(m.at(tOut).v, tOut, sOf(zA)).speedTo(DT.mph(58), 55).cruiseTo(sOf(zB) + 20).speedTo(v45, 70).cruise(3000);
  const tIn = own2.timeAt(sOf(zB) + 28);
  const tp = K.lanePath([[-LN, Z0], [-LN, zA], [LN, zA - 28], [LN, zB], [-LN, zB - 28], [-LN, -3000]]);
  const tgAt = (t) => t < tOut ? (() => { const q = m.at(t); return { s: q.s - dBack, v: q.v, a: q.a }; })() : own2.at(t);
  const tg = K.car(W, tp, { segs: own2.segs, at: tgAt }, { color: 0x263238, signals: [[0, null], [tOut - 1.5, 'right'], [own2.timeAt(sOf(zA) + 30), null], [own2.timeAt(sOf(zB) - 4), 'left'], [tIn, null]] });
  // after being cut up, drop back again calmly
  m.cruiseFor(Math.max(0.1, tIn + 0.4 - m.t)).speedTo(DT.mph(33), 30).cruiseFor(3).speedTo(DT.mph(42), 60).cruise(3000);
  const me = K.me(W, path, m);
  // oncoming traffic: one car early, then a clear road
  for (const [z, c] of [[zMe0 - 330, 0x9e9e9e], [zMe0 - 1500, 0x1565c0]]) { const p = K.south(LN, -2000, 1600); K.car(W, p, DT.motion(DT.mph(48), 0, p.nearestS(LN, z)).cruise(4000), { color: c }); }
  const back = K.dynLabel(W, 17), ahead = K.dynLabel(W, 17);
  W.updaters.push((t) => {
    const g = (tg.z - 2.15) - (me.z + 2.15), sec = g / Math.max(1, me.v);
    back.visible = t < tOut; back.position.set(-LN, 6, (tg.z + me.z) / 2); back.set(`Tailgater: ${sec.toFixed(1)} s behind`, 'rgba(198,40,40,.92)');
    const front = t < tIn ? lead : (tg.z < me.z ? tg : lead), ga = (me.z - 2.15) - (front.z + 2.15), sa = ga / Math.max(1, me.v);
    ahead.position.set(-LN, 6, (front.z + me.z) / 2); ahead.set(`Your gap: ${sa.toFixed(1)} s`, sa >= 2.9 ? 'rgba(30,142,62,.92)' : 'rgba(239,108,0,.92)');
  });
  return { duration: Math.ceil(tIn + 9), focus: me, camera: 'above', overview: { follow: true, target: () => ({ x: 0, z: me.z - 16 }), yaw: 0.9, pitch: 0.5, dist: 62 },
    steps: [
      { t: 0, text: 'A driver behind is following far too close — less than a second away. You can’t control them, but you can control your own space.' },
      { t: 3, tag: 'Calm', text: 'Don’t speed up, and never brake suddenly to “teach them a lesson”. Stay calm.' },
      { t: 4, tag: 'More room', text: 'Ease off gently to <b>increase the gap in front of you</b>. If the car ahead brakes, you can then slow gradually — giving the tailgater time too.' },
      { t: tOut - 1.5, text: 'The road ahead is clear and the tailgater decides to overtake.' },
      { t: tOut + 3, text: 'Let them go. Don’t race or close the gap.' },
      { t: tIn - 1, tag: 'Cut in', text: 'They cut into the space you left. Ease off again and rebuild your safe gap — it isn’t a competition.' },
    ] };
}

function tired(W) {
  const zL = -60, Z0 = 900;
  K.country(W, { z0: 1000, z1: -900, hw: HW, seed: 152, gap: (sx, z) => sx < 0 && z > zL - 80 && z - 40 < zL + 75 });
  W.poly([[-HW, zL + 62], [-HW - 3.3, zL + 36], [-HW - 3.3, zL - 40], [-HW, zL - 62]], DT.COL.road, 2);
  W.dash([[-HW - 0.05, zL + 60], [-HW - 0.05, zL - 60]], 0.15, 1, 1);
  K.parked(W, -HW - 1.65, zL - 32, 0, { type: 'lorry', color: 0x37474f, trailer: 0xdedede });
  for (let z = 700; z > -800; z -= 18) { const g = DT.glow(0xffffff, 0.35); g.position.set(0, 0.06, z); W.add(g); } // cat's eyes
  W.sign(DT.SIGN.text('tired', [{ t: 'TIREDNESS', size: 58 }, { t: 'CAN KILL', size: 58 }, { t: 'TAKE A BREAK', size: 50 }], '#111', '#fff', 512, 300), -HW - 1.8, zL + 330, 0, { w: 3.0, ph: 1.75, h: 1.7 });
  W.sign(DT.SIGN.text('layby', [{ t: 'P', size: 170 }], '#1452a8', '#fff', 256, 256), -HW - 1.6, zL + 140, 0, { w: 0.9 });
  const xL = -HW - 1.65, zStop = zL + 8;
  const path = K.lanePath([[-LN, Z0], [-LN, 470], [-0.75, 430], [-0.85, 415], [-LN, 380], [-LN, zL + 78], [xL, zL + 44], [xL, -900]]), s = (x, z) => path.nearestS(x, z);
  const m = DT.motion(DT.mph(48), 0, s(-LN, 530)).cruiseTo(s(-LN, zL + 170)).speedToAt(DT.mph(14), s(xL, zL + 40)).stopAt(s(xL, zStop));
  const tStop = m.t; m.wait(200);
  const tSig = m.timeAt(s(-LN, zL + 125)), tDrift = m.timeAt(s(-0.8, 425));
  const me = K.me(W, path, m, { v: { beams: true }, beams: [[0, 'dip']], signals: [[0, null], [tSig, 'left'], [tStop + 0.6, null]] });
  K.mirrors(W, me, [[tSig - 1.5, tSig, 'mirrors']]);
  return { duration: Math.ceil(tStop + 7), focus: me, env: 'night', camera: 'follow',
    steps: [
      { t: 0, text: 'You’ve been driving for two hours, late at night. Your eyes feel heavy and you keep yawning.' },
      { t: tDrift - 0.5, tag: 'Drifting', text: 'You drift towards the centre line without meaning to. That’s a serious warning sign of tiredness.' },
      { t: tDrift + 3, text: 'Opening a window or turning up the radio won’t fix it. You need to stop.' },
      { t: m.timeAt(s(-LN, zL + 400)), tag: 'Break', text: 'A sign: tiredness can kill. There’s a lay-by ahead.' },
      { t: tSig, tag: 'MSM', text: 'Mirrors, signal left and pull into the lay-by.' },
      { t: tStop, tag: 'Rest', text: 'Stop somewhere safe. Take a break of at least <b>15 minutes every 2 hours</b>. If you feel sleepy, two cups of strong coffee and a short nap help — then decide if you are fit to carry on.' },
    ] };
}

window.SCENES = [
  { id: 'tailgate', title: 'Being tailgated', summary: 'Don’t react. <b>Ease off</b> to make more space in front of you.', build: tailgate },
  { id: 'tired', title: 'Tiredness', summary: 'Plan breaks: at least <b>15 minutes every 2 hours</b>. If you feel sleepy, stop safely.', build: tired },
];

window.LESSON = {
  id: 'attitude',
  lead: 'Good drivers aren’t just skilful — they are <b>patient, considerate and alert</b>. Most crashes involve a human error: rushing, losing concentration, or reacting angrily to another driver.',
  keys: [
    ['Patience:', 'don’t race, tailgate or show aggression. Let faster drivers go and leave mistakes behind.'],
    ['Tailgaters:', 'stay calm and ease off to increase your gap ahead. Never brake-test.'],
    ['Tiredness:', 'plan a break of at least 15 minutes every 2 hours. If sleepy, stop somewhere safe — not the hard shoulder.'],
    ['Distractions:', 'it is illegal to hold a phone or sat nav while driving, even when stopped in traffic.'],
  ],
  body: `
  <h2>Signals are for information</h2>
  <div class="cols">
    <div>
      <h3>Flashing headlights</h3>
      <p>Only flash your headlights to let other road users know you are there. Don’t flash to tell someone to go — and don’t assume another driver’s flash means it is safe for you.</p>
      <h3>The horn</h3>
      <p>Use it only to warn others of your presence. Never while stationary, and not between 11.30 pm and 7 am in a built-up area unless another road user poses a danger.</p>
    </div>
    <div>
      <h3>Mobile phones</h3>
      <p>Holding a phone while driving can mean 6 penalty points and a £200 fine — enough for a new driver to lose their licence. Hands-free is allowed, but it is still a distraction: pull over somewhere safe to make a call.</p>
      <h3>Alcohol, drugs and medicines</h3>
      <p>Even a small amount of alcohol slows your reactions. Some prescription and over-the-counter medicines cause drowsiness — check the label and ask your pharmacist.</p>
    </div>
  </div>
  <div class="callout">Learner and new drivers: be patient with others, and expect them to be patient with you. Everyone was a learner once.</div>
  <h2>When another driver gets angry</h2>
  <p>If someone drives aggressively, tailgates or shouts at you, <b>stay calm and don’t react</b>. Don’t brake to “teach them a lesson”, make gestures or hold eye contact. Let them pass. If they follow you, keep your doors locked and drive to a busy place or a police station. And if you make a mistake yourself, a quick apologetic wave calms most situations.</p>`,
  quiz: [
    { q: 'A driver behind is tailgating you. What should you do?', options: ['Brake sharply to warn them', 'Speed up', 'Increase the distance between you and the vehicle in front', 'Wave them past'], answer: 2, explain: 'Rule 126: increase your gap to the vehicle ahead so you can brake more gently if you need to.' },
    { q: 'How often should you take a break on a long journey?', options: ['At least 15 minutes every 2 hours', '5 minutes every hour', 'Only when you feel tired', 'Every 4 hours'], answer: 0, explain: 'Rule 91: take a break of at least 15 minutes every 2 hours.' },
    { q: 'You feel sleepy on a motorway. Where should you rest?', options: ['On the hard shoulder', 'At the next service area or by leaving the motorway', 'In an emergency area', 'Slow down in lane 1'], answer: 1, explain: 'Leave the motorway or use a service area. The hard shoulder is for emergencies only.' },
    { q: 'Why should you only flash your headlights to warn others you are there?', options: ['It is illegal otherwise', 'Others might misread it as an invitation to go', 'It wears out the bulbs', 'It dazzles you'], answer: 1, explain: 'Rule 110: a flash may be misunderstood. Never assume it is a signal to go.' },
    { q: 'When may you use a hand-held phone while driving?', options: ['When stopped in traffic', 'To call 999 or 112 in a genuine emergency when it is unsafe to stop', 'At red lights', 'On quiet roads'], answer: 1, explain: 'Rule 149: you must not hold a phone while driving, except to call 999 or 112 in a genuine emergency when it is unsafe or impractical to stop.' },
    { q: 'Another driver makes a mistake that affects you. What should you do?', options: ['Sound your horn and flash your lights', 'Stay calm and not react', 'Follow them closely', 'Overtake and slow down in front of them'], answer: 1, explain: 'Rule 147: be considerate and don’t retaliate. Everyone makes mistakes.' },
    { q: 'Another driver behaves aggressively towards you. What should you do?', options: ['Stay calm and don’t respond', 'Brake sharply to warn them', 'Sound your horn and flash your lights', 'Stop and talk to them'], answer: 0, explain: 'Don’t let yourself be provoked. Stay calm, let them go, and keep your distance.' },
  ],
  sources: [
    ['https://www.gov.uk/guidance/the-highway-code/general-rules-techniques-and-advice-for-all-drivers-and-riders-103-to-158', 'The Highway Code — General rules (rules 126, 144–150)'],
    ['https://www.gov.uk/guidance/the-highway-code/rules-for-drivers-and-motorcyclists-89-to-102', 'The Highway Code — Fitness to drive (rules 90–91)'],
    ['https://www.gov.uk/using-mobile-phones-when-driving-the-law', 'GOV.UK — Using mobile phones when driving: the law'],
  ],
};
})();
