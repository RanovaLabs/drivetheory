/* Road signs and markings ("Know your traffic signs", Highway Code rules 127–132). */
(function () {
const K = DT.kit, LN = K.LN, HW = K.HW, S = DT.SIGN;
const KIND = { order: ['Order', 'rgba(198,40,40,.92)'], warn: ['Warning', 'rgba(230,120,0,.95)'], pos: ['Must do', 'rgba(21,101,192,.95)'], info: ['Info', 'rgba(46,125,50,.95)'] };

function gallery(W) {
  const z0 = 320, z1 = -760; K.street(W, { z0, z1 }); K.town(W, { z0: z0 - 20, z1: z1 + 20, step: 16, seed: 21 });
  const list = [
    [S.speed(30), 'order', '30 mph limit', 'A <b>red circle</b> gives an order. Here: maximum speed 30 mph.'],
    [S.noOvertake(), 'order', 'No overtaking', 'Red circle again: <b>no overtaking</b>.'],
    [S.children(), 'warn', 'Children', 'A <b>red triangle</b> warns you. Children — maybe a school ahead.'],
    [S.bendR(), 'warn', 'Bend to the right', 'Warning: <b>bend to the right</b>. Slow down before it.'],
    [S.aheadOnly(), 'pos', 'Ahead only', 'A <b>blue circle</b> tells you what you must do: <b>ahead only</b>.'],
    [S.noRight(), 'order', 'No right turn', '<b>No right turn</b> (order).'],
    [S.oneWay(), 'info', 'One-way traffic', 'A <b>rectangle</b> gives information: one-way traffic ahead.'],
    [S.text('dir', [{ t: 'Solihull (A41)', size: 54 }, { t: 'Shirley  2', size: 50 }], '#0b6b3a', '#fff'), 'info', 'Primary route', '<b>Green</b> direction signs are for primary routes; blue for motorways; white for local roads.'],
    [S.giveway(), 'order', 'Give way', '<b>Give way</b>: the only upside-down triangle.'],
    [S.stop(), 'order', 'STOP', '<b>STOP</b>: the only eight-sided sign. You must stop at the line.'],
  ];
  const v = DT.mph(25), path = K.north(-LN, 360), s = (z) => 360 - z;
  const m = DT.motion(v, 0, s(270)).cruise(2000);
  const me = K.me(W, path, m);
  const steps = [{ t: 0, text: 'Sign <b>shapes</b> tell you what kind of message it is, even before you can read it.' }];
  list.forEach(([tex, kind, name, text], i) => {
    const z = 200 - i * 62, big = name === 'Primary route';
    W.sign(tex, -HW - 1.4, z, 0, big ? { w: 2.8, ph: 1.4, h: 2.3 } : { w: 1.4, h: 2.4 });
    W.label(KIND[kind][0] + ': ' + name, -HW - 1.4, big ? 4.9 : 4.4, z, { bg: KIND[kind][1], scale: 5.2 });
    steps.push({ t: m.timeAt(s(z + 30)), tag: KIND[kind][0], text });
  });
  W.line([-HW, 200 - 9 * 62 - 2.5], [0, 200 - 9 * 62 - 2.5], 0.3); W.text('STOP', -LN, 200 - 9 * 62 + 1.5, 0, 2.4, 4.5);
  const m2 = DT.motion(v, 0, s(270)).cruiseTo(s(200 - 9 * 62 + 30)).stopAt(s(200 - 9 * 62 - 2.5 + 0.3 + 2.15)); m2.wait(2.5);
  me.motion = m2;
  return { duration: Math.ceil(m2.t), focus: me, camera: 'above', overview: { target: () => ({ x: -3.6, z: me.z - 12 }), yaw: 0.55, pitch: 0.24, dist: 16 }, steps };
}

function markings(W) {
  const z0 = 300, z1 = -700; W.road([0, z0], [0, z1], 2 * HW, { pave: 2.8 }); K.town(W, { z0: z0 - 20, z1: z1 + 20, step: 16, seed: 22 });
  const Y = DT.COL.yellow;
  // 1 lane line: short dashes, long gaps
  W.dash([[0, 260], [0, 150]], 0.12, 2, 7);
  // 2 hazard warning line: long dashes, short gaps
  W.dash([[0, 150], [0, 60]], 0.15, 6, 2);
  // 3 double white lines, solid both sides
  W.line([-0.15, 60], [-0.15, -30], 0.1); W.line([0.15, 60], [0.15, -30], 0.1);
  // 4 hatched area with broken border
  const hz0 = -40, hz1 = -130;
  W.dash([[-0.9, hz0 - 8], [-0.9, hz1 + 8]], 0.12, 1, 1.5); W.dash([[0.9, hz0 - 8], [0.9, hz1 + 8]], 0.12, 1, 1.5);
  W.line([0, hz0], [-0.9, hz0 - 8], 0.12); W.line([0, hz0], [0.9, hz0 - 8], 0.12); W.line([0, hz1], [-0.9, hz1 + 8], 0.12); W.line([0, hz1], [0.9, hz1 + 8], 0.12);
  for (let z = hz0 - 10; z > hz1 + 10; z -= 3) W.line([-0.85, z + 0.8], [0.85, z - 0.8], 0.25);
  // 5 SLOW and double yellow lines
  W.dash([[0, hz1 - 2], [0, -320]], 0.12, 3, 6);
  W.text('SLOW', -LN, -170, 0, 2.6, 5.2);
  W.line([-HW + 0.2, -150], [-HW + 0.2, -300], 0.1, Y); W.line([-HW + 0.42, -150], [-HW + 0.42, -300], 0.1, Y);
  // 6 zig-zags before a crossing
  for (const x of [-HW + 0.3, 0, HW - 0.3]) W.zigzag(-330, -350, x);
  for (let k = 0; k < 6; k++) W.rect(-3.05 + k * 1.2, -353, 0.6, 3.0, 0, DT.COL.white, 3);
  W.belisha(-HW - 0.6, -353); W.belisha(HW + 0.6, -353);
  const v = DT.mph(20), path = K.north(-LN, 360), s = (z) => 360 - z;
  const m = DT.motion(v, 0, s(290)).cruise(2000);
  const me = K.me(W, path, m), T = (z) => m.timeAt(s(z));
  [[205, 'Lane line'], [105, 'Hazard warning line'], [15, 'Double white lines'], [-85, 'Hatched area'], [-170, 'SLOW / double yellow'], [-340, 'Zig-zags']].forEach(([z, n]) => W.label(n, 4.6, 3, z, { scale: 6, bg: 'rgba(15,22,35,.85)' }));
  return { duration: Math.ceil(T(-380)), focus: me, camera: 'above', overview: { target: () => ({ x: -0.5, z: me.z - 14 }), yaw: 0.35, pitch: 0.55, dist: 25 },
    steps: [
      { t: 0, tag: 'Lines', text: '<b>Short dashes, long gaps</b>: an ordinary lane or centre line.' },
      { t: T(150), tag: 'Hazard', text: '<b>Long dashes, short gaps</b>: a hazard warning line. Don’t cross it unless you can see the road is clear well ahead.' },
      { t: T(60), tag: 'Solid', text: '<b>Double white lines</b>, solid on your side: you must not cross or straddle them (except to turn into a side road, pass a stationary vehicle, or pass a cyclist, horse or road works vehicle at 10 mph or less).' },
      { t: T(hz0), tag: 'Hatch', text: '<b>Hatched area</b> with a broken border: don’t drive on it unless you have to and you can see it is safe. If the border is solid, you must not enter except in an emergency.' },
      { t: T(-150), tag: 'Yellow', text: '<b>Double yellow lines</b> at the kerb: no waiting at any time. <b>SLOW</b> painted on the road: there is a hazard ahead.' },
      { t: T(-320), tag: 'Zig-zag', text: '<b>Zig-zag lines</b> at a crossing: no stopping, parking or overtaking the leading vehicle.' },
    ] };
}

window.SCENES = [
  { id: 'signs', title: 'Sign shapes', summary: '<b>Circles</b> give orders, <b>triangles</b> warn, <b>rectangles</b> inform. Blue circles tell you what you must do.', build: gallery },
  { id: 'marks', title: 'Road markings', summary: 'The more paint, the bigger the warning: from a lane line to solid double white lines.', build: markings },
];

window.LESSON = {
  id: 'signs',
  lead: 'Road signs speak a simple language of shapes and colours. Once you know it, you can understand most signs at a glance — the theory test asks about many of them.',
  keys: [
    ['Circles give orders:', 'a red ring says what you must not do; a blue circle says what you must do.'],
    ['Triangles warn:', 'something ahead — a bend, children, a junction, a level crossing.'],
    ['Rectangles inform:', 'directions, one-way roads, lane information.'],
    ['Lines on the road:', 'the longer the white dashes and the shorter the gaps, the greater the danger. Solid lines are orders.'],
  ],
  body: `
  <h2>Colours</h2>
  <table class="data">
    <tr><th>Sign</th><th>Means</th></tr>
    <tr><td>Red ring (circle)</td><td>Prohibition — you must not (e.g. no entry, no overtaking, speed limit).</td></tr>
    <tr><td>Blue circle</td><td>Positive instruction — you must (e.g. ahead only, keep left, turn left).</td></tr>
    <tr><td>Red triangle</td><td>Warning of a hazard ahead.</td></tr>
    <tr><td>Blue rectangle</td><td>Motorway direction signs, or information on other roads.</td></tr>
    <tr><td>Green rectangle</td><td>Primary route direction signs.</td></tr>
    <tr><td>White rectangle</td><td>Local and non-primary route direction signs.</td></tr>
    <tr><td>Brown rectangle</td><td>Tourist attractions.</td></tr>
  </table>
  <div class="cols">
    <div>
      <h3>Special shapes</h3>
      <p><b>STOP</b> is the only eight-sided sign and <b>Give way</b> is the only upside-down triangle. Their shapes are unique so you can recognise them even if they are covered in snow or dirt.</p>
    </div>
    <div>
      <h3>Signs with plates</h3>
      <p>A small plate under a sign adds detail — such as a distance (“200 yds”), times of day, or which vehicles it applies to. Read the whole sign.</p>
    </div>
  </div>`,
  quiz: [
    { q: 'What does a red circle on a road sign usually mean?', options: ['A warning', 'An order telling you what you must not do', 'Information', 'A tourist attraction'], answer: 1, explain: 'Circles give orders; a red ring is a prohibition.' },
    { q: 'What shape are most warning signs?', options: ['Circles', 'Rectangles', 'Triangles', 'Octagons'], answer: 2, explain: 'Warning signs are mostly triangular, with a red border.' },
    { q: 'What does a blue circular sign usually mean?', options: ['You must do something', 'You must not do something', 'Information', 'Motorway ahead'], answer: 0, explain: 'Blue circles give positive instructions, such as “ahead only”.' },
    { q: 'Why is the STOP sign eight-sided?', options: ['It looks good', 'So it can be recognised even if covered in snow or dirt', 'It is cheaper to make', 'So it can be seen at night'], answer: 1, explain: 'Its unique shape can be recognised even when the face is obscured.' },
    { q: 'A white line with long dashes and short gaps is:', options: ['A lane line', 'A hazard warning line', 'A give way line', 'A parking bay marking'], answer: 1, explain: 'Hazard warning lines have longer dashes and shorter gaps than normal centre lines.' },
    { q: 'What do double yellow lines along the kerb mean?', options: ['No stopping at any time', 'No waiting at any time', 'Parking for permit holders', 'Bus lane'], answer: 1, explain: 'Double yellow lines mean no waiting at any time, unless there are signs showing seasonal restrictions.' },
  ],
  sources: [
    ['https://www.gov.uk/guidance/the-highway-code/traffic-signs', 'The Highway Code — Traffic signs'],
    ['https://www.gov.uk/guidance/the-highway-code/road-markings', 'The Highway Code — Road markings'],
    ['https://www.gov.uk/government/publications/know-your-traffic-signs', 'Know your traffic signs (Department for Transport)'],
  ],
};
})();
