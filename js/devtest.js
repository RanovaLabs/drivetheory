/* Dev-only full page test. From any page's console:  await DTtest(['roundabouts', ...])
 * Loads each lesson in an offscreen iframe and checks page structure, the quiz, every scenario's player controls,
 * vehicles/people overlapping, NaN positions, runtime errors and (unless opt.cams === false) DT.camcheck in all 4 cameras. */
window.DTtest = async function (ids, opt = {}) {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms)), out = {};
  for (const id of ids) {
    const fails = [], note = (m) => fails.push(m);
    const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;left:0;top:0;width:1180px;height:900px;opacity:0.01;pointer-events:none;z-index:-1';
    fr.src = '/lessons/' + id + '.html?t=' + Date.now(); document.body.appendChild(fr);
    await new Promise(r => fr.onload = r); await sleep(1500);
    const w = fr.contentWindow, d = w.document, errs = [];
    w.addEventListener('error', (e) => errs.push(String(e.message))); const ce = w.console.error; w.console.error = (...a) => { errs.push(a.join(' ')); ce.apply(w.console, a); };
    try {
      const P = w.P || w.eval('typeof P !== "undefined" ? P : null'); if (!P) throw new Error('no player');
      // ---- structure
      if (!d.querySelector('h1') || !d.querySelector('h1').textContent.trim()) note('no title');
      if (!d.querySelector('.lead') || d.querySelector('.lead').textContent.length < 40) note('lead missing/short');
      if (d.querySelectorAll('.keypoints li').length < 3) note('fewer than 3 key points');
      const qn = d.querySelectorAll('#quiz .q').length; if (qn < 5) note('quiz has ' + qn + ' questions');
      if (d.querySelectorAll('.sources li').length < 2) note('fewer than 2 sources');
      const np = [...d.querySelectorAll('.nextprev a')].map(a => a.getAttribute('href')); if (np.length !== 2) note('next/prev links: ' + np.length);
      if (/undefined|NaN|\$\{/.test(d.querySelector('main').innerText)) note('page text contains undefined/NaN/${');
      // ---- quiz: answer all right, check perfect, retry, answer first one wrong
      let qs = (w.LESSON && w.LESSON.quiz) || (w.QUIZ_CORE && w.QUIZ_CORE[id]); if (!qs) { const m = [...d.scripts].map(x => x.textContent).join('\n').match(/DT\.quiz\('#quiz',\s*(\[[\s\S]*?\])\);/); qs = m ? w.eval(m[1]) : []; }
      qs.forEach((q, qi) => { if (!(q.answer >= 0 && q.answer < q.options.length)) note('quiz ' + qi + ' bad answer index'); });
      d.querySelectorAll('#quiz .q').forEach((qd, qi) => { const inp = qd.querySelectorAll('input')[qs[qi].answer]; inp.checked = true; inp.dispatchEvent(new w.Event('change')); });
      const score = d.querySelector('#quiz .score').textContent; if (!/perfect/.test(score)) note('quiz all-right score: ' + score);
      const again = [...d.querySelectorAll('#quiz button')].pop(); again && again.click();
      if (d.querySelectorAll('#quiz .q.answered').length) note('quiz retry did not reset');
      { const q0 = d.querySelector('#quiz .q'), wi = (qs[0].answer + 1) % qs[0].options.length, inp = q0.querySelectorAll('input')[wi]; inp.checked = true; inp.dispatchEvent(new w.Event('change'));
        if (!q0.querySelector('.wrong') || !q0.querySelector('.right')) note('quiz wrong answer not marked'); }
      // ---- every scenario
      const tabs = [...P.tabs.children]; if (P.scenarios.length > 1 && tabs.length !== P.scenarios.length) note('tab count');
      for (const def of P.scenarios) {
        const tag = def.id + ': ';
        if (P.scenarios.length > 1) { tabs.find(b => b.dataset.id === def.id).click(); } else P.load(def.id);
        await sleep(150);
        if (P.def.id !== def.id) { note(tag + 'tab did not load'); continue; }
        const sc = P.sc, steps = sc.steps || [];
        if (!(P.dur > 3 && P.dur < 200)) note(tag + 'duration ' + P.dur);
        if (!steps.length) note(tag + 'no steps');
        if (P.stepsEl.children.length !== steps.length) note(tag + 'step list ' + P.stepsEl.children.length + ' vs ' + steps.length);
        for (let k = 1; k < steps.length; k++) if (steps[k].t < steps[k - 1].t) note(tag + 'steps out of order at ' + k);
        if (steps.some(s => !(s.t >= 0 && s.t <= P.dur))) note(tag + 'step time outside 0..dur');
        if (!def.summary) note(tag + 'no summary');
        // play / pause / speed / replay / slider / step click / cameras
        P.seek(0); P.play(); await sleep(700); const t1 = P.t; if (!(t1 > 0.3)) note(tag + 'play did not advance (t=' + t1.toFixed(2) + ')');
        if (!/Pause/.test(P.playBtn.textContent)) note(tag + 'play button label: ' + P.playBtn.textContent);
        P.toggle(); const tp = P.t; await sleep(300); if (Math.abs(P.t - tp) > 0.01) note(tag + 'pause did not stop time');
        P.rate.value = '2'; P.rate.dispatchEvent(new w.Event('change')); P.play(); const tr = P.t; await sleep(500); const adv = P.t - tr; P.toggle();
        if (!(adv > 0.75)) note(tag + '2x speed advanced only ' + adv.toFixed(2) + 's in 0.5s'); P.rate.value = '1'; P.rate.dispatchEvent(new w.Event('change'));
        P.seek(P.dur * 0.6); const rep = [...d.querySelectorAll('.controls button')].find(b => /Replay/.test(b.textContent)); rep.click(); await sleep(60);
        if (!(P.t < 0.5 && P.playing)) note(tag + 'replay did not restart (t=' + P.t.toFixed(2) + ')'); P.toggle();
        P.slider.value = 500; P.slider.dispatchEvent(new w.Event('input')); if (Math.abs(P.t - P.dur / 2) > 0.1) note(tag + 'slider seek off');
        if (steps.length > 1) { const li = P.stepsEl.children[steps.length - 1]; li.click(); await sleep(30); if (Math.abs(P.t - steps[steps.length - 1].t) > 0.3) note(tag + 'step click seeks to ' + P.t.toFixed(2) + ' not ' + steps[steps.length - 1].t.toFixed(2)); }
        for (const b of P.cams.children) { b.click(); if (P.camMode !== b.dataset.k) note(tag + 'camera button ' + b.dataset.k); }
        P.setCam(sc.camera || 'above');
        // seek through the whole scene: captions, NaN, caption text
        let nan = 0, noCap = 0;
        for (let t = 0; t <= P.dur; t += P.dur / 40) { P.seek(t); P._camera(0.016);
          for (const a of P.world.actors) if (!isFinite(a.x) || !isFinite(a.z) || !isFinite(a.h)) nan++;
          if (![P.cam.position.x, P.cam.position.y, P.cam.position.z].every(isFinite)) nan++;
          if (t > (steps[0] ? steps[0].t : 0) + 0.1 && !P.cap.textContent.trim()) noCap++; }
        if (nan) note(tag + nan + ' NaN positions');
        if (noCap) note(tag + noCap + ' frames with empty caption');
        // overlap: two road users (not both parked) whose footprints overlap
        const W = P.world, A = W.actors.concat(W.statics || []), hits = new Set();
        for (let t = 0; t <= P.dur; t += 0.1) { W.update(t, t);
          for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j]; if (a.parked && b.parked) continue;
            const ua = a.obj.userData, ub = b.obj.userData, ped = (u) => !u.length || u.length < 1;
            if (ped(ua) && ped(ub)) continue; // people can stand together
            const lim = (Math.min(ua.width || 0.5, ua.length || 0.5) + Math.min(ub.width || 0.5, ub.length || 0.5)) / 2;
            if (Math.hypot(a.x - b.x, a.z - b.z) < lim * 0.9) hits.add(`${i}-${j}@${t.toFixed(1)}s`); } }
        if (hits.size) note(tag + 'overlap ' + [...hits].slice(0, 4).join(', ') + (hits.size > 4 ? ` (+${hits.size - 4})` : ''));
      }
      // quality toggle
      P.qual.value = 'low'; P.qual.dispatchEvent(new w.Event('change')); if (P.renderer.shadowMap.enabled) note('quality low kept shadows'); P.qual.value = 'high'; P.qual.dispatchEvent(new w.Event('change'));
      // cameras
      if (opt.cams !== false) {
        if (!w.DT.camcheck) { const s = d.createElement('script'); s.src = '/js/camcheck.js?t=' + Date.now(); d.body.appendChild(s); await new Promise(r => s.onload = r); }
        const cc = await w.DT.camcheck(P); for (const r of cc) note(`cam ${r.id}/${r.mode}: ${r.issues.length} — ${r.issues.slice(0, 3).join('; ')}`);
      }
    } catch (e) { note('EXCEPTION ' + e.message + ' ' + (e.stack || '').split('\n')[1]); }
    for (const e of errs) note('console error: ' + e);
    out[id] = fails; window.__dt = out; fr.remove();
  }
  window.__dtDone = true; return out;
};
