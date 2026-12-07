#!/usr/bin/env node
/* Validates the timeline: data integrity, lineage order, superpowers and threads, page structure and
   the owner's standing rules (Sources & Further Reading is the last page; the appearance control is a
   palette icon with no text label). Exits non-zero on any error.   node tools/check.js */
'use strict';
const fs = require('fs'), path = require('path');
const { load, scriptsOf, ROOT } = require('./load');
const { TL, C, by, events, html } = load();

const errors = [], warns = [];
const err = (m) => errors.push(m), warn = (m) => warns.push(m);
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

/* ---- dimensions & lanes ---- */
const dimIds = new Set(TL.dims.map(d => d.id));
const slots = TL.dims.map(d => d.slot);
if (new Set(slots).size !== slots.length) err('two dimensions share a colour slot');
TL.dims.forEach(d => {
  ['id', 'name', 'short', 'glyph', 'blurb'].forEach(k => { if (!d[k]) err(`dimension ${d.id}: missing ${k}`); });
  const used = new Set(events.filter(e => e.dim === d.id).map(e => e.lane));
  d.lanes.forEach(l => { if (!used.has(l[0])) warn(`dimension ${d.id}: lane "${l[0]}" has no events`); });
});
if (new Set(TL.dims.map(d => d.glyph)).size !== TL.dims.length) err('two dimensions share a glyph (the colour-independent channel)');

/* ---- events ---- */
const seen = new Set();
const DATE = /^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/;
events.forEach(e => {
  const where = `event ${e.id || '(no id)'}`;
  if (!/^[a-z0-9][a-z0-9-]*$/.test(e.id || '')) err(`${where}: id must be lowercase letters, digits and hyphens`);
  if (seen.has(e.id)) err(`${where}: duplicate id`); seen.add(e.id);
  ['d', 't', 'who', 'lane', 'k', 's', 'y', 'src'].forEach(k => { if (!e[k] || typeof e[k] !== 'string') err(`${where}: missing ${k}`); });
  if (!DATE.test(e.d)) err(`${where}: date "${e.d}" is not YYYY, YYYY-MM or YYYY-MM-DD`);
  if (e.yr > TL.now + 0.01) err(`${where}: dated after the edition (${e.d})`);
  if (!dimIds.has(e.dim)) err(`${where}: unknown dimension ${e.dim}`);
  else if (!TL.dims.find(d => d.id === e.dim).lanes.some(l => l[0] === e.lane)) err(`${where}: unknown lane ${e.dim}/${e.lane}`);
  if (![1, 2, 3].includes(e.w)) err(`${where}: weight must be 1, 2 or 3`);
  if (!TL.kinds[e.k]) err(`${where}: unknown kind ${e.k}`);
  if (!/^https?:\/\/[^\s"<>]+$/.test(e.src || '')) err(`${where}: source must be an http(s) URL`);
  /* incompleteideas.net (Sutton's own site) is served over http only */
  if (/^http:\/\//.test(e.src) && !/incompleteideas\.net/.test(e.src)) warn(`${where}: source is not https: ${e.src}`);
  if (!Array.isArray(e.from)) err(`${where}: from must be an array`);
  (e.from || []).forEach(f => {
    if (!by[f]) err(`${where}: built on unknown id "${f}"`);
    else if (f === e.id) err(`${where}: built on itself`);
    else if (Math.floor(by[f].yr) > Math.floor(e.yr)) err(`${where} (${e.d}) is built on a later moment ${f} (${by[f].d})`);
  });
  if (e.t && e.t.length > 70) warn(`${where}: title longer than 70 characters`);
});
/* lineage must be acyclic */
const state = {};
function visit(id, stack) {
  if (state[id] === 2) return; if (state[id] === 1) { err(`lineage cycle: ${stack.concat(id).join(' → ')}`); return; }
  state[id] = 1; (by[id].from || []).forEach(f => by[f] && visit(f, stack.concat(id))); state[id] = 2;
}
events.forEach(e => visit(e.id, []));
const roots = events.filter(e => !e.from.length && !(e.to || []).length);
if (roots.length) warn(`${roots.length} moments are not linked to anything: ${roots.map(e => e.id).join(', ')}`);

/* ---- superpowers ---- */
if (!Array.isArray(TL.levels) || TL.levels.length !== 6) err('TL.levels must have six levels (0–5)');
const pids = new Set();
TL.powers.forEach(p => {
  if (pids.has(p.id)) err(`power ${p.id}: duplicate id`); pids.add(p.id);
  ['name', 'sym', 'q', 'now'].forEach(k => { if (!p[k]) err(`power ${p.id}: missing ${k}`); });
  if (!p.steps.length) err(`power ${p.id}: no steps`);
  p.steps.forEach(s => {
    if (!by[s[0]]) err(`power ${p.id}: step refers to unknown event ${s[0]}`);
    if (!(s[1] >= 0 && s[1] <= 5)) err(`power ${p.id}: level ${s[1]} out of range`);
    if (!s[2]) err(`power ${p.id}: step ${s[0]} has no note`);
  });
});

/* ---- story threads ---- */
TL.threads.forEach(t => {
  t.ids.forEach((id, i) => {
    if (!by[id]) err(`thread ${t.id}: unknown event ${id}`);
    else if (i && by[t.ids[i - 1]] && by[t.ids[i - 1]].yr > by[id].yr) err(`thread ${t.id}: ${id} is out of chronological order`);
  });
});

/* ---- pages & standing rules ---- */
const scripts = scriptsOf(html);
fs.readdirSync(path.join(ROOT, 'assets/data')).filter(f => f.endsWith('.js')).forEach(f => {
  if (!scripts.includes('assets/data/' + f)) err(`index.html does not load assets/data/${f}`);
});
scripts.forEach(s => { if (!fs.existsSync(path.join(ROOT, s))) err(`index.html loads missing ${s}`); });
function paletteRule(page, src) {
  const m = src.match(/<button[^>]*id="prefsOpen"[^>]*>([\s\S]*?)<\/button>/);
  if (!m) { err(`${page}: no appearance button (#prefsOpen)`); return; }
  if (!/class="palette-ic"/.test(m[1])) err(`${page}: the appearance button must be the paint-palette icon (class palette-ic)`);
  const text = m[1].replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').trim();
  if (text) err(`${page}: the appearance button must be icon only — found text "${text}"`);
  if (/>\s*Aa\s*</.test(src)) err(`${page}: never use "Aa" for the appearance control`);
}
paletteRule('index.html', html);
const src = read('sources.html');
paletteRule('sources.html', src);
if (!/<h1>Sources &amp; Further Reading<\/h1>/.test(src)) err('sources.html must be titled “Sources & Further Reading”');
/* the last page: the sources link is the last internal page link in the header */
const headerLinks = [...html.match(/<header[\s\S]*?<\/header>/)[0].matchAll(/<a [^>]*href="([^"]+)"/g)].map(m => m[1]).filter(h => !/^https?:/.test(h) && h !== './');
if (headerLinks[headerLinks.length - 1] !== 'sources.html') err('Sources & Further Reading must be the last page linked from the header');
events.forEach(e => { if (!src.includes(C.esc(e.src))) err(`sources.html does not list the source of ${e.id}`); });
const llms = read('llms.txt');
if (!llms.startsWith('# AI Timeline')) err('llms.txt must start with the site title');

/* ---- hash routes must not collide with reserved names ---- */
const reserved = ['settings', 'sidebar', 'customize', 'upgrade', 'downloads'];
events.forEach(e => { if (reserved.includes(e.id) || e.id.startsWith('comment-')) err(`event id ${e.id} collides with a reserved hash`); });

warns.forEach(w => console.log('  warn  ' + w));
errors.forEach(e => console.log('  ERROR ' + e));
console.log(`${events.length} events · ${TL.dims.length} dimensions · ${TL.powers.length} superpowers · ${TL.threads.length} threads · ${events.reduce((n, e) => n + e.from.length, 0)} lineage links`);
if (errors.length) { console.log(`✗ ${errors.length} error(s)`); process.exit(1); }
console.log('✓ all checks passed' + (warns.length ? ` (${warns.length} warning(s))` : ''));
