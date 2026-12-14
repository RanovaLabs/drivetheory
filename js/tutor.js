/* AI tutor: an "Ask" button on the home and lesson pages that opens a chat panel. Questions go to our Cloudflare
 * Worker (worker/), which holds the API key and answers from the lessons. Online only; a daily cap per device.
 * Not shown in mock tests or hazard clips (it would help during a test). */
(function () {
'use strict';
const TUTOR_URL = ''; // set to the Worker's address after deploying it, e.g. 'https://drive-theory-tutor.<account>.workers.dev'
const url = (function () { try { return localStorage.getItem('dt-tutor-url') || TUTOR_URL; } catch (e) { return TUTOR_URL; } })();
const page = location.pathname.split('/').pop() || 'index.html';
if (!url || /^(mock|hazard-practice|privacy)\.html$/.test(page)) return;

const base = location.pathname.indexOf('/lessons/') >= 0 ? '../' : '';
const lesson = (window.LESSON && window.LESSON.id) || (location.pathname.indexOf('/lessons/') >= 0 ? page.replace('.html', '') : '');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const device = (function () { try { let d = localStorage.getItem('dt-device'); if (!d) { d = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); localStorage.setItem('dt-device', d); } return d; } catch (e) { return 'anon'; } })();
const HKEY = 'dt-tutor-chat';
let chat = []; try { chat = JSON.parse(sessionStorage.getItem(HKEY)) || []; } catch (e) { chat = []; }
const save = () => { try { sessionStorage.setItem(HKEY, JSON.stringify(chat.slice(-10))); } catch (e) { /* ignore */ } };

const EXAMPLES = lesson ? ['Can you explain this in a simpler way?', 'What do people usually get wrong here?'] : ['What is the 2-second rule?', 'When can I use the right lane on a motorway?', 'What does a red circle on a sign mean?'];

function fmt(text) { // plain text from the model -> safe HTML with paragraphs and simple lists
  const lines = esc(text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split(/\n+/); let html = '', inList = false;
  for (const l of lines) { const m = l.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)/); if (m) { if (!inList) { html += '<ul>'; inList = true; } html += `<li>${m[1]}</li>`; } else { if (inList) { html += '</ul>'; inList = false; } if (l.trim()) html += `<p>${l}</p>`; } }
  return html + (inList ? '</ul>' : '');
}

function build() {
  const btn = document.createElement('button'); btn.className = 'tutor-fab'; btn.type = 'button'; btn.innerHTML = '<span aria-hidden="true">💬</span> Ask'; btn.setAttribute('aria-label', 'Ask the AI tutor a question');
  const panel = document.createElement('section'); panel.className = 'tutor'; panel.hidden = true; panel.setAttribute('aria-label', 'AI tutor');
  panel.innerHTML = `<header><b>Ask the tutor</b><button type="button" class="t-x" aria-label="Close">✕</button></header>
    <div class="t-log" aria-live="polite"></div>
    <form class="t-form"><textarea rows="2" maxlength="500" placeholder="Ask about any driving theory topic…" aria-label="Your question"></textarea><button class="btn" type="submit">Send</button></form>
    <p class="t-note">AI answers can be wrong. This is not official advice: the Highway Code and gov.uk always win. Don’t type personal details. <a href="${base}lessons/privacy.html">Privacy</a></p>`;
  document.body.append(btn, panel);
  const log = panel.querySelector('.t-log'), form = panel.querySelector('form'), ta = panel.querySelector('textarea'), send = form.querySelector('button');

  function render() {
    log.innerHTML = chat.length ? '' : `<div class="t-hello"><p>Hi! Ask me anything about the theory test, the Highway Code or road signs. I answer from this app’s lessons and point you to the right one.</p><div class="t-ex">${EXAMPLES.map(e => `<button type="button">${esc(e)}</button>`).join('')}</div></div>`;
    chat.forEach((m, i) => {
      const d = document.createElement('div'); d.className = 't-msg ' + m.who;
      if (m.who === 'me') d.textContent = m.text;
      else if (m.who === 'err') d.textContent = m.text;
      else d.innerHTML = fmt(m.text) + (m.rules && m.rules.length ? `<div class="t-rules">${m.rules.map(r => `<span class="pill">Rule ${esc(r)}</span>`).join('')}</div>` : '') +
        (m.lessons && m.lessons.length ? `<div class="t-links">${m.lessons.map(l => `<a href="${base}lessons/${esc(l.id)}.html">Lesson: ${esc(l.title)} →</a>`).join('')}</div>` : '') +
        `<button type="button" class="t-report" data-i="${i}">${m.reported ? 'Reported. Thank you' : 'Report a problem with this answer'}</button>`;
      log.append(d);
    });
    log.querySelectorAll('.t-ex button').forEach(b => b.onclick = () => { ta.value = b.textContent; form.requestSubmit(); });
    log.querySelectorAll('.t-report').forEach(b => b.onclick = () => report(+b.dataset.i));
    log.scrollTop = log.scrollHeight;
  }
  async function post(path, body) {
    const r = await fetch(url.replace(/\/$/, '') + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ device }, body)) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'The tutor isn’t available right now.'); return j;
  }
  async function report(i) {
    const m = chat[i]; if (!m || m.reported) return; const q = (chat.slice(0, i).reverse().find(x => x.who === 'me') || {}).text || '';
    const note = prompt(((s) => (window.DT_I18N ? DT_I18N.t(s) : s))('What’s wrong with this answer? (optional)')); if (note === null) return;
    try { await post('/report', { q, a: m.text, note }); m.reported = true; save(); render(); } catch (e) { alert(e.message); }
  }
  form.onsubmit = async (e) => {
    e.preventDefault(); const q = ta.value.trim(); if (q.length < 3 || send.disabled) return;
    if (!navigator.onLine) { chat.push({ who: 'err', text: 'You’re offline. The tutor needs an internet connection; the lessons and tests still work offline.' }); render(); return; }
    const history = []; for (let i = 0; i < chat.length - 1; i++) if (chat[i].who === 'me' && chat[i + 1].who === 'ai') history.push({ q: chat[i].text, a: chat[i + 1].text });
    chat.push({ who: 'me', text: q }); ta.value = ''; send.disabled = true; render();
    const wait = document.createElement('div'); wait.className = 't-msg ai t-wait'; wait.textContent = 'Thinking…'; log.append(wait); log.scrollTop = log.scrollHeight;
    try { const r = await post('/ask', { q, lesson, history: history.slice(-3) }); chat.push({ who: 'ai', text: r.answer, lessons: r.lessons, rules: r.rules }); if (r.left <= 3) chat.push({ who: 'err', text: r.left ? `${r.left} question${r.left === 1 ? '' : 's'} left today.` : 'That was your last question for today.' }); }
    catch (err) { chat.push({ who: 'err', text: err.message === 'Failed to fetch' ? 'Couldn’t reach the tutor. Check your connection and try again.' : err.message }); }
    send.disabled = false; save(); render();
  };
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  const open = (on) => { panel.hidden = !on; btn.hidden = on; if (on) { render(); setTimeout(() => ta.focus(), 50); } };
  btn.onclick = () => open(true); panel.querySelector('.t-x').onclick = () => open(false);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) open(false); });
}
if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
})();
