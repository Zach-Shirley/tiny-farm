// Generation 2 -> 3 through the UI: hosts the Festival faster than generation 1 (record toast), shows the Family record card
// (heirloom crops, Festival times), passes the farm on past 25 seeds (Golden Squash toast) and reloads. Headless, muted Chromium.
// Usage: node scripts/heir-check.cjs <folder containing node_modules/playwright> [outdir]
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
}).listen(5466, async () => {
  const b = await chromium.launch({ args: ['--mute-audio'] });
  const res = {}; let fail = 0;
  try {
    for (const [name, vp, touch] of [['mobile', { width: 375, height: 812 }, true], ['desktop', { width: 1280, height: 800 }, false]]) {
      const ctx = await b.newContext({ viewport: vp, hasTouch: touch, isMobile: touch });
      const p = await ctx.newPage();
      const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
      await p.goto('http://127.0.0.1:5466' + BASE);
      await p.click('#startBtn'); await p.waitForTimeout(300);
      const click = async (sel) => { for (let i = 0; ; i++) try { const l = p.locator(sel).first(); if (touch) await l.tap({ timeout: 3000 }); else await l.click({ timeout: 3000 }); break; } catch (e) { if (i >= 4) throw e; } await p.waitForTimeout(150); };
      const tab = async (t) => { await click(`#tabs [data-tab="${t}"]`); await p.waitForTimeout(650); };
      const closeModal = async () => { if (!(await p.locator('#modal').isHidden())) await click('#modalCard [data-k="0"]'); await p.waitForTimeout(300); };
      await p.evaluate(() => { window.__toasts = []; new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) window.__toasts.push(n.textContent); }).observe(document.getElementById('toasts'), { childList: true }); });
      // generation 2 with 24 heirloom seeds, 3h into the generation, everything but the Festival done and the Festival paid for
      await p.evaluate(() => { const { s, S, D } = window.__farm;
        s.gen = 2; s.heir = 24; s.genYear = 0; s.stats.fest = [{ gen: 1, t: 15210 }]; s.t = 3 * 3600; s.coins = 2e6; S.addXp(s, 3e5);
        s.genStart = s.stats.earned; s.stats.earned += 4e6; s.hearts = 200;
        for (const p of D.PROJECTS) { if (p.id !== 'festival') { s.proj[p.id].done = true; continue; } const st = s.proj[p.id]; st.coins = p.coins; for (const [k, n] of Object.entries(p.items)) st.items[k] = n; }
        s.proj.festival.items.honey -= 1; s.inv.honey = (s.inv.honey || 0) + 1; S.tick(s, 1); S.deliverProject(s, 'festival'); });
      await p.locator('#modalCard [data-k]').first().waitFor({ state: 'visible', timeout: 8000 }).catch(() => {}); await p.waitForTimeout(200); await closeModal();
      const recToast = (await p.evaluate(() => window.__toasts)).find(t => t.includes('Harvest Festival')) || '';
      await tab('village');
      const fam = p.locator('#villageList .card', { has: p.locator('.heirCrops') }).first();
      await fam.scrollIntoViewIfNeeded().catch(() => {});
      await p.screenshot({ path: `${OUT}/${name}-family.png` });
      const famInfo = await p.evaluate(() => ({ crops: document.querySelectorAll('.heirCrops .hc').length, locked: document.querySelectorAll('.heirCrops .hc.lock').length, rec: document.querySelector('.festRec')?.textContent || '' }));
      await click('[data-act="passOn"]'); await p.waitForTimeout(300);
      await click('#modalCard [data-k="1"]'); await p.waitForTimeout(700);
      const passToast = (await p.evaluate(() => window.__toasts)).find(t => t.includes('Generation 3')) || '';
      await p.screenshot({ path: `${OUT}/${name}-gen3.png` });
      const st = () => p.evaluate(() => { const s = window.__farm.s; return { gen: s.gen, heir: s.heir, level: s.level, fest: (s.stats.fest || []).length, quicker: !!s.ach.quicker }; });
      const after = await st();
      await p.reload(); await p.waitForTimeout(400); if (await p.locator('#startBtn').isVisible()) await click('#startBtn');
      await p.waitForTimeout(500); await closeModal();
      const reloaded = await st();
      const r = { recToast, famInfo, passToast, after, reloaded, errs };
      r.ok = /faster than generation 1/.test(recToast) && famInfo.crops === 3 && famInfo.locked === 1 && /Gen 1/.test(famInfo.rec) && /Gen 2/.test(famInfo.rec)
        && /Golden Squash/.test(passToast) && after.gen === 3 && after.heir === 30 && after.fest === 2 && after.quicker && reloaded.gen === 3 && reloaded.heir === 30 && reloaded.fest === 2 && !errs.length;
      if (!r.ok) fail++;
      res[name] = r;
      await ctx.close();
    }
  } catch (e) { res.error = String(e.stack || e); fail++; }
  await b.close(); srv.close();
  console.log(JSON.stringify(res, null, 1));
  console.log(fail ? 'FAIL ' + fail : 'PASS');
  process.exit(fail ? 1 : 0);
});
