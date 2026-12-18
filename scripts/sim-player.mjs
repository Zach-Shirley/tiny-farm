// Simulated player: plays Tiny Farm through the real rules in js/sim.js and reports when milestones land.
// Usage: node scripts/sim-player.mjs [profile] [hours]
//   profile: mixed (20 min active, then a visit every 15 min) | active (checks every 3s, ~2 taps/s) | casual (checks every 20s) | idle (a visit every 10 min)
import * as S from '../js/sim.js';
import * as D from '../js/data.js';

const profile = process.argv[2] || 'active';
const hours = +(process.argv[3] || 5);
const P = { active: { every: 3, taps: 6 }, casual: { every: 20, taps: 20 }, idle: { every: 600, taps: 40 }, mixed: { every: 5, taps: 8 } }[profile];

const s = S.newState(+(process.env.SEED || 12345));
const log = [];
const mark = (what) => log.push([s.t, what]);
const seen = new Set();
let lastLevel = 1, expired = 0; const missedBy = {};

const GLASS = !process.env.NOGLASS;
const POND = !process.env.NOPOND;     // NOPOND=1: no crab pots (the v1.9 bot)
const ROD = +(process.env.ROD || 0);   // ROD=n: also fish with the rod for n seconds out of every minute of active play (85% reeled in)
const PAYBACK_H = +(process.env.PAYBACK_H || Infinity);   // PAYBACK_H=n: buy an animal only if its goods repay its price within n hours (default: buy greedily)
const ORCH = !process.env.NOORCH;     // NOORCH=1: ignore the orchard (the v1.8 bot)
const DECOR = !process.env.NODECOR;    // NODECOR=1: ignore decor and visitors (the v1.4 bot)
const DECOR_W = +(process.env.DECOR_W || 2);   // how much dearer decor looks than its price when choosing what to buy   // NOGLASS=1 reproduces the v1.3 bot, which ignored greenhouses
function effRate(c, glass = false) {   // coins per second per tile, watered when we can keep it wet
  const g = S.growMult(s, c, glass && GLASS) * D.WATER_MULT;
  return (S.sellPrice(s, c.id) - S.seedCost(s, c.id)) / (c.grow / g);
}
function bestCrop(maxCost = Infinity, glass = false) {
  let best = null, br = -1;
  for (const c of S.unlockedCrops(s)) {
    if (S.seedCost(s, c.id) > maxCost) continue;
    const r = effRate(c, glass); if (r > br) { br = r; best = c; }
  }
  return best || S.CROP.turnip;
}
function neededCrops() {   // crops wanted by orders or the current project, beyond stock
  const need = {};
  for (const o of s.orders) for (const [id, n] of Object.entries(o.items)) if (S.CROP[id]) need[id] = (need[id] || 0) + n;
  if (DECOR) for (const v of s.visitors) if (v.want && S.CROP[v.want]) need[v.want] = (need[v.want] || 0) + v.q;
  for (const p of D.PROJECTS) {
    const st = s.proj[p.id]; if (st.done || s.level < p.lvl) continue;
    for (const [id, n] of Object.entries(p.items)) if (S.CROP[id]) need[id] = (need[id] || 0) + n - (st.items[id] || 0);
    break;
  }
  if (s.fair && S.CROP[s.fair.item]) need[s.fair.item] = (need[s.fair.item] || 0) + S.fairNeed(s, s.fair.item);
  for (const id of Object.keys(need)) {
    let growing = 0; for (const t of s.tiles) if (t.c === id) growing++;
    need[id] -= (s.inv[id] || 0) + growing; if (need[id] <= 0) delete need[id];
  }
  return need;
}
function projKeep(id) {
  for (const p of D.PROJECTS) { const st = s.proj[p.id]; if (st.done || s.level < p.lvl) continue; return Math.max(0, (p.items[id] || 0) - (st.items[id] || 0)); }
  return 0;
}

// a village project at (or one level past) your level still needs this item
const OLDPIG = !process.env.PIGRULE;   // PIGRULE=1: also buy (up to 2 of) any animal a project at or one level past yours still needs, first
const projSoon = (id) => D.PROJECTS.some(p => !s.proj[p.id].done && p.lvl <= s.level + 1 && (p.items[id] || 0) > (s.proj[p.id].items[id] || 0));
function purchases() {
  const out = [];
  const add = (cost, fn, name) => out.push({ cost, fn, name });
  if (s.rows < D.MAX_ROWS && s.level >= D.ROW_LVL[s.rows]) add(D.ROW_COST[s.rows] * 0.4, () => S.buyRow(s), 'row');
  if (s.cols < D.MAX_COLS && s.level >= D.COL_LVL[s.cols]) add(D.COL_COST[s.cols] * 0.4, () => S.buyCol(s), 'col');
  if (s.level >= D.HELPER_UNLOCK_LVL) {
    const r = s.helpers.findIndex((h, i) => !h && i < s.rows);
    if (r >= 0) add(D.HELPER_COST(S.helperCount(s)) * 0.5, () => S.hireHelper(s, r, bestCrop().id), 'helper');
    s.helpers.forEach((h, i) => { if (h && h.lvl < D.HELPER_MAX) add(D.HELPER_LVL_COST(h.lvl) * 1.5, () => S.trainHelper(s, i), 'train'); });
  }
  for (const u of D.UPGRADES) if (s.upg[u.id] < u.max && s.level >= u.lvl) add(S.upgCost(s, u.id) * (u.id === 'farmhouse' && profile !== 'idle' ? 3 : u.id === 'greenhouse' && process.env.GLASSFIRST ? 0.25 : 1), () => S.buyUpgrade(s, u.id), u.id);
  for (const a of D.ANIMALS) if (!(process.env.NOBARN && ['duck', 'goat', 'alpaca'].includes(a.id)) && s.level >= a.lvl && S.animalCost(s, a.id) < 3600 * PAYBACK_H * (S.sellPrice(s, a.product) - a.feed * D.FEED_PRICE) / a.every && s.animals[a.id].n < S.homeCap(s, a.id)) add(S.animalCost(s, a.id) * (!OLDPIG && s.animals[a.id].n < 2 && projSoon(a.product) ? 0.02 : projKeep(a.product) > 0 ? 0.3 : 1.2), () => S.buyAnimal(s, a.id), a.id);
  if (DECOR) for (const d of D.DECOR) if (!s.decor[d.id] && s.level >= d.lvl) add(d.cost * DECOR_W, () => S.buyDecor(s, d.id), 'decor');
  if (POND && S.pondOpen(s) && s.pond.pots < D.POTS && s.level >= D.POT_LVL[s.pond.pots]) add(D.POT_COST[s.pond.pots], () => S.buyPot(s), 'pot');
  if (ORCH && S.orchardOpen(s)) {
    const rate = (k) => S.TREE[k].yield * D.PRODUCTS[k].sell / S.TREE[k].every * S.TREE[k].seasons.length / 4;
    const avail = D.TREES.filter(T => T.lvl <= s.level).sort((a, b) => rate(b.id) - rate(a.id));
    const o = s.orchard;
    if (o.plots < D.TREE_PLOTS && s.level >= D.PLOT_LVL[o.plots]) add(D.PLOT_COST[o.plots], () => S.buyPlot(s), 'plot');
    const empty = o.trees.findIndex((tr, i) => !tr && i < o.plots);
    if (empty >= 0 && avail.length) { const T = avail.find(T => T.cost <= Math.max(s.coins, avail[avail.length - 1].cost)) || avail[avail.length - 1]; add(T.cost * 0.6, () => S.plantTree(s, empty, T.id), 'tree'); }
    else if (empty < 0 && avail.length) {   // swap the weakest grown tree for a much better kind
      let wi = -1; o.trees.forEach((tr, i) => { if (tr && (wi < 0 || rate(tr.k) < rate(o.trees[wi].k))) wi = i; });
      if (wi >= 0 && rate(avail[0].id) > 3 * rate(o.trees[wi].k)) add(avail[0].cost * 2, () => { if (s.coins < avail[0].cost) return false; S.pickTree(s, wi); S.clearTree(s, wi); return S.plantTree(s, wi, avail[0].id); }, 'treeSwap');
    }
  }
  return out.sort((a, b) => a.cost - b.cost);
}

const born = new WeakMap();
function visit() {
  let taps = P.taps;
  // harvest
  if (s.upg.basket) S.harvestAll(s);
  else for (let i = 0; i < s.tiles.length && taps > 0; i++) if (S.harvest(s, i)) taps--;
  S.collectAll(s);
  if (ORCH) S.pickAll(s);
  if (POND) S.emptyPots(s);
  // orders: fill what we can; turn down any that has sat for 20 minutes
  for (let k = s.orders.length - 1; k >= 0; k--) {
    S.fillOrder(s, k);   // no turning down: the board's own expiry has to keep it moving
  }
  // discard orders that need an animal product we can't make quickly (rare) - keep simple: discard if open > 15 min
  S.deliverFair(s);
  if (DECOR) for (let k = s.visitors.length - 1; k >= 0; k--) S.serveVisitor(s, k);
  else s.visitors.length = 0;   // the old bot never meets visitors
  // kitchen: cook the best-margin dish and keep two batches of its ingredients
  const cookKeep = {};
  if (S.kitchenOpen(s) && !process.env.NOCOOK) {
    const margin = (r) => (S.sellPrice(s, r.id) - Object.entries(r.items).reduce((a, [it, n]) => a + n * S.sellPrice(s, it), 0)) / r.time;
    const recs = S.unlockedRecipes(s).filter(r => Object.keys(r.items).every(it => S.CROP[it] || (S.TREE[it] ? S.grownTrees(s, it) : s.animals[Object.values(S.ANIMAL).find(a => a.product === it)?.id]?.n)));
    const ordered = (r) => s.orders.some(o => o.items[r.id] > (s.inv[r.id] || 0)) || S.fairNeed(s, r.id) > 0 || (DECOR && S.visitorWant(s, r.id) > (s.inv[r.id] || 0)) ? 1 : 0;
    recs.sort((a, b) => ordered(b) - ordered(a) || margin(b) - margin(a));
    for (let k = 0; k < S.stoveCount(s); k++) { const sl = s.kitchen.slots[k]; if (sl && sl.r && sl.left <= 0) sl.r = null; if (!sl?.r) for (const r of recs) if (S.cook(s, k, r.id)) break; }
    if (recs[0]) for (const [it, n] of Object.entries(recs[0].items)) cookKeep[it] = n * 2 * S.stoveCount(s);
  }
  // sell everything not needed
  for (const id of Object.keys(s.inv)) {
    const keep = S.reservedFor(s, id) + (DECOR ? S.visitorWant(s, id) : 0) + projKeep(id) + S.fairNeed(s, id) + (cookKeep[id] || 0) + (D.FEED_FROM[id] && s.proj.mill.done ? 20 : 0);
    if (s.inv[id] > keep) S.sell(s, id, s.inv[id] - keep);
  }
  // broke: sell what orders reserved rather than sit idle
  if (s.coins < 10) for (const id of Object.keys(s.inv)) S.sell(s, id, s.inv[id]);
  // feed
  const animalsFed = D.ANIMALS.some(a => a.feed && s.animals[a.id].n);
  if (animalsFed && s.feed < S.feedCap(s) * 0.5) S.buyFeed(s, Math.min(S.feedCap(s) - s.feed, Math.floor(s.coins * 0.2 / D.FEED_PRICE)));
  // plant: needed crops first, then the best earner
  const need = neededCrops();
  for (let i = 0; i < s.tiles.length && taps > 0; i++) {
    if (!S.unlocked(s, i) || s.tiles[i].c || s.helpers[S.tileRow(i)]) continue;
    const want = Object.keys(need).find(id => S.CROP[id].lvl <= s.level && S.seedCost(s, id) <= s.coins);
    const id = want || bestCrop(s.coins, S.underGlass(s, i)).id;
    if (S.plant(s, i, id)) { taps--; if (want && --need[want] <= 0) delete need[want]; }
  }
  // water
  if (s.upg.can) S.waterAll(s);
  else for (let i = 0; i < s.tiles.length && taps > 0; i++) if (s.tiles[i].c && !s.helpers[S.tileRow(i)] && S.water(s, i)) taps--;
  // shop
  for (let n = 0; n < 4; n++) {
    const list = purchases(); if (!list.length) break;
    if (!list[0].fn()) { if (process.env.TRACEP && s.coins > list[0].cost) console.log(hmx(s.t), 'FAIL', list[0].name, Math.round(list[0].cost), Math.round(s.coins)); break; }
  }
  // projects: put spare coins in once nothing cheap is left to buy
  for (const p of D.PROJECTS) {
    if (s.proj[p.id].done || s.level < p.lvl) continue;
    const list = purchases(); const next = list.length ? list[0].cost : Infinity;
    const spare = s.coins - Math.min(next, s.coins * 0.6);
    if (spare > 0 || next > 20 * s.coins) { const keep = s.coins - Math.max(0, spare); s.coins = Math.max(0, spare); S.deliverProject(s, p.id); s.coins += keep; }
    break;
  }
  // helper seeds follow the best crop
  // one helper row per crop that orders or the project still need, the rest on the best earner
  const wants = Object.keys(neededCrops()).filter(id => S.CROP[id].lvl <= s.level);
  // off-season wants go to glass rows first, then the rest fill the open rows
  const glassRows = s.helpers.map((h, i) => h && i < S.greenRows(s) && GLASS ? i : -1).filter(i => i >= 0);
  const assigned = {};
  if (GLASS) for (const id of wants.filter(id => S.offSeason(s, S.CROP[id]))) if (glassRows.length) assigned[glassRows.shift()] = id;
  const left = wants.filter(id => !Object.values(assigned).includes(id));
  s.helpers.forEach((h, i) => {
    if (!h) return;
    const glass = i < S.greenRows(s);
    h.seed = assigned[i] || (left.length ? left.shift() : bestCrop(Infinity, glass).id);
  });
}

const PASSON = !!process.env.PASSON, PASS_WAIT = +(process.env.PASS_WAIT ?? 30);   // PASSON=1: pass the farm on PASS_WAIT minutes after each Festival
let festAt = null, genT0 = 0;
const hmx = (t) => `${Math.floor(t / 3600)}h${String(Math.floor(t % 3600 / 60)).padStart(2, "0")}`;
const end = hours * 3600;
let nextVisit = 0, nextCast = 0, rs = 7;
const rand01 = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
while (s.t < end) {
  if (ROD && S.pondOpen(s) && s.t >= nextCast && !(profile === 'mixed' && s.t - genT0 > 1200) && profile !== 'idle') { if (s.t % 60 < ROD) { if (rand01() < 0.85) S.reelIn(s); } nextCast = s.t + Math.round((D.BITE_MIN + D.BITE_MAX) / 2 + 1.5); }
  if (s.t >= nextVisit) { visit(); nextVisit = s.t + (profile === 'mixed' && s.t - genT0 > 1200 ? 900 : P.every); }
  if (process.env.TRACE && s.t % 1800 === 0) console.log(hmx(s.t), "L" + s.level, JSON.stringify(s.proj[process.env.TRACE]), "hearts", s.hearts, "pigs", s.animals.pig.n, "bees", s.animals.bee.n, "helpers", s.helpers.map(h => h ? h.seed.slice(0,4) : "-").join(","));
  S.tick(s, 1);
  S.checkAch(s);
  if (PASSON && s.proj.festival.done) { festAt ??= s.t; if (s.t - festAt >= PASS_WAIT * 60 && S.canPassOn(s)) { const g = S.passOn(s); mark(`PASS ON -> gen ${s.gen}, +${g} heirlooms (${s.heir} total); spring starts at ${hmx(s.t)}`); festAt = null; genT0 = s.t; nextVisit = s.t; seen.clear(); } }
  for (const e of s.ev) {
    if (e.type === 'level' && [2, 3, 5, 8, 10, 12, 14, 16, 18, 20, 25, 30].includes(e.level)) mark('level ' + e.level);
    if (e.type === 'project') mark('PROJECT ' + e.name + (s.gen > 1 ? ` (${hmx(s.t - genT0)} into gen ${s.gen})` : ''));
    if (e.type === 'ach') mark('ach ' + e.name);
    if (e.type === 'orderLeft') expired++;
    if (e.type === 'visitorLeft') { const k = !e.want ? 'tip' : S.CROP[e.want] ? 'crop' : S.RECIPE[e.want] ? 'dish' : 'animal'; missedBy[k] = (missedBy[k] || 0) + 1; }
    if (e.type === 'ribbon' && e.tier === 3) mark('fair gold');
    if (e.type === 'visitor' && e.first) mark('postcard ' + e.town);
    if (e.type === 'visitor' && (s.cards[e.town] || 0) === D.FRIEND_CARDS) mark('friend ' + e.town);
  }
  s.ev.length = 0;
  for (const [k, cond] of [['first helper', S.helperCount(s) >= 1], ['all land', s.rows === 8 && s.cols === 6], ['8 helpers', S.helperCount(s) === 8],
    ['first tree grown', S.grownTrees(s) > 0], ['6 trees grown', S.grownTrees(s) >= 6],
    ['first chicken', s.animals.chicken.n > 0], ['first cow', s.animals.cow.n > 0], ['first pig', s.animals.pig.n > 0], ['greenhouse 1', S.greenRows(s) >= 1], ['greenhouse 2', S.greenRows(s) >= 2]]) {
    if (cond && !seen.has(k)) { seen.add(k); mark(k); }
  }
}
const hm = (t) => `${Math.floor(t / 3600)}h${String(Math.floor(t % 3600 / 60)).padStart(2, '0')}`;
console.log(`gen=${s.gen} heir=${s.heir} cooked=${s.stats.cooked} profile=${profile}  played ${hours}h  level=${s.level} coins=${S.fmt(s.coins)} earned=${S.fmt(s.stats.earned)} orders=${s.stats.orders} hearts=${s.hearts} ach=${Object.keys(s.ach).length}/${D.ACHIEVEMENTS.length}`);
for (const [t, w] of log) if (!w.startsWith('ach') || process.argv.includes('--ach')) console.log(hm(t).padEnd(6), w);
console.log('friend towns:', S.friendTowns(s).length, 'gift coins/season:', S.fmt(S.giftValue(s) * S.friendTowns(s).length), 'gifts:', s.stats.gifts, 'missed visitors:', s.stats.missed, JSON.stringify(missedBy));
console.log('decor:', D.DECOR.filter(d => s.decor[d.id]).length + '/' + D.DECOR.length, 'charm:', S.charm(s), 'visitors served:', s.stats.visitors, 'postcards:', Object.keys(s.cards).length + '/' + D.TOWNS.length);
console.log('orchard:', s.orchard.plots + ' plots', s.orchard.trees.map(tr => tr ? tr.k : '-').join(','), 'fruit picked:', s.stats.fruit);
console.log('pond:', s.pond.pots + ' pots', 'fish caught:', s.stats.fish, JSON.stringify(s.stats.fishKinds));
console.log('ribbons:', s.ribbons, 'golds:', s.stats.golds, 'orders expired:', expired);
console.log('projects:', D.PROJECTS.map(p => `${p.id}:${s.proj[p.id].done ? 'done' : Math.round(100 * s.proj[p.id].coins / p.coins) + '%c'}`).join(' '));
console.log('upgrades:', JSON.stringify(s.upg), 'animals:', D.ANIMALS.map(a => a.id + s.animals[a.id].n).join(' '), 'helpers:', s.helpers.map(h => h ? h.lvl : '-').join(''));
// DUMP=path writes the final state as a save file (for staged tester runs).
if (process.env.DUMP) { const fs = await import('node:fs'); s.lastSeen = Date.now(); fs.writeFileSync(process.env.DUMP, S.serialize(s)); console.log('wrote', process.env.DUMP); }
if (process.env.TRACEP) console.log('END', s.level, JSON.stringify(s.orchard), purchases().slice(0,6).map(x=>x.name+':'+Math.round(x.cost)).join(' '));
