/* Vulnerable road users: hierarchy of road users (H1–H3), horse riders, cyclists (rules 204–215). */
(function () {
const K = DT.kit, LN = K.LN, HW = K.HW;

function horse(W) {
  K.country(W, { z0: 420, z1: -900, seed: 51 });
  W.sign(DT.SIGN.horse(), -HW - 1.5, 330, 0, { w: 0.9 });
  const vS = DT.mph(4.5), tOut = 9;
  const r = K.overtake(W, { make: () => K.horse(), vSlow: vS, zSlow0: 170, xSlow: -HW + 1.1, gap0: 14, tOut, vPass: DT.mph(10), acc: 0.6, xFollow: -LN, xPass: (-HW + 1.1) + 0.45 + 2.0 + 0.9, outLen: 22, inLen: 24, clear: 9 });
  // approach: 40 mph, slow right down when you see the rider
  const me = K.me(W, r.path, r.m, { signals: [[0, null], [tOut - 1.6, 'right'], [r.tIn, null]] });
  const lab = K.dynLabel(W, 7);
  W.updaters.push(() => {
    const side = Math.abs(me.x - r.slow.x) - 0.9 - 0.45, along = Math.abs(me.z - r.slow.z);
    lab.visible = along < 6 && side > 1; if (lab.visible) { lab.position.set((me.x + r.slow.x) / 2, 4.2, r.slow.z); const ft = DT.toFt(side); lab.set(`${ft.toFixed(1)} ft · ${Math.round(DT.toMph(me.v))} mph`, ft >= 6.4 && DT.toMph(me.v) <= 10.5 ? 'rgba(30,142,62,.92)' : 'rgba(198,40,40,.92)'); }
  });
  return { duration: Math.ceil(r.tIn + 5), focus: me, camera: 'above', overview: { follow: true, yaw: 0.5, pitch: 0.5, dist: 28 },
    steps: [
      { t: 0, text: 'A horse rider ahead on a narrow country lane. Horses can be startled by noise or a car passing close.' },
      { t: 2, tag: 'Slow', text: 'Slow right down and stay well back. Be patient — don’t sound your horn or rev the engine.' },
      { t: tOut - 2.5, tag: 'MSM', text: 'When it is safe, mirrors and signal.' },
      { t: tOut, text: 'Pass <b>wide and slowly</b>: at <b>10 mph or less</b>, leaving at least <b>6½ feet</b>.' },
      { t: r.tBack, text: 'Move back in gently once you are well past, then build up speed gradually.' },
    ] };
}

function h3(W) {
  const hw = 4.2, zj = -40, xL = -1.2, xC = -hw + 0.75;
  K.street(W, { hw, z0: 320, z1: -420 });
  K.sideRoad(W, 'left', zj, 140, { mainHw: hw });
  W.line([-hw + 1.5, 240], [-hw + 1.5, zj + 9], 0.15); W.dash([[-hw + 1.5, zj + 9], [-hw + 1.5, zj - 9]], 0.15, 1, 1); W.line([-hw + 1.5, zj - 9], [-hw + 1.5, -400], 0.15);
  const bike = DT.canvasTex('bikedecal2', 256, 256, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 12; c.beginPath(); c.arc(70, 160, 46, 0, 7); c.stroke(); c.beginPath(); c.arc(186, 160, 46, 0, 7); c.stroke(); c.beginPath(); c.moveTo(70, 160); c.lineTo(118, 90); c.lineTo(186, 160); c.moveTo(118, 90); c.lineTo(160, 90); c.lineTo(132, 160); c.stroke(); });
  for (const z of [140, 40, -120]) W.decal(bike, xC, z, 270, 1.3, 1.0);
  K.town(W, { hw, z0: 300, z1: -400, seed: 52, skip: (sx, z) => sx < 0 && Math.abs(z - zj) < 22 });
  const path = K.leftTurn(zj, 6.5, 400, xL), cz = zj + LN + 6.5, sArc = path.nearestS(xL, cz), s = (z) => path.nearestS(xL, z);
  const m = DT.motion(DT.mph(25), 0, s(150)).cruiseTo(s(zj + 75)).speedToAt(DT.mph(8), sArc - 8).stopAt(sArc - 1.5);
  const tStop = m.t;
  const cp = K.north(xC, 400), vC = 5.6, cs = (z) => 400 - z;
  const tCycPast = tStop + 2.4; // the cyclist passes the side road just after you arrive
  const cm = DT.motion(vC, 0, cs(zj - HW - 2) - vC * tCycPast).cruise(800);
  W.actor(K.cyclist({ top: 0x43a047 }), cp, cm);
  m.waitUntil(tCycPast + 0.8).accelTo(DT.mph(10), 1.6).cruise(22).speedTo(DT.mph(18), 30).cruise(300);
  const tSig = m.timeAt(s(95)), tOut = m.timeAt(sArc + 18);
  const me = K.me(W, path, m, { signals: [[0, null], [tSig, 'left'], [tOut, null]] });
  K.mirrors(W, me, [[m.timeAt(s(110)), m.timeAt(s(110)) + 1.4, 'mirrors'], [tStop - 1.2, tStop, 'blindL']]);
  return { duration: Math.ceil(tOut + 3), focus: me, camera: 'above', overview: { x: -4, z: zj + 14, yaw: 0.7, pitch: 0.6, dist: 40 },
    steps: [
      { t: 0, text: 'You want to turn left. There is a <b>cycle lane</b> on your left.' },
      { t: m.timeAt(s(110)), tag: 'M', text: 'Check your mirrors. You passed a cyclist a few seconds ago — they are now coming up the cycle lane on your left.' },
      { t: tSig, tag: 'S', text: 'Signal left. The signal does not give you the right to turn across the cyclist.' },
      { t: tStop - 1.2, tag: 'Look', text: 'Check your left blind spot. The cyclist is going straight on.' },
      { t: tStop, tag: 'H3', text: 'Rule <b>H3</b>: don’t cut across cyclists going ahead when you turn. Wait for them to pass the junction.' },
      { t: tCycPast + 0.8, text: 'They have passed. Now turn into the side road.' },
    ] };
}

window.SCENES = [
  { id: 'horse', title: 'Passing a horse', summary: 'Slow to <b>10 mph or less</b> and pass at least <b>6½ feet</b> away. No horn, no revving.', build: horse },
  { id: 'h3', title: 'Cyclist on your left (H3)', summary: 'When turning, <b>don’t cut across</b> a cyclist going straight ahead.', build: h3 },
];

window.LESSON = {
  id: 'vulnerable',
  lead: 'Pedestrians, cyclists, horse riders and motorcyclists are the most likely to be hurt in a collision. Since 2022 the Highway Code puts this into a <b>hierarchy of road users</b>: those who can do the greatest harm have the greatest responsibility.',
  keys: [
    ['Hierarchy (H1):', 'drivers of cars, vans and lorries have the most responsibility to reduce danger to others.'],
    ['At junctions (H2):', 'give way to pedestrians crossing or waiting to cross a road you are turning into.'],
    ['Turning (H3):', 'don’t cut across cyclists, horse riders or horse-drawn vehicles going ahead.'],
    ['Passing:', 'cyclists — at least 5 feet at up to 30 mph; horses — at least 6½ feet at 10 mph or less; pedestrians in the road — at least 6½ feet, slowly.'],
  ],
  body: `
  <h2>Who to look out for</h2>
  <div class="cols">
    <div>
      <h3>Pedestrians</h3>
      <p>Take extra care near schools, shops, bus stops and parked vehicles. Older people may need more time to cross; children may run out without looking. A white cane means someone is visually impaired; a red and white cane means they are also deaf.</p>
      <h3>Cyclists</h3>
      <p>Cyclists may ride in the centre of the lane on quiet roads, in slow traffic and approaching junctions — to make themselves seen. They may also ride two abreast. Look for them before opening your car door (the “Dutch reach” — opening the door with your far hand makes you look back).</p>
    </div>
    <div>
      <h3>Horse riders</h3>
      <p>Riders often ride two abreast for safety, or with a young or nervous horse on the inside. Look for signals from the rider, keep your speed down and never sound your horn or rev your engine near horses.</p>
      <h3>Motorcyclists</h3>
      <p>They are easy to miss, especially at junctions. Look twice for bikes, and check your blind spots before changing lanes or turning.</p>
    </div>
  </div>
  <div class="callout">The figures in the Highway Code are in metres: 1.5 metres for cyclists and 2 metres for horses and pedestrians — about 5 feet and 6½ feet.</div>`,
  quiz: [
    { q: 'Under the hierarchy of road users, who has the greatest responsibility to reduce danger?', options: ['Pedestrians', 'Cyclists', 'Those driving vehicles that can cause the greatest harm', 'Everyone equally'], answer: 2, explain: 'Rule H1: those in charge of vehicles that can cause the greatest harm have the greatest responsibility.' },
    { q: 'You are passing a horse rider. What speed and distance should you use?', options: ['20 mph, 3 feet', '10 mph or less, at least 6½ feet', '15 mph, at least 5 feet', 'Any speed if you sound your horn'], answer: 1, explain: 'Rule 215: pass at 10 mph or less and allow at least 2 metres (6½ feet).' },
    { q: 'You are turning left into a side road. A cyclist on your left is going straight ahead. What should you do?', options: ['Turn quickly in front of them', 'Give way to the cyclist', 'Sound your horn', 'Signal and turn — they will stop'], answer: 1, explain: 'Rule H3: don’t cut across cyclists going ahead when turning.' },
    { q: 'A pedestrian with a white stick with a red band is waiting to cross. What does it mean?', options: ['They are elderly', 'They are deaf and visually impaired', 'They are a guide', 'They are a school crossing patrol'], answer: 1, explain: 'A white cane with a red band means the person is deafblind.' },
    { q: 'Why might a cyclist ride in the middle of the lane?', options: ['To slow drivers down on purpose', 'To be more visible, e.g. on quiet roads, in slow traffic or approaching a junction', 'Because it is illegal to ride near the kerb', 'They never should'], answer: 1, explain: 'The Highway Code says cyclists may ride in the centre of the lane to make themselves clearly visible.' },
    { q: 'What is the “Dutch reach”?', options: ['A way of parking', 'Opening your car door with the hand furthest from it, so you look back for cyclists', 'A hand signal for turning right', 'Reaching for the handbrake'], answer: 1, explain: 'Using the far hand turns your body so you can check over your shoulder before opening the door.' },
  ],
  sources: [
    ['https://www.gov.uk/guidance/the-highway-code/introduction', 'The Highway Code — Introduction: rules H1, H2 and H3'],
    ['https://www.gov.uk/guidance/the-highway-code/road-users-requiring-extra-care-204-to-225', 'The Highway Code — Road users requiring extra care (rules 204–225)'],
  ],
};
})();
