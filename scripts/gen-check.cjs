// Passes the farm on to the next generation through the Village tab (headless, muted Chromium), then reloads.
// Usage: node scripts/gen-check.cjs <folder containing node_modules/playwright> [outdir]
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require(require.resolve('playwright', { paths: [path.resolve(process.argv[2])] }));
const OUT = process.argv[3] || 'shots';
const ROOT = path.resolve(__dirname, '..'), BASE = '/play/tiny-farm/';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
fs.mkdirSync(OUT, { recursive: true });
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]);
  if (!u.startsWith(BASE)) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(BASE.length) || 'index.html');
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(ROOT, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(5464, async () => {
  const b = await chromium.launch({ args: ['--mute-audio'] });
  const res = {}; let fail = 0;
  try {
    for (const [name, vp, touch] of [['mobile', { width: 375, height: 812 }, true], ['desktop', { width: 1280, height: 800 }, false]]) {
      const ctx = await b.newContext({ viewport: vp, hasTouch: touch, isMobile: touch });
      const p = await ctx.newPage();
      const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
      await p.goto('http://127.0.0.1:5464' + BASE);
      await p.click('#startBtn'); await p.waitForTimeout(300);
      const click = async (sel) => { for (let i = 0; ; i++) try { const l = p.locator(sel).first(); if (touch) await l.tap({ timeout: 3000 }); else await l.click({ timeout: 3000 }); break; } catch (e) { if (i >= 4) throw e; } await p.waitForTimeout(150); };
      const tab = async (t) => { await click(`#tabs [data-tab="${t}"]`); await p.waitForTimeout(650); };
      // a champion farm: level 25, Festival hosted, 4M coins earned this generation
      await p.evaluate(() => { const { s, S } = window.__farm; s.coins = 2e6; S.addXp(s, 3e5); s.stats.earned = 4e6; s.ach.firstHarvest = 1; s.cards.millhaven = 3;
        for (const k of Object.keys(s.proj)) s.proj[k].done = true; S.buyRow(s); S.buyAnimal(s, 'chicken'); S.tick(s, 1); });
      await tab('village');
      const card = p.locator('#villageList .card', { hasText: 'next generation' }).first();
      res[name] = { card: await card.count() > 0 };
      await card.scrollIntoViewIfNeeded().catch(() => {});
      await p.screenshot({ path: `${OUT}/${name}-heir-card.png` });
      await click('[data-act="passOn"]');
      res[name].modal = !(await p.locator('#modal').isHidden());
      await p.screenshot({ path: `${OUT}/${name}-heir-modal.png` });
      await click('#modalCard [data-k="1"]');
      await p.waitForTimeout(700);
      const after = async () => p.evaluate(() => { const s = window.__farm.s; return { gen: s.gen, heir: s.heir, level: s.level, coins: s.coins, rows: s.rows, chickens: s.animals.chicken.n, fest: s.proj.festival.done, ach: !!s.ach.firstHarvest, cards: s.cards.millhaven, tiles: document.querySelectorAll('.tile').length }; });
      res[name].after = await after();
      await p.screenshot({ path: `${OUT}/${name}-gen2-farm.png` });
      await p.reload(); await p.waitForTimeout(400); if (await p.locator('#startBtn').isVisible()) await click('#startBtn');
      await p.waitForTimeout(500); const m = p.locator('#modal'); if (!(await m.isHidden())) await click('#modalCard [data-k="0"]');
      res[name].reloaded = await after();
      const a = res[name].after, rl = res[name].reloaded;
      if (!(res[name].card && res[name].modal && a.gen === 2 && a.heir === 6 && a.level === 1 && a.rows === 2 && !a.chickens && !a.fest && a.ach && a.cards === 3 && rl.gen === 2 && rl.heir === 6)) fail++;
      res[name].errs = errs; if (errs.length) fail++;
      await ctx.close();
    }
  } catch (e) { res.error = String(e.stack || e); fail++; }
  await b.close(); srv.close();
  console.log(JSON.stringify(res));
  console.log(fail ? 'FAIL ' + fail : 'PASS');
  process.exit(fail ? 1 : 0);
});
