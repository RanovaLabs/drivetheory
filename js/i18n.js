/* Translations. The language comes from dt-settings.lang ('' = English, no work done). Its strings are in
 * js/i18n/<lang>.js: window.I18N_DATA = { name, dir, strings: { English: translation }, patterns: [[English with
 * {0}, translation with {0}]] }. {0} matches a number; {t0} matches any text, which is itself translated. Keys are the element's inner HTML (or plain text) with spaces collapsed.
 * Page text is translated as it appears, including text the scripts add later, so modules need no changes.
 * With "Show English too" (dt-settings.langBoth, on by default) longer text keeps the English, because the test
 * itself is in English, and shows the translation under it; buttons, menus and short labels are just translated.
 * Collect mode (?i18ncollect, or localStorage dt-i18n-collect=1) records every untranslated string shown in
 * localStorage dt-i18n-col, for building the string files. */
(function () {
  let S = {}; try { S = JSON.parse(localStorage.getItem('dt-settings')) || {}; } catch (e) { /* none */ }
  let collect = false; try { collect = /[?&]i18ncollect/.test(location.search) || !!localStorage.getItem('dt-i18n-collect'); } catch (e) { /* none */ }
  const lang = S.lang || '';
  const I = window.DT_I18N = { lang, both: S.langBoth !== false, collect, t: (s) => s };
  if (!lang && !collect) return;
  if (lang) document.documentElement.classList.add('i18n', 'i18n-' + lang, I.both ? 'i18n-both' : 'i18n-only');

  const INLINE = new Set(['B', 'I', 'EM', 'STRONG', 'A', 'SPAN', 'SMALL', 'BR', 'SUP', 'SUB', 'KBD', 'ABBR', 'U', 'MARK', 'WBR', 'Q', 'S']);
  const SKIP = new Set(['SCRIPT', 'STYLE', 'CANVAS', 'svg', 'SVG', 'TEXTAREA', 'INPUT', 'NOSCRIPT', 'CODE', 'PRE', 'TITLE', 'HEAD']);
  const SHORT = 'button,select,option,nav,.topbar,.tabbar,.crumbs,.pill,th,summary,.btn,.chip,.tab,.hud,.badge,.toast,legend,.speak,.mock-bar,.case-tag';
  const norm = (s) => s.replace(/\s+/g, ' ').replace(/&nbsp;/g, ' ').trim();
  const esc = (s) => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  let strings = {}, pats = [], dir = 'ltr', busy = false;
  const col = {};

  function look(k) {
    if (Object.prototype.hasOwnProperty.call(strings, k)) return strings[k];
    for (const p of pats) {
      const m = p.re.exec(k);
      if (m) return p.tr.replace(/\{t?(\d)\}/g, (_, i) => { const g = (m[+i + 1] || '').trim(); const t = look(g); return t != null ? t : g; });
    }
    if (/&amp;/.test(k)) return look(k.replace(/&amp;/g, '&'));
    return null;
  }
  I.t = (s) => { const t = look(norm(String(s))); return t != null ? t : s; };
  I.plain = (s) => { const t = look(norm(String(s))); if (t == null) { rec(norm(String(s))); return null; } const d = document.createElement('div'); d.innerHTML = t.replace(TAG, '').replace(SEE3D, ''); return d.textContent; }; // the translation alone as plain text, or null

  function rec(k) {
    if (!collect || k.length < 2 || !/[A-Za-z]{2}/.test(k)) return;
    if (/^[\d\s.,:/×%–-]*(mph|s|m|km|ft|yd|yards|feet|miles)?$/.test(k)) return;
    col[k] = location.pathname.replace(/.*\//, '') || 'index.html';
    if (rec.t) return; rec.t = setTimeout(() => { rec.t = 0; try { const o = JSON.parse(localStorage.getItem('dt-i18n-col') || '{}'); Object.assign(o, col); localStorage.setItem('dt-i18n-col', JSON.stringify(o)); } catch (e) { /* full */ } }, 400);
  }
  const isLeaf = (el) => { for (const c of el.childNodes) { if (c.nodeType === 1 && (!INLINE.has(c.tagName) || c.classList.contains('i18n-tr') || !isLeaf(c))) return false; } return true; };
  const isShort = (el, en) => !I.both || (el.closest && el.closest(SHORT)) || en.split(' ').length <= 3;
  // The English above already shows the step's tag chip and the "See it in 3D" link, so the copy under it drops them.
  const TAG = /^<span class="tag">[^<]*<\/span>/, SEE3D = /\s*<a [^>]*class="see3d"[^>]*>[\s\S]*?<\/a>/g;
  const trSpan = (tr) => '<span class="i18n-tr" lang="' + lang + '" dir="' + dir + '">' + tr.replace(TAG, '').replace(SEE3D, '') + '</span>';
  const done = (el) => el && el.__i18n && el.innerHTML === el.__i18n.out;

  function leaf(el) {
    if (done(el)) return true;
    const h = norm(el.innerHTML);
    if (!h || !/[A-Za-z]/.test(h)) return true;
    let tr = look(h), html = true;
    if (tr == null) { const t = norm(el.textContent); if (t !== h) { tr = look(t); html = false; if (tr != null && /</.test(tr)) { if (isShort(el, t)) tr = null; else html = true; } } } // never write markup out as text: translate the parts instead
    if (tr == null) { rec(h); return false; }
    if (!lang) return true;
    busy = true;
    if (isShort(el, norm(el.textContent))) { if (html) el.innerHTML = tr; else el.textContent = tr; } else el.innerHTML = el.innerHTML + trSpan(html ? tr : tr.replace(/</g, '&lt;'));
    el.__i18n = { out: el.innerHTML };
    busy = false;
    return true;
  }
  function text(n) {
    if (n.__i18nOut === n.nodeValue) return;
    const p = n.parentNode; if (!p || done(p) || (p.closest && p.closest('.i18n-tr'))) return;
    const k = norm(n.nodeValue); if (!k || !/[A-Za-z]/.test(k)) return;
    const tr = look(k);
    if (tr == null) { rec(k); return; }
    if (!lang) return;
    busy = true;
    if (n.__i18nSpan) { n.__i18nSpan.remove(); n.__i18nSpan = null; }
    if (isShort(p, k)) { n.nodeValue = n.nodeValue.replace(/\S[\s\S]*\S|\S/, tr.replace(/<[^>]+>/g, '').replace(/\$/g, '$$$$')); n.__i18nOut = n.nodeValue; } else {
      const s = document.createElement('span'); s.className = 'i18n-tr'; s.lang = lang; s.dir = dir; s.innerHTML = tr.replace(TAG, '').replace(SEE3D, ''); p.insertBefore(s, n.nextSibling); n.__i18nSpan = s; n.__i18nOut = n.nodeValue;
    }
    busy = false;
  }
  function attrs(el) {
    for (const a of ['title', 'aria-label', 'placeholder']) {
      const v = el.getAttribute(a); if (!v || el['__i18n_' + a] === v) continue;
      const tr = look(norm(v));
      if (tr == null) { rec(norm(v)); continue; }
      if (lang) { el.setAttribute(a, tr.replace(/<[^>]+>/g, '')); el['__i18n_' + a] = el.getAttribute(a); }
    }
  }
  function proc(n) {
    if (n.nodeType === 3) { text(n); return; }
    if (n.tagName === 'INPUT') attrs(n); // its placeholder and label
    if (n.nodeType !== 1 || SKIP.has(n.tagName) || n.classList.contains('i18n-tr') || n.hasAttribute('data-noi18n')) return;
    attrs(n);
    if (n.childNodes.length && isLeaf(n) && leaf(n)) return;
    for (const c of Array.from(n.childNodes)) proc(c);
  }
  I.run = proc;

  function start() {
    const D = window.I18N_DATA || {};
    strings = {}; for (const k in (D.strings || {})) strings[norm(k)] = D.strings[k];
    // Scene captions show a step without its tag chip ("M", "Look"…), so each tagged step also answers untagged.
    // They also show it as plain text, without the <b> marks, so every key with markup answers as plain text too.
    for (const k of Object.keys(strings)) {
      if (!/</.test(k)) continue;
      const tr = strings[k].replace(TAG, '');
      for (const u of [norm(k.replace(TAG, '')), norm(k.replace(TAG, '').replace(SEE3D, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&'))]) if (u && !(u in strings)) strings[u] = tr;
    }
    // Lesson quizzes number their questions ("5. Where…"); the mock test and reviews show the same question unnumbered.
    for (const k of Object.keys(strings)) { const m = /^\d{1,2}\. (.+)$/.exec(k); if (m && !(m[1] in strings)) strings[m[1]] = strings[k].replace(/^\d{1,2}\. /, ''); }
    pats = (D.patterns || []).map(([en, tr]) => ({ re: new RegExp('^' + esc(norm(en)).replace(/\\?\{(\d)\\?\}/g, '([\\d.,½–-]+)').replace(/\\?\{t(\d)\\?\}/g, '(.+?)') + '$'), tr }));
    dir = D.dir || 'ltr';
    if (lang && !D.strings) { I.lang = ''; return; }
    // Native dialogs (confirm, alert, prompt) are outside the page, so code passes their text through t().
    I.t = (s) => {
      if (!lang) return s;
      const k = norm(s), tr = look(k);
      if (tr == null) { rec(k); return s; }
      const p = tr.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
      return I.both ? s + '\n\n' + p : p;
    };
    proc(document.body);
    new MutationObserver((ms) => {
      if (busy) return;
      for (const m of ms) {
        if (m.type === 'characterData') { text(m.target); continue; }
        const t = m.target;
        if (t.nodeType === 1 && (done(t) || t.classList.contains('i18n-tr') || (t.closest && t.closest('.i18n-tr,[data-noi18n]')))) continue;
        if (t.nodeType === 1 && t !== document.body && isLeaf(t) && !SKIP.has(t.tagName)) { proc(t); continue; }
        m.addedNodes.forEach(proc);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  const base = location.pathname.indexOf('/lessons/') >= 0 ? '../' : '';
  if (lang && /^[a-z]{2,3}$/.test(lang)) document.write('<script src="' + base + 'js/i18n/' + lang + '.js?v=29"><\/script>');
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
