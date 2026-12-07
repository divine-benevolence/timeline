/* tl-ui.js — the app: state, tabs, context controls, view switching, drawer, tooltip,
   search, appearance preferences and hash routing. Views live in tl-views.js. */
(function (g) {
  'use strict';
  var C = g.TLC, V = g.TLV, TL = g.TL, doc = document, root = doc.documentElement, body = doc.body;
  var $ = function (id) { return doc.getElementById(id); };
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function load(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }

  /* ---------------- data ---------------- */
  var App = g.TLApp = {};
  App.by = C.index(TL.events);
  App.events = TL.events.slice().sort(function (a, b) { return a.yr - b.yr || b.w - a.w; });
  App.dims = TL.dims; App.dimById = {};
  TL.dims.forEach(function (d) { App.dimById[d.id] = d; });
  App.eras = TL.eras; App.now = TL.now; App.threads = TL.threads; App.powers = TL.powers; App.levels = TL.levels;
  var laneName = {};
  TL.dims.forEach(function (d) { d.lanes.forEach(function (l) { laneName[d.id + ':' + l[0]] = l[1]; }); });
  App.laneName = function (e) { return laneName[e.dim + ':' + e.lane] || ''; };
  App.eraOf = function (yr) { for (var i = App.eras.length - 1; i >= 0; i--) if (yr >= App.eras[i].a) return App.eras[i].name; return App.eras[0].name; };
  var LINKS = App.events.reduce(function (n, e) { return n + e.from.length; }, 0);

  /* Short label for a mark: the part before a dash or bracket, cut at a word near 30 characters. */
  var shortCache = {};
  App.short = function (t) {
    if (shortCache[t]) return shortCache[t];
    var s = t.split(/ — | \(|: /)[0];
    if (s.length > 32) { s = s.slice(0, 31); s = s.slice(0, Math.max(18, s.lastIndexOf(' '))).replace(/[\s,;:’'“”-]+$/, '') + '…'; }
    return (shortCache[t] = s);
  };

  /* ---------------- state ---------------- */
  var A0 = 1758, B0 = TL.now + 0.07;
  var saved = load('tl-state') || {};
  var S = App.S = {
    tab: 'all', lastTab: 'all',
    view: ['loom', 'spiral', 'story', 'chron'].indexOf(saved.view) >= 0 ? saved.view : 'loom',
    scale: saved.scale === 'linear' ? 'linear' : 'accel',
    threads: saved.threads !== false,
    landmarks: saved.landmarks === undefined ? innerWidth <= 680 : !!saved.landmarks,
    newest: !!saved.newest,
    sel: null, open: false,
    story: { src: saved.storySrc && saved.storySrc.indexOf('lin:') ? saved.storySrc : 'thr:swarms', i: 0, lineage: null, playing: false },
    vp: { lo: -0.012, hi: 1.012 }
  };
  App.saveState = function () {
    store('tl-state', { view: S.view, scale: S.scale, threads: S.threads, landmarks: S.landmarks, newest: S.newest, storySrc: S.story.src });
  };
  App.inTab = function (e) {
    if (S.landmarks && e.w < 2) return false;
    return S.tab === 'all' || S.tab === 'powers' || e.dim === S.tab;
  };

  /* ---------------- scale & viewport (u-space of the current scale) ---------------- */
  var scales = {};
  App.scale = function () { return scales[S.scale] || (scales[S.scale] = C.makeScale(S.scale, A0, B0, TL.now)); };
  App.vp = function () { return S.vp; };
  App.setVp = function (lo, hi) {
    var span = clamp(hi - lo, 0.004, 1.06), mid = (lo + hi) / 2;
    lo = mid - span / 2; hi = mid + span / 2;
    if (lo < -0.04) { hi += -0.04 - lo; lo = -0.04; }
    if (hi > 1.04) { lo -= hi - 1.04; hi = 1.04; }
    S.vp = { lo: lo, hi: hi };
    if (views.loom && cur() === 'loom') views.loom.schedule();
  };
  App.fitVp = function () { App.setVp(-0.012, 1.012); };
  /* Fit the viewport to a set of events (years), with a little air on both sides. */
  App.fitTo = function (ids) {
    var sc = App.scale(), us = ids.map(function (id) { return sc.u(App.by[id].yr); });
    if (!us.length) return;
    var lo = Math.min.apply(null, us), hi = Math.max.apply(null, us), pad = Math.max(0.025, (hi - lo) * 0.06);
    App.setVp(lo - pad, Math.max(hi + pad, lo + 0.06));
  };

  /* ---------------- colour & glyphs ---------------- */
  var colors = {};
  function readColors() {
    var cs = getComputedStyle(root);
    App.dims.forEach(function (d) { colors[d.id] = cs.getPropertyValue('--c-' + d.id).trim() || '#888'; });
  }
  App.color = function (dim) { return colors[dim] || '#888'; };
  App.glyph = function (dim, size, glyph) {
    var r = 6, gl = glyph || (App.dimById[dim] || {}).glyph;
    return '<svg class="g" width="' + size + '" height="' + size + '" viewBox="-9 -9 18 18" aria-hidden="true"><path d="' + V.glyphPath(gl, r) + '" style="fill:var(--c-' + dim + ')"/></svg>';
  };

  /* ---------------- views ---------------- */
  var hosts = { loom: $('vLoom'), spiral: $('vSpiral'), story: $('vStory'), chron: $('vChron'), powers: $('vPowers') };
  var views = App.views = {}, dirty = {};
  function cur() { return S.tab === 'powers' ? 'powers' : S.view; }
  App.cur = cur;
  function showView() {
    var v = cur();
    Object.keys(hosts).forEach(function (k) {
      var on = k === v;
      hosts[k].hidden = !on;
      if (views[k]) views[k].show(on);
    });
    if (!views[v]) { views[v] = V[v](App, hosts[v]); dirty[v] = true; }
    if (dirty[v]) { dirty[v] = false; views[v].build(); }
    else { views[v].highlight(); views[v].schedule(); }
    doc.querySelectorAll('#views [data-v]').forEach(function (b) { b.setAttribute('aria-checked', String(S.tab !== 'powers' && b.getAttribute('data-v') === S.view)); });
    body.setAttribute('data-view', v);
  }
  function refresh() { Object.keys(views).forEach(function (k) { dirty[k] = true; }); showView(); }
  App.refresh = refresh;
  App.setView = function (v) {
    if (S.tab === 'powers') S.tab = S.lastTab || 'all';
    S.view = v; App.saveState();
    markTabs(); buildCtx(); refresh(); updateHash();
  };

  /* Re-measure the visible view when its box changes (window resize, drawer docking). */
  var rl = 0;
  var ro = new ResizeObserver(function () {
    if (rl) return;
    rl = requestAnimationFrame(function () {
      rl = 0;
      var v = cur();
      Object.keys(views).forEach(function (k) { if (k !== v && (k === 'loom' || k === 'spiral')) dirty[k] = true; });
      if (!views[v]) return;
      if (v === 'loom') views.loom.build(); else views[v].schedule();
    });
  });
  Object.keys(hosts).forEach(function (k) { ro.observe(hosts[k]); });
  /* The docked drawer starts where the stage starts, below the bar, tabs and context strip. */
  function stageTop() { root.style.setProperty('--stage-top', Math.round($('main').getBoundingClientRect().top) + 'px'); }
  new ResizeObserver(stageTop).observe($('ctx'));
  g.addEventListener('resize', stageTop);

  /* ---------------- tabs ---------------- */
  var TABS = [
    { id: 'all', label: 'All threads', s: 'All' },
    { id: 'models', label: 'Models', s: 'Models' },
    { id: 'agents', label: 'Agents & swarms', s: 'Agents' },
    { id: 'powers', label: 'Superpowers', s: 'Powers' },
    { id: 'llm', label: 'LLMs', s: 'LLMs' },
    { id: 'vision', label: 'Vision & CNNs', s: 'Vision' },
    { id: 'rl', label: 'Reinforcement', s: 'RL' },
    { id: 'ml', label: 'Machine learning', s: 'ML' },
    { id: 'science', label: 'Science & cyber', s: 'Science' },
    { id: 'compute', label: 'Compute', s: 'Compute' },
    { id: 'politics', label: 'Politics', s: 'Politics' }
  ];
  var tabsEl = $('tabs');
  function tabIcon(t) {
    if (t.id === 'all') return '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M1 4h14M1 8h14M1 12h14" stroke="currentColor" stroke-width="1.2" opacity=".4"/><path d="M2 12C6 12 5 4 9 4s4 4 6 4" fill="none" style="stroke:var(--acc)" stroke-width="1.8" stroke-linecap="round"/></svg>';
    if (t.id === 'powers') return '<svg width="16" height="16" viewBox="-8 -8 16 16" aria-hidden="true"><path d="' + V.glyphPath('star', 5.6) + '" style="fill:var(--acc)"/></svg>';
    return App.glyph(t.id, 15);
  }
  function buildTabs() {
    tabsEl.innerHTML = TABS.map(function (t) {
      var n = t.id === 'all' ? App.events.length : t.id === 'powers' ? App.powers.length : App.events.filter(function (e) { return e.dim === t.id; }).length;
      var full = t.id === 'all' ? 'All threads' : t.id === 'powers' ? 'Superpowers' : App.dimById[t.id].name;
      var tc = t.id === 'all' || t.id === 'powers' ? 'var(--acc)' : 'var(--c-' + t.id + ')';
      return '<button class="tab" role="tab" id="tab-' + t.id + '" data-tab="' + t.id + '" aria-controls="main" title="' + C.esc(full) + '" style="--tc:' + tc + '">' + tabIcon(t) +
        '<span class="tl-l">' + C.esc(t.label) + '</span><span class="tl-s">' + C.esc(t.s) + '</span><span class="n">' + n + '</span></button>';
    }).join('');
    markTabs();
  }
  function markTabs() {
    tabsEl.querySelectorAll('.tab').forEach(function (b) {
      var on = b.getAttribute('data-tab') === S.tab;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      if (on && b.scrollIntoView) {
        var r = b.getBoundingClientRect(), pr = tabsEl.getBoundingClientRect();
        if (r.left < pr.left || r.right > pr.right) tabsEl.scrollLeft += (r.left + r.width / 2) - (pr.left + pr.width / 2);
      }
    });
  }
  App.setTab = function (id, quiet) {
    if (!TABS.some(function (t) { return t.id === id; })) return;
    if (id !== 'powers') S.lastTab = id;
    S.tab = id;
    fitTab();
    markTabs(); buildCtx();
    if (!quiet) { refresh(); updateHash(); }
  };
  /* Each tab opens on its own stretch of history: a dimension from its first moment to now. */
  function fitTab() {
    var sc = App.scale();
    if (S.tab === 'all' || S.tab === 'powers') { S.vp = innerWidth <= 680 ? { lo: sc.u(1990), hi: 1.012 } : { lo: -0.012, hi: 1.012 }; return; }
    var us = App.events.filter(function (e) { return e.dim === S.tab; }).map(function (e) { return sc.u(e.yr); });
    var lo = Math.min.apply(null, us);
    S.vp = { lo: lo - (1.012 - lo) * 0.045, hi: 1.012 };
  }
  tabsEl.addEventListener('click', function (ev) { var b = ev.target.closest('.tab'); if (b) App.setTab(b.getAttribute('data-tab')); });
  tabsEl.addEventListener('keydown', function (ev) {
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight' && ev.key !== 'Home' && ev.key !== 'End') return;
    var i = TABS.findIndex(function (t) { return t.id === S.tab; });
    i = ev.key === 'Home' ? 0 : ev.key === 'End' ? TABS.length - 1 : (i + (ev.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length;
    App.setTab(TABS[i].id); $('tab-' + TABS[i].id).focus(); ev.preventDefault();
  });

  /* ---------------- context strip ---------------- */
  var ctl = $('ctl');
  function seg(name, label, opts, val) {
    return '<div class="seg" role="group" aria-label="' + label + '" data-ctl="' + name + '">' + opts.map(function (o) {
      return '<button type="button" data-v="' + o[0] + '" aria-pressed="' + (o[0] === val) + '"' + (o[2] ? ' title="' + C.esc(o[2]) + '"' : '') + '>' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  function chip(name, label, on, title) {
    return '<button type="button" class="chip" data-ctl="' + name + '" aria-pressed="' + on + '" title="' + C.esc(title) + '"><span class="sw"></span>' + label + '</button>';
  }
  function buildCtx() {
    var v = cur(), t = S.tab, d = App.dimById[t];
    var title = t === 'all' ? 'All threads' : t === 'powers' ? 'Superpowers' : d.name;
    var blurb = t === 'all' ? App.dims.length + ' dimensions of AI history woven on one loom: ' + App.events.length + ' moments joined by ' + LINKS + ' lineage threads. Pick any moment to see what it was built on and what it led to.'
      : t === 'powers' ? App.powers.length + ' abilities, each tracked from absent to frontier: the moments that unlocked them, and where each one stands in ' + TL.edition + '.'
      : d.blurb;
    $('ctxTitle').textContent = title;
    $('ctxBlurb').textContent = blurb;
    var scaleSeg = seg('scale', 'Time scale', [['accel', 'Accelerated', 'Recent years get more room, as history speeds up'], ['linear', 'Linear', 'Every year gets the same width']], S.scale);
    var lm = chip('landmarks', 'Landmarks only', S.landmarks, 'Show only the moments that changed the field');
    var h = '';
    if (v === 'loom') h = scaleSeg + chip('threads', 'Threads', S.threads, 'Draw the lineage threads between moments') + lm;
    else if (v === 'spiral') h = scaleSeg + lm;
    else if (v === 'chron') h = seg('order', 'Order', [['old', 'Oldest first'], ['new', 'Newest first']], S.newest ? 'new' : 'old') + lm;
    else if (v === 'powers') h = scaleSeg;
    ctl.innerHTML = h;
  }
  ctl.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    var box = b.closest('[data-ctl]'), name = box && box.getAttribute('data-ctl');
    if (name === 'scale') {
      var nv = b.getAttribute('data-v'); if (nv === S.scale) return;
      var old = App.scale(), y0 = old.y(S.vp.lo), y1 = old.y(S.vp.hi);
      S.scale = nv;
      var sc = App.scale();
      S.vp = { lo: sc.u(clamp(y0, A0 - 20, B0)), hi: sc.u(clamp(y1, A0, B0 + 5)) };
      if (!(S.vp.hi - S.vp.lo > 0.004)) S.vp = { lo: -0.012, hi: 1.012 };
    } else if (name === 'order') S.newest = b.getAttribute('data-v') === 'new';
    else if (name === 'threads') S.threads = !S.threads;
    else if (name === 'landmarks') S.landmarks = !S.landmarks;
    else return;
    App.saveState(); buildCtx(); refresh();
  });

  /* ---------------- tooltip ---------------- */
  var tip = $('tip');
  App.tip = function (e, x, y, note) {
    if (!e) return App.tipHide();
    var d = App.dimById[e.dim];
    tip.innerHTML = '<div class="td">' + App.glyph(e.dim, 10) + C.esc(C.fmtDate(e.d)) + ' · ' + C.esc(d.short) + '</div><b>' + C.esc(e.t) + '</b><div class="tn">' + C.esc(e.who) + '</div>' + (note ? '<div class="tn">' + C.esc(note) + '</div>' : '');
    tip.hidden = false;
    var w = tip.offsetWidth, h = tip.offsetHeight, vw = innerWidth, vh = innerHeight;
    var tx = x + 16 + w > vw - 8 ? x - w - 14 : x + 16, ty = y + 16 + h > vh - 8 ? y - h - 12 : y + 16;
    tip.style.left = Math.max(8, tx) + 'px'; tip.style.top = Math.max(8, ty) + 'px';
  };
  App.tipHide = function () { tip.hidden = true; };

  /* ---------------- live region for keyboard travel ---------------- */
  var live = doc.createElement('div'); live.className = 'sr'; live.setAttribute('aria-live', 'polite'); body.appendChild(live);
  App.announce = function (e) { live.textContent = C.fmtDate(e.d) + ': ' + e.t + '. ' + e.who + '.'; };

  /* ---------------- selection & drawer ---------------- */
  var drawer = $('drawer');
  App.select = function (id) {
    S.sel = id && App.by[id] ? id : null;
    var v = views[cur()];
    if (v) { v.highlight(); v.schedule(); }
    if (!S.sel && S.open) closeDrawer();
    updateHash();
  };
  function ensureVisible(e) {
    var v = cur();
    if (v !== 'loom' && v !== 'spiral' && v !== 'chron') return;
    var changed = false;
    if (S.tab !== 'all' && S.tab !== e.dim) { App.setTab('all', true); changed = true; }
    if (S.landmarks && e.w < 2) { S.landmarks = false; buildCtx(); changed = true; }
    if (changed) refresh();
  }
  App.open = function (id, opts) {
    opts = opts || {};
    var e = App.by[id]; if (!e) return;
    App.tipHide();
    if (opts.reveal) ensureVisible(e);
    S.open = true;
    App.select(id);
    renderDrawer(e);
    drawer.hidden = false;
    drawer.scrollTop = 0;
    body.classList.add('has-drawer');
    if (cur() === 'loom' && views.loom) views.loom.reveal(id);
    if (opts.focus) { var c = drawer.querySelector('[data-close]'); if (c) c.focus(); }
    updateHash();
  };
  function closeDrawer() {
    drawer.hidden = true; S.open = false; body.classList.remove('has-drawer'); updateHash();
  }
  App.closeDrawer = closeDrawer;
  function linkRow(id, rel) {
    var f = App.by[id];
    return '<button type="button" class="dr-link" data-go="' + id + '">' + App.glyph(f.dim, 14) + '<span>' + C.esc(f.t) + '</span><span>' + C.esc(C.fmtDate(f.d).replace(/^\d+ /, '')) + '</span></button>';
  }
  function renderDrawer(e) {
    var d = App.dimById[e.dim], L = C.lineage(App.by, e.id), nUp = Object.keys(L.up).length, nDown = Object.keys(L.down).length;
    var dimsUp = {}; Object.keys(L.up).forEach(function (k) { dimsUp[App.by[k].dim] = 1; });
    var pw = [];
    App.powers.forEach(function (p) { p.steps.forEach(function (s) { if (s[0] === e.id) pw.push({ p: p, lvl: s[1], note: s[2] }); }); });
    var th = App.threads.filter(function (t) { return t.ids.indexOf(e.id) >= 0; });
    var from = e.from.filter(function (f) { return App.by[f]; }), to = (e.to || []).slice().sort(function (a, b) { return App.by[a].yr - App.by[b].yr; });
    var h = '<div class="dr-h"><span class="dimc">' + App.glyph(e.dim, 14) + C.esc(d.name) + ' · ' + C.esc(App.laneName(e)) + '</span>' +
      '<button type="button" class="ibtn" data-close aria-label="Close details"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button></div>' +
      '<div class="dr-b"><div class="dr-date">' + C.esc(C.fmtDate(e.d)) + ' · ' + C.esc(App.eraOf(e.yr)) + ' · ' + C.esc(TL.kinds[e.k] || e.k) + '</div>' +
      '<h2>' + C.esc(e.t) + '</h2><div class="dr-who">' + C.esc(e.who) + '</div>' +
      '<p>' + C.esc(e.s) + '</p><p class="dr-why" style="--dc:var(--c-' + e.dim + ')"><b>Why it mattered.</b> ' + C.esc(e.y) + '</p>' +
      '<div class="dr-stat">' + (nUp ? 'Stands on <b>' + nUp + '</b> earlier moment' + (nUp === 1 ? '' : 's') + ' from <b>' + Object.keys(dimsUp).length + '</b> dimension' + (Object.keys(dimsUp).length === 1 ? '' : 's') : 'A root of the loom: nothing earlier here leads into it') +
      (nDown ? ' · <b>' + nDown + '</b> later moment' + (nDown === 1 ? '' : 's') + ' build on it' : '') + '.</div>' +
      '<div class="dr-acts"><button type="button" class="btn pri" data-act="trace">Trace on the loom</button>' +
      (nUp ? '<button type="button" class="btn" data-act="story"><svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2.5 1.5v9l8-4.5z" fill="currentColor"/></svg>How we got here</button>' : '') + '</div>';
    if (from.length) h += '<div class="dr-k">Built on</div><div class="dr-list">' + from.map(linkRow).join('') + '</div>';
    if (to.length) h += '<div class="dr-k">Led to</div><div class="dr-list">' + to.map(linkRow).join('') + '</div>';
    if (pw.length) h += '<div class="dr-k">Superpowers it moved</div>' + pw.map(function (x) {
      return '<button type="button" class="dr-pw" data-power="' + x.p.id + '"><span class="pw-s" aria-hidden="true">' + C.esc(x.p.sym) + '</span><span><b>' + C.esc(x.p.name) + '</b> → ' + C.esc(App.levels[x.lvl]) + '<br>' + C.esc(x.note) + '</span></button>';
    }).join('');
    if (th.length) h += '<div class="dr-k">Part of the stories</div><div class="dr-tags">' + th.map(function (t) { return '<button type="button" class="tag" data-thread="' + t.id + '">▶ ' + C.esc(t.name) + '</button>'; }).join('') + '</div>';
    h += '<a class="src" href="' + C.esc(e.src) + '" target="_blank" rel="noopener">Source: ' + C.esc(e.src.replace(/^https?:\/\/(www\.)?/, '').slice(0, 70)) + ' ↗</a></div>';
    drawer.innerHTML = h;
    drawer.style.setProperty('--dc', 'var(--c-' + e.dim + ')');
  }
  drawer.addEventListener('click', function (ev) {
    var t = ev.target.closest('button, a'); if (!t) return;
    var e = App.by[S.sel];
    if (t.hasAttribute('data-close')) { closeDrawer(); return; }
    if (t.hasAttribute('data-go')) { App.open(t.getAttribute('data-go'), { reveal: true }); return; }
    if (t.hasAttribute('data-thread')) { playStory('thr:' + t.getAttribute('data-thread'), S.sel); return; }
    if (t.hasAttribute('data-power')) {
      var pid = t.getAttribute('data-power'); closeDrawer(); App.setTab('powers');
      var sec = $('pw-' + pid); if (sec) { sec.scrollIntoView({ block: 'start' }); sec.classList.add('flash'); setTimeout(function () { sec.classList.remove('flash'); }, 1600); }
      return;
    }
    var act = t.getAttribute('data-act');
    if (act === 'trace' && e) trace(e);
    else if (act === 'story' && e) { S.story.lineage = e.id; playStory('lin:' + e.id); }
  });
  /* Show the event's whole lineage on the loom, fitted to the screen. */
  function trace(e) {
    if (S.tab === 'powers') S.tab = S.lastTab || 'all';
    if (S.tab !== 'all' && S.tab !== e.dim) S.tab = 'all';
    if (S.landmarks && e.w < 2) S.landmarks = false;
    S.view = 'loom'; App.saveState();
    markTabs(); buildCtx(); refresh();
    var L = C.lineage(App.by, e.id), ids = [e.id].concat(Object.keys(L.up), Object.keys(L.down)).filter(function (id) { return App.inTab(App.by[id]); });
    App.select(e.id);
    App.fitTo(ids);
    if (innerWidth <= 680) closeDrawer();
    hosts.loom.focus({ preventScroll: true });
  }
  function playStory(src, atId) {
    if (S.tab === 'powers') S.tab = S.lastTab || 'all';
    S.story.src = src; S.story.i = 0;
    S.view = 'story';
    markTabs(); buildCtx(); closeDrawer(); refresh();
    var st = views.story;
    if (atId) { st.goTo(atId); } else st.play(true);
    App.saveState(); updateHash();
  }
  App.playStory = playStory;

  /* ---------------- search ---------------- */
  var sBox = $('search'), sIn = $('searchIn'), sOut = $('searchRes'), scrim = $('scrim'), sRes = [], sIdx = 0;
  function openSearch() { closePrefs(); sBox.hidden = false; scrim.hidden = false; sIn.value = ''; renderSearch(); sIn.focus(); }
  function closeSearch() { sBox.hidden = true; if (!g.TLPrefs.isOpen()) scrim.hidden = true; }
  function searchExtra(e) { var d = App.dimById[e.dim]; return d.name + ' ' + d.short + ' ' + App.laneName(e) + ' ' + (TL.kinds[e.k] || ''); }
  function renderSearch() {
    var q = sIn.value.trim();
    sRes = q ? C.search(App.events, q, 40, searchExtra) : App.events.filter(function (e) { return e.w === 3; }).slice(-14).reverse();
    sIdx = 0;
    sOut.innerHTML = (q ? (sRes.partial ? '<div class="sp-hint">Nothing matches every word. Closest matches:</div>' : '') : '<div class="sp-hint">Recent landmarks — or type to search titles, people, labs and ideas.</div>') +
      (sRes.length ? sRes.map(function (e, i) {
        return '<button type="button" class="sp-r" role="option" id="sr-' + i + '" data-i="' + i + '" aria-selected="' + (i === 0) + '">' + App.glyph(e.dim, 14) +
          '<span>' + C.esc(e.t) + '<small>' + C.esc(e.who) + ' · ' + C.esc(App.dimById[e.dim].short) + '</small></span><time>' + C.esc(C.fmtDate(e.d)) + '</time></button>';
      }).join('') : '<div class="sp-hint">No moments match “' + C.esc(q) + '”.</div>');
    if (sRes.length) sIn.setAttribute('aria-activedescendant', 'sr-0'); else sIn.removeAttribute('aria-activedescendant');
  }
  function moveSearch(d) {
    if (!sRes.length) return;
    sIdx = (sIdx + d + sRes.length) % sRes.length;
    sOut.querySelectorAll('.sp-r').forEach(function (b, i) { b.setAttribute('aria-selected', String(i === sIdx)); if (i === sIdx) b.scrollIntoView({ block: 'nearest' }); });
    sIn.setAttribute('aria-activedescendant', 'sr-' + sIdx);
  }
  function pickSearch(i) { var e = sRes[i]; if (!e) return; closeSearch(); App.open(e.id, { reveal: true, focus: true }); }
  sIn.addEventListener('input', renderSearch);
  sIn.addEventListener('keydown', function (ev) {
    if (ev.key === 'ArrowDown') { moveSearch(1); ev.preventDefault(); }
    else if (ev.key === 'ArrowUp') { moveSearch(-1); ev.preventDefault(); }
    else if (ev.key === 'Enter') { pickSearch(sIdx); ev.preventDefault(); }
  });
  sOut.addEventListener('click', function (ev) { var b = ev.target.closest('.sp-r'); if (b) pickSearch(+b.getAttribute('data-i')); });
  $('searchOpen').addEventListener('click', openSearch);
  scrim.addEventListener('click', function () { closeSearch(); closePrefs(); });

  /* ---------------- appearance (tl-prefs.js owns the popover) ---------------- */
  var Prefs = g.TLPrefs;
  Prefs.onOpen = closeSearch;
  Prefs.onChange(function () { readColors(); refresh(); });
  function closePrefs() { Prefs.close(); }

  /* ---------------- views switcher & keyboard ---------------- */
  $('views').addEventListener('click', function (ev) { var b = ev.target.closest('[data-v]'); if (b) App.setView(b.getAttribute('data-v')); });
  doc.addEventListener('keydown', function (ev) {
    var tag = (ev.target.tagName || '').toLowerCase(), typing = tag === 'input' || tag === 'select' || tag === 'textarea';
    if ((ev.key === 'k' || ev.key === 'K') && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); openSearch(); return; }
    if (ev.key === '/' && !typing) { ev.preventDefault(); openSearch(); return; }
    if (ev.key === 'Escape') {
      if (!sBox.hidden) { closeSearch(); $('searchOpen').focus(); }
      else if (S.open) closeDrawer(); else if (S.sel) App.select(null);
      return;
    }
    if (typing || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    if (cur() === 'story' && views.story && views.story.key(ev)) ev.preventDefault();
  });

  /* ---------------- hash routing: #<tab>, #<view>, #e-<event id> ---------------- */
  function updateHash() {
    var h = S.open && S.sel ? 'e-' + S.sel : S.tab !== 'all' ? S.tab : '';
    try { if (location.hash.slice(1) !== h) history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch (e) {}
  }
  function readHash() {
    var h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
    if (!h) return null;
    if (h.indexOf('e-') === 0 && App.by[h.slice(2)]) return { open: h.slice(2) };
    if (TABS.some(function (t) { return t.id === h; })) return { tab: h };
    if (['loom', 'spiral', 'story', 'chron'].indexOf(h) >= 0) return { view: h };
    return null;
  }
  function applyHash(r) {
    if (!r) return;
    if (r.tab) App.setTab(r.tab);
    else if (r.view) App.setView(r.view);
    else if (r.open) App.open(r.open, { reveal: true });
  }
  g.addEventListener('hashchange', function () { applyHash(readHash()); });

  /* ---------------- start ---------------- */
  readColors();
  buildTabs();
  var first = readHash();
  if (first && first.tab) { S.tab = first.tab; if (first.tab !== 'powers') S.lastTab = first.tab; }
  if (first && first.view) S.view = first.view;
  /* On a phone the whole of history is too dense to read at once: All threads starts in 1990. */
  fitTab();
  markTabs(); buildCtx(); showView();
  if (first && first.open) App.open(first.open, { reveal: true });
  body.classList.add('ready');
})(window);
