/* Vehicle loading and towing (Highway Code rule 98, Annex 6; GOV.UK towing rules). */
(function () {
const K = DT.kit, LN = K.LN, HW = K.HW, T = THREE;

/* a touring caravan. Origin at the body centre; the hitch is at local z = -hitch. pivot.rotation.y gives sway */
function caravan() {
  const g = new T.Group(), pivot = new T.Group(), hitch = 3.35; pivot.position.z = -hitch; g.add(pivot);
  const inner = new T.Group(); inner.position.z = hitch; pivot.add(inner);
  const white = new T.MeshPhysicalMaterial({ color: 0xf4f3ef, roughness: 0.35, clearcoat: 0.6 }), stripe = DT.lit(0x2f5d8a), dark = new T.MeshStandardMaterial({ color: 0x1a222b, roughness: 0.08, metalness: 0.2 }), black = DT.lit(0x1b1b1b, { roughness: 0.7 });
  const box = (w, h, l, m, x, y, z) => { const b = new T.Mesh(new T.BoxGeometry(w, h, l), m); b.position.set(x, y, z); inner.add(b); return b; };
  box(2.2, 2.0, 5.0, white, 0, 1.45, 0);
  box(2.12, 0.08, 4.9, white, 0, 2.48, 0); // roof cap
  const front = box(2.2, 0.9, 0.35, white, 0, 0.95, -2.62); front.rotation.x = 0.5; // sloped front locker
  box(2.22, 0.16, 5.02, stripe, 0, 1.0, 0);
  box(2.24, 0.42, 3.0, dark, 0, 1.75, 0.2); box(1.6, 0.36, 0.04, dark, 0, 1.85, -2.53); box(1.2, 0.4, 0.04, dark, 0, 1.8, 2.52);
  box(0.04, 1.6, 0.66, DT.lit(0xe9e7e2), 1.12, 1.25, 1.3);
  for (const sx of [-1, 1]) { const w = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, 0.2, 20), black); w.rotation.z = Math.PI / 2; w.position.set(sx * 0.98, 0.32, 0.2); inner.add(w); }
  const bar = (a, b) => { const v = new T.Vector3(...b).sub(new T.Vector3(...a)); const m = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, v.length(), 8), black); m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()); inner.add(m); };
  bar([-0.6, 0.5, -2.45], [0, 0.48, -3.3]); bar([0.6, 0.5, -2.45], [0, 0.48, -3.3]);
  for (const sx of [-1, 1]) { const l = new T.Mesh(new T.BoxGeometry(0.3, 0.14, 0.04), new T.MeshStandardMaterial({ color: 0xd01818, emissive: 0xd01818, emissiveIntensity: 0.6 })); l.position.set(sx * 0.85, 0.75, 2.52); inner.add(l); }
  g.userData.length = 5.0; g.userData.width = 2.2; g.userData.pivot = pivot;
  return g;
}
const towBar = (car) => { const b = new T.Mesh(new T.BoxGeometry(0.1, 0.1, 0.5), DT.lit(0x111111)); b.position.set(0, 0.45, 2.35); car.children[0].add(b); };
const towMirrors = (car) => { for (const sx of [-1, 1]) { const m = new T.Mesh(new T.BoxGeometry(0.06, 0.2, 0.3), DT.lit(0x111111)); m.position.set(sx * 1.25, 1.0, -0.75); m.rotation.y = 0; car.children[0].add(m); } };

function towing(W) {
  K.country(W, { z0: 700, z1: -1500, hw: HW, seed: 141 });
  W.sign(DT.SIGN.nsl(), -HW - 1.4, 520, 0, { w: 0.9 });
  const path = K.north(-LN, 900), s = (z) => 900 - z, v50 = DT.mph(50);
  const tGust = 9, tEase = tGust + 1.2;
  const m = DT.motion(v50, 0, s(560)).cruiseFor(tGust + 1.2).speedTo(DT.mph(38), 70).cruiseFor(3).speedTo(DT.mph(48), 80).cruise(2000);
  const me = K.me(W, path, m, { v: {} });
  towBar(me.obj); towMirrors(me.obj);
  const cv = caravan(), gap = 2.15 + 0.35 + 3.35;
  const ca = W.actor(cv, path, DT.trail(m, gap));
  const pivot = cv.userData.pivot;
  W.updaters.push((t) => { const amp = t < tGust ? 0 : 0.07 * DT.smoothstep(tGust, tGust + 1, t) * Math.exp(-Math.max(0, t - tEase) / 1.6); pivot.rotation.y = amp * Math.sin((t - tGust) * 4.2); });
  // a queue builds behind
  K.car(W, path, DT.trail(m, gap + 2.5 + 30 + 2.15), { color: 0x546e7a });
  K.car(W, path, DT.trail(m, gap + 2.5 + 30 + 4.3 + 28 + 2.15), { color: 0xeeeeee, v: { type: 'van' } });
  for (const [z, c, ty] of [[-300, 0x2e7d32], [-700, 0x9e9e9e, 'lorry'], [-1100, 0x1565c0]]) { const p = K.south(LN, -1600, 1200); K.car(W, p, DT.motion(DT.mph(48), 0, p.nearestS(LN, z)).cruise(3000), { color: c, v: { type: ty } }); }
  const lab = K.dynLabel(W, 10);
  W.updaters.push((t) => { lab.position.set(me.x, 4.6, (me.z + ca.z) / 2); const mph = Math.round(DT.toMph(me.v)); lab.set(`${mph} mph · limit 50 when towing`, mph <= 50 ? 'rgba(30,142,62,.92)' : 'rgba(198,40,40,.92)'); });
  return { duration: 26, focus: me, camera: 'above', back: 21, overview: { follow: true, target: () => ({ x: me.x, z: me.z + 5 }), yaw: 0.85, pitch: 0.38, dist: 30 },
    steps: [
      { t: 0, tag: '50 mph', text: 'Towing a caravan on a single carriageway: the national speed limit for you is <b>50 mph</b>, not 60.' },
      { t: 3, text: 'You are much longer and heavier. Leave a bigger gap, and allow more room at junctions and on bends.' },
      { t: tGust, tag: 'Snaking', text: 'A gust of wind sets the caravan swaying — <b>snaking</b>.' },
      { t: tGust + 1.2, tag: 'Ease off', text: 'Ease off the accelerator <b>gently</b> and hold the steering steady. Don’t brake hard or steer to correct it.' },
      { t: tEase + 4.5, text: 'Stable again. Snaking is more likely going downhill, in crosswinds, or when the outfit is badly loaded.' },
      { t: tEase + 8, text: 'A queue is building behind you. When it is safe, pull in somewhere and let them pass.' },
    ] };
}

/* a bicycle without a rider, for a rack */
function bike() { const b = K.cyclist({ bike: 0x2e7d32 }); for (const ch of [...b.children]) if (ch.isGroup || (ch.geometry && ch.geometry.type === 'SphereGeometry')) b.remove(ch); return b; }

function roof(W) {
  K.street(W, { z0: 160, z1: -160 }); K.town(W, { z0: 140, z1: -140, seed: 142, skip: (sx, z) => sx < 0 && Math.abs(z) < 40 });
  const cx = -HW - 2.8 - 5.2;
  W.rect(cx, 0, 5.2, 9, 0, 0x8f8a82, 2); W.house(cx - 14, 0, 90, { w: 10, d: 8 }); W.hedge([cx - 4, 22], [cx - 4, 6]); W.hedge([cx - 4, -6], [cx - 4, -22]);
  const car = K.parked(W, cx, 0, 0, { color: 0x1565c0 });
  const body = car.children[0];
  const rb = new T.Mesh(new T.BoxGeometry(0.85, 0.38, 1.9), new T.MeshPhysicalMaterial({ color: 0x1b1d21, roughness: 0.3, clearcoat: 0.8 })); rb.position.set(0, 1.72, 0.15); body.add(rb);
  for (const z of [-0.45, 0.75]) { const b = new T.Mesh(new T.BoxGeometry(1.35, 0.05, 0.07), DT.lit(0x111111)); b.position.set(0, 1.5, z); body.add(b); }
  const rack = new T.Mesh(new T.BoxGeometry(1.1, 0.06, 0.5), DT.lit(0x222222)); rack.position.set(0, 0.55, 2.45); body.add(rack);
  for (const dz of [0, 0.25]) { const bk = bike(); bk.rotation.y = Math.PI / 2; bk.position.set(0, 0.42, 2.55 + dz); bk.scale.setScalar(0.95); body.add(bk); }
  const board = new T.Mesh(new T.BoxGeometry(1.3, 0.2, 0.05), DT.lit(0x222222)); board.position.set(0, 0.48, 2.95); body.add(board); board.visible = false;
  const pl = new T.Mesh(new T.PlaneGeometry(0.52, 0.11), new T.MeshStandardMaterial({ color: 0xf5c518, roughness: 0.4 })); pl.position.set(0, 0, 0.03); board.add(pl);
  const pts = []; for (let k = 0; k <= 72; k++) { const th = k / 72 * Math.PI * 2; pts.push([cx - 1.85 * Math.sin(th), -3.4 * Math.cos(th) + 0.2]); }
  const wk = K.walker(W, pts, { top: 0x6d4c41 }, (p) => DT.motion(0, 0, 0).waitUntil(1.0).accelTo(0.75, 0.8).cruiseTo(p.length - 0.6).stopAt(p.length));
  const at = (th) => wk.m.timeAt(wk.path.nearestS(cx - 1.85 * Math.sin(th), -3.4 * Math.cos(th) + 0.2));
  const T0 = 0.2, T1 = at(1.0), T2 = at(2.2), T3 = at(Math.PI - 0.15), T4 = at(3.9), T5 = at(5.2), TE = wk.m.t;
  W.updaters.push((t) => { board.visible = t >= T4; });
  K.callouts(W, [
    [T0, T1, 'Roof box: within the roof load limit', cx, 1.95, 0.15],
    [T1, T2, 'Heavy items low, in the boot', cx - 0.7, 0.9, 1.7],
    [T2, T3, 'Bikes strapped down tight', cx, 1.1, 2.6],
    [T3, T4, 'Plate and lights hidden!', cx, 0.6, 2.95, 0xff5252],
    [T4, T5, 'Lighting board with plate fitted', cx, 0.6, 3.0, 0x69f0ae],
    [T5, TE + 6, 'Tyre pressures for a full load', cx + 0.92, 0.36, -1.38],
  ], 5.4);
  return { duration: Math.ceil(TE + 5), focus: wk, camera: 'above',
    overview: { target: () => ({ x: cx, z: 0.3 }), yaw: () => Math.atan2(wk.x - cx, wk.z) + 0.55, pitch: 0.5, dist: 11 },
    steps: [
      { t: T0, tag: 'Roof', text: 'A roof box or rack: never exceed the car’s <b>maximum roof load</b> (in the handbook). Take it off when you don’t need it — it uses more fuel.' },
      { t: T1, tag: 'Boot', text: 'Put heavy things low down and as far forward as possible in the boot, so they can’t move.' },
      { t: T2, text: 'Everything must be secure. A loose load can fall off — or fly forward if you brake hard.' },
      { t: T3, tag: 'Hidden', text: 'This bike rack hides the number plate and rear lights. That isn’t legal.' },
      { t: T4, tag: 'Fixed', text: 'Fit a <b>lighting board</b> with a number plate, so drivers behind can see your lights and signals.' },
      { t: T5, tag: 'Tyres', text: 'With a heavy load, raise the tyre pressures to the handbook figures, and you may need to adjust the headlight aim.' },
    ] };
}

window.SCENES = [
  { id: 'tow', title: 'Towing a caravan', summary: '<b>50 mph</b> on single carriageways, <b>60 mph</b> on dual carriageways and motorways. Ease off if it snakes.', build: towing },
  { id: 'roof', title: 'Loading your car', summary: 'Secure loads, respect weight limits, and never hide your lights or plate.', build: roof },
];

window.LESSON = {
  id: 'loading',
  lead: 'Extra weight changes how a car behaves: it takes <b>longer to stop</b>, corners differently and is more affected by wind. You are responsible for making sure your load is <b>safe, secure and within the limits</b>.',
  keys: [
    ['Limits:', 'never load beyond the car’s maximum weights in the handbook — including the roof load and towing limit.'],
    ['Secure:', 'loads must not stick out dangerously or move. Heavy items low and forward.'],
    ['Towing speeds:', '50 mph on single carriageways, 60 mph on dual carriageways and motorways.'],
    ['Motorways:', 'when towing, don’t use the right-hand lane of a motorway with three or more lanes (unless lanes are closed).'],
  ],
  body: `
  <h2>Towing a trailer or caravan</h2>
  <div class="cols">
    <div>
      <ul>
        <li>Most people who passed a car test can tow a trailer up to 3,500 kg maximum authorised mass, as long as the car is allowed to tow it.</li>
        <li>Fit <b>towing mirrors</b> if the trailer is wider than the car, so you can see down both sides.</li>
        <li>Distribute the weight so the nose of the trailer pushes down slightly on the tow ball.</li>
      </ul>
    </div>
    <div>
      <ul>
        <li>Your outfit is much longer: allow more room when overtaking, turning and at junctions.</li>
        <li>If the trailer starts to <b>snake</b>, ease off gently. Don’t brake hard or steer to correct it.</li>
        <li>Check the coupling, lights, breakaway cable and tyres before every trip.</li>
      </ul>
    </div>
  </div>
  <h2>Passengers and pets</h2>
  <table class="data">
    <tr><th>Who</th><th>Rule</th></tr>
    <tr><td>Children</td><td>Must use the right child restraint until they are 12 years old or 4 feet 5 inches (135 cm) tall, whichever comes first.</td></tr>
    <tr class="hl"><td>Rear-facing baby seats</td><td>Never in a front seat with an active front airbag.</td></tr>
    <tr><td>Seat belts</td><td>The driver is responsible for passengers under 14 wearing a seat belt or the right child restraint.</td></tr>
    <tr><td>Pets</td><td>Restrain them so they can’t distract you or be hurt if you stop quickly.</td></tr>
  </table>`,
  quiz: [
    { q: 'What is the national speed limit on a single carriageway for a car towing a caravan?', options: ['40 mph', '50 mph', '60 mph', '70 mph'], answer: 1, explain: 'Cars towing caravans or trailers: 50 mph on single carriageways, 60 mph on dual carriageways and motorways.' },
    { q: 'Your caravan starts to snake. What should you do?', options: ['Brake hard', 'Ease off the accelerator gently', 'Steer sharply the other way', 'Speed up to straighten it'], answer: 1, explain: 'Ease off slowly and hold the steering steady until the swaying stops.' },
    { q: 'On a three-lane motorway, which lane must you not use when towing?', options: ['The left-hand lane', 'The middle lane', 'The right-hand lane', 'Any lane is fine'], answer: 2, explain: 'Rule 265: vehicles towing trailers must not use the right-hand lane of a motorway with three or more lanes, unless lanes are closed.' },
    { q: 'Your bike rack hides your number plate and rear lights. What must you do?', options: ['Nothing, it’s only temporary', 'Fit a lighting board with a number plate', 'Drive with hazard lights on', 'Only drive in daylight'], answer: 1, explain: 'Your plate and lights must be visible. A lighting board fixes this.' },
    { q: 'Why should you remove an empty roof rack?', options: ['It is illegal to leave it on', 'It increases wind resistance and fuel use', 'It damages the paint', 'It affects the brakes'], answer: 1, explain: 'Roof racks and boxes add drag and increase fuel consumption.' },
    { q: 'Who is responsible for making sure a child under 14 wears a seat belt?', options: ['The child', 'The driver', 'The child’s parent, even if not in the car', 'Nobody'], answer: 1, explain: 'The driver is responsible for passengers under 14 using the right seat belt or child restraint.' },
  ],
  sources: [
    ['https://www.gov.uk/guidance/the-highway-code/rules-for-drivers-and-motorcyclists-89-to-102', 'The Highway Code — Rules for drivers: vehicle towing and loading (rule 98)'],
    ['https://www.gov.uk/towing-with-car', 'GOV.UK — Towing with a car'],
    ['https://www.gov.uk/child-car-seats-the-rules', 'GOV.UK — Child car seats: the rules'],
  ],
};
})();
