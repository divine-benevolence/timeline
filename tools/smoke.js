#!/usr/bin/env node
/* Browser smoke test: serves the site, opens every view and tab on a laptop and a phone, selects a
   moment, searches, changes the theme — and fails on any console error.   node tools/smoke.js
   Needs Playwright with Chromium (npm i playwright && npx playwright install chromium). */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain', '.svg': 'image/svg+xml' };

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(0, r));
  const base = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const problems = [];
  async function run(name, viewport, steps) {
    const page = await browser.newPage({ viewport, hasTouch: viewport.width < 700 });
    page.on('pageerror', e => problems.push(`${name}: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) problems.push(`${name}: console: ${m.text()}`); });
    page.on('requestfailed', r => { if (!/fonts\.(googleapis|gstatic)/.test(r.url())) problems.push(`${name}: failed request ${r.url()}`); });
    await page.goto(base, { waitUntil: 'load' });
    await page.waitForSelector('#vLoom .mark', { state: 'attached' });
    for (const [label, fn] of steps) {
      try { await fn(page); } catch (e) { problems.push(`${name}: ${label}: ${e.message.split('\n')[0]}`); }
    }
    await page.close();
  }
  const views = ['loom', 'spiral', 'story', 'chron'];
  const tabs = ['all', 'models', 'agents', 'powers', 'llm', 'vision', 'rl', 'ml', 'science', 'compute', 'politics'];
  const steps = [
    ['loom has marks and lane labels', async p => { if ((await p.locator('#vLoom .mark').count()) < 100) throw new Error('too few marks'); if ((await p.locator('#vLoom .ll').count()) !== 9) throw new Error('expected 9 lanes'); }],
    ['select a moment', async p => { await p.locator('#vLoom .mark[data-id="transformer"]').dispatchEvent('pointerdown', { pointerId: 1, clientX: 0, clientY: 0 }); await p.evaluate(() => TLApp.open('transformer')); await p.waitForSelector('#drawer:not([hidden]) h2'); if (!(await p.locator('#vLoom svg.dim').count())) throw new Error('lineage not highlighted'); }],
    ['trace on the loom', async p => { await p.click('#drawer [data-act="trace"]'); }],
    ['every tab in every view', async p => {
      for (const v of views) {
        await p.evaluate(v => TLApp.setView(v), v);
        for (const t of tabs) { await p.evaluate(t => TLApp.setTab(t), t); await p.waitForTimeout(20); }
        await p.evaluate(() => TLApp.setTab('all'));
      }
    }],
    ['story plays', async p => { await p.evaluate(() => TLApp.setView('story')); await p.click('#stNext'); await p.click('#stPlay'); await p.click('#stPlay'); }],
    ['how we got here', async p => { await p.evaluate(() => { TLApp.open('claude-code'); }); await p.click('#drawer [data-act="story"]'); if (!(await p.locator('#stSrc').inputValue()).startsWith('lin:')) throw new Error('lineage story not selected'); }],
    ['search', async p => { await p.evaluate(() => TLApp.setView('loom')); await p.keyboard.press('Escape'); await p.keyboard.press('/'); await p.keyboard.type('alexnet'); await p.keyboard.press('Enter'); await p.waitForSelector('#drawer:not([hidden])'); if (!(await p.locator('#drawer h2').textContent()).includes('AlexNet')) throw new Error('search did not open AlexNet'); }],
    ['themes', async p => { await p.click('#prefsOpen'); for (const l of ['archive', 'neon', 'phosphor', 'auto']) await p.click(`.looks [data-v="${l}"]`); await p.keyboard.press('Escape'); }],
    ['hash route', async p => { await p.goto(base + '#e-gpt3'); await p.waitForSelector('#drawer:not([hidden]) h2'); }]
  ];
  await run('laptop', { width: 1440, height: 900 }, steps);
  await run('phone', { width: 390, height: 844 }, steps);
  const sp = await browser.newPage();
  sp.on('pageerror', e => problems.push('sources: ' + e.message));
  await sp.goto(base + 'sources.html'); await sp.click('#prefsOpen'); await sp.click('.looks [data-v="light"]');
  await browser.close(); server.close();
  if (problems.length) { problems.forEach(p => console.log('  ' + p)); console.log(`✗ ${problems.length} problem(s)`); process.exit(1); }
  console.log('✓ smoke test passed: every view and tab on a laptop and a phone, drawer, story, search, themes, sources page');
})().catch(e => { console.error(e); process.exit(1); });
