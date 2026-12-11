/* Stopping distance scenes. Straight rural road heading north. Figures from Highway Code rule 126 (in feet). */
(function () {
const C = DT.COL, T = THREE;
// Highway Code typical stopping distances, feet
window.STOP_TABLE = [
  { mph: 20, think: 20, brake: 20 }, { mph: 30, think: 30, brake: 45 }, { mph: 40, think: 40, brake: 80 },
  { mph: 50, think: 50, brake: 125 }, { mph: 60, think: 60, brake: 180 }, { mph: 70, think: 70, brake: 245 },
];
window.COND = { dry: { k: 1, name: 'Dry road' }, wet: { k: 2, name: 'Wet road (at least double)' }, ice: { k: 10, name: 'Icy road (up to ten times)' } };
const CAR_LEN_FT = 13; // the Highway Code's diagram counts car lengths of about 4 m (13 ft)

function rural(W, z0, z1) {
  W.road([-0.0, z0], [0, z1], 6.8, { pave: 0 });
  W.ribbon([[-4.2, z0], [-4.2, z1]], 1.4, C.verge, 1); W.ribbon([[4.2, z0], [4.2, z1]], 1.4, C.verge, 1);
  W.dash([[0, z0], [0, z1]], 0.12, 3, 6); W.line([-3.2, z0], [-3.2, z1], 0.1); W.line([3.2, z0], [3.2, z1], 0.1);
  W.trees(Math.min(400, Math.abs(z1 - z0) / 4), -60, 60, Math.min(z0, z1), Math.max(z0, z1), (x, z) => Math.abs(x) > 9, 7);
}
function dynLabel(W, opt = {}) {
  const cv = document.createElement('canvas'); cv.width = 640; cv.height = 128; const tex = new T.CanvasTexture(cv);
  const s = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true })); const sc = opt.scale || 8; s.scale.set(sc, sc / 5, 1); s.renderOrder = 25; W.add(s);
  let last = '';
  s.set = (txt, bg) => { if (txt + bg === last) return; last = txt + bg; const c = cv.getContext('2d'); c.clearRect(0, 0, 640, 128); c.font = 'bold 46px Arial'; const w = Math.min(630, c.measureText(txt).width + 44);
    c.fillStyle = bg || 'rgba(15,22,35,.85)'; c.beginPath(); c.roundRect ? c.roundRect((640 - w) / 2, 18, w, 92, 20) : c.rect((640 - w) / 2, 18, w, 92); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 320, 66); tex.needsUpdate = true; };
  return s;
}
const fmt = (ft) => `${Math.round(ft)} ft (${Math.round(ft / 3)} yards)`;

DT.stoppingScene = function (mph, cond) {
  const row = STOP_TABLE.find(r => r.mph === mph), k = COND[cond].k;
  const thinkFt = row.think, totalFt = (row.think + row.brake) * k, brakeFt = totalFt - thinkFt;
  const v = DT.mph(mph), think = DT.ft(thinkFt), brake = DT.ft(brakeFt), tH = 3.0;
  return {
    id: mph + cond, title: '', summary: `<b>${mph} mph</b>, ${COND[cond].name.toLowerCase()}: thinking ${fmt(thinkFt)} + braking ${fmt(brakeFt)} = <b>${fmt(totalFt)}</b>, about ${Math.round(totalFt / CAR_LEN_FT)} car lengths.`,
    build(W) {
      const sH = v * tH, total = think + brake, len = sH + total + 120;
      rural(W, 60, -len);
      const path = DT.path([[-1.7, 0], [-1.7, -len - 400]]);
      const m = DT.motion(v).cruise(sH).cruise(think).stopAt(sH + think + brake);
      const tThink = m.timeAt(sH + think), tStop = m.t; m.wait(3);
      const me = W.actor(DT.vehicle({ color: 0xd32f2f, learner: true }), path, m);
      const front = 2.15, zSeen = -(sH + front);
      // the hazard: a ball rolls out from the left verge just beyond the stopping point
      const zBall = zSeen - total - 3.5; const ball = DT.ball();
      W.actor(ball, DT.path([[-7, zBall], [-1.2, zBall], [6, zBall]]), DT.motion(0, 0, 0).waitUntil(tH - 0.4).accelTo(4.5, 9).cruise(4.8).speedTo(0, 3.5));
      // growing strips: amber = thinking distance, red = braking distance
      const strip = (col) => { const g = new T.PlaneGeometry(3.0, 1); g.rotateX(-Math.PI / 2); const mm = new T.Mesh(g, new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -20 })); mm.position.set(-1.7, 0.05, 0); mm.visible = false; mm.renderOrder = 5; W.add(mm); return mm; };
      const sA = strip(0xffb300), sB = strip(0xe53935);
      const lA = dynLabel(W), lB = dynLabel(W), lT = dynLabel(W, { scale: 10 }), lS = dynLabel(W, { scale: 7 });
      const mark = (z, col) => { const b = new T.Mesh(new T.BoxGeometry(3.2, 0.9, 0.12), new T.MeshBasicMaterial({ color: col })); b.position.set(-1.7, 0.45, z); b.visible = false; W.add(b); return b; };
      const mSeen = mark(zSeen, 0xffb300), mBrake = mark(zSeen - think, 0xe53935);
      const set = (mesh, za, zb) => { const L = Math.max(0.01, za - zb); mesh.scale.z = L; mesh.position.z = (za + zb) / 2; mesh.visible = L > 0.05; };
      let LS = 8;
      const update = (t) => {
        const fz = me.z - front; // car front
        sA.visible = sB.visible = false; lA.visible = lB.visible = lT.visible = false; mSeen.visible = t >= tH; mBrake.visible = t >= tThink;
        if (t >= tH) { set(sA, zSeen, Math.max(fz, zSeen - think)); lA.visible = true; lA.position.set(-1.7, LS * 0.3 + 1, zSeen - Math.min(think, zSeen - fz) / 2 - 0.0); lA.set('Thinking: ' + fmt(DT.toFt(Math.min(think, zSeen - fz))), 'rgba(176,112,0,.92)'); }
        if (t >= tThink) { const b0 = zSeen - think; set(sB, b0, Math.max(fz, b0 - brake)); lB.visible = true; const d = Math.min(brake, b0 - fz); lB.position.set(-1.7, LS * 0.55 + 1.6, b0 - d / 2); lB.set('Braking: ' + fmt(DT.toFt(d)), 'rgba(180,30,30,.92)'); }
        if (t >= tStop - 0.01) { lT.visible = true; lT.position.set(-1.7, LS * 0.85 + 2.4, zSeen - total / 2); lT.set(`Total: ${fmt(totalFt)}`); }
        lS.position.set(me.x, 4.6, me.z); lS.set(Math.round(DT.toMph(me.v)) + ' mph');
      };
      const sideDist = DT.clamp(20 + total * 0.6, 28, 380);
      // keep the whole stopping distance in view once the hazard appears
      const target = (t) => { const fz = me.z - front; if (t < tH) return { x: me.x, z: me.z }; const zEnd = Math.min(fz, zSeen - total * 0.15); return { x: me.x, z: (zSeen + zEnd) / 2 - 0 }; };
      const ls = LS = Math.max(9, sideDist * 0.32); for (const l of [lA, lB]) l.scale.set(ls, ls / 5, 1); lT.scale.set(ls * 1.25, ls * 1.25 / 5, 1);
      return { duration: Math.ceil(tStop + 3), focus: me, update, camera: 'above',
        overview: { follow: true, target, yaw: 1.3, pitch: 0.42, dist: sideDist },
        steps: [
          { t: 0, text: `Driving at ${mph} mph on a ${cond === 'dry' ? 'dry' : cond === 'wet' ? 'wet' : 'icy'} road.` },
          { t: tH, tag: 'See', text: 'A ball rolls into the road. You see the hazard <b>now</b>.' },
          { t: tH + 0.05, tag: 'Think', text: `Thinking distance: the car keeps going at ${mph} mph while you react and move your foot to the brake.` },
          { t: tThink, tag: 'Brake', text: 'Braking distance: from pressing the brake until the car stops.' },
          { t: tStop, tag: 'Stop', text: `Stopped. Total: ${fmt(totalFt)} — about ${Math.round(totalFt / CAR_LEN_FT)} car lengths.` },
        ] };
    },
  };
};

DT.twoSecondScene = function () {
  return {
    id: 'two', title: 'Two-second rule', summary: 'Keep at least a <b>two-second gap</b> to the vehicle in front on a fast road — double it in the wet.',
    build(W) {
      const v = DT.mph(50), len = 1600; rural(W, 60, -len);
      for (let z = -40; z > -len; z -= 60) W.lamppost(-5.2, z, 1);
      const path = DT.path([[-1.7, 40], [-1.7, -len - 400]]);
      const lead = W.actor(DT.vehicle({ color: 0x3b6ea5 }), path, DT.motion(v, 0, 10 + v * 1 + 4.3).cruise(2000));
      // follower starts 1 s behind, drops back to 2 s
      const ramp = 30, tRamp = ramp / ((v + DT.mph(45)) / 2), gainRamps = 2 * (v * tRamp - ramp), cruiseT = (v * 1 - gainRamps) / (v - DT.mph(45));
      const m = DT.motion(v, 0, 10).cruiseFor(6).speedTo(DT.mph(45), ramp).cruiseFor(cruiseT).speedTo(v, ramp).cruiseFor(12);
      const tBack = 6, tDone = 6 + 2 * tRamp + cruiseT;
      const me = W.actor(DT.vehicle({ color: 0xd32f2f, learner: true }), path, m);
      const lab = dynLabel(W, { scale: 22 });
      const update = () => {
        const gap = (lead.s - me.s) - 4.3, gt = gap / Math.max(0.1, me.v), ok = gt >= 1.95;
        lab.position.set(-1.7, 7.5, (lead.z + me.z) / 2); lab.set(`Gap: ${gt.toFixed(1)} s (${Math.round(DT.toYd(gap))} yards)` + (ok ? ' ✓' : ' — too close'), ok ? 'rgba(30,142,62,.92)' : 'rgba(198,40,40,.92)');
      };
      return { duration: Math.ceil(m.t), focus: me, update, camera: 'above', overview: { follow: true, target: () => ({ x: -1.7, z: (lead.z + me.z) / 2 }), yaw: 1.2, pitch: 0.45, dist: 62 },
        steps: [
          { t: 0, text: 'You are following a car at 50 mph, only about <b>one second</b> behind. Too close!' },
          { t: 2, text: 'Check: as the car ahead passes a lamppost, say “Only a fool breaks the two-second rule”.' },
          { t: 4, text: 'If you reach the lamppost before you finish saying it, you’re too close.' },
          { t: tBack, tag: 'Ease off', text: 'Ease off the accelerator and let the gap grow. Don’t brake sharply.' },
          { t: tDone, tag: '2 s', text: 'Two seconds at 50 mph is about 49 yards. In the wet, leave at least four seconds.' },
        ] };
    },
  };
};
})();
