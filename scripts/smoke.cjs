// Serves the game under /play/tiny-farm/ and plays it in headless, muted Chromium.
// Usage: node scripts/smoke.cjs <folder containing node_modules/playwright> [outdir]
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
}).listen(5461, async () => {
  const b = await chromium.launch({ args: ['--mute-audio'] });
  const res = {};
  try {
    for (const [name, vp, touch] of [['mobile', { width: 375, height: 812 }, true], ['desktop', { width: 1280, height: 800 }, false]]) {
      const ctx = await b.newContext({ viewport: vp, hasTouch: touch, isMobile: touch });
      const p = await ctx.newPage();
      const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
      await p.goto('http://127.0.0.1:5461' + BASE);
      await p.screenshot({ path: `${OUT}/${name}-0-start.png` });
      await p.click('#startBtn');
      await p.waitForTimeout(400);
      // first minute: harvest the ripe turnip, plant, water, sell
      const tap = async (sel) => { const bx = await p.locator(sel).boundingBox(); if (touch) await p.touchscreen.tap(bx.x + bx.width / 2, bx.y + bx.height / 2); else await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2); };
      await tap('.tile[data-i="0"]');
      await tap('.tile[data-i="0"]');           // plant
      await tap('.tile[data-i="0"]');           // water
      await tap('.tile[data-i="6"]');           // plant row 2
      await p.waitForTimeout(300);
      await p.screenshot({ path: `${OUT}/${name}-1-farm.png` });
      const st1 = await p.evaluate(() => { const s = window.__farm.s; return { harvested: s.stats.harvested, planted: s.stats.planted, watered: s.stats.watered, inv: s.inv, coins: s.coins, hint: document.getElementById('hint').textContent }; });
      await tap('#sellQuick');
      const coinsAfterSell = await p.evaluate(() => window.__farm.s.coins);
      // fast-forward an hour of play through the rules to see later screens
      await p.evaluate(() => { const { s, S, D } = window.__farm; s.coins += 50000; S.addXp(s, 6000); S.buyRow(s); S.buyRow(s); S.buyCol(s); S.hireHelper(s, 0, 'carrot'); S.buyAnimal(s, 'chicken'); S.buyAnimal(s, 'chicken'); S.buyUpgrade(s, 'basket'); s.inv.wheat = 12; S.cook(s, 0, 'bread'); s.coins += 50000; S.buyUpgrade(s, 'greenhouse'); S.plant(s, 1, 'tomato'); s.coins += 200000; for (const d of D.DECOR.slice(0, 5)) S.buyDecor(s, d.id); S.catchUp(s, 900); s.proj.festival.done = true; S.tick(s, 1); s.inv[s.fair.item] = s.fair.tiers[0] + 2; });
      await p.waitForTimeout(500);
      await p.screenshot({ path: `${OUT}/${name}-2-later.png` });
      for (const t of ['animals', 'village', 'shop', 'barn']) {
        await tap(`#tabs [data-tab="${t}"]`); await p.waitForTimeout(350);
        await p.screenshot({ path: `${OUT}/${name}-3-${t}.png` });
      }
      await tap('#tabs [data-tab="farm"]');
      await tap('#pauseBtn'); const pausedT = await p.evaluate(() => window.__farm.s.t); await p.waitForTimeout(700);
      const stillT = await p.evaluate(() => window.__farm.s.t); await tap('#resumeBtn');
      // save survives reload
      await p.evaluate(() => window.__farm.save());
      const before = await p.evaluate(() => window.__farm.s.coins);
      await p.reload(); await p.click('#startBtn'); await p.waitForTimeout(300);
      const after = await p.evaluate(() => window.__farm.s.coins);
      const sw = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      const fair = await p.evaluate(() => { const { s, S } = window.__farm; const g = S.deliverFair(s); return { item: s.fair.item, tiers: s.fair.tiers, gave: g, ribbons: s.ribbons, orderBorn: s.orders.every(o => typeof o.born === 'number') }; });
      const gate = await p.evaluate(() => { const { s, S } = window.__farm; s.visitTimer = 0; S.tick(s, 1); const v = s.visitors[0]; if (v && v.want) s.inv[v.want] = (s.inv[v.want] || 0) + v.q; const before = s.stats.visitors; const ok = S.serveVisitor(s, 0); return { charm: S.charm(s), decor: Object.keys(s.decor).length, served: ok && s.stats.visitors === before + 1, cards: Object.keys(s.cards).length, yard: !document.getElementById('yard').hidden, yardDecor: document.querySelectorAll('#yard .dec').length }; });
      await p.evaluate(() => { const { s, S, D } = window.__farm; S.addXp(s, 1e7); s.coins += 1e9; for (const d of D.DECOR) S.buyDecor(s, d.id); s.visitTimer = 0; S.tick(s, 1); s.visitTimer = 0; S.tick(s, 1); });
      await p.waitForTimeout(600);
      await p.screenshot({ path: `${OUT}/${name}-4-alldecor.png` });
      const yard = await p.evaluate(() => {
        const y = document.getElementById('yard').getBoundingClientRect(), r = [...document.querySelectorAll('#yard .dec, #yard .vis')].map(e => e.getBoundingClientRect());
        let overlap = 0, outside = 0;
        for (let i = 0; i < r.length; i++) { if (r[i].left < y.left - 1 || r[i].right > y.right + 1 || r[i].top < y.top - 1 || r[i].bottom > y.bottom + 1) outside++; for (let j = i + 1; j < r.length; j++) if (r[i].left < r[j].right - 1 && r[j].left < r[i].right - 1 && r[i].top < r[j].bottom - 1 && r[j].top < r[i].bottom - 1) overlap++; }
        const { s, S } = window.__farm; const sum = S.catchUp(s, 3 * 3600);
        return { items: r.length, overlap, outside, decSize: Math.round(r[0].width), away: { came: sum.visitorsCame, waiting: sum.visitorsWaiting, missed: sum.visitorsMissed, gifts: sum.gifts } };
      });
      // weather: find a spring shower, then winter, and look at each
      const wx = {};
      for (const [want, shot] of [['rain', 'rain'], ['snow', 'snow'], ['sun', 'sun']]) {
        wx[want] = await p.evaluate((want) => { const { s, S, D } = window.__farm; const base = Math.ceil(s.t / (4 * D.SEASON_LEN)) * 4 * D.SEASON_LEN;
          for (let t = base; t < base + 4 * D.SEASON_LEN; t += 5) { s.t = t; if (S.weather(s) === want) { const i = s.tiles.findIndex((x, k) => x.c && x.p < 1 && S.unlocked(s, k)); if (i >= 0) s.tiles[i].w = 0; S.tick(s, 1); return { t, wet: i < 0 || S.isMoist(s, s.tiles[i]) }; } }
          return null; }, want);
        await p.waitForTimeout(500);
        wx[want].overlay = await p.evaluate(() => document.getElementById('weather').className);
        await p.screenshot({ path: `${OUT}/${name}-5-${shot}.png` });
      }
      // orchard: plant through the menu, grow it up in summer, pick through the button
      const orch = {};
      await p.click('[data-tab="animals"]'); await p.waitForTimeout(600);
      await p.locator('#animalsList [data-act="treeMenu"]').first().click(); await p.waitForTimeout(200);
      await p.locator('#modal [data-plant="apple"]').click(); await p.waitForTimeout(200);
      orch.planted = await p.evaluate(() => window.__farm.s.orchard.trees[0]?.k);
      await p.evaluate(() => { const { s, S, D } = window.__farm; s.t = Math.ceil(s.t / (4 * D.SEASON_LEN)) * 4 * D.SEASON_LEN + D.SEASON_LEN; for (let k = 0; k < 160; k++) S.tick(s, 5); });
      await p.waitForTimeout(700);
      await p.screenshot({ path: `${OUT}/${name}-6-orchard.png` });
      orch.store = await p.evaluate(() => window.__farm.s.orchard.trees[0].store);
      await p.locator('#animalsList [data-act="pick"]').first().click(); await p.waitForTimeout(200);
      orch.picked = await p.evaluate(() => window.__farm.s.inv.apple || 0);
      orch.scrollW = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      await p.click('[data-tab="barn"]'); await p.waitForTimeout(700);
      await p.screenshot({ path: `${OUT}/${name}-7-barn.png`, fullPage: true });
      orch.idleCards = await p.evaluate(() => document.querySelectorAll('#barnList .recipes').length);
      await p.click('[data-tab="farm"]'); await p.waitForTimeout(300);
      // pond: tap too soon, then wait for the bite and reel in; set a crab pot and let it catch
      const pond = {};
      await p.click('[data-tab="pond"]'); await p.waitForTimeout(400);
      await tap('#castBtn'); await p.waitForTimeout(300); await tap('#castBtn');
      pond.early = await p.locator('.fishMsg').innerText();
      const f0 = await p.evaluate(() => window.__farm.s.stats.fish);
      await tap('#castBtn');
      await p.waitForFunction(() => document.getElementById('castBtn').textContent === 'Reel in!', null, { timeout: 12000 });
      await tap('#pondTap');
      pond.caught = (await p.evaluate(() => window.__farm.s.stats.fish)) - f0;
      pond.msg = await p.locator('.fishMsg').innerText();
      await p.waitForTimeout(250);
      pond.bitesShown = ((await p.locator('#pondList').innerText()).match(/(\d+) \/ 30 bites/) || [])[1];
      pond.bitesState = await p.evaluate(() => window.__farm.S.bitesLeft(window.__farm.s));
      await p.screenshot({ path: `${OUT}/${name}-8-pond.png` });
      await p.locator('#pondList [data-act="pot"]').click(); await p.waitForTimeout(200);
      await p.evaluate(() => { const { s, S } = window.__farm; for (let k = 0; k < 60; k++) S.tick(s, 5); });
      await p.waitForTimeout(700);
      await p.locator('#pondList [data-act="emptyPots"]').click(); await p.waitForTimeout(200);
      pond.pots = await p.evaluate(() => window.__farm.s.pond.pots);
      pond.afterPots = (await p.evaluate(() => window.__farm.s.stats.fish)) - f0;
      pond.scrollW = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      await p.screenshot({ path: `${OUT}/${name}-9-pondlist.png`, fullPage: true });
      await p.click('[data-tab="farm"]'); await p.waitForTimeout(300);
      const stages = await p.evaluate(() => [...document.querySelectorAll('.tile.sway')].length + ' swaying, ' + document.querySelectorAll('.tile svg.pl').length + ' plants');
      res[name] = { pond, orch, wx, stages, yard, gate, fair, st1, coinsAfterSell, pauseFroze: pausedT === stillT, savedCoins: before, reloadedCoins: after, scrollW: sw, errs };
      await ctx.close();
    }
  } catch (e) { res.error = e.stack; }
  console.log(JSON.stringify(res, null, 1));
  await b.close(); srv.close();
});
