/* Parking and manoeuvres (Highway Code rules 238–252; DVSA driving test manoeuvres). */
(function () {
const K = DT.kit, LN = K.LN, HW = K.HW, T = THREE;
const slow = 1.0; // reversing speed, m/s (about 2 mph)

function parallel(W) {
  K.street(W, { z0: 260, z1: -260 }); K.town(W, { z0: 240, z1: -240, seed: 91 });
  const xp = -HW + 1.0, zA = -12, zB = 3, zT = (zA + zB) / 2; // car A in front of the gap, car B behind
  K.parked(W, xp, zA, 0, { color: 0x37474f }); K.parked(W, xp, zB, 0, { color: 0x8d6e63 });
  K.parked(W, xp, -40, 0, { color: 0x1565c0 }); K.parked(W, xp, 32, 0, { color: 0x9e9e9e });
  const xLane = -0.2, zCusp = zA - 0.9;
  const fwd = DT.path([[xLane, 160], [xLane, zCusp]]);
  const rev = K.lanePath([[xLane, zCusp], [xLane, zCusp + 1.0], [xp + 0.1, zT + 0.4], [xp, zT + 1.6], [xp, zT + 2.4]], 0.5);
  const path = DT.path([...fwd.p, ...rev.p.slice(1)]);
  const sC = fwd.length, sEnd = path.length;
  const m = DT.motion(DT.mph(15), 0, fwd.length - 120).cruiseTo(sC - 18).stopAt(sC);
  const tCusp = m.t; m.wait(2.6).accelTo(slow, 0.6).cruiseTo(sEnd - 0.6).stopAt(sEnd); const tDone = m.t; m.wait(3);
  const tR = tCusp + 1.2;
  const me = K.me(W, path, m, { gears: [[0, 'D'], [tR, 'R']], signals: [[0, null], [m.timeAt(sC - 40), 'left'], [tCusp + 0.6, null]] });
  K.mirrors(W, me, [[tCusp + 0.2, tCusp + 1.2, 'all'], [tCusp + 3.0, tCusp + 5.0, 'mirrors']]);
  const T1 = (ds) => m.timeAt(sC + ds);
  return { duration: Math.ceil(tDone + 3), focus: me, camera: 'above', overview: { x: -1.5, z: zT - 2, yaw: 1.0, pitch: 0.85, dist: 26 },
    steps: [
      { t: 0, text: 'You want to park in the gap between two cars, about two car lengths long.' },
      { t: m.timeAt(sC - 40), tag: 'MSM', text: 'Mirrors and signal left so the driver behind knows you are stopping.' },
      { t: tCusp - 1, text: 'Stop alongside the front car, about a door’s width away, with your back bumper roughly level with its back bumper.' },
      { t: tCusp + 0.2, tag: 'Look', text: 'Before reversing, <b>look all around</b> — mirrors and over both shoulders — for pedestrians, cyclists and traffic.' },
      { t: tR, tag: 'R', text: 'Reverse slowly under full control (clutch control). Keep looking, mostly out of the rear window.' },
      { t: T1(2.5), text: 'When your rear is level with the back of the front car, steer left to swing in towards the kerb.' },
      { t: T1(5.5), text: 'As the car angles in, steer right to bring the front in and straighten up.' },
      { t: tDone, tag: 'Done', text: 'Parked close and parallel to the kerb, within about two car lengths. Handbrake on, neutral.' },
    ] };
}

function bay(W) {
  // car park: aisle runs east-west at z = 0, bays to the south (z 2.5 .. 7.3), 2.5 m wide
  W.rect(0, 2, 90, 24, 0, DT.COL.road, 2);
  const bw = 2.5, bz0 = 2.6, bz1 = 7.4;
  for (let k = -12; k <= 12; k++) W.line([k * bw + bw / 2, bz0], [k * bw + bw / 2, bz1], 0.1);
  for (let k = -12; k <= 12; k++) W.line([k * bw + bw / 2, -bz0], [k * bw + bw / 2, -bz1], 0.1);
  W.line([-30, bz1], [30, bz1], 0.1); W.line([-30, -bz1], [30, -bz1], 0.1);
  const xb = 2 * bw; // target bay
  const cols = [0x37474f, 0xeeeeee, 0x8d6e63, 0x1565c0, 0x546e7a, 0x9e9e9e, 0x2e7d32];
  for (let k = -9; k <= 9; k++) { const x = k * bw; if (x === xb || k === -3 || k === 6) continue; K.parked(W, x, 5.0, (k + 9) % 3 ? 0 : 180, { color: cols[(k + 20) % 7] }); if (k % 4) K.parked(W, x, -5.0, 180, { color: cols[(k + 23) % 7] }); }
  for (let k = 0; k < 4; k++) W.lamppost(-26 + k * 17, 9.5, -1);
  W.trees(40, -80, 80, -60, 60, (x, z) => Math.abs(z) > 16 || Math.abs(x) > 48, 92);
  for (let k = 0; k < 5; k++) W.house(-40 + k * 20, -30, 180, { w: 14, d: 10, h: 7 });
  const R = 5.2, xc = xb + R;
  const fwd = DT.path([[-40, -0.6], [xc, -0.6]]);
  const arc = DT.arc(xc, -0.6 + R, R, -90, -180, 0.3); // backing west, swinging south into the bay
  const rev = DT.path([[xc, -0.6], ...arc.slice(1), [xb, 5.0]]);
  const path = DT.path([...fwd.p, ...rev.p.slice(1)]), sC = fwd.length, sEnd = path.length;
  const m = DT.motion(DT.mph(8), 0, 0).cruiseTo(sC - 8).stopAt(sC); const tCusp = m.t;
  m.wait(2.4).accelTo(slow, 0.6).cruiseTo(sEnd - 0.6).stopAt(sEnd); const tDone = m.t; m.wait(3);
  const me = K.me(W, path, m, { gears: [[0, 'D'], [tCusp + 1.2, 'R']] });
  K.mirrors(W, me, [[tCusp + 0.2, tCusp + 1.4, 'all']]);
  W.actor(DT.person({ top: 0xef6c00 }), DT.path([[-18, -9], [30, -9]]), DT.motion(1.2, 0, 0).cruise(80), { walker: true });
  return { duration: Math.ceil(tDone + 3), focus: me, camera: 'above', overview: { x: xb + 2, z: 2, yaw: 0.35, pitch: 0.95, dist: 24 },
    steps: [
      { t: 0, text: 'Bay parking: on the test you may be asked to reverse into a bay (or drive in forwards and reverse out).' },
      { t: tCusp - 2, text: 'Drive slowly past the bay and stop with your car about level with the far side of the next bay.' },
      { t: tCusp + 0.2, tag: 'Look', text: 'Look all around — car parks are full of people walking between cars.' },
      { t: tCusp + 1.2, tag: 'R', text: 'Reverse very slowly. As the bay lines appear in your left door mirror, steer hard left.' },
      { t: m.timeAt(sC + 5), text: 'Watch both door mirrors: keep the car between the lines and stop if anyone comes close.' },
      { t: m.timeAt(sEnd - 2.5), text: 'Straighten the wheel as the car lines up with the bay.' },
      { t: tDone, tag: 'Done', text: 'Parked within the lines. Reversing in now makes driving out safer later.' },
    ] };
}

window.SCENES = [
  { id: 'parallel', title: 'Parallel parking', summary: 'Signal, stop alongside, <b>look all round</b>, then reverse slowly into the gap.', build: parallel },
  { id: 'bay', title: 'Reverse bay parking', summary: 'Reverse into a bay slowly, using your mirrors and looking all around.', build: bay },
];

window.LESSON = {
  id: 'parking',
  lead: 'Parking safely means two things: <b>choosing a legal, safe place</b>, and <b>manoeuvring slowly</b> with all-round observation. On the driving test you will be asked to do one reversing manoeuvre.',
  keys: [
    ['Before reversing:', 'look all around, not just in the mirrors. You are responsible for checking the area is clear.'],
    ['Go slowly:', 'reverse at walking pace or slower, and keep looking while the car moves.'],
    ['Park legally:', 'not on zig-zags, near junctions, at bus stops, opposite or within 32 feet (10 metres) of a junction, or where you’d block a dropped kerb.'],
    ['At night:', 'on roads with a speed limit over 30 mph you must use parking lights; always park facing the direction of traffic.'],
  ],
  body: `
  <h2>Where you must not stop or park</h2>
  <div class="cols">
    <div>
      <ul>
        <li>On a motorway (except in an emergency) or clearway.</li>
        <li>On zig-zag lines at a crossing, or double yellow lines during the restriction.</li>
        <li>In a bus, tram or cycle lane during its hours of operation.</li>
        <li>On or near a school entrance marked “keep clear”.</li>
        <li>Where you would block a dropped kerb, a driveway or an emergency access.</li>
      </ul>
    </div>
    <div>
      <ul>
        <li>Opposite or within 32 feet (10 metres) of a junction, except in an authorised space.</li>
        <li>Near the brow of a hill or a hump bridge, or on a bend.</li>
        <li>Opposite a traffic island, or another parked vehicle if it would narrow the road too much.</li>
        <li>On the pavement in London, and anywhere it would block pedestrians, wheelchairs or prams.</li>
        <li>In parking spaces reserved for Blue Badge holders, residents or motorcycles, unless entitled.</li>
      </ul>
    </div>
  </div>
  <h2>Test manoeuvres</h2>
  <p>You’ll be asked to do one of: parallel park at the side of the road; park in a bay (driving in and reversing out, or reversing in and driving out); or pull up on the right-hand side of the road, reverse about two car lengths, and rejoin the traffic.</p>
  <div class="callout">Switch off the engine and headlights, apply the handbrake, and look for cyclists before you open the door (the “Dutch reach” helps).</div>
  <h2>Red routes and parking at night</h2>
  <div class="cols">
    <div>
      <h3>Red routes</h3>
      <p><b>Double red lines</b> mean no stopping at any time, not even to drop someone off or load. A <b>single red line</b> means no stopping during the hours shown on the signs. Marked bays on red routes allow stopping only as their signs say.</p>
    </div>
    <div>
      <h3>At night</h3>
      <p>You <b>must not</b> park on a road at night facing against the flow of traffic, unless it is a recognised parking space (rule 248). On a road with a speed limit <b>over 30 mph</b>, you must show parking lights (rule 249). On a 30 mph road you can park without lights if you are at least 32 feet (10 metres) from a junction, close to the kerb and facing the way the traffic goes (rule 250).</p>
    </div>
  </div>`,
  quiz: [
    { q: 'What should you do before you start to reverse?', options: ['Check only your interior mirror', 'Look all around, including over your shoulders', 'Sound your horn', 'Turn on your hazard lights'], answer: 1, explain: 'Rule 202: check all around for pedestrians and other road users before and while reversing.' },
    { q: 'How close to a junction must you not park?', options: ['Within 32 feet (10 metres)', 'Within 5 feet', 'Within 100 yards', 'There is no rule'], answer: 0, explain: 'Rule 243: do not park opposite or within 32 feet (10 metres) of a junction, except in an authorised space.' },
    { q: 'At night on a road with a 40 mph limit, how should you park?', options: ['With parking lights on, facing the direction of traffic', 'Facing either way, with no lights', 'With headlights on full', 'With hazard lights on'], answer: 0, explain: 'Rules 248–249: park facing the direction of the traffic and use parking lights where the limit is over 30 mph.' },
    { q: 'Why is it often safer to reverse into a parking bay?', options: ['It uses less fuel', 'You can drive out forwards with a better view', 'It is required by law', 'It is quicker'], answer: 1, explain: 'Driving out forwards gives a much better view of people and traffic.' },
    { q: 'Where must you not park?', options: ['In a marked bay', 'On the zig-zag lines of a pedestrian crossing', 'In a lay-by', 'On a residential street with no lines'], answer: 1, explain: 'You must not stop or park on zig-zag lines at a crossing.' },
    { q: 'You are parallel parking. How fast should you reverse?', options: ['Quickly, to block traffic for less time', 'Very slowly, under full control', 'At about 10 mph', 'It doesn’t matter'], answer: 1, explain: 'Go slowly so you can stop at once if someone appears.' },
    { q: 'You park on a road at night. Which way must your car face?', options: ['Either way', 'In the direction of the traffic flow', 'Against the traffic flow so your headlights are seen', 'Towards the nearest junction'], answer: 1, explain: 'Rule 248: you must not park facing against the traffic flow at night unless in a recognised parking space.' },
    { q: 'What do double red lines at the edge of the road mean?', options: ['No stopping at any time', 'No parking at night only', 'Loading only', 'Buses only'], answer: 0, explain: 'Double red lines on a red route mean no stopping at any time.' },
  ],
  sources: [
    ['https://www.gov.uk/guidance/the-highway-code/waiting-and-parking-238-to-252', 'The Highway Code — Waiting and parking (rules 238–252)'],
    ['https://www.gov.uk/driving-test/what-happens-during-test', 'GOV.UK — Driving test: reversing your vehicle'],
  ],
};
})();
