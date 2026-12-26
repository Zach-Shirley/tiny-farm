// Time on the title screen counts as time away, Start pays it once, a wiped farm stays wiped, and blocked storage still loads.
// Usage: node scripts/title-check.cjs <folder containing node_modules/playwright>
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require(require.resolve('playwright', { paths: [path.resolve(process.argv[2])] }));
const ROOT = path.resolve(__dirname, '..'), KEY = 'tiny-farm:save';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0, '127.0.0.1', async () => {
  const URL = `http://127.0.0.1:${srv.address().port}/`;
  const S = await import('../js/sim.js');
  const b = await chromium.launch({ args: ['--mute-audio'] });
  let fail = 0;
  const check = (name, ok, info = '') => { if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', name, info); };
  try {
    const t0 = Date.now(), st = S.newState(t0); st.tut = 99; st.coins = 777; st.ev = []; st.lastSeen = t0;
    const ctx = await b.newContext(), p = await ctx.newPage();
    await p.clock.install({ time: t0 });
    await p.route('**/seed', r => r.fulfill({ contentType: 'text/html', body: '' }));
    await p.goto(URL + 'seed');
    await p.evaluate(([k, j]) => localStorage.setItem(k, j), [KEY, S.serialize(st)]);
    await p.goto(URL);
    const seen = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null')?.lastSeen, KEY);
    await p.clock.runFor(12000);
    check('the title screen does not save', await seen() === t0);
    await p.clock.fastForward(2 * 3600e3);
    const before = await p.evaluate(() => window.__farm.s.t);
    await p.locator('#startBtn').click();
    const after = await p.evaluate(() => window.__farm.s.t), grew = after - before;
    check('Start pays the title time', grew > 3600, `${Math.round(grew)} s`);
    check('Start saves the farm', await seen() > t0 + 7e6);
    await p.evaluate(() => document.getElementById('startBtn').onclick());
    await p.clock.runFor(1000);
    const again = await p.evaluate(() => window.__farm.s.t) - after;
    check('it is not paid twice', again < 10, `${again.toFixed(1)} s`);
    // wipe, with the autosave running before the page has reloaded
    await p.evaluate(() => { document.getElementById('modal').hidden = true; const x = document.createElement('button'); x.dataset.act = 'reset'; document.querySelector('main').append(x); x.click(); });
    await p.evaluate(() => { document.querySelector('#modalCard [data-k="1"]').click(); window.__farm.save(); }).catch(() => {});
    await p.waitForLoadState();
    await p.waitForFunction(() => window.__farm);
    check('a wiped farm stays wiped', await p.evaluate(() => window.__farm.s.coins) !== 777 && await seen() === undefined);
    const q = await b.newPage(), errs = []; q.on('pageerror', e => errs.push(e.message));
    await q.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }));
    await q.goto(URL); await q.locator('#startBtn').click(); await q.locator('#muteBtn').click();
    check('blocked storage still plays', await q.locator('#app').isVisible() && !errs.length, errs.join('; '));
  } catch (e) { fail++; console.log('FAIL', e.message); }
  await b.close(); srv.close(); process.exit(fail ? 1 : 0);
});
