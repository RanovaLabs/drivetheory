/* Dev-only camera check, run from the console: await DT.camcheck(P).
 * For every scenario, camera mode and sample time it renders a frame and reports frames where
 *  - one flat colour fills most of the picture (camera inside a car, house or the ground),
 *  - the picture is nearly black (outside night scenes),
 *  - the learner (focus) is off screen or hidden behind something (bird's eye / behind car),
 *  - the camera is under the ground. */
DT.camcheck = async function (P, opt = {}) {
  const T = THREE, modes = opt.modes || ['above', 'follow', 'driver', 'free'], out = [];
  const R = P.renderer, gl = R.getContext(), ray = new T.Raycaster();
  const wasPlaying = P.playing; P.pause && P.pause();
  for (const def of (opt.list || P.scenarios)) {
    P.load(def.id); P.pause && P.pause();
    const sc = P.sc, f = sc.focus, night = P.env && P.env.night, dur = P.dur;
    const times = new Set(); for (let k = 0; k <= 8; k++) times.add(+(dur * k / 8).toFixed(2)); for (const s of (sc.steps || [])) times.add(+Math.min(dur, s.t + 0.6).toFixed(2));
    for (const mode of modes) {
      P.setCam(mode); const issues = [], offT = []; let off = 0, n = 0;
      for (const t of [...times].sort((a, b) => a - b)) {
        P.t = t; P._apply(); P.snap = true; P._camera(0.016); R.render(P.scene, P.cam);
        const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const buckets = new Map(); let dark = 0, cnt = 0;
        for (let y = 0; y < h; y += 6) for (let x = 0; x < w; x += 6) { const i = (y * w + x) * 4, r = px[i], g = px[i + 1], b = px[i + 2]; cnt++; if (r + g + b < 30) dark++; const key = (r >> 4) << 8 | (g >> 4) << 4 | (b >> 4); buckets.set(key, (buckets.get(key) || 0) + 1); }
        const top = Math.max(...buckets.values()) / cnt, tag = `${mode}@${t}s`;
        if (top > (mode === 'driver' ? 0.5 : 0.62) && !(night && mode !== 'driver')) issues.push(`${tag} flat ${Math.round(top * 100)}%`);
        if (!night && dark / cnt > (mode === 'driver' ? 0.55 : 0.35)) issues.push(`${tag} dark ${Math.round(dark / cnt * 100)}%`);
        if (P.cam.position.y < 0.2) issues.push(`${tag} under ground`);
        { // anything that isn't a road user within 2.5 m in front of the lens (lampposts, roofs, trees)
          let clip = null; for (const sx of [-0.8, 0, 0.8]) for (const sy of [-0.8, 0, 0.8]) { if (clip) break; ray.setFromCamera(new T.Vector2(sx, sy), P.cam); ray.far = 2.5; ray.camera = P.cam;
            const hh = ray.intersectObjects([P.group], true).find(q => q.object.visible && q.object.isMesh && !q.object.material.transparent && !isActor(q.object, P.world)); if (hh) clip = hh; }
          if (clip) issues.push(`${tag} camera clips ${clip.object.geometry.type} ${clip.distance.toFixed(1)}m`);
        }
        if (f && (mode === 'above' || mode === 'follow')) {
          n++; const p = new T.Vector3(f.x, 1, f.z).project(P.cam), on = p.z < 1 && Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.98;
          if (!on) { off++; offT.push(t); }
          else { // hidden behind something that isn't part of a road user?
            const c = P.cam.position, tgt = new T.Vector3(f.x, (f.obj.userData.height || 1.5) * 0.6, f.z), d = tgt.clone().sub(c), dist = d.length(); ray.set(c, d.normalize()); ray.far = dist - 0.6; ray.camera = P.cam;
            const hit = ray.intersectObjects(P.group ? [P.group] : P.scene.children, true).find(hh => hh.object.visible && hh.object.isMesh && !hh.object.material.transparent && !isActor(hh.object, P.world));
            if (hit) issues.push(`${tag} learner hidden by ${hit.object.geometry.type} ${hit.distance.toFixed(0)}m away`);
          }
        }
      }
      if (n && off / n > 0.25) issues.push(`${mode}: learner off screen in ${off}/${n} frames (${offT.join(', ')} s of ${dur})`);
      out.push({ id: def.id, mode, issues });
    }
  }
  P.setCam(opt.restore || 'above'); if (wasPlaying && P.play) P.play();
  return out.filter(r => r.issues.length);
};
function isActor(o, W) { const objs = new Set(W.actors.map(a => a.obj)); for (let p = o; p; p = p.parent) if (objs.has(p)) return true; return false; }
