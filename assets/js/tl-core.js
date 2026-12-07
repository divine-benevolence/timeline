/* tl-core.js — pure functions for the AI Timeline (no DOM). Tested by tools/test.js.
   Time scale, ticks, lineage, lane packing, label placement, search. */
(function (g) {
  'use strict';
  var C = {};
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* 'YYYY' → mid-year; 'YYYY-MM' → mid-month; 'YYYY-MM-DD' → that day. Decimal years. */
  C.yearOf = function (d) {
    var p = String(d).split('-').map(Number);
    if (p.length === 1) return p[0] + 0.5;
    if (p.length === 2) return p[0] + (p[1] - 1 + 0.5) / 12;
    return p[0] + (p[1] - 1) / 12 + (p[2] - 1) / 365;
  };
  C.fmtDate = function (d) {
    var p = String(d).split('-').map(Number);
    if (p.length === 1) return String(p[0]);
    if (p.length === 2) return MON[p[1] - 1] + ' ' + p[0];
    return p[2] + ' ' + MON[p[1] - 1] + ' ' + p[0];
  };
  C.precision = function (d) { return String(d).split('-').length; };

  /* Two time scales map a year to u ∈ [0, 1].
     linear: u ∝ year.  accel: u ∝ −ln(T0 − year), so each step back in time is compressed —
     the last decade gets about half the width, which is where most of the history happened. */
  C.makeScale = function (mode, a, b, now) {
    var T0 = (now || 2026.93) + 0.6;
    var f = mode === 'linear' ? function (y) { return y; } : function (y) { return -Math.log(Math.max(1e-6, T0 - y)); };
    var fi = mode === 'linear' ? function (v) { return v; } : function (v) { return T0 - Math.exp(-v); };
    var fa = f(a), fb = f(b), span = fb - fa;
    return {
      mode: mode, a: a, b: b,
      u: function (y) { return (f(y) - fa) / span; },
      y: function (u) { return fi(fa + u * span); }
    };
  };

  /* Adaptive year ticks for a viewport [lo, hi] in u-space drawn over W pixels.
     Coarse steps are placed first; finer ones fill gaps of at least minGap px. */
  C.ticks = function (sc, lo, hi, W, minGap) {
    minGap = minGap || 64;
    var y0 = sc.y(Math.max(0, lo)), y1 = sc.y(Math.min(1, hi));
    var steps = [100, 50, 25, 10, 5, 2, 1, 0.5, 0.25, 1 / 12];
    var out = [], xs = [];
    var px = function (y) { return (sc.u(y) - lo) / (hi - lo) * W; };
    for (var si = 0; si < steps.length; si++) {
      var st = steps[si];
      var n = (y1 - y0) / st;
      if (n > 4000) continue;
      var start = Math.ceil(y0 / st - 1e-9) * st;
      for (var y = start; y <= y1 + 1e-9; y += st) {
        var yy = Math.round(y * 12) / 12;
        var x = px(yy);
        if (x < -1 || x > W + 1) continue;
        /* a step is only used where its own ticks would sit comfortably apart */
        if (px(yy + st) - x < minGap * 0.8) continue;
        var ok = true;
        for (var k = 0; k < xs.length; k++) if (Math.abs(xs[k] - x) < minGap) { ok = false; break; }
        if (!ok) continue;
        xs.push(x);
        out.push({ y: yy, x: x, step: st, label: C.tickLabel(yy, st) });
      }
    }
    out.sort(function (p, q) { return p.x - q.x; });
    return out;
  };
  C.tickLabel = function (y, st) {
    if (st >= 1) return String(Math.round(y));
    var yr = Math.floor(y + 1e-9), m = Math.round((y - yr) * 12);
    if (m === 0) return String(yr);
    return MON[m] + (st < 0.2 ? '' : ' ' + String(yr).slice(2));
  };

  /* Index events by id and compute forward links ("led to"). */
  C.index = function (events) {
    var by = {}, kids = {};
    events.forEach(function (e) { by[e.id] = e; kids[e.id] = []; });
    events.forEach(function (e) { (e.from || []).forEach(function (f) { if (kids[f]) kids[f].push(e.id); }); });
    events.forEach(function (e) { e.to = kids[e.id]; e.yr = C.yearOf(e.d); });
    return by;
  };

  /* Ancestors (via `from`) and descendants (via `to`) of an event, with generation depth. */
  C.lineage = function (by, id, maxDepth) {
    maxDepth = maxDepth || 99;
    function walk(key) {
      var seen = {}, q = [[id, 0]];
      while (q.length) {
        var cur = q.shift(), e = by[cur[0]];
        if (!e) continue;
        (e[key] || []).forEach(function (n) {
          if (seen[n] === undefined && n !== id && cur[1] < maxDepth) { seen[n] = cur[1] + 1; q.push([n, cur[1] + 1]); }
        });
      }
      return seen;
    }
    return { up: walk('from'), down: walk('to') };
  };

  /* Ancestor chain for a story: ancestors (plus the event) sorted by date, keeping the
     heaviest when there are too many. */
  C.storyOf = function (by, id, max) {
    max = max || 24;
    var up = C.lineage(by, id).up;
    var ids = Object.keys(up);
    if (ids.length > max - 1) {
      ids.sort(function (a, b) { return (by[b].w - by[a].w) || (up[a] - up[b]); });
      ids = ids.slice(0, max - 1);
    }
    ids.push(id);
    ids.sort(function (a, b) { return by[a].yr - by[b].yr; });
    return ids;
  };

  /* Pack marks into rows within a lane. items: [{x, span?}] sorted by x. A mark occupies its row
     from x to x + max(gap, span), where span is room kept free for its label. Rows are tried
     from the centre out (0, -1, +1, -2, +2 …); returns the row index per item. */
  C.packRows = function (items, gap, maxRows) {
    maxRows = Math.min(maxRows || 5, 7);
    var order = [0, -1, 1, -2, 2, -3, 3];
    var free = {};
    return items.map(function (it) {
      var need = Math.max(gap, it.span || 0);
      for (var k = 0; k < maxRows; k++) {
        var r = order[k];
        if (free[r] === undefined || it.x >= free[r]) { free[r] = it.x + need; return r; }
      }
      var best = 0, bx = Infinity;
      for (var j = 0; j < maxRows; j++) if (free[order[j]] < bx) { bx = free[order[j]]; best = order[j]; }
      free[best] = Math.max(free[best], it.x + gap);
      return best;
    });
  };

  /* Greedy label placement: items carry {x, y, w(px), h, pri, wt?, id?}. Highest priority first;
     a label is kept if its box does not overlap any kept box (and stays inside [0, W]).
     Optional obstacles {x0, x1, y0, y1, wt, id} are marks: a label avoids every mark
     heavier than its own (so landmark labels stay, and small labels never cover big marks). */
  C.placeLabels = function (items, W, obstacles) {
    var kept = [], obs = obstacles || [];
    function fits(it, bx) {
      if (bx.x0 < 2 || bx.x1 > W - 4) return false;
      for (var i = 0; i < kept.length; i++) {
        var k = kept[i];
        if (bx.x0 < k.x1 && bx.x1 > k.x0 && bx.y0 < k.y1 && bx.y1 > k.y0) return false;
      }
      for (var j = 0; j < obs.length; j++) {
        var o = obs[j];
        if (o.id === it.id || (o.wt || 0) <= (it.wt || 0)) continue;
        if (bx.x0 < o.x1 && bx.x1 > o.x0 && bx.y0 < o.y1 && bx.y1 > o.y0) return false;
      }
      return true;
    }
    var sorted = items.slice().sort(function (a, b) { return b.pri - a.pri; });
    sorted.forEach(function (it) {
      var y0 = it.y - it.h / 2, y1 = it.y + it.h / 2;
      var right = { x0: it.x, x1: it.x + it.w, y0: y0, y1: y1 };
      var left = { x0: it.x - it.w - it.flip, x1: it.x - it.flip, y0: y0, y1: y1 };
      /* right of the mark first; the left side when the right is taken or off the edge */
      if (fits(it, right)) { it.show = true; it.left = false; kept.push(right); }
      else if (it.flip !== undefined && fits(it, left)) { it.show = true; it.left = true; kept.push(left); }
      else it.show = false;
    });
    return items;
  };

  /* Search: every query word must match somewhere (title > who > text); title and who matches
     score higher. `extra(e)` may add searchable text such as the dimension and lane names.
     If no event matches every word, the closest partial matches are returned instead, flagged
     with result.partial = true. */
  C.search = function (events, q, limit, extra) {
    var words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    function run(all) {
      var out = [];
      events.forEach(function (e) {
        var t = e.t.toLowerCase(), who = (e.who || '').toLowerCase(),
          body = (e.s + ' ' + e.y + ' ' + e.d + ' ' + e.id + ' ' + (extra ? extra(e) : '')).toLowerCase();
        var score = 0, hits = 0;
        for (var i = 0; i < words.length; i++) {
          var w = words[i], sc = t.indexOf(w) === 0 ? 6 : t.indexOf(w) > 0 ? 4 : who.indexOf(w) >= 0 ? 2 : body.indexOf(w) >= 0 ? 1 : 0;
          if (!sc && all) return;
          if (sc) hits++;
          score += sc;
        }
        if (hits) out.push({ e: e, score: score + hits * 3 + e.w * 0.5 });
      });
      out.sort(function (a, b) { return b.score - a.score || b.e.yr - a.e.yr; });
      return out.slice(0, limit || 30).map(function (r) { return r.e; });
    }
    var res = run(true);
    if (!res.length && words.length > 1) { res = run(false); res.partial = res.length > 0; }
    return res;
  };

  /* Running maximum of a power's levels over time: [{yr, lvl, id}] steps for a stepped line. */
  C.powerSteps = function (by, power) {
    var pts = power.steps.map(function (s) { return { id: s[0], lvl: s[1], note: s[2], yr: by[s[0]] ? by[s[0]].yr : NaN }; })
      .filter(function (p) { return !isNaN(p.yr); })
      .sort(function (a, b) { return a.yr - b.yr; });
    var m = 0;
    pts.forEach(function (p) { m = Math.max(m, p.lvl); p.top = m; });
    return pts;
  };

  /* A position on an Archimedean spiral for u ∈ [0,1]: r = r0 + k·θ. */
  C.spiral = function (u, turns, r0, r1) {
    var th = u * turns * 2 * Math.PI;
    var r = r0 + (r1 - r0) * u;
    return { x: r * Math.cos(th - Math.PI / 2), y: r * Math.sin(th - Math.PI / 2), th: th, r: r };
  };

  C.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };

  g.TLC = C;
  if (typeof module !== 'undefined') module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
