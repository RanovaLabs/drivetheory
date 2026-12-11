/* Dev-only check, run from the console: DT.selftest(P). Steps through every scenario of the page's player and reports
 * the closest approach between any two road users (centre to centre, metres) and the learner's stops. */
DT.selftest = function (P, list) {
  const out = [];
  const defs = list || P.scenarios;
  for (const d of defs) {
    P._auto = false; P.load(d);
    const W = P.world, A = W.actors.concat(W.statics || []), me = P.sc.focus, rep = { id: d.id || d.title, dur: P.dur, close: [], stops: [] };
    let stopped = false, t0 = 0;
    for (let t = 0; t <= P.dur; t += 0.05) {
      W.update(t, t);
      for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
        const a = A[i], b = A[j]; const dist = Math.hypot(a.x - b.x, a.z - b.z);
        if (a.parked && b.parked) continue; const la = a.obj.userData.length || 0.5, lb = b.obj.userData.length || 0.5;
        const wa = a.obj.userData.width || 0.5, wb = b.obj.userData.width || 0.5;
        // rough rectangle overlap test in each car's frame
        const lim = Math.min(la + lb, wa + wb) / 2 + 0.3;
        if (dist < lim + 0.8) rep.close.push(`${t.toFixed(1)}s ${i}-${j} ${dist.toFixed(1)}m`);
      }
      if (me) { if (me.v < 0.05 && !stopped) { stopped = true; t0 = t; } if (me.v >= 0.05 && stopped) { stopped = false; rep.stops.push(`${t0.toFixed(1)}-${t.toFixed(1)}s at (${me.x.toFixed(1)},${me.z.toFixed(1)})`); } }
    }
    rep.close = [...new Set(rep.close.map(s => s.split(' ').slice(1, 2)[0]))].length ? rep.close.slice(0, 8) : [];
    out.push(rep);
  }
  P._auto = true; return out;
};
/* learner position, speed (mph) and signal every `step` seconds, for each scenario */
DT.trace = function (P, step = 2, list) {
  const tr = {};
  for (const d of (list || P.scenarios)) {
    P._auto = false; P.load(d); const me = P.sc.focus, pts = [];
    for (let t = 0; t <= P.dur; t += step) { P.world.update(t, t); pts.push(`${t}:${me.x.toFixed(1)},${me.z.toFixed(1)} ${Math.round(DT.toMph(me.v))} ${me.sig ? me.sig[0] : '-'}`); }
    tr[d.id || d.title] = pts.join(' | ');
  }
  P._auto = true; return tr;
};
