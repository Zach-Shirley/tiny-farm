// Checks a deployed copy in headless, muted Chromium: first taps, offline return, service worker, errors.
// Usage: node scripts/live.cjs <folder with node_modules/playwright> [url]
const path = require('path');
const { chromium } = require(require.resolve('playwright', { paths: [path.resolve(process.argv[2])] }));
const URL = process.argv[3] || 'https://zach-shirley.github.io/tiny-farm/';
(async () => {
  const b = await chromium.launch({ args: ['--mute-audio'] });
  const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL); await p.click('#startBtn'); await p.waitForTimeout(300);
  for (const i of [0, 0, 0, 1, 2, 6, 7, 8]) { const bx = await p.locator(`.tile[data-i="${i}"]`).boundingBox(); await p.touchscreen.tap(bx.x + bx.width / 2, bx.y + bx.height / 2); }
  const first = await p.evaluate(() => ({ ...window.__farm.s.stats, coins: window.__farm.s.coins }));
  // pretend we left 3 hours ago with a helper hired
  await p.evaluate(() => { const { s, S } = window.__farm; s.coins += 2000; S.addXp(s, 200); S.hireHelper(s, 0, 'turnip'); window.__farm.save(); });
  await p.close();
  const q = await ctx.newPage(); q.on('pageerror', e => errs.push(e.message));
  await q.goto(URL);   // not started yet, so it won't save over the edit
  await q.evaluate(() => { const o = JSON.parse(localStorage.getItem('tiny-farm:save')); o.lastSeen -= 3 * 3600 * 1000; localStorage.setItem('tiny-farm:save', JSON.stringify(o)); });
  await q.reload(); await q.click('#startBtn'); await q.waitForTimeout(400);
  const modal = await q.evaluate(() => !document.getElementById('modal').hidden && document.getElementById('modalCard').innerText);
  const sw = await q.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()));
  console.log(JSON.stringify({ first: { harvested: first.harvested, planted: first.planted, watered: first.watered, coins: first.coins }, modal, sw, errs }, null, 1));
  await b.close();
})();
