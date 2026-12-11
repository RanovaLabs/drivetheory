/* Read-aloud: a 🔊 button on every question (lesson quizzes, mock test, signs quiz) and on each lesson's
 * "short version". Uses the browser's speech (web, iOS app) or the native text-to-speech plugin (Android app,
 * where the WebView has no speech). Turn the buttons off in Settings on the home page. */
(function () {
'use strict';
let S = {}; try { S = JSON.parse(localStorage.getItem('dt-settings')) || {}; } catch (e) { /* defaults */ }
if (S.speak === 'off') return;
const C = window.Capacitor, native = C && C.isNativePlatform && C.isNativePlatform();
const TTS = native && C.getPlatform() === 'android' ? (C.Plugins && C.Plugins.TextToSpeech) || (C.registerPlugin && C.registerPlugin('TextToSpeech')) : null;
const WS = !TTS && window.speechSynthesis ? window.speechSynthesis : null;
if (!TTS && !WS) return;
const rate = Number(S.speakRate) || 1;

let voice = null;
function pickVoice() { if (!WS) return; const v = WS.getVoices(); voice = v.find(x => x.lang === 'en-GB' && /natural|enhanced|premium|daniel|serena|kate|martha/i.test(x.name)) || v.find(x => x.lang === 'en-GB') || v.find(x => /^en/.test(x.lang)) || null; }
if (WS) { pickVoice(); if (WS.addEventListener) WS.addEventListener('voiceschanged', pickVoice); }

let current = null; // the button whose text is being read
function done() { if (current) { current.classList.remove('on'); current.setAttribute('aria-pressed', 'false'); } current = null; }
async function stop() { try { if (TTS) await TTS.stop(); else WS.cancel(); } catch (e) { /* nothing playing */ } done(); }
async function say(text, btn) {
  const again = current === btn; await stop(); if (again) return; // second tap stops
  current = btn; btn.classList.add('on'); btn.setAttribute('aria-pressed', 'true');
  const clean = text.replace(/🔊/g, '').replace(/▶ See it in 3D/g, '').replace(/\s+/g, ' ').replace(/(\d)\s*mph/gi, '$1 mph').replace(/\bmph\b/gi, 'miles an hour').replace(/→/g, ' becomes ').replace(/\bft\b/g, 'feet').trim();
  if (TTS) { try { await TTS.speak({ text: clean, lang: 'en-GB', rate, category: 'playback' }); } catch (e) { /* stopped or failed */ } if (current === btn) done(); return; }
  const u = new SpeechSynthesisUtterance(clean); u.lang = 'en-GB'; u.rate = rate; if (voice) u.voice = voice;
  u.onend = u.onerror = () => { if (current === btn) done(); };
  WS.speak(u);
}

const txt = (el) => { if (!el) return ''; if (el.querySelector && el.querySelector('.i18n-tr')) { el = el.cloneNode(true); el.querySelectorAll('.i18n-tr').forEach((x) => x.remove()); return (el.textContent || '').replace(/🔊/g, '').replace(/\s+/g, ' ').trim(); } return (el.innerText || el.textContent || '').replace(/🔊/g, '').trim(); };
const end = (s) => /[.?!:]$/.test(s) ? s : s + '.';
const L = 'ABCDEFGH';
function questionText(q) {
  const t = txt(q.querySelector('.qt')).replace(/^\d+\.\s*/, ''), labels = [...q.querySelectorAll('label')];
  const review = labels.some(l => /^(Your|Correct) answer/.test(txt(l)));
  let s = end(t) + ' ' + labels.map((l, i) => (review ? '' : L[i] + ': ') + end(txt(l))).join(' ');
  const right = labels.findIndex(l => l.classList.contains('right'));
  if (right >= 0 && !review) s += ` The answer is ${L[right]}.`;
  const exp = q.querySelector('.exp'); if (right >= 0 && exp && getComputedStyle(exp).display !== 'none') s += ' ' + txt(exp);
  return s;
}
const TARGETS = [
  { sel: '.q', at: (el) => el.querySelector('.qt'), text: questionText, label: 'Read this question aloud' },
  { sel: '.sq-card', at: (el) => el.querySelector('.sq-q') || el.querySelector('label'), before: true, text: (el) => 'What does this sign mean? ' + [...el.querySelectorAll('label')].map((l, i) => L[i] + ': ' + txt(l) + '.').join(' '), label: 'Read the answers aloud' },
  { sel: '.keypoints', at: (el) => el.querySelector('h3'), text: (el) => txt(el), label: 'Read the short version aloud' },
];
function add() {
  for (const T of TARGETS) document.querySelectorAll(T.sel).forEach((el) => {
    if (el.dataset.speak || !el.querySelector(T.sel === '.q' ? '.qt' : '*')) return;
    const at = T.at(el); if (!at) return; el.dataset.speak = '1';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'speak'; b.textContent = '🔊'; b.title = T.label; b.setAttribute('aria-label', T.label); b.setAttribute('aria-pressed', 'false');
    b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); say(T.text(el), b); };
    if (T.before) at.before(b); else at.prepend(b);
  });
}
add();
let pending = 0; new MutationObserver(() => { if (!pending) pending = requestAnimationFrame(() => { pending = 0; add(); }); }).observe(document.body, { childList: true, subtree: true });
window.addEventListener('pagehide', stop);
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
window.DT_SPEAK = { say, stop };
})();
