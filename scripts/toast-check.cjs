// Levels up from staged saves (one XP short of levels 6, 9 and 11) by tapping a ripe crop, and records the
// unlock toast: its text, and how long it stays on screen before anything replaces it. Headless, muted Chromium.
// Usage: node scripts/toast-check.cjs <folder containing node_modules/playwright> [outdir]
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require(require.resolve('playwright', { paths: [path.resolve(process.argv[2])] }));
const OUT = process.argv[3] || 'shots';
const ROOT = path.resolve(__dirname, '..'), BASE = '/play/tiny-farm/';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
fs.mkdirSync(OUT, { recursive: true });
const EXPECT = { 6: ['Ducks', 'crab pots'], 9: ['Goats', 'orchard'], 11: ['Goat Cheese recipe'] };
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]);
  if (!u.startsWith(BASE)) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(BASE.length) || 'index.html');
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(ROOT, 'index.html');
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(5465, async () => {
  const S = await import('../js/sim.js');
  const b = await chromium.launch({ args: ['--mute-audio'] });
  const res = {}; let fail = 0;
  try {
    for (const [name, vp, touch] of [['mobile', { width: 375, height: 812 }, true], ['desktop', { width: 1280, height: 800 }, false]]) {
      for (const L of [6, 9, 11]) {
        // staged save: level L-1, one XP short, a ripe turnip on the first tile, every earlier achievement already earned
        const st = S.newState(Date.now());
        while (st.level < L - 1) S.addXp(st, S.xpNeed(st) - st.xp);
        st.xp = S.xpNeed(st) - 1; st.coins = 5000; st.tut = 99; st.tiles[0] = { c: 'turnip', p: 1, w: 0 };
        S.checkAch(st); st.ev = []; st.lastSeen = Date.now();
        const ctx = await b.newContext({ viewport: vp, hasTouch: touch, isMobile: touch });
        await ctx.addInitScript((j) => { if (!sessionStorage.getItem('staged')) { localStorage.setItem('tiny-farm:save', j); sessionStorage.setItem('staged', '1'); } }, S.serialize(st));
        const p = await ctx.newPage();
        const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
        await p.goto('http://127.0.0.1:5465' + BASE);
        if (await p.locator('#startBtn').isVisible()) await p.locator('#startBtn').click();
        await p.waitForTimeout(400);
        if (!(await p.locator('#modal').isHidden())) await p.locator('#modalCard [data-k="0"]').click();
        await p.evaluate(() => { window.__toasts = []; new MutationObserver(ms => { for (const m of ms) { for (const n of m.addedNodes) window.__toasts.push({ t: performance.now(), add: n.textContent }); for (const n of m.removedNodes) window.__toasts.push({ t: performance.now(), del: n.textContent }); } }).observe(document.getElementById('toasts'), { childList: true }); });
        const tile = p.locator('.tile[data-i="0"]');
        if (touch) await tile.tap(); else await tile.click();
        await p.waitForTimeout(250);
        await p.screenshot({ path: `${OUT}/${name}-L${L}.png` });
        await p.waitForTimeout(6000);
        const log = await p.evaluate(() => window.__toasts);
        const lv = log.find(x => x.add && x.add.startsWith('Level ' + L));
        const gone = lv && log.find(x => x.del && x.del === lv.add);
        const queued = await p.evaluate(() => window.__toasts.filter(x => x.add && x.add.startsWith('🏅')).length);
        const r = { queuedAchShown: queued, level: await p.evaluate(() => window.__farm.s.level), text: lv ? lv.add.replace(/\n/g, ' ') : null, shownMs: lv && gone ? Math.round(gone.t - lv.t) : null, others: log.filter(x => x.add && x !== lv).map(x => x.add.slice(0, 40)) };
        r.ok = !!lv && EXPECT[L].every(w => lv.add.includes(w)) && !/Sheeps/.test(lv.add) && (r.shownMs === null || r.shownMs >= 3500) && !errs.length;
        if (!r.ok) fail++;
        r.errs = errs; res[`${name} L${L}`] = r;
        await ctx.close();
      }
    }
  } catch (e) { res.error = String(e.stack || e); fail++; }
  await b.close(); srv.close();
  console.log(JSON.stringify(res, null, 1));
  console.log(fail ? 'FAIL ' + fail : 'PASS');
  process.exit(fail ? 1 : 0);
});
