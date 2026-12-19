// Tester follow-ups: the Festival dialog's "Show me" opens the Village at the Heirloom seeds card; the kitchen says which
// ingredients a village order is holding; Welcome back says when the feed bin ran empty. Headless, muted Chromium.
// Usage: node scripts/ux-check.cjs <folder containing node_modules/playwright> [outdir]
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
}).listen(5468, async () => {
  const S = await import('../js/sim.js'), D = await import('../js/data.js');
  const b = await chromium.launch({ args: ['--mute-audio'] });
  const res = {}; let fail = 0;
  const open = async (st, name, vp, touch) => {
    const ctx = await b.newContext({ viewport: vp, hasTouch: touch, isMobile: touch });
    await ctx.addInitScript((j) => { if (!sessionStorage.getItem('staged')) { localStorage.setItem('tiny-farm:save', j); sessionStorage.setItem('staged', '1'); } }, S.serialize(st));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto('http://127.0.0.1:5468' + BASE);
    if (await p.locator('#startBtn').isVisible()) await p.locator('#startBtn').click();
    await p.waitForTimeout(500);
    return { ctx, p, errs };
  };
  const champ = () => { const st = S.newState(Date.now()); st.tut = 99; st.coins = 1e6; while (st.level < 22) S.addXp(st, S.xpNeed(st) - st.xp); st.ev = []; st.lastSeen = Date.now(); return st; };
  try {
    for (const [name, vp, touch] of [['mobile', { width: 375, height: 812 }, true], ['desktop', { width: 1280, height: 800 }, false]]) {
      const r = res[name] = {};
      // 1. Festival dialog -> Show me
      { const st = champ(); st.hearts = 200;
        for (const pr of D.PROJECTS) { if (pr.id !== 'festival') { st.proj[pr.id].done = true; continue; } const ps = st.proj[pr.id]; ps.coins = pr.coins; for (const [k, n] of Object.entries(pr.items)) ps.items[k] = n; }
        st.proj.festival.items.honey--; st.inv.honey = 1;
        const { ctx, p, errs } = await open(st, name, vp, touch);
        await p.evaluate(() => { const { s, S } = window.__farm; S.deliverProject(s, 'festival'); });
        await p.waitForTimeout(1500);
        const btns = await p.locator('#modalCard [data-k]').allInnerTexts();
        await p.locator('#modalCard [data-k="0"]').click(); await p.waitForTimeout(900);
        r.festival = await p.evaluate(() => { const el = document.getElementById('heirTitle'); const b = el && el.getBoundingClientRect(); return { tab: window.__farm.s && document.querySelector('#tab-village.active') ? 'village' : 'other', top: b ? Math.round(b.top) : null, inView: !!b && b.top >= 0 && b.top < innerHeight - 120 }; });
        r.festival.buttons = btns;
        await p.screenshot({ path: `${OUT}/${name}-showme.png` });
        if (!(btns[0] === 'Show me' && r.festival.tab === 'village' && r.festival.inView && !errs.length)) fail++;
        r.festival.errs = errs; await ctx.close(); }
      // 2. Kitchen: bread on a stove, the only 3 wheat held by a village order
      { const st = champ(); st.inv = { wheat: 3 }; for (const pr of D.PROJECTS) st.proj[pr.id].done = true;
        const { ctx, p, errs } = await open(st, name, vp, touch);
        await p.evaluate(() => { const { s } = window.__farm; const { S } = window.__farm; let n = 0; while (!s.orders.length && n++ < 120) S.tick(s, 1); s.orders.length = 1; s.orders[0].items = { wheat: 3 }; s.inv = { wheat: 3 }; s.feed = 50; s.kitchen.slots[0] = { r: 'bread', left: 0, rep: true }; });
        await p.locator('#tabs [data-tab="barn"]').click(); await p.waitForTimeout(900);
        const txt = await p.locator('#barnList').innerText();
        r.kitchen = { held: /Held for a village order or project: 3 Wheat/.test(txt), stove: (txt.match(/Stove 1[^\n]*\n?[^\n]*/) || [''])[0].slice(0, 120) };
        await p.screenshot({ path: `${OUT}/${name}-held.png` });
        if (!r.kitchen.held || errs.length) fail++;
        r.kitchen.errs = errs; await ctx.close(); }
      // 4. Fill up and Collect everything confirm with a toast; order items are named; tapping a seed explains its badge
      { const st = champ(); st.animals.chicken.n = 3; st.feed = 0; st.ani = st.ani || {};
        const { ctx, p, errs } = await open(st, name, vp, touch);
        await p.evaluate(() => { const { s, S } = window.__farm; s.feed = 30; S.tick(s, 200); window.__toasts = []; new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) window.__toasts.push(n.textContent); }).observe(document.getElementById('toasts'), { childList: true }); });
        const tap = async (sel) => { for (let i = 0; ; i++) try { const l = p.locator(sel).first(); if (touch) await l.tap({ timeout: 3000 }); else await l.click({ timeout: 3000 }); break; } catch (e) { if (i >= 4) throw e; } await p.waitForTimeout(200); };
        await tap('#tabs [data-tab="animals"]'); await p.waitForTimeout(700);
        await tap('[data-act="collectAll"]'); await tap('[data-act="feedFill"]'); await p.waitForTimeout(300);
        const toasts = await p.evaluate(() => window.__toasts);
        await tap('#tabs [data-tab="village"]'); await p.waitForTimeout(700);
        const order = await p.locator('#villageList .card.order .need').first().innerText().catch(() => '');
        await tap('#tabs [data-tab="farm"]'); await p.waitForTimeout(500);
        const seeds = await p.evaluate(() => { const { s, S } = window.__farm; const c = S.unlockedCrops(s); return { thr: (c.find(x => S.thrives(s, x)) || {}).id, off: (c.find(x => S.offSeason(s, x)) || {}).id }; });
        const hints = {};
        for (const k of ['thr', 'off']) if (seeds[k]) { await tap(`[data-seed="${seeds[k]}"]`); hints[k] = await p.locator('#hint').innerText(); }
        r.confirm = { collect: toasts.some(x => /Collected/.test(x)), fill: toasts.some(x => /Feed bin filled/.test(x)), order, hints };
        if (!(r.confirm.collect && r.confirm.fill && /[A-Za-z]/.test(order) && (!seeds.thr || /thrives/.test(hints.thr)) && (!seeds.off || /out of season/.test(hints.off)) && !errs.length)) fail++;
        r.confirm.errs = errs; await ctx.close(); }
      // 5. Crab pots say what they hold and "Collect N fish"; Barn buttons say "Sell 1" / "Sell all"
      { const st = champ(); st.pond.pots = 2; st.pond.held = { perch: 3, trout: 1 }; st.inv = { carrot: 5 };
        const { ctx, p, errs } = await open(st, name, vp, touch);
        await p.evaluate(() => { window.__toasts = []; new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) window.__toasts.push(n.textContent); }).observe(document.getElementById('toasts'), { childList: true }); });
        const tap = async (sel) => { for (let i = 0; ; i++) try { const l = p.locator(sel).first(); if (touch) await l.tap({ timeout: 3000 }); else await l.click({ timeout: 3000 }); break; } catch (e) { if (i >= 4) throw e; } await p.waitForTimeout(200); };
        await tap('#tabs [data-tab="pond"]'); await p.waitForTimeout(700);
        const potBtn = await p.locator('[data-act="emptyPots"]').innerText();
        const potTxt = await p.locator('#pondList').innerText();
        await p.screenshot({ path: `${OUT}/${name}-pots.png` });
        await tap('[data-act="emptyPots"]'); await p.waitForTimeout(300);
        const toasts = await p.evaluate(() => window.__toasts);
        await tap('#tabs [data-tab="barn"]'); await p.waitForTimeout(700);
        const sellBtns = await p.locator('#barnList .inv button').allInnerTexts();
        await p.screenshot({ path: `${OUT}/${name}-barnbtns.png` });
        r.labels = { potBtn, potNames: /Perch/i.test(potTxt), toast: toasts.some(x => /crab pots/.test(x)), sellBtns: sellBtns.slice(0, 2) };
        if (!(potBtn === 'Collect 4 fish' && r.labels.potNames && r.labels.toast && sellBtns.includes('Sell 1') && sellBtns.includes('Sell all') && !errs.length)) fail++;
        r.labels.errs = errs; await ctx.close(); }
      // 3. Welcome back with an empty feed bin
      { const st = champ(); st.animals.chicken.n = 3; st.feed = 2; st.lastSeen = Date.now() - 3600e3;
        const { ctx, p, errs } = await open(st, name, vp, touch);
        const txt = await p.locator('#modalCard').innerText().catch(() => '');
        r.away = { feedLine: /feed bin ran empty/.test(txt), feed: await p.evaluate(() => window.__farm.s.feed) };
        if (!r.away.feedLine || errs.length) fail++;
        r.away.errs = errs; await ctx.close(); }
    }
  } catch (e) { res.error = String(e.stack || e); fail++; }
  await b.close(); srv.close();
  console.log(JSON.stringify(res, null, 1));
  console.log(fail ? 'FAIL ' + fail : 'PASS');
  process.exit(fail ? 1 : 0);
});
