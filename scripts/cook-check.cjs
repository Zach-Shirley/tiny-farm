// Cooks the pond, orchard and barn-tier dishes through the page's own buttons (headless, muted Chromium).
// Ingredients come from the game's sources: crab pots emptied with the Pond tab button, fruit and animal goods
// gathered with "Collect everything". Each dish is started with its recipe button, cooked, then sold from the Barn.
// Usage: node scripts/cook-check.cjs <folder containing node_modules/playwright> [outdir]
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require(require.resolve('playwright', { paths: [path.resolve(process.argv[2])] }));
const OUT = process.argv[3] || 'shots';
const ROOT = path.resolve(__dirname, '..'), BASE = '/play/tiny-farm/';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
fs.mkdirSync(OUT, { recursive: true });
const DISHES = ['stew', 'fishpie', 'cobbler', 'custard', 'goatcheese', 'scarf'];
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]);
  if (!u.startsWith(BASE)) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(BASE.length) || 'index.html');
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(ROOT, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(5462, async () => {
  const b = await chromium.launch({ args: ['--mute-audio'] });
  const res = {}; let fail = 0;
  try {
    for (const [name, vp, touch] of [['mobile', { width: 375, height: 812 }, true], ['desktop', { width: 1280, height: 800 }, false]]) {
      const ctx = await b.newContext({ viewport: vp, hasTouch: touch, isMobile: touch });
      const p = await ctx.newPage();
      const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
      await p.goto('http://127.0.0.1:5462' + BASE);
      await p.click('#startBtn'); await p.waitForTimeout(300);
      const click = async (sel) => { for (let i = 0; ; i++) try { const l = p.locator(sel).first(); if (touch) await l.tap({ timeout: 3000 }); else await l.click({ timeout: 3000 }); break; } catch (e) { if (i >= 4) throw e; } await p.waitForTimeout(120); };
      const retry = async (f) => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i >= 4) throw e; await p.waitForTimeout(100); } };
      const tab = async (t) => { await click(`#tabs [data-tab="${t}"]`); await p.waitForTimeout(650); };
      // a level-19 farm in summer with the sources in place (nothing in the barn yet)
      await p.evaluate(() => { const { s, S, D } = window.__farm; s.t = D.SEASON_LEN + 10; s.coins = 5e6; S.addXp(s, 400000);
        for (const a of ['cow', 'bee', 'sheep', 'duck', 'goat', 'alpaca']) S.buyAnimal(s, a);
        s.upg.stove = 2; s.pond.pots = 3; s.pond.held = { perch: 3, trout: 2 };
        s.orchard.plots = 1; s.orchard.trees[0] = { k: 'peach', age: 99999, store: 2, timer: 0 };
        s.animals.cow.store = 2; s.animals.bee.store = 1; s.animals.sheep.store = 2; s.animals.duck.store = 3; s.animals.goat.store = 3; s.animals.alpaca.store = 1;
        s.feed = S.feedCap(s); s.inv = { potato: 4, wheat: 2, garlic: 0 }; delete s.inv.garlic; s.orders = []; s.visitors = []; for (const k of Object.keys(s.proj)) s.proj[k].done = true; });
      await tab('pond'); await click('[data-act="emptyPots"]');
      await tab('animals'); await click('[data-act="collectAll"]');
      const inv0 = await p.evaluate(() => ({ ...window.__farm.s.inv }));
      res[name] = { inv0, dishes: {} };
      await tab('barn');
      for (const id of DISHES) {
        const r = { };
        const btnSel = `[data-act="cook"][data-arg$=":${id}"]`;
        r.button = await p.locator(btnSel).count() ? !(await p.locator(btnSel).first().isDisabled()) : 'missing';
        if (r.button !== true) { res[name].dishes[id] = r; fail++; continue; }
        await click(btnSel);
        r.stoveCard = (await p.locator('#barnList').innerText()).includes(await p.evaluate((d) => window.__farm.D.PRODUCTS[d].name, id));
        const k = await p.evaluate((d) => window.__farm.s.kitchen.slots.findIndex(x => x.r === d), id);
        const rep = p.locator(`input[data-act="cookRep"][data-arg="${k}"]`);
        if (await rep.count() && await rep.isChecked()) await click(`input[data-act="cookRep"][data-arg="${k}"]`);
        await p.evaluate((d) => { const { s, S } = window.__farm; S.tick(s, S.RECIPE[d].time + 1); s.orders = []; s.orderTimer = 1e9; s.visitors = []; }, id);
        await p.waitForTimeout(650);
        r.inBarn = await p.evaluate((d) => window.__farm.s.inv[d] || 0, id);
        r.listed = (await p.locator('#barnList').innerText()).includes(await p.evaluate((d) => window.__farm.D.PRODUCTS[d].name, id));
        if (!(r.inBarn === 1 && r.listed && r.stoveCard)) fail++;
        res[name].dishes[id] = r;
      }
      await p.screenshot({ path: `${OUT}/${name}-cooked.png`, fullPage: false });
      const before = await p.evaluate(() => window.__farm.s.coins);
      await click('[data-act="sellAll"]').catch(() => {});
      res[name].soldFor = (await p.evaluate(() => window.__farm.s.coins)) - before;
      await tab('animals'); await p.evaluate(() => { const { s, D } = window.__farm; s.t = 3 * D.SEASON_LEN + 5; }); await p.waitForTimeout(650);
      res[name].duckWinterNote = (await p.locator('#animalsList').innerText()).includes('Resting until spring');
      await retry(() => p.locator('#animalsList .card', { hasText: 'Duck House' }).first().scrollIntoViewIfNeeded());
      await p.screenshot({ path: `${OUT}/${name}-animals-winter.png` });
      for (const h of ['Goat Shed', 'Paddock']) await retry(() => p.locator('#animalsList .card', { hasText: h }).first().screenshot({ path: `${OUT}/${name}-${h.split(' ')[0].toLowerCase()}.png` }));
      res[name].errs = errs; if (errs.length) fail++;
      await ctx.close();
    }
  } catch (e) { res.error = String(e.stack || e); fail++; }
  await b.close(); srv.close();
  console.log(JSON.stringify(res, null, 1));
  console.log(fail ? 'FAIL ' + fail : 'PASS');
  process.exit(fail ? 1 : 0);
});
