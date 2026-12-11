/* UK road signs drawn as SVG (100 × 100), simplified from Know Your Traffic Signs, for the signs quiz.
 * SIGNS: [{ id, group: 'order' | 'warn' | 'info', meaning, note, svg }] */
(function () {
'use strict';
const RED = '#d0021b', BLUE = '#1f4fa8', K = '#111';
const wrap = (body) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" role="img">${body}</svg>`;
/* straight arrow from (x1, y1) to the tip (x2, y2) */
const A = (x1, y1, x2, y2, c = K, w = 8, h = 13) => {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, px = -uy, py = ux, bx = x2 - ux * h, by = y2 - uy * h, s = h * 0.8;
  return `<line x1="${x1}" y1="${y1}" x2="${bx}" y2="${by}" stroke="${c}" stroke-width="${w}"/><polygon points="${x2},${y2} ${bx + px * s},${by + py * s} ${bx - px * s},${by - py * s}" fill="${c}"/>`;
};
/* a stroked path ending in an arrow head pointing from (fx, fy) to (x2, y2) */
const PA = (d, fx, fy, x2, y2, c = K, w = 7, h = 12) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>` + A(fx, fy, x2, y2, c, w, h).replace(/<line[^>]*\/>/, '');
const tri = (inner) => wrap(`<polygon points="50,8 93,86 7,86" fill="#fff" stroke="${RED}" stroke-width="8" stroke-linejoin="round"/>${inner}`);
const ring = (inner) => wrap(`<circle cx="50" cy="50" r="43" fill="#fff" stroke="${RED}" stroke-width="10"/>${inner}`);
const blue = (inner) => wrap(`<circle cx="50" cy="50" r="46" fill="${BLUE}"/>${inner}`);
const panel = (fill, inner, x = 6, y = 14, w = 88, h = 72) => wrap(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${fill}" stroke="#fff" stroke-width="2.5"/>${inner}`);
const txt = (t, x, y, size, fill = K, extra = '') => `<text x="${x}" y="${y}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${size}" fill="${fill}" text-anchor="middle" ${extra}>${t}</text>`;
const bar = (c = RED) => `<line x1="22" y1="22" x2="78" y2="78" stroke="${c}" stroke-width="9"/>`;
const carRear = (x, y, c) => `<g fill="${c}"><path d="M${x - 9} ${y} L${x - 6} ${y - 8} H${x + 6} L${x + 9} ${y} Z"/><rect x="${x - 11}" y="${y}" width="22" height="9" rx="2"/><rect x="${x - 10}" y="${y + 8}" width="5" height="5"/><rect x="${x + 5}" y="${y + 8}" width="5" height="5"/></g>`;
const person = (x, y, s = 1, c = K) => `<g stroke="${c}" stroke-width="${3.6 * s}" stroke-linecap="round" fill="none"><circle cx="${x}" cy="${y}" r="${4.2 * s}" fill="${c}" stroke="none"/><path d="M${x} ${y + 5 * s} L${x - 2 * s} ${y + 18 * s} M${x - 2 * s} ${y + 18 * s} L${x - 8 * s} ${y + 30 * s} M${x - 2 * s} ${y + 18 * s} L${x + 6 * s} ${y + 30 * s} M${x} ${y + 9 * s} L${x - 8 * s} ${y + 16 * s} M${x} ${y + 9 * s} L${x + 8 * s} ${y + 14 * s}"/></g>`;
/* three arrows going round clockwise, centred on (cx, cy) */
const roundArrows = (cx, cy, r, c, w) => [0, 120, 240].map((a0) => {
  const p = (a) => [cx + r * Math.sin(a * Math.PI / 180), cy - r * Math.cos(a * Math.PI / 180)], [x0, y0] = p(a0 + 8), [x1, y1] = p(a0 + 82), [xt, yt] = p(a0 + 100);
  return PA(`M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`, x1, y1, xt, yt, c, w, w * 1.7);
}).join('');
const oct = Array.from({ length: 8 }, (_, i) => { const a = (i * 45 + 22.5) * Math.PI / 180; return (50 + 46 * Math.cos(a)).toFixed(1) + ',' + (50 + 46 * Math.sin(a)).toFixed(1); }).join(' ');

window.SIGNS = [
  // ---- orders: mostly circles ----
  { id: 'stop', group: 'order', meaning: 'Stop and give way', note: 'The only eight-sided sign. Stop at the line even if the road is clear.',
    svg: wrap(`<polygon points="${oct}" fill="${RED}" stroke="#fff" stroke-width="3"/>${txt('STOP', 50, 60, 27, '#fff')}`) },
  { id: 'giveway', group: 'order', meaning: 'Give way to traffic on the major road', note: 'The only upside-down triangle.',
    svg: wrap(`<polygon points="7,12 93,12 50,92" fill="#fff" stroke="${RED}" stroke-width="8" stroke-linejoin="round"/>${txt('GIVE', 50, 34, 13)}${txt('WAY', 50, 48, 13)}`) },
  { id: 'noentry', group: 'order', meaning: 'No entry for vehicles', note: 'Usually at the end of a one-way street.',
    svg: wrap(`<circle cx="50" cy="50" r="46" fill="${RED}"/><rect x="17" y="42" width="66" height="16" fill="#fff"/>`) },
  { id: 'speed30', group: 'order', meaning: 'Maximum speed 30 mph', note: 'A number in a red circle is a legal limit.',
    svg: ring(txt('30', 50, 64, 40)) },
  { id: 'national', group: 'order', meaning: 'National speed limit applies', note: '60 mph on single carriageways and 70 mph on dual carriageways and motorways, for cars.',
    svg: wrap(`<circle cx="50" cy="50" r="45" fill="#fff" stroke="${K}" stroke-width="2"/><line x1="19" y1="81" x2="81" y2="19" stroke="${K}" stroke-width="15"/>`) },
  { id: 'noovertaking', group: 'order', meaning: 'No overtaking', note: 'Two cars side by side, the left one black and the right one red.',
    svg: ring(carRear(36, 48, K) + carRear(64, 48, RED)) },
  { id: 'noright', group: 'order', meaning: 'No right turn', note: 'A red bar through an arrow bans that move.',
    svg: ring(PA('M38 78 V44 H52', 52, 44, 72, 44, K, 8, 15) + bar()) },
  { id: 'nouturn', group: 'order', meaning: 'No U-turns', note: '',
    svg: ring(PA('M62 74 V46 A12 12 0 0 0 38 46 V56', 38, 56, 38, 70, K, 7, 11) + bar()) },
  { id: 'novehicles', group: 'order', meaning: 'No vehicles except bicycles being pushed', note: 'A plain red ring with nothing inside.',
    svg: ring('') },
  { id: 'nowaiting', group: 'order', meaning: 'No waiting', note: 'Blue circle, red border, one red bar.',
    svg: wrap(`<circle cx="50" cy="50" r="41" fill="${BLUE}" stroke="${RED}" stroke-width="9"/><line x1="22" y1="78" x2="78" y2="22" stroke="${RED}" stroke-width="9"/>`) },
  { id: 'nostopping', group: 'order', meaning: 'No stopping (clearway)', note: 'Blue circle, red border, red cross: don’t stop at all, not even to pick someone up.',
    svg: wrap(`<circle cx="50" cy="50" r="41" fill="${BLUE}" stroke="${RED}" stroke-width="9"/><line x1="22" y1="78" x2="78" y2="22" stroke="${RED}" stroke-width="9"/><line x1="22" y1="22" x2="78" y2="78" stroke="${RED}" stroke-width="9"/>`) },
  { id: 'keepleft', group: 'order', meaning: 'Keep left', note: 'Blue circles give a positive instruction.',
    svg: blue(A(68, 32, 32, 68, '#fff', 10, 17)) },
  { id: 'aheadonly', group: 'order', meaning: 'Ahead only', note: '',
    svg: blue(A(50, 82, 50, 18, '#fff', 10, 17)) },
  { id: 'turnleft', group: 'order', meaning: 'Turn left ahead', note: '',
    svg: blue(PA('M62 80 V50 H36', 36, 50, 20, 50, '#fff', 10, 16)) },
  { id: 'minirb', group: 'order', meaning: 'Mini-roundabout: give way to traffic from the right', note: 'Blue circle with three white arrows going clockwise.',
    svg: blue(roundArrows(50, 50, 24, '#fff', 7)) },
  // ---- warnings: mostly triangles ----
  { id: 'crossroads', group: 'warn', meaning: 'Crossroads ahead', note: 'Red triangles warn.',
    svg: tri(`<rect x="45.5" y="38" width="9" height="44" fill="${K}"/><rect x="30" y="56" width="40" height="9" fill="${K}"/>`) },
  { id: 'tjunction', group: 'warn', meaning: 'T-junction ahead', note: 'The road you are on ends at a junction.',
    svg: tri(`<rect x="45.5" y="50" width="9" height="32" fill="${K}"/><rect x="28" y="42" width="44" height="9" fill="${K}"/>`) },
  { id: 'rbwarn', group: 'warn', meaning: 'Roundabout ahead', note: 'Same arrows as the mini-roundabout sign, but in a red triangle.',
    svg: tri(roundArrows(50, 63, 13, K, 5)) },
  { id: 'bendright', group: 'warn', meaning: 'Bend to the right ahead', note: '',
    svg: tri(PA('M44 82 V64 Q44 52 56 48', 56, 48, 64, 44, K, 7, 11)) },
  { id: 'doublebend', group: 'warn', meaning: 'Double bend, first to the left', note: 'The bottom of the line shows the first bend.',
    svg: tri(PA('M56 82 C56 70 42 70 44 60 C46 50 58 52 55 42', 55, 42, 52, 34, K, 6, 10)) },
  { id: 'narrows', group: 'warn', meaning: 'Road narrows on both sides', note: '',
    svg: tri(`<path d="M34 82 V68 L43 56 V40 M66 82 V68 L57 56 V40" fill="none" stroke="${K}" stroke-width="6"/>`) },
  { id: 'signals', group: 'warn', meaning: 'Traffic signals ahead', note: '',
    svg: tri(`<rect x="41" y="34" width="18" height="47" rx="3" fill="${K}"/><circle cx="50" cy="44" r="5.5" fill="#e53935"/><circle cx="50" cy="57.5" r="5.5" fill="#ffb300"/><circle cx="50" cy="71" r="5.5" fill="#43a047"/>`) },
  { id: 'steephill', group: 'warn', meaning: 'Steep hill downwards', note: 'The slope falls to the right and shows the gradient.',
    svg: tri(`${txt('10%', 46, 60, 15)}<polygon points="28,66 72,82 28,82" fill="${K}"/>`) },
  { id: 'gate', group: 'warn', meaning: 'Level crossing with a barrier or gate ahead', note: '',
    svg: tri(`<g fill="${K}"><rect x="28" y="56" width="44" height="5"/><rect x="28" y="72" width="44" height="5"/>${[30, 38, 46, 54, 62, 70].map(x => `<rect x="${x - 1.5}" y="52" width="3.2" height="28"/>`).join('')}</g>`) },
  { id: 'uneven', group: 'warn', meaning: 'Uneven road', note: '',
    svg: tri(`<path d="M22 78 H30 A7 8 0 0 1 44 78 A7 8 0 0 1 58 78 H78" fill="none" stroke="${K}" stroke-width="6"/>`) },
  { id: 'humpbridge', group: 'warn', meaning: 'Hump bridge', note: '',
    svg: tri(`<path d="M24 80 Q50 50 76 80" fill="none" stroke="${K}" stroke-width="7"/>`) },
  { id: 'twoway', group: 'warn', meaning: 'Two-way traffic straight ahead', note: 'Often seen where a one-way street or dual carriageway ends.',
    svg: tri(A(41, 82, 41, 38, K, 6, 10) + A(59, 38, 59, 82, K, 6, 10)) },
  { id: 'pedcross', group: 'warn', meaning: 'Pedestrian crossing ahead', note: '',
    svg: tri(person(50, 40, 1.05) + `<g fill="${K}">${[30, 40, 50, 60].map(x => `<rect x="${x}" y="79" width="7" height="3.5"/>`).join('')}</g>`) },
  { id: 'children', group: 'warn', meaning: 'Children going to or from school', note: 'Two children, the bigger one in front.',
    svg: tri(person(42, 44, 1.05) + person(58, 52, 0.8)) },
  { id: 'standrew', group: 'warn', meaning: 'Level crossing without a barrier or gate', note: 'The cross stands at the crossing itself: look and listen for trains.',
    svg: wrap(`<g transform="rotate(40 50 50)"><rect x="8" y="42" width="84" height="16" fill="#fff" stroke="${RED}" stroke-width="4"/></g><g transform="rotate(-40 50 50)"><rect x="8" y="42" width="84" height="16" fill="#fff" stroke="${RED}" stroke-width="4"/></g>`) },
  // ---- information: mostly rectangles ----
  { id: 'motorway', group: 'info', meaning: 'Start of motorway: motorway rules apply', note: 'Blue is used for motorway signs.',
    svg: panel(BLUE, `<rect x="24" y="28" width="52" height="8" fill="#fff"/><path d="M34 78 L45 40 M66 78 L55 40" stroke="#fff" stroke-width="7"/><path d="M50 78 V44" stroke="#fff" stroke-width="3" stroke-dasharray="6 5"/>`) },
  { id: 'hospital', group: 'info', meaning: 'Hospital ahead', note: '',
    svg: panel(BLUE, txt('H', 50, 70, 54, '#fff')) },
  { id: 'oneway', group: 'info', meaning: 'One-way traffic', note: 'A rectangle with an arrow informs; a blue circle with an arrow orders.',
    svg: panel(BLUE, A(50, 86, 50, 16, '#fff', 11, 18), 26, 6, 48, 88) },
  { id: 'parking', group: 'info', meaning: 'Parking place', note: '',
    svg: panel(BLUE, txt('P', 50, 72, 58, '#fff'), 14, 10, 72, 80) },
  { id: 'countdown', group: 'info', meaning: '300 yards to the next exit on a motorway', note: 'Each bar is about 100 yards.',
    svg: panel(BLUE, [28, 50, 72].map(y => `<polygon points="34,${y + 6} 66,${y - 8} 66,${y - 1} 34,${y + 13}" fill="#fff"/>`).join(''), 28, 6, 44, 88) },
  { id: 'nothrough', group: 'info', meaning: 'No through road', note: '',
    svg: panel(BLUE, `<rect x="44" y="34" width="12" height="48" fill="#fff"/><rect x="28" y="24" width="44" height="12" fill="${RED}"/>`, 14, 10, 72, 80) },
  { id: 'tourist', group: 'info', meaning: 'A tourist attraction', note: 'Brown signs point to places to visit.',
    svg: panel('#6d3b1f', txt('Castle', 50, 58, 20, '#fff')) },
  { id: 'primary', group: 'info', meaning: 'Directions on a primary route', note: 'Green signs, with route numbers in yellow.',
    svg: panel('#0b6b3a', txt('A34', 50, 44, 20, '#ffd600') + txt('Oxford', 50, 70, 18, '#fff')) },
];
})();
