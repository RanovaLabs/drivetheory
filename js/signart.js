/* UK road signs for the signs quiz and search. The pictures in assets/signs/ are the official drawings (Crown copyright, Open
 * Government Licence); the two example place signs are drawn here.
 * SIGNS: [{ id, group: 'order' | 'warn' | 'info', meaning, note, svg }] */
(function () {
'use strict';
const pic = (id) => `<img src="../assets/signs/${id}.svg" alt="" draggable="false">`;
const wrap = (body) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" role="img">${body}</svg>`;
const panel = (fill, inner, x = 6, y = 14, w = 88, h = 72) => wrap(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${fill}" stroke="#fff" stroke-width="2.5"/>${inner}`);
const txt = (t, x, y, size, fill) => `<text x="${x}" y="${y}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${size}" fill="${fill}" text-anchor="middle">${t}</text>`;

window.SIGNS = [
  // ---- orders: mostly circles ----
  { id: 'stop', group: 'order', meaning: 'Stop and give way', note: 'The only eight-sided sign. Stop at the line even if the road is clear.', svg: pic('stop') },
  { id: 'giveway', group: 'order', meaning: 'Give way to traffic on the major road', note: 'The only upside-down triangle.', svg: pic('giveway') },
  { id: 'noentry', group: 'order', meaning: 'No entry for vehicles', note: 'Usually at the end of a one-way street.', svg: pic('noentry') },
  { id: 'speed30', group: 'order', meaning: 'Maximum speed 30 mph', note: 'A number in a red circle is a legal limit.', svg: pic('speed30') },
  { id: 'national', group: 'order', meaning: 'National speed limit applies', note: '60 mph on single carriageways and 70 mph on dual carriageways and motorways, for cars.', svg: pic('national') },
  { id: 'noovertaking', group: 'order', meaning: 'No overtaking', note: 'Two cars side by side, the left one black and the right one red.', svg: pic('noovertaking') },
  { id: 'noright', group: 'order', meaning: 'No right turn', note: 'A red bar through an arrow bans that move.', svg: pic('noright') },
  { id: 'nouturn', group: 'order', meaning: 'No U-turns', note: '', svg: pic('nouturn') },
  { id: 'novehicles', group: 'order', meaning: 'No vehicles except bicycles being pushed', note: 'A plain red ring with nothing inside.', svg: pic('novehicles') },
  { id: 'nowaiting', group: 'order', meaning: 'No waiting', note: 'Blue circle, red border, one red bar.', svg: pic('nowaiting') },
  { id: 'nostopping', group: 'order', meaning: 'No stopping (clearway)', note: 'Blue circle, red border, red cross: don’t stop at all, not even to pick someone up.', svg: pic('nostopping') },
  { id: 'keepleft', group: 'order', meaning: 'Keep left', note: 'Blue circles give a positive instruction.', svg: pic('keepleft') },
  { id: 'aheadonly', group: 'order', meaning: 'Ahead only', note: '', svg: pic('aheadonly') },
  { id: 'turnleft', group: 'order', meaning: 'Turn left ahead', note: '', svg: pic('turnleft') },
  { id: 'minirb', group: 'order', meaning: 'Mini-roundabout: give way to traffic from the right', note: 'Blue circle with three white arrows going clockwise.', svg: pic('minirb') },
  // ---- warnings: mostly triangles ----
  { id: 'crossroads', group: 'warn', meaning: 'Crossroads ahead', note: 'Red triangles warn.', svg: pic('crossroads') },
  { id: 'tjunction', group: 'warn', meaning: 'T-junction ahead', note: 'The road you are on ends at a junction.', svg: pic('tjunction') },
  { id: 'rbwarn', group: 'warn', meaning: 'Roundabout ahead', note: 'Same arrows as the mini-roundabout sign, but in a red triangle.', svg: pic('rbwarn') },
  { id: 'bendright', group: 'warn', meaning: 'Bend to the right ahead', note: '', svg: pic('bendright') },
  { id: 'doublebend', group: 'warn', meaning: 'Double bend, first to the left', note: 'The bottom of the line shows the first bend.', svg: pic('doublebend') },
  { id: 'narrows', group: 'warn', meaning: 'Road narrows on both sides', note: '', svg: pic('narrows') },
  { id: 'signals', group: 'warn', meaning: 'Traffic signals ahead', note: '', svg: pic('signals') },
  { id: 'steephill', group: 'warn', meaning: 'Steep hill downwards', note: 'The slope falls to the right and shows the gradient.', svg: pic('steephill') },
  { id: 'gate', group: 'warn', meaning: 'Level crossing with a barrier or gate ahead', note: '', svg: pic('gate') },
  { id: 'uneven', group: 'warn', meaning: 'Uneven road', note: '', svg: pic('uneven') },
  { id: 'humpbridge', group: 'warn', meaning: 'Hump bridge', note: '', svg: pic('humpbridge') },
  { id: 'twoway', group: 'warn', meaning: 'Two-way traffic straight ahead', note: 'Often seen where a one-way street or dual carriageway ends.', svg: pic('twoway') },
  { id: 'pedcross', group: 'warn', meaning: 'Pedestrian crossing ahead', note: '', svg: pic('pedcross') },
  { id: 'children', group: 'warn', meaning: 'Children going to or from school', note: '', svg: pic('children') },
  { id: 'standrew', group: 'warn', meaning: 'Level crossing without a barrier or gate', note: 'The cross stands at the crossing itself: look and listen for trains.', svg: pic('standrew') },
  // ---- information: mostly rectangles ----
  { id: 'motorway', group: 'info', meaning: 'Start of motorway: motorway rules apply', note: 'Blue is used for motorway signs.', svg: pic('motorway') },
  { id: 'hospital', group: 'info', meaning: 'Hospital ahead', note: '', svg: pic('hospital') },
  { id: 'oneway', group: 'info', meaning: 'One-way traffic', note: 'A rectangle with an arrow informs; a blue circle with an arrow orders.', svg: pic('oneway') },
  { id: 'parking', group: 'info', meaning: 'Parking place', note: '', svg: pic('parking') },
  { id: 'countdown', group: 'info', meaning: '300 yards to the next exit on a motorway', note: 'Each bar is about 100 yards.', svg: pic('countdown') },
  { id: 'nothrough', group: 'info', meaning: 'No through road', note: '', svg: pic('nothrough') },
  { id: 'tourist', group: 'info', meaning: 'A tourist attraction', note: 'Brown signs point to places to visit.',
    svg: panel('#6d3b1f', txt('Castle', 50, 58, 20, '#fff')) },
  { id: 'primary', group: 'info', meaning: 'Directions on a primary route', note: 'Green signs, with route numbers in yellow.',
    svg: panel('#0b6b3a', txt('A34', 50, 44, 20, '#ffd600') + txt('Oxford', 50, 70, 18, '#fff')) },
];
})();
