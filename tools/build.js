#!/usr/bin/env node
/* Generates sources.html ("Sources & Further Reading", always the last page) and llms.txt from the
   timeline data. Run after changing any data file.   node tools/build.js [--check]
   --check: regenerate in memory and fail if the files on disk are out of date. */
'use strict';
const fs = require('fs'), path = require('path');
const { load, ROOT } = require('./load');
const { TL, C, V, by, events } = load();

const SITE = 'https://divine-benevolence.github.io/timeline/';
const esc = C.esc;
function glyph(dim, size) {
  const d = TL.dims.find(x => x.id === dim);
  return `<svg class="g" width="${size}" height="${size}" viewBox="-9 -9 18 18" aria-hidden="true"><path d="${V.glyphPath(d.glyph, 6)}" style="fill:var(--c-${dim})"/></svg>`;
}

/* General references and further reading — not tied to a single moment. */
const GENERAL = [
  ['Timelines and datasets', [
    ['https://ai-timeline.org/', 'AI Timeline (ai-timeline.org)', 'An interactive timeline of modern AI milestones; the starting point and inspiration for this project.'],
    ['https://en.wikipedia.org/wiki/Timeline_of_artificial_intelligence', 'Timeline of artificial intelligence — Wikipedia', 'A long, citation-rich list from antiquity to the present; used to cross-check dates.'],
    ['https://en.wikipedia.org/wiki/Timeline_of_machine_learning', 'Timeline of machine learning — Wikipedia', 'Classical machine learning milestones; cross-check for the Machine Learning thread.'],
    ['https://en.wikipedia.org/wiki/History_of_artificial_intelligence', 'History of artificial intelligence — Wikipedia', 'Narrative history of the field, the AI winters and the funding cycles.'],
    ['https://epoch.ai/data/notable-ai-models', 'Epoch AI — Notable AI Models', 'Database of training compute, parameters and dates for notable models.'],
    ['https://hai.stanford.edu/ai-index', 'Stanford HAI — The AI Index Report', 'Annual report on AI research, industry, policy and public opinion.'],
    ['https://ourworldindata.org/artificial-intelligence', 'Our World in Data — Artificial Intelligence', 'Charts of compute, capability and investment over time.']
  ]],
  ['Books and long reads', [
    ['https://people.idsia.ch/~juergen/deep-learning-history.html', 'Jürgen Schmidhuber — Annotated History of Modern AI and Deep Learning', 'A heavily referenced history with an emphasis on early priority.'],
    ['https://ai.stanford.edu/~nilsson/QAI/qai.pdf', 'Nils J. Nilsson — The Quest for Artificial Intelligence (2009)', 'The standard history of AI’s first half-century, by one of its builders.'],
    ['https://aima.cs.berkeley.edu/', 'Stuart Russell & Peter Norvig — Artificial Intelligence: A Modern Approach', 'The textbook that defined agents as the unit of AI.'],
    ['https://www.deeplearningbook.org/', 'Ian Goodfellow, Yoshua Bengio & Aaron Courville — Deep Learning (2016)', 'The reference text for the deep learning era.'],
    ['http://incompleteideas.net/book/the-book-2nd.html', 'Richard Sutton & Andrew Barto — Reinforcement Learning: An Introduction (2nd ed., 2018)', 'The field’s textbook, free online.'],
    ['https://lilianweng.github.io/posts/2023-06-23-agent/', 'Lilian Weng — LLM Powered Autonomous Agents (2023)', 'A clear map of planning, memory and tool use in early LLM agents.']
  ]],
  ['Similar timeline projects on GitHub', [
    ['https://github.com/jam3scampbell/AI-timeline', 'jam3scampbell/AI-timeline', 'Interactive timeline of AI history.'],
    ['https://github.com/NHLOCAL/AiTimeline', 'NHLOCAL/AiTimeline', 'Tracking the evolution of artificial intelligence.'],
    ['https://github.com/archinetai/audio-ai-timeline', 'archinetai/audio-ai-timeline', 'A timeline of AI models for audio generation, starting in 2023.'],
    ['https://github.com/Vaibhavs10/2024-ai-timeline', 'Vaibhavs10/2024-ai-timeline', 'A month-by-month timeline of 2024 model releases (a 2025 edition followed).'],
    ['https://github.com/mrrhq/ai-timeline', 'mrrhq/ai-timeline', 'Key moments in text-to-image, text-to-video and large language models.']
  ]],
  ['Type and tools used to build this site', [
    ['https://github.com/IBM/plex', 'IBM Plex', 'IBM Plex Sans and Plex Mono, the interface and date faces.'],
    ['https://github.com/adobe-fonts/source-serif', 'Source Serif', 'Source Serif 4, the reading face.'],
    ['https://fonts.google.com/', 'Google Fonts', 'Serves the three typefaces.']
  ]]
];

function sourcesHtml() {
  const urls = new Set(events.map(e => e.src));
  GENERAL.forEach(g => g[1].forEach(r => urls.add(r[0])));
  const dimSections = TL.dims.map(d => {
    const list = events.filter(e => e.dim === d.id);
    return `
    <h2 id="s-${d.id}">${glyph(d.id, 16)}${esc(d.name)} <small>${list.length} moments</small></h2>
    <ul class="refs">
${list.map(e => `      <li><time datetime="${esc(e.d)}">${esc(C.fmtDate(e.d))}</time><span><b><a class="ev-l" href="./#e-${esc(e.id)}">${esc(e.t)}</a></b> — ${esc(e.who)}<br><a href="${esc(e.src)}" rel="noopener">${esc(e.src)}</a></span></li>`).join('\n')}
    </ul>`;
  }).join('\n');
  const general = GENERAL.map(([h, list]) => `
    <h2>${esc(h)}</h2>
    <ul class="gen">
${list.map(r => `      <li><a href="${esc(r[0])}" rel="noopener"><b>${esc(r[1])}</b></a><span>${esc(r[2])}</span></li>`).join('\n')}
    </ul>`).join('\n');
  const palette = '<svg class="palette-ic" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path class="pi-body" d="M12 3.2c-5 0-9 3.7-9 8.4 0 4.3 3.4 7.9 7.7 8.2 1.4.1 2.2-.8 2.2-1.8 0-.6-.3-1-.6-1.4-.3-.4-.5-.8-.5-1.3 0-1 .8-1.7 1.8-1.7h2.2c2.9 0 5.2-2.2 5.2-5 0-3.9-4-7.4-9-7.4z"/><circle class="pi-d1" cx="7.6" cy="11.3" r="1.45"/><circle class="pi-d2" cx="10.2" cy="7.4" r="1.45"/><circle class="pi-d3" cx="14.6" cy="7.2" r="1.45"/><circle class="pi-d4" cx="17.4" cy="10.6" r="1.45"/></svg>';
  const idx = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const prePaint = idx.match(/<script>\s*\/\* Apply appearance preferences[\s\S]*?<\/script>/)[0];
  const favicon = idx.match(/<link rel="icon"[^>]*>/)[0];
  const fonts = idx.match(/<link rel="preconnect" href="https:\/\/fonts.googleapis.com">[\s\S]*?<link href="https:\/\/fonts.googleapis.com[^>]*>/)[0];
  const prefsPop = idx.match(/<div class="pop" id="prefs"[\s\S]*?<\/p>\s*<\/div>/)[0];
  return `<!DOCTYPE html>
<!-- Generated by tools/build.js from assets/data — do not edit by hand. -->
<html lang="en" data-look="observatory" data-accent="auto" data-size="m" data-motion="full">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Sources & Further Reading — AI Timeline</title>
  <meta name="claude:search" content="The sources behind the AI Timeline: each of ${events.length} moments linked to the paper, announcement or law it was checked against, grouped by dimension, plus general references, books and similar timeline projects. A bibliography and reference list.">
  <meta name="description" content="Every source behind the AI Timeline: ${events.length} moments, each linked to the paper, announcement, law or record it was checked against, plus general references and similar projects.">
  <meta property="og:title" content="Sources behind the AI Timeline">
  <link rel="canonical" href="https://divine-benevolence.github.io/timeline/sources.html">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Karamjot Singh">
  <meta property="og:url" content="https://divine-benevolence.github.io/timeline/sources.html">
  <meta property="og:image" content="https://divine-benevolence.github.io/timeline/assets/social.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="author" content="Karamjot Singh">
  <meta name="theme-color" content="#0b1020">
  ${favicon}
  ${prePaint}
  ${fonts}
  <link rel="stylesheet" href="assets/css/tl.css">
</head>
<body class="is-page">
  <header class="bar">
    <a class="brand" href="./" aria-label="AI Timeline — back to the loom">
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><rect width="32" height="32" rx="8" fill="var(--panel2)"/><path d="M4 10h24M4 16h24M4 22h24" stroke="var(--line)" stroke-width="2"/><path d="M7 22C13 22 12 10 18 10S24 16 27 16" fill="none" stroke="var(--acc)" stroke-width="2.4" stroke-linecap="round"/><circle cx="7" cy="22" r="2.6" fill="var(--c-agents)"/><circle cx="18" cy="10" r="2.6" fill="var(--c-llm)"/><circle cx="27" cy="16" r="2.6" fill="var(--c-models)"/></svg>
      <span class="brand-w">AI <b>Timeline</b></span>
      <span class="brand-s">back to the loom</span>
    </a>
    <button class="ibtn" id="prefsOpen" title="Appearance" aria-label="Appearance: theme, accent, text size, motion" aria-controls="prefs" aria-expanded="false" aria-haspopup="dialog">
      ${palette}
    </button>
    <a class="ibtn" href="https://divine-benevolence.github.io/" rel="noopener" title="All guides at divine-benevolence.github.io" aria-label="All guides at divine-benevolence.github.io"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5M6.5 10v9h4.2v-5h2.6v5h4.2v-9" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linejoin="round" stroke-linecap="round"/></svg></a>
  </header>

  <main class="page" id="main">
    <h1>Sources &amp; Further Reading</h1>
    <p class="lede">Every moment on the loom links to the source it was checked against: the paper, the official announcement, the law or the record. All ${events.length} are listed here by dimension, after the general references and the similar projects that shaped this one. ${urls.size} distinct sources in all. Edition of ${esc(TL.edition)}.</p>
    <nav class="toc" aria-label="Sections">${TL.dims.map(d => `<a href="#s-${d.id}">${glyph(d.id, 12)}${esc(d.short)}</a>`).join('')}</nav>

    <h2>How this timeline was made</h2>
    <ul class="gen">
      <li><b>Dates</b><span>Each moment carries the most precise date the source supports: a day for announcements and releases, a month or a year for older work. Papers are dated by first public release (often a preprint), not by conference.</span></li>
      <li><b>Lineage</b><span>The “built on” links are editorial: they record the earlier moments a source cites or that historians credit as direct prerequisites. They are a reading of the record, not a citation graph.</span></li>
      <li><b>Superpowers</b><span>The six levels — Absent, Glimmer, Toy, Useful, Expert, Frontier — and the moment each power moved are our judgement, made from the sources below. Treat them as a map, not a measurement.</span></li>
      <li><b>2025–2026</b><span>Recent moments were checked against the organisations’ own announcements wherever possible. Where a figure is contested or later revised, the text says so.</span></li>
    </ul>
${general}
${dimSections}
    <p class="lede" style="margin-top:40px">Found a wrong date or a missing moment? Each event lives in one data file in <code>assets/data/</code>; see the README for how to add one.</p>
    <footer><p><a class="fb-btn" href="https://github.com/divine-benevolence/timeline/issues/new?title=Feedback%3A%20AI%20Timeline%2C%20Sources&amp;body=Page%3A%20https%3A//divine-benevolence.github.io/timeline/sources.html%0A%0AWhat%20is%20wrong%2C%20unclear%20or%20missing%3F%0A%0A" target="_blank" rel="noopener">Give feedback on this page</a></p></footer>
  </main>

  <div class="scrim" id="scrim" hidden></div>
  ${prefsPop}
  <script src="assets/js/tl-prefs.js"></script>
  <script src="assets/js/footbar.js" defer></script>
</body>
</html>
`;
}

function llmsTxt() {
  const L = [];
  L.push('# AI Timeline — every thread that led here', '');
  L.push(`> The definitive AI timeline, woven across ${TL.dims.length} dimensions — ${TL.dims.map(d => d.name).join(', ')} — with the lineage that connects ${events.length} moments and the ${TL.powers.length} superpowers they unlocked. Edition of ${TL.edition}.`, '');
  L.push(`An interactive timeline at ${SITE} with five views: the Loom (every dimension as a lane across an accelerating time axis, with lineage threads), the Spiral, Story (curated paths played one moment at a time), the Chronicle (the full list) and Superpowers (each ability's level over time). Each moment below lists its date, title, who, what happened, why it mattered, the earlier moments it was built on (by id) and its source. Open any moment at ${SITE}#e-<id>. Every source is also listed at ${SITE}sources.html.`, '');
  L.push('## Story threads', '');
  TL.threads.forEach(t => L.push(`- ${t.name}: ${t.blurb} Path: ${t.ids.join(' → ')}`));
  L.push('', '## Superpowers', '', `Levels: ${TL.levels.map((l, i) => i + ' ' + l).join(', ')}.`, '');
  TL.powers.forEach(p => {
    const steps = C.powerSteps(by, p);
    L.push(`- ${p.name} (${p.q}) Now: ${p.now} Steps: ${steps.map(s => `${by[s.id].d} ${s.id} → ${TL.levels[s.lvl]}`).join('; ')}.`);
  });
  TL.dims.forEach(d => {
    const list = events.filter(e => e.dim === d.id);
    L.push('', `## ${d.name} (${list.length})`, '', d.blurb, '');
    list.forEach(e => {
      const lane = (d.lanes.find(l => l[0] === e.lane) || [])[1];
      L.push(`- ${e.d} · [${e.t}](${SITE}#e-${e.id}) — ${e.who}. ${lane} · ${TL.kinds[e.k] || e.k}. ${e.s} Why it mattered: ${e.y}${e.from.length ? ' Built on: ' + e.from.join(', ') + '.' : ''} Source: ${e.src} (id: ${e.id})`);
    });
  });
  L.push('', '## Optional', '', `- [Sources & Further Reading](${SITE}sources.html): every source, by dimension, plus general references.`, '');
  return L.join('\n');
}

const outputs = { 'sources.html': sourcesHtml(), 'llms.txt': llmsTxt() };
const check = process.argv.includes('--check');
let stale = 0;
for (const [f, content] of Object.entries(outputs)) {
  const p = path.join(ROOT, f);
  const cur = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
  if (check) { if (cur !== content) { console.error(`✗ ${f} is out of date — run: node tools/build.js`); stale++; } else console.log(`✓ ${f} is current`); }
  else { fs.writeFileSync(p, content); console.log(`wrote ${f} (${content.length} bytes)`); }
}
if (stale) process.exit(1);
