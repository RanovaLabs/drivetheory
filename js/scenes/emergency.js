/* Emergency vehicles (Highway Code rule 219). */
(function () {
const K = DT.kit, LN = K.LN, HW = K.HW, V30 = DT.mph(30);
const amb = () => DT.vehicle({ type: 'ambulance', color: 0xf3e21b, blueOn: () => true });
function sirenLabel(W, a, t1) {
  const l = W.label('🚨 Blue lights & siren', 0, 5.2, 0, { bg: 'rgba(25,80,220,.92)', scale: 8 });
  W.updaters.push((t) => { l.visible = t < t1; l.position.set(a.x, 5.2, a.z); });
}

function pullOver(W) {
  K.street(W, { z0: 360, z1: -620 }); K.town(W, { z0: 340, z1: -600, seed: 71 });
  const xIn = -HW + 1.25, zPull = 68, zStop = zPull - 25;
  const path = K.lanePath([[-LN, 400], [-LN, zPull + 15], [xIn, zPull - 8], [xIn, zStop - 30], [-LN, zStop - 52], [-LN, -900]]);
  const m = DT.motion(V30, 0, 400 - 150).cruiseTo(400 - (zPull + 15)).speedToAt(DT.mph(10), 400 - zPull + 10).stopAt(400 - zStop);
  const tStop = m.t;
  const ap = K.lanePath([[-LN, 600], [-LN, 100], [0.7, 78], [0.7, 8], [-LN, -14], [-LN, -1200]]);
  const am = DT.motion(20, 0, 600 - 220).cruiseTo(600 - 110).speedTo(11, 30).cruiseTo(600 - 15).accelTo(20, 2.4).cruise(2000);
  const A = W.actor(amb(), ap, am);
  const tPassed = am.timeAt(600 - (zStop - 45));
  m.waitUntil(tPassed + 1.2).accelTo(DT.mph(28), 1.6).cruise(900);
  const tSigIn = m.timeAt(400 - (zPull + 30)), tSigOut = tPassed;
  const me = K.me(W, path, m, { signals: [[0, null], [tSigIn, 'left'], [tStop + 0.5, null], [tSigOut, 'right'], [m.timeAt(400 - (zStop - 56)), null]] });
  K.mirrors(W, me, [[1.6, 3.4, 'mirrors'], [tPassed - 0.4, tPassed + 1.0, 'mirrors']]);
  sirenLabel(W, A, tPassed + 2);
  return { duration: Math.ceil(tPassed + 8), focus: me, camera: 'above', overview: { follow: true, target: () => ({ x: 0, z: Math.max(me.z - 22, Math.min(me.z, (me.z + A.z) / 2) - 4) }), yaw: 0.65, pitch: 0.55, dist: 44 },
    steps: [
      { t: 0, text: 'You are driving at 30 mph. Look and listen: an ambulance is coming up behind with <b>blue lights and siren</b>.' },
      { t: 1.6, tag: 'M', text: 'Check your mirrors. Decide where it can get past — don’t panic or brake suddenly.' },
      { t: tSigIn, tag: 'S', text: 'Signal left and pull in to the left where it is safe: not on a bend, at a junction, or the brow of a hill.' },
      { t: Math.min(tStop, tPassed - 3.2), tag: 'Stop', text: 'Stop if you need to. Don’t mount the kerb, and leave room for it to pass.' },
      { t: tPassed - 1.5, text: 'The ambulance passes. There may be another emergency vehicle following, so keep looking and listening.' },
      { t: tPassed, tag: 'MSM', text: 'Mirrors, signal right, and move off when it’s safe.' },
    ] };
}

function redLight(W) {
  const { d } = K.crossroads(W, 0);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let k = 0; k < 6; k++) { W.house(sx * (HW + 11.8), sz * (HW + 17 + k * 13), sx < 0 ? 90 : 270, { w: 10, d: 8 }); W.house(sx * (HW + 17 + k * 13), sz * (HW + 11.8), sz < 0 ? 180 : 0, { w: 10, d: 8 }); }
  const L = K.signalSet(W, 0, d);
  const tG = 22;
  K.schedule(W, [...L.nb, ...L.sb], [[0, 'red'], [tG - 2, 'redamber'], [tG, 'green']]);
  K.schedule(W, [...L.eb, ...L.wb], [[0, 'red']]);
  const zS = d + 0.3 + 2.15;
  const path = K.north(-LN, 400), m = DT.motion(0, 0, 400 - zS).waitUntil(tG + 1).accelTo(DT.mph(25), 1.8).cruise(400);
  const me = K.me(W, path, m);
  K.car(W, K.north(-LN, 400), DT.motion(0, 0, 400 - zS - 7).waitUntil(tG + 2.4).accelTo(DT.mph(25), 1.8).cruise(400), { color: 0x546e7a });
  // the ambulance comes up the other side of the road, slows and crosses the junction with care
  const ap = K.lanePath([[-LN, 500], [-LN, 120], [1.3, 90], [1.3, -16], [-LN, -40], [-LN, -900]]);
  const am = DT.motion(15, 0, 500 - 230).cruiseTo(500 - 60).speedTo(4, 40).cruise(30).accelTo(15, 2.0).cruise(1200);
  const A = W.actor(amb(), ap, am);
  // cross traffic stops for it
  const cross = (dir, lane, s0, col) => { const p = DT.path(dir === 'eb' ? [[-400, lane], [400, lane]] : [[400, lane], [-400, lane]]); K.car(W, p, DT.motion(0, 0, 400 - zS - s0), { color: col }); };
  cross('eb', -LN, 0, 0xeeeeee); cross('wb', LN, 0, 0x2e7d32);
  const tPass = am.timeAt(500 - zS);
  sirenLabel(W, A, am.timeAt(500 + 40));
  return { duration: tG + 7, focus: me, camera: 'above', overview: { x: 0, z: 14, yaw: 0.6, pitch: 0.6, dist: 52 },
    steps: [
      { t: 0, text: 'You are first in the queue at a <b>red light</b>.' },
      { t: 2.5, text: 'An ambulance with blue lights comes up behind you. You have nowhere safe to go.' },
      { t: 5, tag: 'Stay', text: '<b>Don’t</b> go through the red light, into a bus lane or over the stop line to make way — you would be breaking the law.' },
      { t: tPass - 2, text: 'The ambulance driver chooses a way past — here, on the empty right-hand side of the road.' },
      { t: tPass + 2, text: 'Emergency drivers are trained to treat a red light as a give way. Other traffic stops for them.' },
      { t: tG, tag: 'Green', text: 'Green. Look and listen for any more emergency vehicles before you move off.' },
    ] };
}

window.SCENES = [
  { id: 'pull', title: 'Letting an ambulance pass', summary: 'Look, listen, and <b>pull over safely</b> — not in a dangerous place.', build: pullOver },
  { id: 'red', title: 'At a red light', summary: 'Don’t break the law to make way: <b>stay behind the stop line</b>.', build: redLight },
];

window.LESSON = {
  id: 'emergency',
  lead: 'Ambulances, fire engines, police cars and other emergency vehicles use <b>flashing blue lights</b> and sirens (doctors may use green lights). Your job is to help them through — calmly and safely, without putting anyone else at risk.',
  keys: [
    ['Look and listen:', 'check your mirrors often; you may hear the siren before you see the lights.'],
    ['Let it pass:', 'pull to the left and stop if it is safe. Don’t brake harshly or stop on a bend, a junction or the brow of a hill.'],
    ['Stay legal:', 'don’t go through a red light, enter a bus lane during its hours, or mount the kerb dangerously.'],
    ['Keep watching:', 'more than one emergency vehicle may be coming.'],
  ],
  body: `
  <h2>Lights you might see</h2>
  <table class="data">
    <tr><th>Flashing light</th><th>Who</th></tr>
    <tr class="hl"><td>Blue</td><td>Police, fire, ambulance, coastguard, mountain rescue, blood service and other emergency services.</td></tr>
    <tr><td>Green</td><td>Doctors on emergency calls (they can’t make you give way, but let them past if you can).</td></tr>
    <tr><td>Amber</td><td>Slow-moving vehicles: road gritters, breakdown trucks, tractors, wide loads. Take care.</td></tr>
  </table>
  <div class="cols">
    <div>
      <h3>On a motorway or dual carriageway</h3>
      <p>Move out of the way where it is safe. Emergency vehicles may use the hard shoulder or any lane. On smart motorways they may use closed lanes too.</p>
    </div>
    <div>
      <h3>If police want you to stop</h3>
      <p>A police car behind you flashing blue lights and headlights, and signalling left, wants you to pull over. Stop as soon as it is safe and switch off your engine.</p>
    </div>
  </div>`,
  quiz: [
    { q: 'You hear a siren and see blue flashing lights in your mirror. What should you do?', options: ['Brake hard and stop immediately', 'Pull to the side and stop when it is safe', 'Speed up to stay ahead', 'Ignore it'], answer: 1, explain: 'Rule 219: take appropriate action to let it pass, while complying with traffic signs.' },
    { q: 'You are waiting at a red light and an ambulance is behind you. Should you go through the red light?', options: ['Yes, to let it through', 'No — stay where you are unless it is safe and legal to move', 'Yes, but slowly', 'Only if the ambulance flashes its lights'], answer: 1, explain: 'You must not break the law (red lights, bus lanes) to make way.' },
    { q: 'What does a flashing green light on a vehicle mean?', options: ['A police car', 'A doctor on an emergency call', 'A slow-moving vehicle', 'A learner driver'], answer: 1, explain: 'Doctors on emergency calls may use flashing green lights.' },
    { q: 'Which vehicles use flashing amber lights?', options: ['Ambulances', 'Slow-moving vehicles such as gritters and tractors', 'Police cars', 'Fire engines'], answer: 1, explain: 'Amber beacons warn of slow-moving or wide vehicles.' },
    { q: 'Where should you avoid stopping to let an emergency vehicle pass?', options: ['On a straight road with a wide verge', 'On a bend, at a junction or on the brow of a hill', 'In a lay-by', 'On a wide road'], answer: 1, explain: 'Stopping in those places could cause a crash or block the emergency vehicle.' },
    { q: 'An emergency vehicle has just passed you. What should you do next?', options: ['Pull out immediately', 'Look and listen for more emergency vehicles before moving off', 'Follow it closely to get through traffic', 'Flash your lights'], answer: 1, explain: 'There may be others following. Check carefully before moving off.' },
  ],
  sources: [
    ['https://www.gov.uk/guidance/the-highway-code/road-users-requiring-extra-care-204-to-225', 'The Highway Code — Emergency and incident support vehicles (rules 219–220)'],
  ],
};
})();
