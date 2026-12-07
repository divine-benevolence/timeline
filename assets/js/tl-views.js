/* tl-views.js — the five looms: Loom (lanes), Spiral, Story, Chronicle and Superpowers.
   Each factory receives the App (state + helpers from tl-ui.js) and its container element. */
(function (g) {
  'use strict';
  var C = g.TLC, NS = 'http://www.w3.org/2000/svg';
  var V = g.TLV = {};

  function svgEl(tag, attrs, parent) {
    var el = document.createElementNS(NS, tag);
    for (var k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* Mark shapes, one per dimension: the colour-independent channel. */
  V.glyphPath = function (glyph, r) {
    var f = function (n) { return Math.round(n * 100) / 100; }, i, pts = [];
    switch (glyph) {
      case 'square': return 'M' + f(-r * .85) + ' ' + f(-r * .85) + 'h' + f(r * 1.7) + 'v' + f(r * 1.7) + 'h' + f(-r * 1.7) + 'z';
      case 'triangle': return 'M0 ' + f(-r * 1.15) + 'L' + f(r * 1.05) + ' ' + f(r * .8) + 'L' + f(-r * 1.05) + ' ' + f(r * .8) + 'Z';
      case 'diamond': return 'M0 ' + f(-r * 1.2) + 'L' + f(r * 1.2) + ' 0L0 ' + f(r * 1.2) + 'L' + f(-r * 1.2) + ' 0Z';
      case 'hex': for (i = 0; i < 6; i++) pts.push(f(Math.cos(Math.PI / 3 * i) * r * 1.08) + ' ' + f(Math.sin(Math.PI / 3 * i) * r * 1.08)); return 'M' + pts.join('L') + 'Z';
      case 'pill': return 'M' + f(-r * .6) + ' ' + f(-r * .78) + 'h' + f(r * 1.2) + 'a' + f(r * .78) + ' ' + f(r * .78) + ' 0 0 1 0 ' + f(r * 1.56) + 'h' + f(-r * 1.2) + 'a' + f(r * .78) + ' ' + f(r * .78) + ' 0 0 1 0 ' + f(-r * 1.56) + 'z';
      case 'star': for (i = 0; i < 10; i++) { var rr = i % 2 ? r * .55 : r * 1.3, a = Math.PI / 5 * i - Math.PI / 2; pts.push(f(Math.cos(a) * rr) + ' ' + f(Math.sin(a) * rr)); } return 'M' + pts.join('L') + 'Z';
      case 'chip': for (i = 0; i < 8; i++) { var b = Math.PI / 4 * i + Math.PI / 8; pts.push(f(Math.cos(b) * r * 1.08) + ' ' + f(Math.sin(b) * r * 1.08)); } return 'M' + pts.join('L') + 'Z';
      case 'cross': var t = r * .42, L = r * 1.1; return 'M' + f(-t) + ' ' + f(-L) + 'h' + f(2 * t) + 'v' + f(L - t) + 'h' + f(L - t) + 'v' + f(2 * t) + 'h' + f(t - L) + 'v' + f(L - t) + 'h' + f(-2 * t) + 'v' + f(t - L) + 'h' + f(t - L) + 'v' + f(-2 * t) + 'h' + f(L - t) + 'z';
      default: return 'M' + f(-r) + ' 0a' + f(r) + ' ' + f(r) + ' 0 1 0 ' + f(2 * r) + ' 0a' + f(r) + ' ' + f(r) + ' 0 1 0 ' + f(-2 * r) + ' 0';
    }
  };
  V.rOf = function (w, k) { return (w === 3 ? 7 : w === 2 ? 5.2 : 3.9) * (k || 1); };

  /* =====================================================================
     LOOM — every lane across time, with lineage threads woven between them
     ===================================================================== */
  V.loom = function (App, host) {
    var S = App.S, M = {}, items = [], edges = [], lanes = [], byId = {}, W = 0, H = 0, LH = 56, TOP = 46, BOT = 40;
    var svg, gEra, gAxis, gEdge, gMark, gLbl, gNow, laneBox, mini, miniWin, raf = 0, hintEl, hinted = false;

    host.innerHTML = '';
    laneBox = document.createElement('div'); laneBox.className = 'lanelabels'; host.appendChild(laneBox);
    svg = svgEl('svg', { role: 'img', 'aria-label': 'Timeline loom' }, host);
    gEra = svgEl('g', {}, svg); gAxis = svgEl('g', { 'class': 'axis' }, svg); gEdge = svgEl('g', {}, svg);
    gMark = svgEl('g', {}, svg); gLbl = svgEl('g', {}, svg); gNow = svgEl('g', {}, svg);
    var miniHost = document.createElement('div'); miniHost.className = 'mini'; host.parentNode.appendChild(miniHost);
    mini = svgEl('svg', { 'aria-hidden': 'true', preserveAspectRatio: 'none' }, miniHost);
    var zc = document.createElement('div'); zc.className = 'zoomctl';
    zc.innerHTML = '<button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">−</button><button type="button" data-z="fit" aria-label="Show everything" title="Show everything">⤢</button>';
    host.parentNode.appendChild(zc);
    hintEl = document.createElement('div'); hintEl.className = 'hint'; hintEl.textContent = 'Drag to travel in time · scroll or pinch to zoom · click a moment to trace its lineage';
    host.parentNode.appendChild(hintEl);
    var extras = [miniHost, zc, hintEl];

    function vp() { return App.vp(); }
    function xOf(yr) { var v = vp(), sc = App.scale(); return (sc.u(yr) - v.lo) / (v.hi - v.lo) * W; }

    M.build = function () {
      W = host.clientWidth; H = host.clientHeight;
      var tab = S.tab, dimsShown;
      items = []; edges = []; byId = {}; lanes = [];
      if (tab === 'all') {
        dimsShown = App.dims;
        lanes = dimsShown.map(function (d) { return { key: d.id, name: d.name, short: d.short, dim: d.id, glyph: d.glyph }; });
      } else {
        var dd = App.dimById[tab];
        lanes = dd.lanes.map(function (l) { return { key: l[0], name: l[1], dim: dd.id, glyph: dd.glyph }; });
      }
      var avail = H - TOP - BOT;
      LH = Math.max(tab === 'all' ? 50 : 62, Math.floor(avail / lanes.length));
      var laneIdx = {};
      lanes.forEach(function (l, i) { l.top = TOP + i * LH; l.h = LH; laneIdx[l.key] = i; });
      var totalH = TOP + lanes.length * LH + BOT;
      svg.setAttribute('width', W); svg.setAttribute('height', totalH);
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + totalH);
      gMark.innerHTML = ''; gLbl.innerHTML = ''; gEdge.innerHTML = '';
      App.events.forEach(function (e) {
        if (!App.inTab(e)) return;
        var li = laneIdx[tab === 'all' ? e.dim : e.lane];
        if (li === undefined) return;
        var dim = App.dimById[e.dim], r = V.rOf(e.w);
        var gm = svgEl('g', { 'class': 'mark w' + e.w, 'data-id': e.id, role: 'button', 'aria-label': e.t + ', ' + C.fmtDate(e.d) }, gMark);
        svgEl('circle', { 'class': 'hit', r: Math.max(12, r + 6) }, gm);
        if (e.w === 3) svgEl('circle', { 'class': 'ring', r: r + 4, stroke: App.color(e.dim) }, gm);
        svgEl('path', { 'class': 'shape', d: V.glyphPath(dim.glyph, r), fill: App.color(e.dim) }, gm);
        var tx = svgEl('text', { 'class': 'lbl w' + e.w, 'data-id': e.id }, gLbl);
        tx.textContent = App.short(e.t);
        var it = { e: e, li: li, g: gm, lbl: tx, r: r, lw: App.short(e.t).length * (e.w === 3 ? 7.1 : 6.2) + 4 };
        items.push(it); byId[e.id] = it;
      });
      items.forEach(function (it) {
        it.e.from.forEach(function (f) {
          var a = byId[f]; if (!a) return;
          var p = svgEl('path', { 'class': 'edge', stroke: App.color(it.e.dim) }, gEdge);
          edges.push({ a: a, b: it, el: p });
        });
      });
      gEdge.style.display = S.threads ? '' : 'none';
      laneBox.innerHTML = lanes.map(function (l, i) {
        var n = items.filter(function (it) { return it.li === i; }).length;
        return '<button class="ll" type="button" data-lane="' + C.esc(l.key) + '" style="top:' + (l.top + 4) + 'px">' + App.glyph(l.dim, 11, l.glyph) +
          '<b class="ln">' + C.esc(l.name) + '</b><b class="ls">' + C.esc(l.short || l.name) + '</b><span class="lc">' + n + '</span></button>';
      }).join('');
      laneBox.querySelectorAll('.ll').forEach(function (b, i) { lanes[i].bw = b.offsetWidth; lanes[i].bh = b.offsetHeight; });
      M.highlight();
      M.update();
    };

    M.update = function () {
      raf = 0;
      if (!items.length && !lanes.length) return;
      var v = vp(), sc = App.scale();
      var totalH = TOP + lanes.length * LH;
      /* eras */
      var eh = '';
      App.eras.forEach(function (er, i) {
        var x0 = xOf(er.a), x1 = xOf(er.b);
        if (x1 < 0 || x0 > W) return;
        var fill = er.cold ? 'var(--winter)' : (i % 2 ? 'var(--era)' : 'transparent');
        eh += '<rect x="' + x0.toFixed(1) + '" y="0" width="' + Math.max(0, x1 - x0).toFixed(1) + '" height="' + totalH + '" style="fill:' + fill + '"/>';
        var vx0 = Math.max(x0, 0), vx1 = Math.min(x1, W), lw = er.name.length * 6.4 + 10;
        if (vx1 - vx0 > lw) eh += '<text class="era-l' + (er.cold ? ' cold' : '') + '" x="' + ((vx0 + vx1) / 2).toFixed(1) + '" y="14" text-anchor="middle">' + C.esc(er.name) + '</text>';
      });
      lanes.forEach(function (l, i) { eh += '<line x1="0" x2="' + W + '" y1="' + (l.top + l.h) + '" y2="' + (l.top + l.h) + '" style="stroke:var(--line)" stroke-width="' + (i === lanes.length - 1 ? 0 : 1) + '"/>'; });
      gEra.innerHTML = eh;
      /* axis */
      var ah = '', xNow = xOf(App.now);
      C.ticks(sc, v.lo, v.hi, W, W < 520 ? 58 : 70).forEach(function (t) {
        if (t.y > App.now || (t.x > xNow - 118 && t.x < xNow + 30)) return;
        ah += '<line x1="' + t.x.toFixed(1) + '" x2="' + t.x.toFixed(1) + '" y1="' + (TOP - 6) + '" y2="' + totalH + '"/><text x="' + t.x.toFixed(1) + '" y="' + (TOP - 12) + '" text-anchor="middle">' + t.label + '</text>';
      });
      gAxis.innerHTML = ah;
      /* now */
      var xn = xOf(App.now);
      gNow.innerHTML = (xn > 0 && xn < W + 40) ? '<line class="nowline" x1="' + xn + '" x2="' + xn + '" y1="' + (TOP - 4) + '" y2="' + totalH + '"/><text class="nowtxt" x="' + (xn - 6) + '" y="' + (TOP - 12) + '" text-anchor="end">Dec 2026 · now</text>' : '';
      /* marks: x, then rows inside each lane */
      items.forEach(function (it) { it.x = xOf(it.e.yr); });
      var perLane = lanes.map(function () { return []; });
      items.forEach(function (it) { perLane[it.li].push(it); });
      var rowGap = clamp(LH / 6.2, 7, 12);
      var wide = S.tab !== 'all';
      perLane.forEach(function (arr, li) {
        arr.sort(function (a, b) { return a.x - b.x; });
        arr.forEach(function (it) { it.span = (wide || it.e.w >= 2) ? it.r + 6 + it.lw : 0; });
        var rows = C.packRows(arr, 13, LH >= 60 ? 5 : 3);
        var mid = lanes[li].top + LH / 2 + 4;
        arr.forEach(function (it, k) { it.y = mid + rows[k] * rowGap; });
      });
      items.forEach(function (it) {
        var vis = it.x > -30 && it.x < W + 30;
        it.g.style.display = vis ? '' : 'none';
        if (vis) it.g.setAttribute('transform', 'translate(' + it.x.toFixed(1) + ',' + it.y.toFixed(1) + ')');
      });
      /* threads */
      if (S.threads || S.sel) edges.forEach(function (ed) {
        var a = ed.a, b = ed.b;
        if ((a.x < -40 && b.x < -40) || (a.x > W + 40 && b.x > W + 40)) { ed.el.setAttribute('d', ''); return; }
        var dx = Math.max(20, (b.x - a.x) * .5);
        ed.el.setAttribute('d', 'M' + a.x.toFixed(1) + ' ' + a.y.toFixed(1) + 'C' + (a.x + dx).toFixed(1) + ' ' + a.y.toFixed(1) + ' ' + (b.x - dx).toFixed(1) + ' ' + b.y.toFixed(1) + ' ' + b.x.toFixed(1) + ' ' + b.y.toFixed(1));
      });
      /* labels */
      var lit = M.lit || null;
      var cand = items.filter(function (it) { return it.x > -10 && it.x < W; }).map(function (it) {
        var pri = it.e.w * 10 + (it.e.yr - 1900) / 300 + (lit && lit[it.e.id] !== undefined ? 30 : 0) + (S.sel === it.e.id ? 100 : 0) + (M.hover === it.e.id ? 90 : 0);
        return { it: it, id: it.e.id, wt: (S.sel === it.e.id || M.hover === it.e.id) ? 9 : lit && lit[it.e.id] !== undefined ? it.e.w + 1 : it.e.w, x: it.x + it.r + 5, y: it.y, w: it.lw, h: 15, pri: pri, flip: it.r * 2 + 10 };
      });
      var obst = items.filter(function (it) { return it.x > -10 && it.x < W + 10; }).map(function (it) {
        var rr = it.r * .8; return { id: it.e.id, wt: it.e.w, x0: it.x - rr, x1: it.x + rr, y0: it.y - rr, y1: it.y + rr };
      });
      lanes.forEach(function (l) { obst.push({ id: '', wt: 99, x0: 0, x1: 12 + (l.bw || 120), y0: l.top + 2, y1: l.top + 8 + (l.bh || 22) }); });
      C.placeLabels(cand, W, obst);
      items.forEach(function (it) { it.lbl.style.display = 'none'; });
      cand.forEach(function (c) {
        if (!c.show) return;
        var t = c.it.lbl; t.style.display = '';
        t.setAttribute('x', (c.left ? c.it.x - c.it.r - 5 : c.x).toFixed(1));
        t.setAttribute('y', (c.y + 4).toFixed(1));
        t.setAttribute('text-anchor', c.left ? 'end' : 'start');
      });
      M.drawMini();
    };
    M.schedule = function () { if (!raf) raf = requestAnimationFrame(M.update); };

    M.drawMini = function () {
      var mw = mini.clientWidth || W, mh = 30, sc = App.scale(), v = vp();
      if (!M.miniBuilt || M.miniW !== mw || M.miniKey !== S.tab + S.scale + S.landmarks) {
        var h = '';
        App.eras.forEach(function (er) { if (er.cold) h += '<rect x="' + (sc.u(er.a) * mw).toFixed(1) + '" y="0" width="' + ((sc.u(er.b) - sc.u(er.a)) * mw).toFixed(1) + '" height="' + mh + '" style="fill:var(--winter)"/>'; });
        items.forEach(function (it) {
          var x = (sc.u(it.e.yr) * mw).toFixed(1), y = 6 + (it.li / Math.max(1, lanes.length - 1)) * (mh - 12);
          h += '<rect x="' + x + '" y="' + y.toFixed(1) + '" width="1.6" height="' + (it.e.w + 1.5) + '" fill="' + App.color(it.e.dim) + '"/>';
        });
        h += '<rect class="win" y="1" height="' + (mh - 2) + '" rx="3"/>';
        mini.setAttribute('viewBox', '0 0 ' + mw + ' ' + mh); mini.innerHTML = h;
        miniWin = mini.querySelector('.win'); M.miniBuilt = true; M.miniW = mw; M.miniKey = S.tab + S.scale + S.landmarks;
      }
      var x0 = clamp(v.lo, 0, 1) * mw, x1 = clamp(v.hi, 0, 1) * mw;
      miniWin.setAttribute('x', x0.toFixed(1)); miniWin.setAttribute('width', Math.max(4, x1 - x0).toFixed(1));
    };

    /* Lineage highlight for the selected event. */
    M.highlight = function () {
      var sel = S.sel && byId[S.sel] ? S.sel : null;
      svg.classList.toggle('dim', !!sel);
      M.lit = null;
      items.forEach(function (it) { it.g.classList.remove('lit', 'sel'); it.lbl.classList.remove('lit'); });
      edges.forEach(function (ed) { ed.el.classList.remove('hot', 'flow'); });
      if (!sel) { gEdge.style.display = S.threads ? '' : 'none'; return; }
      gEdge.style.display = '';
      var L = C.lineage(App.by, sel), up = L.up, down = L.down, lit = {};
      lit[sel] = 0;
      Object.keys(up).forEach(function (k) { lit[k] = up[k]; });
      Object.keys(down).forEach(function (k) { lit[k] = down[k]; });
      M.lit = lit;
      items.forEach(function (it) { if (lit[it.e.id] !== undefined) { it.g.classList.add('lit'); it.lbl.classList.add('lit'); } });
      byId[sel].g.classList.add('sel');
      edges.forEach(function (ed) {
        var a = ed.a.e.id, b = ed.b.e.id;
        var onUp = (up[a] !== undefined || a === sel) && (up[b] !== undefined || b === sel);
        var onDown = (down[a] !== undefined || a === sel) && (down[b] !== undefined || b === sel);
        if (onUp || onDown) ed.el.classList.add('hot', 'flow');
      });
    };

    M.hoverEdges = function (id) {
      edges.forEach(function (ed) {
        if (S.sel) return;
        var on = id && (ed.a.e.id === id || ed.b.e.id === id);
        ed.el.classList.toggle('hot', !!on);
      });
      if (!S.threads && !S.sel) gEdge.style.display = id ? '' : 'none';
    };

    /* Bring an event into view (and keep the zoom unless it is far out). */
    M.reveal = function (id, zoomTo) {
      var it = byId[id]; if (!it) return;
      var v = vp(), sc = App.scale(), u = sc.u(it.e.yr), span = v.hi - v.lo;
      if (zoomTo) span = Math.min(span, 0.14);
      if (u < v.lo + span * .08 || u > v.hi - span * .08 || zoomTo) App.setVp(u - span * .5, u + span * .5);
      var lt = lanes[it.li].top;
      if (lt < host.scrollTop || lt + LH > host.scrollTop + host.clientHeight) host.scrollTop = lt - 40;
    };

    function zoomAt(px, f) {
      var v = vp(), span = v.hi - v.lo, u = v.lo + px / W * span;
      var ns = clamp(span * f, 0.004, 1.06);
      App.setVp(u - px / W * ns, u - px / W * ns + ns);
      unhint();
    }
    function unhint() { if (!hinted) { hinted = true; hintEl.style.opacity = '0'; } }
    M.zoom = function (f) { zoomAt(W / 2, f); };

    /* ---- pointer: drag to pan, pinch to zoom, click to select ---- */
    var ptrs = {}, drag = null, moved = false;
    host.addEventListener('pointerdown', function (ev) {
      if (ev.target.closest('.ll')) return;
      ptrs[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      var ids = Object.keys(ptrs);
      var v = vp();
      if (ids.length === 1) { drag = { x: ev.clientX, lo: v.lo, hi: v.hi }; moved = false; }
      if (ids.length === 2) {
        var a = ptrs[ids[0]], b = ptrs[ids[1]];
        drag = { pinch: Math.abs(a.x - b.x) || 1, mid: (a.x + b.x) / 2 - host.getBoundingClientRect().left, lo: v.lo, hi: v.hi }; moved = true;
      }
    });
    host.addEventListener('pointermove', function (ev) {
      if (ptrs[ev.pointerId]) ptrs[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      if (drag) {
        var ids = Object.keys(ptrs);
        if (drag.pinch && ids.length === 2) {
          var a = ptrs[ids[0]], b = ptrs[ids[1]], d = Math.abs(a.x - b.x) || 1;
          var span = (drag.hi - drag.lo) * drag.pinch / d, uMid = drag.lo + drag.mid / W * (drag.hi - drag.lo);
          span = clamp(span, 0.004, 1.06);
          App.setVp(uMid - drag.mid / W * span, uMid - drag.mid / W * span + span);
          unhint(); return;
        }
        if (!drag.pinch) {
          var dx = ev.clientX - drag.x;
          if (Math.abs(dx) > 4) { moved = true; host.classList.add('drag'); App.tipHide(); }
          if (moved) {
            var s2 = drag.hi - drag.lo, du = -dx / W * s2;
            App.setVp(drag.lo + du, drag.hi + du); unhint();
          }
        }
        if (moved) return;
      }
      var m = ev.target.closest && ev.target.closest('.mark');
      var id = m ? m.getAttribute('data-id') : null;
      if (id !== M.hover) { M.hover = id; M.hoverEdges(id); M.schedule(); }
      if (id) App.tip(App.by[id], ev.clientX, ev.clientY); else App.tipHide();
    });
    function end(ev) {
      delete ptrs[ev.pointerId];
      host.classList.remove('drag');
      if (!Object.keys(ptrs).length) {
        if (drag && !moved && ev.type === 'pointerup') {
          var m = ev.target.closest && ev.target.closest('.mark');
          if (m) { unhint(); App.open(m.getAttribute('data-id'), { from: 'loom' }); }
          else if (S.sel) App.select(null);
        }
        drag = null;
      } else if (drag && drag.pinch) {
        var rest = ptrs[Object.keys(ptrs)[0]], v = vp();
        drag = { x: rest.x, lo: v.lo, hi: v.hi };
      }
    }
    host.addEventListener('pointerup', end);
    host.addEventListener('pointercancel', end);
    host.addEventListener('pointerleave', function () { if (M.hover) { M.hover = null; M.hoverEdges(null); M.schedule(); } App.tipHide(); });
    host.addEventListener('wheel', function (ev) {
      var rect = host.getBoundingClientRect(), px = ev.clientX - rect.left;
      if (ev.shiftKey || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) {
        ev.preventDefault();
        var v = vp(), d = (ev.shiftKey ? ev.deltaY : ev.deltaX) / W * (v.hi - v.lo);
        App.setVp(v.lo + d, v.hi + d); unhint(); return;
      }
      ev.preventDefault();
      var k = ev.deltaMode === 1 ? 16 : 1;
      zoomAt(px, Math.exp(ev.deltaY * k * (ev.ctrlKey ? 0.012 : 0.0016)));
    }, { passive: false });
    laneBox.addEventListener('click', function (ev) {
      var b = ev.target.closest('.ll'); if (!b) return;
      if (S.tab === 'all') App.setTab(b.getAttribute('data-lane'));
    });
    zc.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      var z = b.getAttribute('data-z');
      if (z === 'in') M.zoom(1 / 1.6); else if (z === 'out') M.zoom(1.6); else App.fitVp();
    });
    /* mini-map: drag the window or click to jump */
    var mdrag = null;
    miniHost.addEventListener('pointerdown', function (ev) {
      var r = mini.getBoundingClientRect(), u = (ev.clientX - r.left) / r.width, v = vp(), span = v.hi - v.lo;
      if (u < v.lo || u > v.hi) App.setVp(u - span / 2, u + span / 2);
      var v2 = vp(); mdrag = { x: ev.clientX, lo: v2.lo, w: r.width };
      miniHost.setPointerCapture(ev.pointerId); unhint();
    });
    miniHost.addEventListener('pointermove', function (ev) {
      if (!mdrag) return;
      var du = (ev.clientX - mdrag.x) / mdrag.w, v = vp(), span = v.hi - v.lo;
      App.setVp(mdrag.lo + du, mdrag.lo + du + span);
    });
    miniHost.addEventListener('pointerup', function () { mdrag = null; });
    /* keyboard: ←/→ step through events in time, Enter opens, +/− zoom, Esc clears */
    host.addEventListener('keydown', function (ev) {
      var k = ev.key;
      if (k === '+' || k === '=') { M.zoom(1 / 1.5); ev.preventDefault(); }
      else if (k === '-' || k === '_') { M.zoom(1.5); ev.preventDefault(); }
      else if (k === 'Home') { App.fitVp(); ev.preventDefault(); }
      else if (k === 'ArrowLeft' || k === 'ArrowRight') {
        ev.preventDefault();
        var list = items.slice().sort(function (a, b) { return a.e.yr - b.e.yr; });
        var i = list.findIndex(function (it) { return it.e.id === S.sel; });
        if (i < 0) { var v = vp(), sc = App.scale(); i = list.findIndex(function (it) { return sc.u(it.e.yr) >= v.lo; }) - (k === 'ArrowRight' ? 1 : 0); }
        var ni = clamp(i + (k === 'ArrowRight' ? 1 : -1), 0, list.length - 1);
        App.select(list[ni].e.id); M.reveal(list[ni].e.id);
        App.announce(list[ni].e);
      } else if (k === 'Enter' && S.sel) { App.open(S.sel, { from: 'loom' }); ev.preventDefault(); }
    });

    M.destroy = function () { extras.forEach(function (x) { if (x.parentNode) x.parentNode.removeChild(x); }); };
    M.show = function (on) { extras.forEach(function (x) { x.style.display = on ? '' : 'none'; }); if (hinted) hintEl.style.display = 'none'; };
    return M;
  };

  /* =====================================================================
     SPIRAL — time winds outward and accelerates; each dimension is a strand
     ===================================================================== */
  V.spiral = function (App, host) {
    var S = App.S, M = {}, svg, raf = 0, pts = [], view = { k: 1, tx: 0, ty: 0 };
    host.innerHTML = '<div class="sp-key"></div><div class="sp-note">History winds outward from 1763 at the centre to today at the rim. Each turn covers less time than the one inside it, because the field keeps speeding up. Each coloured strand is one thread.</div>';
    svg = svgEl('svg', { role: 'img', 'aria-label': 'Spiral timeline' }, host);
    var keyEl = host.querySelector('.sp-key'), noteEl = host.querySelector('.sp-note');

    M.build = function () { view = { k: 1, tx: 0, ty: 0 }; M.update(); };
    M.update = function () {
      raf = 0;
      var W = host.clientWidth, H = host.clientHeight;
      if (!W || !H) return;
      var tab = S.tab, strands;
      if (tab === 'all') strands = App.dims.map(function (d) { return { key: d.id, name: d.name, dim: d.id, glyph: d.glyph }; });
      else { var dd = App.dimById[tab]; strands = dd.lanes.map(function (l) { return { key: l[0], name: l[1], dim: dd.id, glyph: dd.glyph }; }); }
      var n = strands.length, sIdx = {}; strands.forEach(function (s, i) { sIdx[s.key] = i; });
      var sc = App.scale(), turns = 3.3;
      var R = Math.min(W, H) / 2 - 22, r0 = R * .14;
      var cx = W / 2 + view.tx, cy = H / 2 + view.ty, k = view.k;
      var band = (R - r0) / turns, gap = band * .78 / n;
      /* position on strand si (fractional allowed) at time u */
      function at(u, si) {
        var p = C.spiral(u, turns, r0, R), rr = (p.r + (si - (n - 1) / 2) * gap) * k;
        return { x: cx + rr * Math.cos(p.th - Math.PI / 2), y: cy + rr * Math.sin(p.th - Math.PI / 2), th: p.th };
      }
      function strandPath(si, u0, u1, steps) {
        var d = '';
        for (var i = 0; i <= steps; i++) { var q = at(u0 + (u1 - u0) * i / steps, si); d += (i ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1); }
        return d;
      }
      var uNow = sc.u(App.now), h = '', mid = (n - 1) / 2, rib = Math.max(1, gap * n * k);
      /* the ribbon itself, winters on it, and one faint coloured line per strand */
      h += '<path class="sp-rib" d="' + strandPath(mid, 0, uNow, 700) + '" stroke-width="' + rib.toFixed(1) + '"/>';
      App.eras.forEach(function (er) {
        if (!er.cold) return;
        h += '<path class="sp-cold" d="' + strandPath(mid, sc.u(er.a), sc.u(er.b), 40) + '" stroke-width="' + rib.toFixed(1) + '"/>';
      });
      strands.forEach(function (s, si) { h += '<path class="sp-strand" d="' + strandPath(si, 0, uNow, 700) + '" style="stroke:' + App.color(s.dim) + '"/>'; });
      /* year ticks across the ribbon, labels in the gap just outside it */
      var yrs = [1800, 1850, 1900, 1940, 1960, 1980, 1990, 2000, 2005, 2010, 2013, 2015, 2017, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026], placed = [];
      yrs.forEach(function (y) {
        var u = sc.u(y); if (u < 0 || u > uNow) return;
        var po = at(u, n - .5 + 1.35);
        if (placed.some(function (q) { return Math.hypot(q.x - po.x, q.y - po.y) < 34; })) return;
        placed.push(po);
        var a1 = at(u, -.6), a2 = at(u, n - .4);
        h += '<line class="sp-tick" x1="' + a1.x.toFixed(1) + '" y1="' + a1.y.toFixed(1) + '" x2="' + a2.x.toFixed(1) + '" y2="' + a2.y.toFixed(1) + '"/>';
        h += '<text class="sp-yr" x="' + po.x.toFixed(1) + '" y="' + (po.y + 4).toFixed(1) + '" text-anchor="middle">' + y + '</text>';
      });
      var pn = at(uNow, n - .5 + 1.35), n1 = at(uNow, -.9), n2 = at(uNow, n - .1);
      h += '<line class="nowline" x1="' + n1.x.toFixed(1) + '" y1="' + n1.y.toFixed(1) + '" x2="' + n2.x.toFixed(1) + '" y2="' + n2.y.toFixed(1) + '"/>';
      h += '<text class="nowtxt" x="' + clamp(pn.x, 16, W - 16).toFixed(1) + '" y="' + (pn.y + 4).toFixed(1) + '" text-anchor="middle">now</text>';
      var p0 = at(0, mid);
      h += '<text class="sp-yr" x="' + p0.x.toFixed(1) + '" y="' + (p0.y - rib / 2 - 6).toFixed(1) + '" text-anchor="middle">1763</text>';
      /* marks */
      pts = [];
      App.events.forEach(function (e) {
        if (!App.inTab(e)) return;
        var si = sIdx[tab === 'all' ? e.dim : e.lane]; if (si === undefined) return;
        var u = sc.u(e.yr), q = at(u, si);
        pts.push({ e: e, x: q.x, y: q.y, si: si });
      });
      var sel = S.sel, lit = null, up = {}, down = {};
      if (sel && pts.some(function (p) { return p.e.id === sel; })) {
        var L = C.lineage(App.by, sel); up = L.up; down = L.down; lit = {}; lit[sel] = 0;
        Object.keys(up).forEach(function (x) { lit[x] = 1; }); Object.keys(down).forEach(function (x) { lit[x] = 1; });
      }
      var pIdx = {}; pts.forEach(function (p) { pIdx[p.e.id] = p; });
      if (lit) {
        pts.forEach(function (p) {
          p.e.from.forEach(function (f) {
            var a = pIdx[f]; if (!a || lit[f] === undefined || lit[p.e.id] === undefined) return;
            var onUp = (up[f] !== undefined || f === sel) && (up[p.e.id] !== undefined || p.e.id === sel);
            var onDown = (down[f] !== undefined || f === sel) && (down[p.e.id] !== undefined || p.e.id === sel);
            if (!onUp && !onDown) return;
            var mx = (a.x + p.x) / 2, my = (a.y + p.y) / 2, qx = mx + (cx - mx) * .35, qy = my + (cy - my) * .35;
            h += '<path class="edge hot flow" style="stroke:' + App.color(p.e.dim) + '" d="M' + a.x.toFixed(1) + ' ' + a.y.toFixed(1) + 'Q' + qx.toFixed(1) + ' ' + qy.toFixed(1) + ' ' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + '"/>';
          });
        });
      }
      var kk = clamp(Math.sqrt(k), 1, 2.2) * clamp(gap / 9, .62, 1);
      pts.forEach(function (p) {
        var r = V.rOf(p.e.w, kk * .8), dim = App.dimById[p.e.dim];
        var cls = 'mark w' + p.e.w + (lit ? (lit[p.e.id] !== undefined ? ' lit' : '') : '') + (sel === p.e.id ? ' sel' : '');
        h += '<g class="' + cls + '" data-id="' + p.e.id + '" transform="translate(' + p.x.toFixed(1) + ',' + p.y.toFixed(1) + ')"><circle class="hit" r="' + Math.max(9, r + 4) + '"/>' +
          '<path class="shape" d="' + V.glyphPath(dim.glyph, r) + '" fill="' + App.color(p.e.dim) + '"/></g>';
      });
      /* labels: landmarks, the lineage, hovered */
      var cand = pts.filter(function (p) { return p.e.w === 3 || (lit && lit[p.e.id] !== undefined) || M.hover === p.e.id || (k > 2.2 && p.e.w === 2); }).map(function (p) {
        var right = p.x >= cx, txt = App.short(p.e.t), w = txt.length * (p.e.w === 3 ? 7 : 6.3) + 4;
        return { p: p, txt: txt, x: right ? p.x + 8 : p.x - 8 - w, y: p.y, w: w, h: 14, pri: p.e.w * 10 + (lit && lit[p.e.id] !== undefined ? 40 : 0) + (sel === p.e.id || M.hover === p.e.id ? 100 : 0), right: right, flip: 0 };
      });
      var kept = [];
      cand.sort(function (a, b) { return b.pri - a.pri; }).forEach(function (c) {
        var bx = { x0: c.x, x1: c.x + c.w, y0: c.y - 8, y1: c.y + 8 };
        if (bx.x0 < 4 || bx.x1 > W - 4 || bx.y0 < 4 || bx.y1 > H - 4) return;
        if (kept.some(function (k2) { return bx.x0 < k2.x1 && bx.x1 > k2.x0 && bx.y0 < k2.y1 && bx.y1 > k2.y0; })) return;
        kept.push(bx);
        h += '<text class="lbl w' + c.p.e.w + (lit && lit[c.p.e.id] !== undefined ? ' lit' : '') + '" x="' + (c.right ? c.x : c.x + c.w).toFixed(1) + '" y="' + (c.y + 4).toFixed(1) + '" text-anchor="' + (c.right ? 'start' : 'end') + '">' + C.esc(c.txt) + '</text>';
      });
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.setAttribute('class', lit ? 'dim' : '');
      svg.innerHTML = h;
      keyEl.innerHTML = '<b>Strands, inside → out</b>' + strands.map(function (s) { return '<span><i style="background:' + App.color(s.dim) + '"></i>' + App.glyph(s.dim, 10, s.glyph) + C.esc(s.name) + '</span>'; }).join('');
      noteEl.style.display = W < 560 ? 'none' : '';
    };
    M.schedule = function () { if (!raf) raf = requestAnimationFrame(M.update); };
    M.highlight = M.schedule;
    var drag = null, moved = false, ptrs = {};
    host.addEventListener('pointerdown', function (ev) {
      ptrs[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      var ids = Object.keys(ptrs);
      if (ids.length === 1) drag = { x: ev.clientX, y: ev.clientY, tx: view.tx, ty: view.ty };
      else if (ids.length === 2) { var a = ptrs[ids[0]], b = ptrs[ids[1]]; drag = { pinch: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: view.k }; }
      moved = false;
      host.setPointerCapture && host.setPointerCapture(ev.pointerId);
    });
    host.addEventListener('pointermove', function (ev) {
      if (ptrs[ev.pointerId]) ptrs[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      if (drag) {
        var ids = Object.keys(ptrs);
        if (drag.pinch && ids.length === 2) { var a = ptrs[ids[0]], b = ptrs[ids[1]]; view.k = clamp(drag.k * Math.hypot(a.x - b.x, a.y - b.y) / drag.pinch, .6, 8); moved = true; M.schedule(); return; }
        if (!drag.pinch && (Math.abs(ev.clientX - drag.x) + Math.abs(ev.clientY - drag.y) > 4)) moved = true;
        if (moved && !drag.pinch) { view.tx = drag.tx + ev.clientX - drag.x; view.ty = drag.ty + ev.clientY - drag.y; M.schedule(); App.tipHide(); return; }
      }
      var m = ev.target.closest && ev.target.closest('.mark'), id = m ? m.getAttribute('data-id') : null;
      if (id !== M.hover) { M.hover = id; M.schedule(); }
      if (id) App.tip(App.by[id], ev.clientX, ev.clientY); else App.tipHide();
    });
    function end(ev) {
      delete ptrs[ev.pointerId];
      if (!Object.keys(ptrs).length) {
        if (drag && !moved && ev.type === 'pointerup') {
          var hit = document.elementFromPoint(ev.clientX, ev.clientY), m = hit && hit.closest && hit.closest('.mark');
          if (m) App.open(m.getAttribute('data-id'), { from: 'spiral' }); else if (S.sel) App.select(null);
        }
        drag = null;
      }
    }
    host.addEventListener('pointerup', end); host.addEventListener('pointercancel', end);
    host.addEventListener('pointerleave', function () { App.tipHide(); });
    host.addEventListener('wheel', function (ev) {
      ev.preventDefault();
      var r = host.getBoundingClientRect(), px = ev.clientX - r.left - r.width / 2 - view.tx, py = ev.clientY - r.top - r.height / 2 - view.ty;
      var nk = clamp(view.k * Math.exp(-ev.deltaY * (ev.ctrlKey ? 0.01 : 0.0015)), .6, 8), f = nk / view.k;
      view.tx -= px * (f - 1); view.ty -= py * (f - 1); view.k = nk; M.schedule();
    }, { passive: false });
    M.destroy = function () {};
    M.show = function () {};
    return M;
  };

  /* =====================================================================
     STORY — history played one moment at a time
     ===================================================================== */
  V.story = function (App, host) {
    var S = App.S, M = {}, timer = 0, list = [], swipe = null;
    host.innerHTML = '<div class="st-wrap"><div class="st-pick"><label for="stSrc" class="sr">Story</label><select id="stSrc"></select><span id="stBlurb" class="st-blurb"></span></div>' +
      '<div class="st-card" id="stCard" aria-live="polite"></div>' +
      '<div class="st-bar"><div class="st-ctl"><button type="button" id="stPrev" aria-label="Previous moment">←</button><button type="button" id="stPlay" class="play">Play</button><button type="button" id="stNext" aria-label="Next moment">→</button></div>' +
      '<div class="st-track" id="stTrack"></div><span class="st-count" id="stCount"></span></div></div>';
    var sel = host.querySelector('#stSrc'), card = host.querySelector('#stCard'), track = host.querySelector('#stTrack'), count = host.querySelector('#stCount'), blurb = host.querySelector('#stBlurb');
    var playBtn = host.querySelector('#stPlay');

    function sources() {
      var out = [];
      if (S.story.lineage && App.by[S.story.lineage]) out.push({ id: 'lin:' + S.story.lineage, name: 'How we got here: ' + App.short(App.by[S.story.lineage].t), blurb: 'Every ancestor of this moment, in order.' });
      App.threads.forEach(function (t) { out.push({ id: 'thr:' + t.id, name: 'Thread: ' + t.name, blurb: t.blurb }); });
      App.dims.forEach(function (d) { out.push({ id: 'dim:' + d.id, name: 'Landmarks: ' + d.name, blurb: d.blurb }); });
      out.push({ id: 'dim:all', name: 'Landmarks: all threads', blurb: 'The heaviest moments from every dimension.' });
      return out;
    }
    function resolve(src) {
      var p = src.split(':'), ids;
      if (p[0] === 'lin') ids = C.storyOf(App.by, p[1], 28);
      else if (p[0] === 'thr') ids = (App.threads.find(function (t) { return t.id === p[1]; }) || App.threads[0]).ids.slice();
      else ids = App.events.filter(function (e) { return (p[1] === 'all' ? e.w === 3 : e.dim === p[1] && e.w >= 2); }).map(function (e) { return e.id; });
      ids = ids.filter(function (id) { return App.by[id]; });
      ids.sort(function (a, b) { return App.by[a].yr - App.by[b].yr; });
      return ids;
    }
    M.build = function () {
      var srcs = sources();
      if (!srcs.some(function (s) { return s.id === S.story.src; })) S.story.src = S.tab !== 'all' && S.tab !== 'powers' ? 'dim:' + S.tab : 'thr:swarms';
      sel.innerHTML = srcs.map(function (s) { return '<option value="' + C.esc(s.id) + '"' + (s.id === S.story.src ? ' selected' : '') + '>' + C.esc(s.name) + '</option>'; }).join('');
      var cur = srcs.find(function (s) { return s.id === S.story.src; });
      blurb.textContent = cur ? cur.blurb : '';
      list = resolve(S.story.src);
      S.story.i = clamp(S.story.i || 0, 0, list.length - 1);
      M.update();
    };
    M.update = function () {
      var id = list[S.story.i], e = App.by[id];
      if (!e) { card.innerHTML = '<p class="empty">Nothing to play here.</p>'; return; }
      var d = App.dimById[e.dim];
      card.style.setProperty('--sc', App.color(e.dim));
      card.innerHTML = '<div class="st-anim"><div class="st-year">' + Math.floor(e.yr) + '</div><div class="st-date">' + C.esc(C.fmtDate(e.d)) + ' · ' + C.esc(App.eraOf(e.yr)) + '</div></div>' +
        '<div class="st-anim"><div class="st-dim">' + App.glyph(e.dim, 12) + C.esc(d.name) + ' · ' + C.esc(App.laneName(e)) + '</div>' +
        '<h2 class="st-t">' + C.esc(e.t) + '</h2><div class="st-who">' + C.esc(e.who) + '</div><p class="st-s">' + C.esc(e.s) + '</p><p class="st-y">' + C.esc(e.y) + '</p>' +
        '<div class="st-links">' + e.from.filter(function (f) { return App.by[f]; }).slice(0, 4).map(function (f) { return '<button type="button" class="tag" data-open="' + f + '">' + App.glyph(App.by[f].dim, 9) + 'built on ' + C.esc(App.short(App.by[f].t)) + '</button>'; }).join('') +
        '<button type="button" class="tag" data-open="' + e.id + '">Details &amp; lineage →</button></div></div>';
      count.textContent = (S.story.i + 1) + ' / ' + list.length;
      M.drawTrack();
    };
    M.drawTrack = function () {
      var W = track.clientWidth || 600, H = 34, ys = list.map(function (id) { return App.by[id].yr; });
      if (!ys.length) return;
      var sc = C.makeScale('accel', Math.min.apply(null, ys) - .5, Math.max.apply(null, ys) + .3, App.now);
      var h = '<line x1="6" x2="' + (W - 6) + '" y1="17" y2="17" style="stroke:var(--line)"/>';
      list.forEach(function (id, i) {
        var e = App.by[id], x = 6 + sc.u(e.yr) * (W - 12), cur = i === S.story.i;
        h += '<g class="mark' + (cur ? ' sel' : '') + '" data-i="' + i + '" transform="translate(' + x.toFixed(1) + ',17)"><circle class="hit" r="10"/><path class="shape" d="' + V.glyphPath(App.dimById[e.dim].glyph, cur ? 6.5 : 3.6) + '" fill="' + App.color(e.dim) + '"' + (i > S.story.i ? ' opacity=".45"' : '') + '/></g>';
      });
      track.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' + h + '</svg>';
    };
    M.go = function (i) { S.story.i = clamp(i, 0, list.length - 1); M.update(); App.saveState(); };
    M.goTo = function (id) { var i = list.indexOf(id); M.go(i < 0 ? 0 : i); };
    M.play = function (on) {
      clearInterval(timer); timer = 0;
      S.story.playing = on;
      playBtn.textContent = on ? 'Pause' : 'Play';
      if (on) {
        if (S.story.i >= list.length - 1) M.go(0);
        var ms = document.documentElement.getAttribute('data-motion') === 'calm' ? 9000 : 6500;
        timer = setInterval(function () { if (S.story.i >= list.length - 1) M.play(false); else M.go(S.story.i + 1); }, ms);
      }
    };
    sel.addEventListener('change', function () { S.story.src = sel.value; S.story.i = 0; M.play(false); M.build(); App.saveState(); });
    host.querySelector('#stPrev').addEventListener('click', function () { M.play(false); M.go(S.story.i - 1); });
    host.querySelector('#stNext').addEventListener('click', function () { M.play(false); M.go(S.story.i + 1); });
    playBtn.addEventListener('click', function () { M.play(!S.story.playing); });
    track.addEventListener('click', function (ev) { var m = ev.target.closest('.mark'); if (m) { M.play(false); M.go(+m.getAttribute('data-i')); } });
    track.addEventListener('pointermove', function (ev) { var m = ev.target.closest('.mark'); if (m) App.tip(App.by[list[+m.getAttribute('data-i')]], ev.clientX, ev.clientY); else App.tipHide(); });
    track.addEventListener('pointerleave', function () { App.tipHide(); });
    card.addEventListener('click', function (ev) { var b = ev.target.closest('[data-open]'); if (b) { M.play(false); App.open(b.getAttribute('data-open'), { from: 'story' }); } });
    card.addEventListener('pointerdown', function (ev) { swipe = { x: ev.clientX, y: ev.clientY }; });
    card.addEventListener('pointerup', function (ev) {
      if (!swipe) return;
      var dx = ev.clientX - swipe.x, dy = ev.clientY - swipe.y; swipe = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { M.play(false); M.go(S.story.i + (dx < 0 ? 1 : -1)); }
    });
    M.key = function (ev) {
      if (ev.key === 'ArrowRight') { M.play(false); M.go(S.story.i + 1); return true; }
      if (ev.key === 'ArrowLeft') { M.play(false); M.go(S.story.i - 1); return true; }
      if (ev.key === ' ' && ev.target === document.body) { M.play(!S.story.playing); return true; }
      return false;
    };
    M.schedule = function () { M.drawTrack(); };
    M.highlight = function () {};
    M.destroy = function () { M.play(false); };
    M.show = function (on) { if (!on) M.play(false); };
    return M;
  };

  /* =====================================================================
     CHRONICLE — the full record, year by year (also the table view)
     ===================================================================== */
  V.chron = function (App, host) {
    var S = App.S, M = {};
    M.build = function () {
      var evs = App.events.filter(App.inTab);
      if (S.newest) evs = evs.slice().reverse();
      if (!evs.length) { host.innerHTML = '<div class="ch-wrap"><p class="empty">No moments match.</p></div>'; return; }
      /* Sparse early history is grouped by span, the crowded recent past by year. */
      var groupOf = function (yr) {
        var y = Math.floor(yr);
        if (y < 1940) return '1763–1939';
        if (y < 2010) return Math.floor(y / 10) * 10 + 's';
        return String(y);
      };
      var counts = {};
      evs.forEach(function (e) { var k = groupOf(e.yr); counts[k] = (counts[k] || 0) + 1; });
      var h = '<div class="ch-wrap">', lastY = null;
      evs.forEach(function (e) {
        var y = groupOf(e.yr);
        if (y !== lastY) {
          var n = counts[y];
          h += '<h2 class="ch-yr" id="y' + y.slice(0, 4) + '">' + y + ' <small>' + n + (n === 1 ? ' moment' : ' moments') + '</small><span class="ch-era">' + C.esc(App.eraOf(e.yr)) + '</span></h2>';
          lastY = y;
        }
        var d = App.dimById[e.dim];
        h += '<article class="ev w' + e.w + '" id="ch-' + e.id + '"><div class="ev-d">' + C.esc(C.fmtDate(e.d)) + '</div><div class="ev-g">' + App.glyph(e.dim, 12) + '</div><div>' +
          '<h3><button type="button" data-open="' + e.id + '">' + C.esc(e.t) + '</button></h3><div class="who">' + C.esc(e.who) + '</div>' +
          '<p>' + C.esc(e.s) + '</p><p class="why">' + C.esc(e.y) + '</p><div class="meta"><span>' + C.esc(d.short) + ' · ' + C.esc(App.laneName(e)) + '</span>' +
          e.from.filter(function (f) { return App.by[f]; }).slice(0, 3).map(function (f) { return '<button type="button" class="tag" data-open="' + f + '">' + App.glyph(App.by[f].dim, 8) + '← ' + C.esc(App.short(App.by[f].t)) + '</button>'; }).join('') +
          '<a class="tag" href="' + C.esc(e.src) + '" target="_blank" rel="noopener">source ↗</a></div></div></article>';
      });
      host.innerHTML = h + '</div>';
      if (S.sel) M.highlight();
    };
    M.highlight = function () {
      var el = S.sel && host.querySelector('#ch-' + CSS.escape(S.sel));
      if (el && !M.noScroll) el.scrollIntoView({ block: 'center' });
    };
    host.addEventListener('click', function (ev) { var b = ev.target.closest('[data-open]'); if (b) { M.noScroll = true; App.open(b.getAttribute('data-open'), { from: 'chron' }); M.noScroll = false; } });
    M.update = function () {}; M.schedule = function () {}; M.destroy = function () {}; M.show = function () {};
    return M;
  };

  /* =====================================================================
     SUPERPOWERS — each ability as a stepped level line through time
     ===================================================================== */
  V.powers = function (App, host) {
    var S = App.S, M = {}, ro = null;
    M.build = function () {
      /* The matrix: every power by year, one sequential hue (the accent) from Absent to Frontier. */
      var cols = [1960, 1990, 2010, 2015, 2018, 2020, 2022, 2023, 2024, 2025, 'now'];
      var cell = function (l) {
        return '<td style="background:color-mix(in srgb, var(--acc) ' + [0, 14, 30, 48, 70, 92][l] + '%, transparent);color:' + (l >= 4 ? 'var(--acc-ink)' : l ? 'var(--ink)' : 'var(--ink3)') + '" title="' + C.esc(App.levels[l]) + '">' + (l || '·') + '</td>';
      };
      var h = '<div class="pw-wrap"><div class="pw-mx-wrap"><table class="pw-mx"><caption>Every superpower at a glance: the level it had reached by the end of each year. Editorial: our reading of the record.</caption><thead><tr><th scope="col">Superpower</th>' +
        cols.map(function (c) { return '<th scope="col">' + (c === 'now' ? 'Now' : c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        App.powers.map(function (p) {
          var steps = C.powerSteps(App.by, p);
          return '<tr><th scope="row"><a href="#" data-jump="' + p.id + '"><span aria-hidden="true">' + C.esc(p.sym) + '</span>' + C.esc(p.name) + '</a></th>' + cols.map(function (c) {
            var lim = c === 'now' ? App.now + 1 : c + 1, l = 0;
            steps.forEach(function (st) { if (st.yr < lim) l = Math.max(l, st.lvl); });
            return cell(l);
          }).join('') + '</tr>';
        }).join('') + '</tbody></table></div>' +
        '<div class="pw-legend">' + App.levels.map(function (l, i) {
          return '<span><i style="background:color-mix(in srgb, var(--acc) ' + [0, 14, 30, 48, 70, 92][i] + '%, transparent)"></i><b>' + i + '</b> ' + C.esc(l) + '</span>';
        }).join('') + '<span>Below, each power as a stepped line; dots mark the moment that moved it, shaped and coloured by its dimension.</span></div>';
      App.powers.forEach(function (p) {
        var steps = C.powerSteps(App.by, p);
        h += '<section class="pw" id="pw-' + p.id + '"><div class="pw-h"><div class="pw-sym" aria-hidden="true">' + C.esc(p.sym) + '</div><div><h3>' + C.esc(p.name) + '</h3><p>' + C.esc(p.q) + '</p></div></div>' +
          '<div class="pw-fig" data-p="' + p.id + '" role="img" aria-label="' + C.esc(p.name) + ': level over time, reaching ' + C.esc(App.levels[steps.length ? steps[steps.length - 1].top : 0]) + '"></div>' +
          '<div class="pw-now"><b>Where it stands, December 2026</b>' + C.esc(p.now) + '</div>' +
          '<details><summary>The ' + steps.length + ' moments that moved it</summary><ol>' + steps.map(function (s) {
            var e = App.by[s.id];
            return '<li><button type="button" class="tag" data-open="' + s.id + '">' + C.esc(C.fmtDate(e.d)) + ' · ' + C.esc(App.short(e.t)) + '</button> — ' + C.esc(App.levels[s.lvl]) + ': ' + C.esc(s.note) + '</li>';
          }).join('') + '</ol></details></section>';
      });
      host.innerHTML = h + '</div>';
      if (ro) ro.disconnect();
      ro = new ResizeObserver(function (ents) { ents.forEach(function (en) { M.draw(en.target); }); });
      host.querySelectorAll('.pw-fig').forEach(function (f) { ro.observe(f); });
    };
    M.draw = function (fig) {
      var p = App.powers.find(function (x) { return x.id === fig.getAttribute('data-p'); });
      var W = fig.clientWidth, H = fig.clientHeight; if (!W || !H) return;
      var sc = C.makeScale(S.scale, 1940, App.now + .05, App.now), L = 34, R = W < 520 ? 10 : 74, T = 10, B = 20;
      var X = function (yr) { return L + sc.u(yr) * (W - L - R); }, Y = function (l) { return T + (5 - l) / 5 * (H - T - B); };
      var steps = C.powerSteps(App.by, p), h = '';
      for (var l = 1; l <= 5; l++) h += '<line class="pw-grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(l) + '" y2="' + Y(l) + '"/>' + ((l % 2 || W > 600) ? '<text class="pw-lv" x="' + (L - 6) + '" y="' + (Y(l) + 3) + '" text-anchor="end">' + l + '</text>' : '');
      C.ticks(sc, 0, 1, W - L - R, W < 520 ? 70 : 84).forEach(function (t) { if (t.y > App.now - .3) return; h += '<text class="pw-ax" x="' + (L + t.x).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="middle">' + t.label + '</text>'; });
      if (steps.length) {
        var d = 'M' + X(steps[0].yr).toFixed(1) + ' ' + Y(0), area;
        steps.forEach(function (s, i) { var x = X(s.yr); d += 'L' + x.toFixed(1) + ' ' + Y(i ? steps[i - 1].top : 0).toFixed(1) + 'L' + x.toFixed(1) + ' ' + Y(s.top).toFixed(1); });
        d += 'L' + X(App.now).toFixed(1) + ' ' + Y(steps[steps.length - 1].top).toFixed(1);
        area = d + 'L' + X(App.now).toFixed(1) + ' ' + Y(0) + 'Z';
        h += '<path class="pw-area" d="' + area + '" style="fill:var(--acc)"/><path class="pw-line" d="' + d + '" style="stroke:var(--acc)"/>';
        var topL = steps[steps.length - 1].top;
        if (W >= 520) h += '<text class="pw-end" x="' + (X(App.now) + 8).toFixed(1) + '" y="' + (Y(topL) + 4).toFixed(1) + '">' + C.esc(App.levels[topL]) + '</text>';
        steps.forEach(function (s) {
          var e = App.by[s.id], x = X(s.yr), y = Y(s.top);
          h += '<g class="pw-dot mark" data-id="' + s.id + '" data-lvl="' + s.lvl + '" tabindex="0" role="button" aria-label="' + C.esc(e.t + ', ' + C.fmtDate(e.d) + ': ' + App.levels[s.lvl]) + '" transform="translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ')">' +
            '<circle r="13" fill="transparent"/><path class="shape" d="' + V.glyphPath(App.dimById[e.dim].glyph, 5) + '" fill="' + App.color(e.dim) + '"/></g>';
        });
      }
      fig.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '">' + h + '</svg>';
    };
    function stepNote(pid, id) { var p = App.powers.find(function (x) { return x.id === pid; }); var s = p && p.steps.find(function (x) { return x[0] === id; }); return s ? App.levels[s[1]] + ' — ' + s[2] : ''; }
    host.addEventListener('pointermove', function (ev) {
      var m = ev.target.closest('.pw-dot');
      if (m) App.tip(App.by[m.getAttribute('data-id')], ev.clientX, ev.clientY, stepNote(m.closest('.pw-fig').getAttribute('data-p'), m.getAttribute('data-id'))); else App.tipHide();
    });
    host.addEventListener('pointerleave', function () { App.tipHide(); });
    host.addEventListener('click', function (ev) {
      var j = ev.target.closest('[data-jump]');
      if (j) { ev.preventDefault(); var sec = host.querySelector('#pw-' + j.getAttribute('data-jump')); if (sec) sec.scrollIntoView({ block: 'start', behavior: document.documentElement.getAttribute('data-motion') === 'off' ? 'auto' : 'smooth' }); return; }
      var m = ev.target.closest('.pw-dot, [data-open]'); if (m) App.open(m.getAttribute('data-id') || m.getAttribute('data-open'), { from: 'powers' });
    });
    host.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { var m = ev.target.closest('.pw-dot'); if (m) App.open(m.getAttribute('data-id'), { from: 'powers' }); } });
    M.update = function () { host.querySelectorAll('.pw-fig').forEach(M.draw); };
    M.schedule = M.update; M.highlight = function () {}; M.destroy = function () { if (ro) ro.disconnect(); }; M.show = function () {};
    return M;
  };
})(window);
