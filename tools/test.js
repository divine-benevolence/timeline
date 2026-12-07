#!/usr/bin/env node
/* Tests for the pure functions in assets/js/tl-core.js.   node tools/test.js */
'use strict';
const assert = require('assert');
const { load } = require('./load');
const { TL, C, V, by, events } = load();
let n = 0;
function t(name, fn) { try { fn(); n++; } catch (e) { console.error('✗ ' + name + '\n  ' + e.message); process.exitCode = 1; } }
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

t('yearOf: year, month and day precision', () => {
  assert.strictEqual(C.yearOf('1763'), 1763.5);
  assert.ok(near(C.yearOf('2017-06'), 2017 + 5.5 / 12));
  assert.ok(near(C.yearOf('2022-11-30'), 2022 + 10 / 12 + 29 / 365));
});
t('fmtDate', () => {
  assert.strictEqual(C.fmtDate('1763'), '1763');
  assert.strictEqual(C.fmtDate('2017-06'), 'Jun 2017');
  assert.strictEqual(C.fmtDate('2017-06-12'), '12 Jun 2017');
});
t('scales map the domain to [0, 1], are monotonic and invertible', () => {
  ['accel', 'linear'].forEach(m => {
    const sc = C.makeScale(m, 1758, TL.now + 0.07, TL.now);
    assert.ok(near(sc.u(1758), 0) && near(sc.u(TL.now + 0.07), 1), m + ' ends');
    let prev = -Infinity;
    for (let y = 1760; y < 2027; y += 0.37) { const u = sc.u(y); assert.ok(u > prev, m + ' monotonic at ' + y); prev = u; assert.ok(near(sc.y(u), y, 1e-6), m + ' inverse at ' + y); }
  });
});
t('the accelerated scale gives recent years more room', () => {
  const sc = C.makeScale('accel', 1758, TL.now + 0.07, TL.now);
  const lastDecade = sc.u(TL.now) - sc.u(TL.now - 10), first50 = sc.u(1808) - sc.u(1758);
  assert.ok(lastDecade > 0.3, 'last decade ' + lastDecade.toFixed(2));
  assert.ok(lastDecade > first50 * 10);
});
t('ticks never crowd each other and stay on screen', () => {
  ['accel', 'linear'].forEach(m => {
    const sc = C.makeScale(m, 1758, TL.now + 0.07, TL.now);
    [[0, 1, 1400], [0.6, 0.9, 1200], [0.95, 1, 390], [0.3, 0.32, 800]].forEach(([lo, hi, W]) => {
      const ts = C.ticks(sc, lo, hi, W, 64);
      assert.ok(ts.length >= 2, `${m} ${lo}-${hi}: at least two ticks (got ${ts.length})`);
      for (let i = 1; i < ts.length; i++) assert.ok(ts[i].x - ts[i - 1].x >= 64 - 1e-6, `${m} ${lo}-${hi}: gap ${ts[i].x - ts[i - 1].x}`);
      ts.forEach(k => assert.ok(k.x >= -1 && k.x <= W + 1));
    });
  });
});
t('tick labels', () => {
  assert.strictEqual(C.tickLabel(2017, 1), '2017');
  assert.strictEqual(C.tickLabel(2024.5, 0.5), 'Jul 24');
  assert.strictEqual(C.tickLabel(2026, 0.5), '2026');
});
t('index adds forward links and decimal years', () => {
  assert.ok(by.transformer.to.includes('gpt1'));
  assert.ok(by.attention.to.includes('transformer'));
  assert.ok(events.every(e => typeof e.yr === 'number' && Array.isArray(e.to)));
});
t('lineage walks ancestors and descendants', () => {
  const L = C.lineage(by, 'transformer');
  assert.strictEqual(L.up.attention, 1);
  assert.ok(L.up.backprop > 1, 'backprop is a deeper ancestor');
  assert.ok(L.down.gpt1 === 1 && L.down.chatgpt > 1);
  assert.ok(!('transformer' in L.up) && !('transformer' in L.down));
});
t('storyOf returns a dated chain that ends at the event', () => {
  const ids = C.storyOf(by, 'chatgpt', 20);
  assert.ok(ids.length <= 20 && ids.includes('chatgpt') && ids.includes('transformer'));
  for (let i = 1; i < ids.length; i++) assert.ok(by[ids[i - 1]].yr <= by[ids[i]].yr);
});
t('packRows separates close marks and keeps label room', () => {
  const rows = C.packRows([{ x: 0 }, { x: 5 }, { x: 10 }, { x: 100 }], 13, 5);
  assert.deepStrictEqual(rows, [0, -1, 1, 0]);
  const r2 = C.packRows([{ x: 0, span: 80 }, { x: 40 }, { x: 90 }], 13, 3);
  assert.deepStrictEqual(r2, [0, -1, 0]);
});
t('placeLabels never overlaps kept labels and flips left at the edge', () => {
  const items = [];
  for (let i = 0; i < 60; i++) items.push({ id: 'a' + i, x: (i * 37) % 700, y: 20 + (i % 5) * 9, w: 60, h: 14, pri: i % 7, flip: 14 });
  C.placeLabels(items, 700);
  const kept = items.filter(i => i.show).map(i => i.left ? { x0: i.x - i.w - i.flip, x1: i.x - i.flip, y0: i.y - 7, y1: i.y + 7 } : { x0: i.x, x1: i.x + i.w, y0: i.y - 7, y1: i.y + 7 });
  assert.ok(kept.length > 5);
  for (let i = 0; i < kept.length; i++) for (let j = i + 1; j < kept.length; j++) {
    const a = kept[i], b = kept[j];
    assert.ok(!(a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0), 'overlap');
  }
  const edge = [{ x: 680, y: 10, w: 60, h: 14, pri: 1, flip: 14 }];
  C.placeLabels(edge, 700);
  assert.ok(edge[0].show && edge[0].left);
});
t('placeLabels: small labels avoid heavier marks, landmark labels do not', () => {
  const obs = [{ id: 'big', wt: 3, x0: 110, x1: 120, y0: 5, y1: 15 }];
  const small = [{ id: 's', wt: 1, x: 100, y: 10, w: 40, h: 14, pri: 1 }];
  C.placeLabels(small, 700, obs); assert.strictEqual(small[0].show, false);
  const big = [{ id: 'b', wt: 3, x: 100, y: 10, w: 40, h: 14, pri: 1 }];
  C.placeLabels(big, 700, obs); assert.strictEqual(big[0].show, true);
});
t('search ranks title matches first and falls back to partial matches', () => {
  assert.strictEqual(C.search(events, 'attention is all')[0].id, 'transformer');
  assert.ok(C.search(events, 'alexnet')[0].id === 'alexnet');
  const p = C.search(events, 'transformer zzzzqq');
  assert.ok(p.length && p.partial === true);
  assert.strictEqual(C.search(events, '   ').length, 0);
});
t('powerSteps is chronological with a running maximum', () => {
  TL.powers.forEach(p => {
    const st = C.powerSteps(by, p);
    assert.strictEqual(st.length, p.steps.length, p.id + ': every step resolves');
    for (let i = 1; i < st.length; i++) { assert.ok(st[i].yr >= st[i - 1].yr); assert.ok(st[i].top >= st[i - 1].top); }
  });
});
t('spiral radius grows linearly with u', () => {
  assert.ok(near(C.spiral(0, 3, 10, 110).r, 10) && near(C.spiral(1, 3, 10, 110).r, 110) && near(C.spiral(0.5, 3, 10, 110).r, 60));
});
t('every glyph renders a closed path', () => {
  TL.dims.forEach(d => { const p = V.glyphPath(d.glyph, 6); assert.ok(/^M/.test(p) && !/NaN/.test(p), d.glyph); });
});
t('esc escapes markup', () => { assert.strictEqual(C.esc('<a href="x">&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;'); });

console.log(process.exitCode ? '✗ some tests failed' : `✓ ${n} tests passed`);
