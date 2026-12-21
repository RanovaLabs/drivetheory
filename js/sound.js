/* Sound for the 3D scenes: a voice that reads each step's caption, and soft road sounds made as they play (no sound files, and no engine: it grated).
 * js/engine.js calls attach(player) once and then play / pause / seek / until / tick. Settings (dt-settings.sound):
 * '' or 'all' = voice and sounds, 'voice', 'fx' = driving sounds only, 'off'. The speaker button on the picture mutes it all.
 * The voice is the device's own: the browser's speech (web, iOS app) or the text-to-speech plugin (Android app). With
 * internet it picks the most natural voice there is; without, one kept on the device. A translated page is read in its language if there is a voice for it.
 * Captions are often longer than their step, so the scene waits just before the next step until the sentence is finished.
 * Hazard clips and case studies have no voice while they play, as it would give the answer away. */
(function () {
'use strict';
const C = window.Capacitor, native = C && C.isNativePlatform && C.isNativePlatform();
const TTS = native && C.getPlatform() === 'android' ? (C.Plugins && C.Plugins.TextToSpeech) || (C.registerPlugin && C.registerPlugin('TextToSpeech')) : null;
const WS = !TTS && window.speechSynthesis ? window.speechSynthesis : null;
const read = () => { try { return JSON.parse(localStorage.getItem('dt-settings')) || {}; } catch (e) { return {}; } };
let S = read();
const mode = () => S.sound || 'all', voiceOn = () => mode() === 'all' || mode() === 'voice', fxOn = () => mode() === 'all' || mode() === 'fx';
const players = [];

/* ---------------- voice ---------------- */
const LOCALE = { cy: 'cy-GB', pl: 'pl-PL', ro: 'ro-RO', pa: 'pa-IN', ur: 'ur-PK', pt: 'pt-PT', es: 'es-ES', ar: 'ar-SA', bn: 'bn-BD', si: 'si-LK' };
const pageLang = () => (window.DT_I18N && DT_I18N.lang) || '';
const base = (l) => l.toLowerCase().replace('_', '-').split('-')[0];
let ttsVoices = []; if (TTS && TTS.getSupportedVoices) TTS.getSupportedVoices().then((r) => { ttsVoices = (r.voices || []).map((v, i) => ({ name: (v.name || '') + ' ' + (v.voiceURI || ''), lang: v.lang || '', localService: v.localService !== false, i })); }).catch(() => { /* the phone's usual voice */ });
let netBad = 0; // a voice from the internet failed at this time: use the device's own for a while
const online = () => navigator.onLine !== false && !(netBad && Date.now() - netBad < 120000);
/* The most natural voice for a language. With internet: neural online voices, then the device's premium ones, then Google's, then the rest.
 * Without it: only voices kept on the device. */
function best(lang) {
  const want = lang.toLowerCase(), net = online();
  const score = (v) => { const n = TTS ? v.name : v.name + ' ' + v.voiceURI; return (/natural|neural/i.test(n) ? 50 : /premium/i.test(n) ? 45 : /enhanced|siri/i.test(n) ? 40 : /^google|-network/i.test(n) ? 30 : /daniel|serena|kate|martha|arthur/i.test(n) ? 12 : /eloquence|espeak|compact|\(.*\(.*\)\)/i.test(n) ? 0 : 8) + (v.lang.toLowerCase().replace('_', '-') === want ? 15 : 0) + (v.default ? 2 : 0) + (/female|sonia|libby/i.test(n) ? 1 : 0); };
  return (TTS ? ttsVoices : WS.getVoices()).filter((v) => base(v.lang) === base(lang) && (net || v.localService)).sort((x, y) => score(y) - score(x))[0] || null;
}
if (WS) WS.getVoices(); // some browsers only load the list once it has been asked for
const plain = (h) => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent.replace(/\s+/g, ' ').trim(); };
const english = (s) => s.replace(/(\d)\s*mph\b/gi, '$1 miles an hour').replace(/\bmph\b/gi, 'miles an hour').replace(/→/g, ' becomes ').replace(/\bft\b/g, 'feet').replace(/\bMSM\b/g, 'mirrors, signal, manoeuvre').replace(/[⚑⚠🚨]/gu, '');
let job = null, jobs = 0; // what is being said: { id, until: give up waiting for it after this time }
let deaf = 0; // times in a row the browser's voice never began: it can jam for every site until it is reopened
const speaking = () => { if (job && performance.now() > job.until) job = null; return !!job; };
function hush() { if (!job) return; job = null; try { if (TTS) TTS.stop().catch(() => {}); else WS.cancel(); } catch (e) { /* nothing playing */ } }
function say(text, speed) {
  hush(); if (!voiceOn() || document.hidden || (!TTS && !WS)) return;
  const L = pageLang(), tr = L && DT_I18N.plain ? DT_I18N.plain(text) : null; let lang = 'en-GB', words = english(text), voice = null;
  if (tr && LOCALE[L] && (voice = best(LOCALE[L]))) { lang = voice.lang; words = tr; }
  if (!words.trim()) return; if (!voice) voice = best('en-GB');
  if (WS && !voice && WS.getVoices().length) return; // no voice at all: the scene doesn't wait for one
  const rate = Math.min(2, (Number(S.speakRate) || 1) * (speed > 1 ? 1.4 : speed < 1 ? 0.85 : 1));
  const me = job = { id: ++jobs, until: performance.now() + 3000 + words.length * 130 / rate }, end = () => { if (job === me) job = null; };
  const again = () => { // the internet voice didn't work: say it with one on the device
    if (job !== me) return; if (!voice || voice.localService || me.tried) { end(); return; }
    me.tried = true; netBad = Date.now(); voice = best(lang) || best('en-GB'); if (voice && base(voice.lang) !== base(lang)) { lang = 'en-GB'; words = english(text); }
    me.until = performance.now() + 3000 + words.length * 130 / rate; go();
  };
  const go = () => {
    if (job !== me) return;
    if (TTS) { TTS.speak(Object.assign({ text: words, lang, rate, category: 'playback' }, voice ? { voice: voice.i } : {})).then(end, again); return; }
    const u = me.u = new SpeechSynthesisUtterance(words); u.lang = lang; u.rate = rate; if (voice) u.voice = voice; // kept on the job: Chrome forgets to say it has ended otherwise
    let started = false; u.onstart = () => { started = true; deaf = 0; note(false); }; u.onend = () => { if (me.u === u) end(); }; u.onerror = () => { if (me.u === u) again(); };
    WS.speak(u); if (WS.paused) WS.resume();
    setTimeout(() => { if (started || job !== me || me.u !== u) return; me.u = null; WS.cancel(); if (++deaf >= 2) note(true); if (voice && !voice.localService && !me.tried) again(); else end(); }, 2500); // it never began
  };
  if (window.DT_SPEAK && WS && WS.speaking) { DT_SPEAK.stop(); setTimeout(go, 60); } else go(); // a question being read aloud gives way
}

/* ---------------- driving sounds ---------------- */
let A = null; // the audio graph, made at the first tap (browsers don't allow sound before one)
function graph() {
  if (A) return A; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  let x; try { x = new AC(); } catch (e) { return null; }
  const out = x.createGain(); out.gain.value = 0; const comp = x.createDynamicsCompressor(); out.connect(comp); comp.connect(x.destination);
  const buf = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const gain = (to) => { const g = x.createGain(); g.gain.value = 0; g.connect(to || out); return g; };
  const noise = (type, freq, q, to) => { const s = x.createBufferSource(), f = x.createBiquadFilter(), g = gain(to); s.buffer = buf; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; s.connect(f); f.connect(g); s.start(0, Math.random() * 2); return { f, g }; };
  const osc = (type, to) => { const o = x.createOscillator(); o.type = type; o.connect(to); o.start(); return o; };
  const pan = () => { if (!x.createStereoPanner) return null; const p = x.createStereoPanner(); p.connect(out); return p; };
  A = { x, out, buf };
  A.road = noise('bandpass', 420, 0.5); A.rain = noise('highpass', 2600, 0.3); A.passPan = pan(); A.pass = noise('bandpass', 330, 0.6, A.passPan);
  A.sirenPan = pan(); const sf = x.createBiquadFilter(); sf.type = 'lowpass'; sf.frequency.value = 1900; A.siren = { g: gain(A.sirenPan) }; sf.connect(A.siren.g); A.siren.o = osc('square', sf);
  const af = x.createBiquadFilter(); af.type = 'lowpass'; af.frequency.value = 2400; A.alarm = { g: gain() }; af.connect(A.alarm.g); A.alarm.o = osc('square', af);
  return A;
}
/* the first tap anywhere lets the page make sound; on iPhones the voice needs one too */
let woken = false;
function wake() {
  if (mode() === 'off') return;
  if (fxOn() && graph() && A.x.state !== 'running') A.x.resume().catch(() => {});
  if (!woken && WS && voiceOn() && !WS.speaking) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; WS.speak(u); }
  woken = true;
}
for (const t of ['pointerup', 'keydown']) document.addEventListener(t, () => { if (players.length) wake(); }, true);

const set = (p, v, k) => p.setTargetAtTime(v, A.x.currentTime, k || 0.08);
function click(hi) { // the indicator's tick and tock
  const s = A.x.createBufferSource(), f = A.x.createBiquadFilter(), g = A.x.createGain(), t = A.x.currentTime; s.buffer = A.buf; f.type = 'bandpass'; f.frequency.value = hi ? 2300 : 1500; f.Q.value = 5;
  g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.035); s.connect(f); f.connect(g); g.connect(A.out); s.start(t, Math.random()); s.stop(t + 0.05);
}
function fx(P, held) {
  const f = P.sc && P.sc.focus, W = P.world, cam = P.cam, v = f && !held ? f.v : 0;
  const car = f && f.obj.userData.setLights;
  set(A.road.g.gain, car ? Math.min(0.16, v * 0.006) : 0); set(A.road.f.frequency, 300 + v * 14);
  set(A.rain.g.gain, P.rain.visible ? 0.09 : 0, 0.3);
  /* other traffic, the siren: louder the nearer they are, from the side they are on */
  const at = f || { x: cam.position.x, z: cam.position.z }, e = cam.matrixWorld.elements; let near = 0, nearX = 0, sir = 0, sirX = 0;
  if (W && !held) for (const a of W.actors) {
    if (a === f) continue; const u = a.obj.userData, dx = a.x - at.x, dz = a.z - at.z, d = Math.max(0, Math.hypot(dx, dz) - (u.length || 0) / 2), side = (dx * e[0] + dz * e[2]) / (d + 6);
    if (u.siren && u.siren(P.t)) { const k = 1 / (1 + d * d / 900); if (k > sir) { sir = k; sirX = side; } }
    if (!u.setLights && !(u.length > 12)) continue; // people and bicycles are quiet
    const k = Math.min(1, a.v / 22) * (u.length > 6 ? 1.6 : 1) / (1 + d * d / 70); if (k > near) { near = k; nearX = side; }
  }
  if (P.cleanDriver) sir = 0; // it would point to the hazard
  set(A.pass.g.gain, Math.min(0.5, near * 0.5)); if (A.passPan) set(A.passPan.pan, DT.clamp(nearX, -0.8, 0.8));
  set(A.siren.g.gain, sir * 0.09); if (A.sirenPan) set(A.sirenPan.pan, DT.clamp(sirX, -0.8, 0.8)); set(A.siren.o.frequency, 900 + 420 * Math.sin(P.rt * 2.1), 0.03);
  set(A.alarm.g.gain, W && W.alarm && W.alarm(P.t) ? 0.05 : 0, 0.02); A.alarm.o.frequency.setValueAtTime(Math.floor(P.rt * 4) % 2 ? 1150 : 870, A.x.currentTime);
  const sig = car && (f.sig === 'left' || f.sig === 'right' || f.sig === 'hazard'), b = Math.floor(P.t * 3) % 2 === 0; // in step with the light
  if (sig && P._snBlink !== undefined && b !== P._snBlink && !held) click(b); P._snBlink = sig ? b : undefined;
}
let live = null; // the player that is sounding
function quiet(P) { if (P && live !== P) return; live = null; if (A) set(A.out.gain, 0, 0.12); }

/* ---------------- the player ---------------- */
const ON = '<path d="M4 9.500v5h3.500l5 4v-13l-5 4z"/><path d="M16 9a4.200 4.200 0 0 1 0 6M18.600 6.500a8 8 0 0 1 0 11"/>', OFF = '<path d="M4 9.500v5h3.500l5 4v-13l-5 4z"/><path d="M16.500 9.500l5 5M21.500 9.500l-5 5"/>';
const tr = (s) => (window.DT_I18N ? (DT_I18N.plain && DT_I18N.plain(s)) || s : s);
function paint() { for (const P of players) { const on = mode() !== 'off', b = P.sound.btn, t = tr(on ? 'Mute' : 'Turn sound on'); b.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${on ? ON : OFF}</svg>${on ? '' : '<span></span>'}`; if (!on) b.lastChild.textContent = t; b.title = t; if (!voiceOn()) note(false); b.setAttribute('aria-label', t); } }
/* a short line on the picture when the voice doesn't answer, so the silence isn't a mystery */
function note(on) {
  if (native) return;
  for (const P of players) { let n = P.vp.querySelector('.snd-note'); if (!on || P.cleanDriver) { if (n) n.remove(); continue; } if (n) continue;
    n = document.createElement('div'); n.className = 'snd-note'; n.setAttribute('role', 'status'); n.setAttribute('data-noi18n', ''); n.textContent = tr('No voice? Close and reopen your browser.'); P.vp.append(n); }
}
window.addEventListener('storage', (e) => { if (e.key !== 'dt-settings') return; const was = mode(); S = read(); if (mode() === was) return; if (!voiceOn()) hush(); if (!fxOn()) quiet(); paint(); }); // changed in another tab
function change(m) {
  S = read(); if (m === 'off' && mode() !== 'off') S.soundWas = mode(); S.sound = m; try { localStorage.setItem('dt-settings', JSON.stringify(S)); } catch (e) { /* storage full */ }
  if (!voiceOn()) hush(); if (!fxOn()) quiet(); wake(); paint();
}
function attach(P) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'snd-btn'; b.setAttribute('data-noi18n', '');
  b.onclick = (e) => { if (e.detail) b.blur(); if (mode() === 'off') { change(read().soundWas || 'all'); said = null; } else change('off'); }; // blur after a tap, so Space still plays, or marks a hazard
  let said = null, moved = 0; // the step last read out, and when the scene last jumped
  const now = () => P.def && P.steps && P.steps[P._cur], talks = () => !P.cleanDriver && voiceOn();
  const caption = () => { const s = now(); if (!s || !talks() || said === s) return; said = s; say(plain(s.cap || s.text), parseFloat(P.rate.value)); };
  P.sound = {
    btn: b,
    play() { wake(); live = P; P._snBlink = undefined; if (performance.now() - moved > 250 || P.t < 0.01) caption(); },
    pause() { quiet(P); if (P.t < P.dur - 0.01) { hush(); said = null; } }, // at the end the last sentence is finished; after a pause the step is read again
    seek() { hush(); said = null; moved = performance.now(); },
    until(t) { // the scene's next time: not past the next step while this one is still being read
      const n = P.steps && P.steps[P._cur + 1]; this.held = !!(n && deaf < 2 && talks() && said && t >= n.t - 0.002 && speaking()); return this.held ? Math.max(P.t, n.t - 0.002) : t; // a voice that doesn't answer isn't waited for
    },
    tick() {
      if (!P.playing) return; if (performance.now() - moved > 250) caption();
      if (!fxOn() || !A || A.x.state !== 'running') return;
      if (document.hidden) return; live = P; fx(P, this.held); set(A.out.gain, speaking() ? 0.2 : 0.55, 0.15);
    },
  };
  P.vp.append(b); players.push(P); paint();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { hush(); quiet(); } });
window.addEventListener('pagehide', () => { hush(); quiet(); });
window.DT_SOUND = { attach, say: (t) => say(plain(t), 1), hush, mode, change, get speaking() { return speaking(); } };
})();
