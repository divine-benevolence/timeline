/* Loads the timeline data and core functions into a sandbox, in the order index.html loads them. */
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = path.join(__dirname, '..');

function scriptsOf(html) {
  return [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
}
function load() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const files = scriptsOf(html).filter(f => f.startsWith('assets/data/') || f === 'assets/js/tl-core.js' || f === 'assets/js/tl-views.js');
  const ctx = { console };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  const TL = ctx.TL, C = ctx.TLC, V = ctx.TLV;
  const by = C.index(TL.events);
  const events = TL.events.slice().sort((a, b) => a.yr - b.yr || b.w - a.w);
  return { TL, C, V, by, events, files, html, ROOT };
}
module.exports = { load, scriptsOf, ROOT };
