/* Speed limits (Highway Code rules 124–125 and the national speed limits table). */
(function () {
const K = DT.kit, LN = K.LN, HW = K.HW, S = DT.SIGN;

function village(W) {
  const zIn = 0, zOut = -230;
  K.country(W, { z0: 520, z1: zIn + 6, hw: HW, seed: 31 });
  K.street(W, { z0: zIn + 6, z1: zOut - 6 });
  K.country(W, { z0: zOut - 6, z1: -1100, hw: HW, seed: 32 });
  for (let z = zIn - 14; z > zOut + 10; z -= 15) { W.house(-HW - 12, z, 90, { w: 10, d: 8 }); W.house(HW + 12, z - 7, 270, { w: 10, d: 8 }); }
  for (let z = zIn - 8; z > zOut; z -= 34) { W.lamppost(-HW - 0.5, z, 1); W.lamppost(HW + 0.5, z - 17, -1); }
  W.sign(S.speed(30), -HW - 1.3, zIn, 0, { w: 1.0 }); W.sign(S.speed(30), HW + 1.3, zIn, 0, { w: 1.0 });
  W.sign(S.text('vname', [{ t: 'Tanworth', size: 66 }, { t: 'Please drive carefully', size: 36 }], '#fff', '#111'), -HW - 3.2, zIn + 1, 0, { w: 1.8, ph: 0.9, h: 1.1 });
  W.sign(S.nsl(), -HW - 1.3, zOut, 0, { w: 1.0 }); W.sign(S.nsl(), HW + 1.3, zOut, 0, { w: 1.0 });
  W.sign(S.speed(30), HW + 1.3, zOut, 180, { w: 1.0 }); W.sign(S.nsl(), -HW - 1.3, zIn, 180, { w: 1.0 });
  W.text('30', -LN, zIn + 8, 0, 2.2, 4.4);
  const path = K.north(-LN, 600), s = (z) => 600 - z;
  const v60 = DT.mph(60), v30 = DT.mph(30);
  const m = DT.motion(v60, 0, s(420)).cruiseTo(s(110)).speedToAt(v30, s(zIn + 6)).cruiseTo(s(zOut - 4)).accelTo(DT.mph(58), 1.6).cruise(800);
  const me = K.me(W, path, m), T = (z) => m.timeAt(s(z));
  K.car(W, K.south(LN, -1100), DT.motion(v30, 0, 1100 - 40).cruiseTo(1100 + zIn - 10).accelTo(v60, 1.8).cruise(2000), { color: 0x455a64 });
  const lab = K.dynLabel(W, 13);
  W.updaters.push(() => { const lim = me.z > zIn + 2 || me.z < zOut - 2 ? 60 : 30; lab.position.set(me.x, 5.6, me.z); const mph = Math.round(DT.toMph(me.v)); lab.set(`${mph} mph · limit ${lim}`, mph <= lim + 0.5 ? 'rgba(30,142,62,.92)' : 'rgba(198,40,40,.92)'); });
  return { duration: Math.ceil(T(zOut - 260)), focus: me, camera: 'above', overview: { follow: true, yaw: 0.55, pitch: 0.42, dist: 38 },
    steps: [
      { t: 0, tag: 'NSL', text: 'A country road: the <b>national speed limit</b> applies. For a car on a single carriageway that is <b>60 mph</b>.' },
      { t: T(200), text: 'You can see the village sign and a 30 mph limit ahead. Check your mirrors.' },
      { t: T(110), tag: '30', text: 'Slow down <b>before</b> the sign — you must be at 30 mph or less by the time you pass it.' },
      { t: T(zIn), tag: '30', text: 'Street lights and houses: in a built-up area the limit is usually <b>30 mph</b>, even where there are no repeater signs.' },
      { t: T(zIn - 90), text: 'A limit is a <b>maximum</b>, not a target. Look out for pedestrians, parked cars and junctions.' },
      { t: T(zOut), tag: 'NSL', text: 'The national speed limit sign: you may build up speed again, up to 60 mph, if it is safe.' },
    ] };
}

function zone20(W) {
  const zIn = 40, zEnd = -260;
  K.street(W, { z0: 320, z1: -520 }); K.town(W, { z0: 300, z1: -500, seed: 33 });
  W.sign(S.text('z20', [{ t: '20', size: 120 }, { t: 'ZONE', size: 52 }], '#fff', '#111', 256, 300), -HW - 1.3, zIn, 0, { w: 0.9, ph: 1.05 });
  W.sign(S.speed(20), -HW - 1.3, zIn - 0.5, 0, { w: 0.55, h: 1.25 });
  W.sign(S.children(), -HW - 1.3, zIn - 60, 0, { w: 0.9 });
  for (const z of [zIn - 8, zIn - 140]) W.text('20', -LN, z, 0, 2.2, 4.4);
  // children walking to school along the pavement
  const kids = [[-HW - 0.6, zIn - 70, 0xc62828], [-HW - 2.3, zIn - 76, 0x1565c0], [HW + 1.5, zIn - 110, 0x6a1b9a], [HW + 1.3, zIn - 117, 0x2e7d32]];
  kids.forEach(([x, z, c], i) => W.actor(DT.person({ top: c, scale: 0.72, hair: 0x4e342e }), DT.path([[x, z], [x, z + (x < 0 ? -200 : 200)]]), DT.motion(1.1, 0, 0).cruise(400), { walker: true }));
  for (const z of [zIn - 30, zIn - 95, zIn - 160]) K.parked(W, HW - 1.0, z, 180, { color: [0x8d6e63, 0x37474f, 0xeeeeee][Math.abs(z) % 3] });
  const path = K.north(-LN, 400), s = (z) => 400 - z, v20 = DT.mph(20);
  const m = DT.motion(DT.mph(30), 0, s(200)).cruiseTo(s(zIn + 50)).speedToAt(v20, s(zIn + 4)).cruise(600);
  const me = K.me(W, path, m), T = (z) => m.timeAt(s(z));
  const lab = K.dynLabel(W, 13);
  W.updaters.push(() => { const lim = me.z > zIn ? 30 : 20; lab.position.set(me.x, 5.6, me.z); const mph = Math.round(DT.toMph(me.v)); lab.set(`${mph} mph · limit ${lim}`, mph <= lim ? 'rgba(30,142,62,.92)' : 'rgba(198,40,40,.92)'); });
  return { duration: Math.ceil(T(zIn - 200)), focus: me, camera: 'above', overview: { follow: true, yaw: 0.6, pitch: 0.5, dist: 36 },
    steps: [
      { t: 0, text: 'A 30 mph road. Ahead is a <b>20 mph zone</b> sign.' },
      { t: T(zIn + 50), tag: '20', text: 'Slow down so you enter the zone at 20 mph or less. A zone limit applies until you see a sign ending it.' },
      { t: T(zIn), tag: 'Zone', text: 'Zones often have traffic calming, and <b>20</b> painted on the road as a reminder.' },
      { t: T(zIn - 50), tag: '⚠', text: 'Children on the pavement near a school. Be ready for someone stepping out between parked cars.' },
      { t: T(zIn - 120), text: 'Driving at 20 mph instead of 30 roughly halves your stopping distance (40 ft against 75 ft).' },
    ] };
}

window.SCENES = [
  { id: 'village', title: 'Entering a village', summary: 'Be down to the new limit <b>by the time you reach the sign</b>.', build: village },
  { id: 'zone20', title: '20 mph zone', summary: 'Zones near schools and homes: keep to 20 mph until the zone ends.', build: zone20 },
];

window.LESSON = {
  id: 'speed',
  lead: 'A speed limit is the <b>most</b> you may do — it is not a target. You must also drive at a speed that lets you stop in the distance you can see to be clear, whatever the sign says.',
  keys: [
    ['Built-up areas:', 'usually 30 mph where there are street lights, unless signs say otherwise. Many places now use 20 mph.'],
    ['National speed limit:', 'for cars, 60 mph on single carriageways and 70 mph on dual carriageways and motorways.'],
    ['Reaching the sign:', 'you must be at or below the new limit when you pass it — slow down before.'],
    ['Conditions:', 'in rain, fog, darkness or busy streets, a safe speed may be much lower than the limit.'],
  ],
  body: `
  <h2>National speed limits (mph)</h2>
  <table class="data">
    <tr><th>Vehicle</th><th>Built-up areas</th><th>Single carriageways</th><th>Dual carriageways</th><th>Motorways</th></tr>
    <tr class="hl"><td>Cars and motorcycles (and car-derived vans)</td><td>30</td><td>60</td><td>70</td><td>70</td></tr>
    <tr><td>Cars towing caravans or trailers</td><td>30</td><td>50</td><td>60</td><td>60</td></tr>
    <tr><td>Buses and coaches (up to 39 ft long)</td><td>30</td><td>50</td><td>60</td><td>70</td></tr>
    <tr><td>Goods vehicles up to 7.5 tonnes</td><td>30</td><td>50</td><td>60</td><td>70*</td></tr>
    <tr><td>Goods vehicles over 7.5 tonnes (England and Wales)</td><td>30</td><td>50</td><td>60</td><td>60</td></tr>
  </table>
  <p style="font-size:.88rem;color:var(--muted)">* 60 mph if articulated or towing a trailer. The 30 mph built-up limit applies to roads with street lights unless signs show otherwise.</p>
  <div class="cols">
    <div>
      <h3>Repeater signs</h3>
      <p>Small repeater signs remind you of the limit. On a road with street lights there are normally <b>no</b> 30 mph repeaters — the lights themselves tell you it is 30 unless signs say otherwise.</p>
    </div>
    <div>
      <h3>Slower is sometimes the law, too</h3>
      <p>Driving too fast for the conditions is an offence even below the limit. Slow down for bends, junctions, schools, narrow roads, bad weather and anywhere people may step out.</p>
    </div>
  </div>`,
  quiz: [
    { q: 'What is the national speed limit for a car on a single carriageway road?', options: ['50 mph', '60 mph', '70 mph', '40 mph'], answer: 1, explain: 'Cars: 60 mph on single carriageways, 70 mph on dual carriageways and motorways.' },
    { q: 'What is the speed limit for a car on a dual carriageway, unless signs show otherwise?', options: ['60 mph', '70 mph', '50 mph', '80 mph'], answer: 1, explain: 'The national limit for cars on a dual carriageway is 70 mph.' },
    { q: 'You are on a road with street lights and no speed limit signs. What is the limit, usually?', options: ['20 mph', '30 mph', '40 mph', '60 mph'], answer: 1, explain: 'A road with street lights is normally a 30 mph road unless signs show otherwise.' },
    { q: 'When must you be at the new, lower speed limit?', options: ['Within 100 yards after the sign', 'By the time you pass the sign', 'Once you see a repeater sign', 'At the next junction'], answer: 1, explain: 'Slow down on the approach so you are within the limit as you pass the sign.' },
    { q: 'What is the speed limit for a car towing a caravan on a motorway?', options: ['50 mph', '60 mph', '70 mph', '40 mph'], answer: 1, explain: 'Cars towing caravans or trailers: 60 mph on dual carriageways and motorways.' },
    { q: 'The limit is 40 mph but the road is busy with people and parked cars. What should you do?', options: ['Drive at 40 mph', 'Drive at a speed that suits the conditions, which may be well under 40', 'Drive at 45 mph to keep up', 'Sound your horn as you pass people'], answer: 1, explain: 'The limit is a maximum, not a target. Drive at a speed that lets you stop safely.' },
  ],
  sources: [
    ['https://www.gov.uk/guidance/the-highway-code/general-rules-techniques-and-advice-for-all-drivers-and-riders-103-to-158', 'The Highway Code — Speed limits (rules 124–125)'],
    ['https://www.gov.uk/speed-limits', 'GOV.UK — Speed limits'],
  ],
};
})();
