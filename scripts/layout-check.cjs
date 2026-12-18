// Farm tab layout: the field and its "+ New row" button never overlap Harvest all / Water all / Sell, at several screen sizes
// and farm sizes, after the action buttons and hint appear. Headless, muted Chromium.
// Usage: node scripts/layout-check.cjs <folder containing node_modules/playwright> [outdir]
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
}).listen(5467, async () => {
  const S = await import('../js/sim.js');
  const b = await chromium.launch({ args: ['--mute-audio'] });
  const res = []; let fail = 0;
  try {
    const sizes = [[375, 812, true], [390, 664, true], [1280, 800, false], [1366, 768, false], [1280, 720, false], [1920, 1080, false]];
    for (const rows of [2, 5, 8]) for (const [w, h, touch] of sizes) {
      // a farm with `rows` rows, ripe and dry crops everywhere so Harvest all and Water all both show
      const st = S.newState(Date.now()); st.tut = 99; st.coins = 1e6; st.upg.basket = 1; st.upg.can = 1;
      while (st.level < 20) S.addXp(st, S.xpNeed(st) - st.xp);
      while (st.rows < rows) st.rows++;
      st.cols = rows >= 5 ? 5 : st.cols;
      for (let r = 0; r < st.rows; r++) for (let c = 0; c < st.cols; c++) st.tiles[r * 6 + c] = { c: 'carrot', p: r % 2 ? 1 : 0.5, w: 0 };
      st.lastSeen = Date.now(); st.ev = [];
      const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
      await ctx.addInitScript((j) => { if (!sessionStorage.getItem('staged')) { localStorage.setItem('tiny-farm:save', j); sessionStorage.setItem('staged', '1'); } }, S.serialize(st));
      const p = await ctx.newPage();
      const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto('http://127.0.0.1:5467' + BASE);
      if (await p.locator('#startBtn').isVisible()) await p.locator('#startBtn').click();
      await p.waitForTimeout(500);
      if (!(await p.locator('#modal').isHidden())) await p.locator('#modalCard [data-k="0"]').click();
      await p.waitForTimeout(900);
      const m = await p.evaluate(() => {
        const r = (id) => { const e = document.getElementById(id); return e && !e.hidden && e.offsetParent ? e.getBoundingClientRect() : null; };
        const acts = ['harvestAll', 'waterAll', 'sellQuick'].map(r).filter(Boolean), top = Math.min(...acts.map(a => a.top));
        const fieldBottom = Math.max(document.getElementById('field').getBoundingClientRect().bottom, r('buyRow') ? r('buyRow').bottom : 0);
        const fr = document.getElementById('field').getBoundingClientRect(), yard = r('yard');
        return { acts: acts.length, gap: Math.round(top - fieldBottom), topGap: yard ? Math.round(fr.top - yard.bottom) : null, ts: getComputedStyle(document.getElementById('field')).getPropertyValue('--ts') };
      });
      const ok = m.gap >= 0 && (m.topGap === null || m.topGap >= 0) && !errs.length;
      if (!ok) { fail++; await p.screenshot({ path: `${OUT}/layout-${rows}r-${w}x${h}.png` }); }
      res.push(`${rows} rows ${w}x${h}: gap ${m.gap}px above buttons, top ${m.topGap}, tile ${m.ts}, ${m.acts} buttons${ok ? '' : '  <-- OVERLAP'}`);
      await ctx.close();
    }
  } catch (e) { res.push(String(e.stack || e)); fail++; }
  await b.close(); srv.close();
  console.log(res.join('\n'));
  console.log(fail ? 'FAIL ' + fail : 'PASS');
  process.exit(fail ? 1 : 0);
});
