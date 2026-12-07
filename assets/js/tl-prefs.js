/* tl-prefs.js — the appearance popover (palette icon, icon only): theme, accent, text size, motion.
   Shared by index.html and sources.html. Choices are saved in this browser only ("tl-prefs").
   "Auto" follows the viewer's light/dark setting (or the host page's data-theme, when embedded). */
(function (g) {
  'use strict';
  var doc = document, root = doc.documentElement;
  var prefs = doc.getElementById('prefs'), btn = doc.getElementById('prefsOpen'), scrim = doc.getElementById('scrim');
  var P = {};
  try { P = JSON.parse(localStorage.getItem('tl-prefs') || '{}') || {}; } catch (e) {}
  var listeners = [];
  var API = g.TLPrefs = {
    onChange: function (fn) { listeners.push(fn); },
    onOpen: null,
    isOpen: function () { return !!prefs && !prefs.hidden; },
    open: open, close: close, get: function () { return P; }
  };
  if (!prefs || !btn) return;

  var LOOKS = [
    ['auto', 'Auto', 'linear-gradient(90deg,#0b1020 50%,#f6f7f9 50%)', ['#338ced', '#e76624', '#00b894']],
    ['observatory', 'Observatory', 'radial-gradient(circle at 70% 20%,#26305a,#0b1020 70%)', ['#338ced', '#e76624', '#00a888']],
    ['archive', 'Archive', '#f3ecdf', ['#257de0', '#f47230', '#00b894']],
    ['light', 'Light', '#ffffff', ['#257de0', '#6a4ce2', '#ec4647']],
    ['graphite', 'Graphite', '#141414', ['#4f9dff', '#d28e05', '#0aac23']],
    ['blueprint', 'Blueprint', 'linear-gradient(#ffffff14 1px,transparent 1px) 0 0/8px 8px,#0f3d74', ['#46a2ee', '#ffffff', '#e76624']],
    ['phosphor', 'Phosphor', '#03140a', ['#39ff7a', '#0aac23', '#00a888']],
    ['amber', 'Amber', '#140c02', ['#ffb000', '#d28e05', '#e76624']],
    ['neon', 'Neon', 'radial-gradient(circle at 50% 120%,#ff3ea566,#0d0221 70%)', ['#ff3ea5', '#9887ef', '#22b8cf']]
  ];
  var ACCENTS = [['auto', 'Theme default', 'conic-gradient(#8fb8ff 0 25%,#1f5fd6 0 50%,#39ff7a 0 75%,#ff3ea5 0)'], ['cobalt', 'Cobalt', '#3b82f6'], ['cyan', 'Cyan', '#22b8cf'],
    ['jade', 'Jade', '#20c997'], ['gold', 'Gold', '#f5b301'], ['coral', 'Coral', '#ff6b6b'], ['magenta', 'Magenta', '#e64980'], ['violet', 'Violet', '#8b5cf6']];
  prefs.querySelector('.looks').innerHTML = LOOKS.map(function (l) {
    return '<button type="button" role="radio" data-v="' + l[0] + '" aria-label="' + l[1] + ' theme"><span class="lk-sw" style="background:' + l[2] + '">' +
      l[3].map(function (c, i) { return '<i style="left:' + (8 + i * 10) + 'px;background:' + c + '"></i>'; }).join('') + '</span><span class="lk-n">' + l[1] + '</span></button>';
  }).join('');
  prefs.querySelector('.swatches').innerHTML = ACCENTS.map(function (a) {
    return '<button type="button" role="radio" data-v="' + a[0] + '" aria-label="' + a[1] + ' accent" title="' + a[1] + '" style="background:' + a[2] + '"></button>';
  }).join('');

  function systemDark() {
    var t = root.getAttribute('data-theme');
    return t ? t === 'dark' : !(g.matchMedia && matchMedia('(prefers-color-scheme: light)').matches);
  }
  function apply() {
    var look = P.look || 'auto';
    root.setAttribute('data-look', look === 'auto' ? (systemDark() ? 'observatory' : 'light') : look);
    root.setAttribute('data-accent', P.accent || 'auto');
    root.setAttribute('data-size', P.size || 'm');
    root.setAttribute('data-motion', P.motion || 'full');
    var cur = { look: look, accent: P.accent || 'auto', size: P.size || 'm', motion: P.motion || 'full' };
    prefs.querySelectorAll('[data-pref]').forEach(function (grp) {
      var k = grp.getAttribute('data-pref');
      grp.querySelectorAll('[data-v]').forEach(function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-v') === cur[k])); });
    });
    var meta = doc.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim() || '#0b1020');
  }
  function changed() { apply(); listeners.forEach(function (fn) { fn(P); }); }
  function open() {
    if (API.onOpen) API.onOpen();
    prefs.hidden = false; if (scrim) scrim.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    var c = prefs.querySelector('[aria-checked="true"]'); if (c) c.focus();
  }
  function close(refocus) {
    if (prefs.hidden) return;
    prefs.hidden = true; btn.setAttribute('aria-expanded', 'false');
    var sb = doc.getElementById('search');
    if (scrim && (!sb || sb.hidden)) scrim.hidden = true;
    if (refocus) btn.focus();
  }
  prefs.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-v]'), grp = b && b.closest('[data-pref]'); if (!grp) return;
    P[grp.getAttribute('data-pref')] = b.getAttribute('data-v');
    try { localStorage.setItem('tl-prefs', JSON.stringify(P)); } catch (e) {}
    changed();
  });
  /* arrow keys move within each radio group */
  prefs.addEventListener('keydown', function (ev) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(ev.key) < 0) return;
    var grp = ev.target.closest('[data-pref]'); if (!grp) return;
    var bs = Array.prototype.slice.call(grp.querySelectorAll('[data-v]')), i = bs.indexOf(ev.target);
    if (i < 0) return;
    var d = ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' ? -1 : 1, nb = bs[(i + d + bs.length) % bs.length];
    nb.focus(); nb.click(); ev.preventDefault();
  });
  btn.addEventListener('click', function () { if (prefs.hidden) open(); else close(); });
  if (scrim) scrim.addEventListener('click', function () { close(); });
  doc.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && !prefs.hidden) { close(true); ev.stopImmediatePropagation(); }
  });
  try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', function () { if (!P.look || P.look === 'auto') changed(); }); } catch (e) {}
  new MutationObserver(function () { if (!P.look || P.look === 'auto') changed(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  apply();
})(window);
