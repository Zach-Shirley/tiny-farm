// Tiny Farm game rules. No DOM: the page and the simulated player both drive this.
import * as D from './data.js';

export const SAVE_VERSION = 1;
export const CROP = Object.fromEntries(D.CROPS.map(c => [c.id, c]));
export const ANIMAL = Object.fromEntries(D.ANIMALS.map(a => [a.id, a]));
export const PROJECT = Object.fromEntries(D.PROJECTS.map(p => [p.id, p]));
export const RECIPE = Object.fromEntries(D.RECIPES.map(r => [r.id, r]));
export const UPG = Object.fromEntries(D.UPGRADES.map(u => [u.id, u]));
export const TREE = Object.fromEntries(D.TREES.map(t => [t.id, t]));
export const FISH = Object.fromEntries(D.FISH.map(f => [f.id, f]));
const TILES = D.MAX_ROWS * D.MAX_COLS;

export function newState(nowMs = Date.now()) {
  const s = {
    v: SAVE_VERSION,
    rng: 0x9e3779b9 ^ (nowMs & 0xffffffff),
    t: 0,
    coins: 30,
    xp: 0, level: 1,
    rows: D.START_ROWS, cols: D.START_COLS,
    tiles: Array.from({ length: TILES }, () => ({ c: null, p: 0, w: 0 })),
    inv: {},
    feed: 10,
    animals: Object.fromEntries(D.ANIMALS.map(a => [a.id, { n: 0, store: 0, timer: 0 }])),
    helpers: Array.from({ length: D.MAX_ROWS }, () => null),
    upg: Object.fromEntries(D.UPGRADES.map(u => [u.id, 0])),
    orders: [], orderTimer: 4,
    hearts: 0,
    proj: Object.fromEntries(D.PROJECTS.map(p => [p.id, { coins: 0, items: {}, done: false }])),
    millAuto: true,
    fair: null, ribbons: 0,
    kitchen: { slots: [{ r: null, left: 0, rep: true }] },
    decor: {}, visitors: [], visitTimer: 90, cards: {},
    pond: { pots: 0, held: {}, timer: 0, rodSeason: -1, rodN: 0 },
    orchard: { plots: 1, trees: Array.from({ length: D.TREE_PLOTS }, () => null) },
    stats: { fish: 0, fishKinds: {}, fruit: 0, treesGrown: {}, harvestSeasons: 0, visitors: 0, missed: 0, gifts: 0, harvested: 0, watered: 0, planted: 0, earned: 0, orders: 0, products: 0, cooked: 0, golds: 0, seasons: 0, grown: {}, bestAway: 0, winterThrive: 0, fest: [] },
    ach: {},
    gen: 1, heir: 0, genStart: 0, genYear: 0,
    tut: 0,
    lastSeen: nowMs,
    created: nowMs,
    ev: [],
  };
  // A few turnips already sprouting so the first tap does something.
  for (const i of [0, 1, 2]) { s.tiles[i].c = 'turnip'; s.tiles[i].p = i === 0 ? 1 : 0.7 + i * 0.1; }
  return s;
}

// ---------- persistence ----------
export function serialize(s) {
  const { ev, ...rest } = s;
  return JSON.stringify(rest);
}
function fill(target, defaults) {
  for (const k of Object.keys(defaults)) {
    if (target[k] === undefined || target[k] === null && defaults[k] !== null) target[k] = defaults[k];
    else if (defaults[k] && typeof defaults[k] === 'object' && !Array.isArray(defaults[k]) && typeof target[k] === 'object') fill(target[k], defaults[k]);
  }
  return target;
}
export function load(json, nowMs = Date.now()) {
  let o; try { o = JSON.parse(json); } catch { return null; }
  if (!o || typeof o !== 'object' || typeof o.coins !== 'number') return null;
  const d = newState(nowMs);
  // keep defaults for missing fields only; arrays of the right length
  const tiles = Array.isArray(o.tiles) ? o.tiles : [];
  fill(o, d);
  o.tiles = Array.from({ length: TILES }, (_, i) => fill(tiles[i] && typeof tiles[i] === 'object' ? tiles[i] : {}, { c: null, p: 0, w: 0 }));
  if (!Array.isArray(o.helpers)) o.helpers = d.helpers;
  while (o.helpers.length < D.MAX_ROWS) o.helpers.push(null);
  for (const h of o.helpers) if (h) fill(h, { lvl: 1, seed: 'turnip', acc: 0, sell: true });
  for (const t of o.tiles) if (t.c && !CROP[t.c]) { t.c = null; t.p = 0; }
  if (!Array.isArray(o.kitchen.slots)) o.kitchen.slots = [];
  o.kitchen.slots = o.kitchen.slots.filter(k => k && typeof k === 'object').map(k => fill(k, { r: null, left: 0, rep: true }));
  syncSlots(o);
  if (Array.isArray(o.orders)) for (const od of o.orders) if (typeof od.born !== 'number') od.born = o.t;
  if (!Array.isArray(o.orchard.trees)) o.orchard.trees = [];
  o.orchard.trees = Array.from({ length: D.TREE_PLOTS }, (_, i) => { const tr = o.orchard.trees[i]; return tr && typeof tr === 'object' && TREE[tr.k] ? fill(tr, { k: tr.k, age: 0, store: 0, timer: 0 }) : null; });
  o.orchard.plots = Math.max(1, Math.min(D.TREE_PLOTS, o.orchard.plots | 0));
  o.pond.pots = Math.max(0, Math.min(D.POTS, o.pond.pots | 0));
  for (const k of Object.keys(o.pond.held)) if (!FISH[k] || !(o.pond.held[k] > 0)) delete o.pond.held[k];
  if (!Array.isArray(o.visitors)) o.visitors = [];
  o.visitors = o.visitors.filter(v => v && D.TOWNS.some(t => t.id === v.town) && (!v.want || CROP[v.want] || D.PRODUCTS[v.want]));
  o.ev = [];
  o.v = SAVE_VERSION;
  return o;
}

// ---------- rng ----------
function rand(s) {
  let t = (s.rng = (s.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// ---------- derived values ----------
export const seasonIdx = (s) => Math.floor(s.t / D.SEASON_LEN) % 4;
export const year = (s) => Math.floor(s.t / (D.SEASON_LEN * 4)) + 1 - (s.genYear || 0);   // years count from the start of this generation
export const seasonLeft = (s) => D.SEASON_LEN - (s.t % D.SEASON_LEN);
export const thrives = (s, crop) => crop.seasons.includes(seasonIdx(s));
export const offSeason = (s, crop) => crop.seasons.length > 0 && !crop.seasons.includes(seasonIdx(s));
export const greenRows = (s) => s.upg.greenhouse || 0;
export const underGlass = (s, i) => tileRow(i) < greenRows(s);
// glass = true: the crop is in a greenhouse row and always grows as if in season
export function growMult(s, crop, glass = false) {
  let m = (1 + 0.1 * s.upg.fertilizer) * (1 + D.HEIR_GROW * heirEff(s.heir));
  if (glass || thrives(s, crop)) m *= D.THRIVE_GROW; else if (offSeason(s, crop)) m *= D.OFF_GROW;
  return m;
}
export const moistDur = (s) => (D.BASE_MOIST + 60 * s.upg.sprinkler) * (s.proj.well.done ? 2 : 1);
export const charm = (s) => D.DECOR.reduce((a, d) => a + (s.decor[d.id] ? d.charm : 0), 0);
export const priceMult = (s) => (1 + D.HEIR_PRICE * heirEff(s.heir)) * (1 + 0.08 * s.upg.market) * (s.proj.stall.done ? 1.15 : 1) * (1 + D.RIBBON_BONUS * Math.min(s.ribbons, D.RIBBON_CAP)) * (1 + D.CHARM_PRICE * charm(s));
export function sellPrice(s, id) {
  const c = CROP[id];
  if (c) return Math.round(c.sell * priceMult(s) * (thrives(s, c) ? D.THRIVE_PRICE : 1));
  const p = D.PRODUCTS[id];
  return p ? Math.round(p.sell * priceMult(s)) : 0;
}
// A neighbour's spare turnip seeds: never stuck with an empty field and an empty purse.
export const freeSeeds = (s) => s.coins < seedCost(s, 'turnip') && !s.tiles.some((t, i) => t.c && unlocked(s, i));
export const seedCost = (s, id) => Math.max(1, Math.ceil(CROP[id].seed * (1 - 0.06 * s.upg.seedbag)));
export const tileRow = (i) => Math.floor(i / D.MAX_COLS);
export const tileCol = (i) => i % D.MAX_COLS;
export const unlocked = (s, i) => tileRow(i) < s.rows && tileCol(i) < s.cols;
export const isRipe = (t) => t.c && t.p >= 1;
export const isMoist = (s, t) => s.t < t.w;
export const offlineCap = (s) => (2 + s.upg.farmhouse) * 3600;
export const orderSlots = (s) => (s.level < 2 ? 0 : 3) + (s.proj.bridge.done ? 1 : 0) + (s.proj.stall.done ? 1 : 0);
export const homeCap = (s, id) => ANIMAL[id].baseCap + 2 * s.upg.coop;
export const animalCost = (s, id) => Math.round(ANIMAL[id].cost * Math.pow(ANIMAL[id].costGrow, s.animals[id].n));
export const feedCap = (s) => 40 + 40 * s.upg.feedbin;
export const upgCost = (s, id) => Math.round(UPG[id].base * Math.pow(UPG[id].grow, s.upg[id]));
export const helperCount = (s) => s.helpers.filter(Boolean).length;
export const helperInterval = (s, h) => D.HELPER_INTERVAL(h.lvl) / (s.proj.school.done ? 1.25 : 1);
export const animalInSeason = (s, a) => !a.seasons || a.seasons.includes(seasonIdx(s));
export const animalCount = (s) => D.ANIMALS.reduce((a, x) => a + s.animals[x.id].n, 0);
export const cropOpen = (s, c) => c.lvl <= s.level && (!c.heir || s.heir >= c.heir);
export const unlockedCrops = (s) => D.CROPS.filter(c => cropOpen(s, c));
export const HEIR_CROPS = D.CROPS.filter(c => c.heir);
export const genStartT = (s) => (s.genYear || 0) * 4 * D.SEASON_LEN;   // generations start on a first day of spring
export const xpNeed = (s) => D.XP_NEED(s.level);
export function timeLeft(s, i) {
  const t = s.tiles[i]; if (!t.c || t.p >= 1) return 0;
  const c = CROP[t.c], g = growMult(s, c, underGlass(s, i));
  const rem = (1 - t.p) * c.grow;            // base-seconds of growth left
  const moistLeft = Math.max(0, t.w - s.t);
  const fastPart = Math.min(rem / (g * D.WATER_MULT), moistLeft);
  return fastPart + (rem - fastPart * g * D.WATER_MULT) / g;
}
export function reservedFor(s, id) {          // items needed by open orders
  let n = 0; for (const o of s.orders) n += o.items[id] || 0; return n;
}
// what visitors at the gate want; "sell all" keeps it, but projects and cooking may still use it
export function visitorWant(s, id) {
  let n = 0; for (const v of s.visitors) if (v.want === id) n += v.q; return n;
}
export function invValue(s, keepOrders = true) {
  let v = 0; for (const [id, n] of Object.entries(s.inv)) v += Math.max(0, n - (keepOrders ? reservedFor(s, id) + visitorWant(s, id) : 0)) * sellPrice(s, id);
  return v;
}

// ---------- generations ----------
export const genEarned = (s) => Math.max(0, s.stats.earned - s.genStart);
// effective heirlooms: full value up to HEIR_FULL, then a gentle taper
export const heirEff = (n) => n <= D.HEIR_FULL ? n : D.HEIR_FULL + D.HEIR_FULL * Math.log(1 + (n - D.HEIR_FULL) / D.HEIR_FULL);
export const heirGain = (s) => Math.floor(Math.sqrt(genEarned(s) / D.HEIR_DIV));
export const heirHearts = (n) => Math.min(D.HEIR_HEARTS_CAP, D.HEIR_HEARTS * n);
export const canPassOn = (s) => s.proj.festival.done && heirGain(s) >= 1;
// Hand the farm to the next generation: a fresh farm, keeping heirloom seeds, achievements, lifetime stats and postcards.
export function passOn(s, nowMs = Date.now()) {
  if (!canPassOn(s)) return 0;
  const gain = heirGain(s);
  const year = 4 * D.SEASON_LEN, spring = Math.ceil(s.t / year) * year;   // the new generation starts on the first day of spring
  s.stats.skipped = (s.stats.skipped || 0) + (spring - s.t);
  const keep = { genYear: Math.round(spring / year), t: spring, ach: s.ach, stats: s.stats, cards: s.cards, tut: s.tut, created: s.created, rng: s.rng, lastSeen: s.lastSeen, ev: s.ev,
    gen: s.gen + 1, heir: s.heir + gain, genStart: s.stats.earned };
  const fresh = newState(nowMs);
  for (const k of Object.keys(s)) delete s[k];
  Object.assign(s, fresh, keep);
  s.hearts = heirHearts(s.heir);
  emit(s, { type: 'passOn', gen: s.gen, gain, heir: s.heir, crops: HEIR_CROPS.filter(c => s.heir >= c.heir && s.heir - gain < c.heir).map(c => c.name) });
  return gain;
}

// ---------- events, xp ----------
const emit = (s, e) => { if (s.ev) s.ev.push(e); };
export function addCoins(s, n) { s.coins += n; if (n > 0) s.stats.earned += n; }
export function addXp(s, n) {
  s.xp += n * (1 + D.HEIR_XP * heirEff(s.heir));
  while (s.level < D.MAX_LEVEL && s.xp >= xpNeed(s)) {
    s.xp -= xpNeed(s); s.level++;
    const crops = D.CROPS.filter(c => c.lvl === s.level && cropOpen(s, c)).map(c => c.name);
    const animals = D.ANIMALS.filter(a => a.lvl === s.level).map(a => a.name);
    emit(s, { type: 'level', level: s.level, crops, animals });
  }
  if (s.level >= D.MAX_LEVEL) s.xp = Math.min(s.xp, xpNeed(s));
}

// ---------- player actions ----------
export function tapAction(s, i) {
  if (!unlocked(s, i)) return null;
  const t = s.tiles[i];
  if (isRipe(t)) return 'harvest';
  if (!t.c) return 'plant';
  if (!isMoist(s, t)) return 'water';
  return null;
}
export function plant(s, i, id) {
  const c = CROP[id];
  if (!c || !unlocked(s, i) || s.tiles[i].c || !cropOpen(s, c)) return false;
  const cost = freeSeeds(s) && id === 'turnip' ? 0 : seedCost(s, id);
  if (s.coins < cost) return false;
  s.coins -= cost;
  Object.assign(s.tiles[i], { c: id, p: 0 });
  s.stats.planted++;
  return true;
}
export function water(s, i) {
  const t = s.tiles[i];
  if (!unlocked(s, i) || isRipe(t) || isMoist(s, t)) return false;
  t.w = s.t + moistDur(s);
  s.stats.watered++;
  return true;
}
export function harvest(s, i) {
  const t = s.tiles[i];
  if (!unlocked(s, i) || !isRipe(t)) return null;
  const c = CROP[t.c];
  s.inv[c.id] = (s.inv[c.id] || 0) + 1;
  addXp(s, c.xp);
  s.stats.harvested++;
  s.stats.grown[c.id] = (s.stats.grown[c.id] || 0) + 1;
  s.stats.harvestSeasons |= 1 << seasonIdx(s);
  if (seasonIdx(s) === 3 && thrives(s, c)) s.stats.winterThrive++;
  t.c = null; t.p = 0;
  return c.id;
}
export function harvestAll(s) { let n = 0; for (let i = 0; i < TILES; i++) if (harvest(s, i)) n++; return n; }
export function waterAll(s) { let n = 0; for (let i = 0; i < TILES; i++) if (s.tiles[i].c && water(s, i)) n++; return n; }
export function sell(s, id, n) {
  n = Math.min(n, s.inv[id] || 0); if (n <= 0) return 0;
  s.inv[id] -= n; if (!s.inv[id]) delete s.inv[id];
  const v = sellPrice(s, id) * n; addCoins(s, v); return v;
}
export function sellAll(s, keepOrders = true) {
  let v = 0;
  for (const id of Object.keys(s.inv)) v += sell(s, id, (s.inv[id] || 0) - (keepOrders ? reservedFor(s, id) + visitorWant(s, id) : 0));
  return v;
}
export function buyRow(s) {
  const r = s.rows; if (r >= D.MAX_ROWS || s.level < D.ROW_LVL[r] || s.coins < D.ROW_COST[r]) return false;
  s.coins -= D.ROW_COST[r]; s.rows++; return true;
}
export function buyCol(s) {
  const c = s.cols; if (c >= D.MAX_COLS || s.level < D.COL_LVL[c] || s.coins < D.COL_COST[c]) return false;
  s.coins -= D.COL_COST[c]; s.cols++; return true;
}
export function buyUpgrade(s, id) {
  const u = UPG[id]; if (!u || s.upg[id] >= u.max || s.level < u.lvl) return false;
  const cost = upgCost(s, id); if (s.coins < cost) return false;
  s.coins -= cost; s.upg[id]++; return true;
}
export function hireHelper(s, row, seed = 'turnip') {
  if (row >= s.rows || s.helpers[row] || s.level < D.HELPER_UNLOCK_LVL) return false;
  const cost = D.HELPER_COST(helperCount(s)); if (s.coins < cost) return false;
  s.coins -= cost;
  s.helpers[row] = { name: D.HELPER_NAMES[row], lvl: 1, seed, acc: 0, sell: true };
  return true;
}
export function trainHelper(s, row) {
  const h = s.helpers[row]; if (!h || h.lvl >= D.HELPER_MAX) return false;
  const cost = D.HELPER_LVL_COST(h.lvl); if (s.coins < cost) return false;
  s.coins -= cost; h.lvl++; return true;
}
export function setHelperSeed(s, row, seed) {
  const h = s.helpers[row]; if (!h || !CROP[seed] || CROP[seed].lvl > s.level) return false;
  h.seed = seed; return true;
}
export function buyAnimal(s, id) {
  const a = ANIMAL[id]; if (!a || s.level < a.lvl || s.animals[id].n >= homeCap(s, id)) return false;
  const cost = animalCost(s, id); if (s.coins < cost) return false;
  s.coins -= cost; s.animals[id].n++; return true;
}
export function collect(s, id) {
  const a = s.animals[id], n = a.store; if (!n) return 0;
  const p = ANIMAL[id].product;
  s.inv[p] = (s.inv[p] || 0) + n; a.store = 0;
  addXp(s, D.PRODUCTS[p].xp * n); s.stats.products += n;
  return n;
}
export function collectAll(s) { let n = 0; for (const a of D.ANIMALS) n += collect(s, a.id); return n; }
export function buyFeed(s, n) {
  n = Math.min(n, feedCap(s) - s.feed, Math.floor(s.coins / D.FEED_PRICE)); if (n <= 0) return 0;
  s.coins -= n * D.FEED_PRICE; s.feed += n; return n;
}
export function mill(s, id, n) {
  if (!s.proj.mill.done || !D.FEED_FROM[id]) return 0;
  const per = D.FEED_FROM[id];
  n = Math.min(n, s.inv[id] || 0, Math.floor((feedCap(s) - s.feed) / per)); if (n <= 0) return 0;
  s.inv[id] -= n; if (!s.inv[id]) delete s.inv[id];
  s.feed += n * per; return n;
}
export function canFill(s, k) {
  const o = s.orders[k]; if (!o) return false;
  return Object.entries(o.items).every(([id, n]) => (s.inv[id] || 0) >= n);
}
export function fillOrder(s, k) {
  if (!canFill(s, k)) return false;
  const o = s.orders[k];
  for (const [id, n] of Object.entries(o.items)) { s.inv[id] -= n; if (!s.inv[id]) delete s.inv[id]; }
  addCoins(s, o.coins); addXp(s, o.xp); s.hearts += o.hearts; s.stats.orders++;
  s.orders.splice(k, 1); s.orderTimer = Math.min(s.orderTimer, 20);
  emit(s, { type: 'order', coins: o.coins, hearts: o.hearts, who: o.who });
  checkProjects(s);
  return true;
}
export function discardOrder(s, k) {
  if (!s.orders[k]) return false;
  s.orders.splice(k, 1); s.orderTimer = 45; return true;
}
export function projectNeeds(s, id) {
  const p = PROJECT[id], st = s.proj[id];
  const items = Object.entries(p.items).map(([it, n]) => ({ id: it, need: n, have: st.items[it] || 0 }));
  return { coins: { need: p.coins, have: st.coins }, items, hearts: { need: p.hearts, have: s.hearts } };
}
export function deliverProject(s, id, coinsToo = true) {
  const p = PROJECT[id], st = s.proj[id];
  if (!p || st.done || s.level < p.lvl) return false;
  let moved = false;
  const c = coinsToo ? Math.min(s.coins, p.coins - st.coins) : 0;
  if (c > 0) { s.coins -= c; st.coins += c; moved = true; }
  for (const [it, n] of Object.entries(p.items)) {
    const give = Math.min(Math.max(0, (s.inv[it] || 0) - reservedFor(s, it)), n - (st.items[it] || 0));
    if (give > 0) { s.inv[it] -= give; if (!s.inv[it]) delete s.inv[it]; st.items[it] = (st.items[it] || 0) + give; moved = true; }
  }
  checkProjects(s);
  return moved;
}
function checkProjects(s) {
  for (const p of D.PROJECTS) {
    const st = s.proj[p.id]; if (st.done || s.level < p.lvl) continue;
    if (st.coins >= p.coins && s.hearts >= p.hearts && Object.entries(p.items).every(([it, n]) => (st.items[it] || 0) >= n)) {
      st.done = true; addXp(s, 50 + p.lvl * 20);
      let rec = null;
      if (p.id === 'festival') {   // family record: how long each generation took to host the Festival
        const f = s.stats.fest || (s.stats.fest = []), prev = f.find(x => x.gen === s.gen - 1);
        rec = { gen: s.gen, t: s.t - genStartT(s), prev: prev ? prev.t : null, best: f.length ? Math.min(...f.map(x => x.t)) : null };
        f.push({ gen: s.gen, t: rec.t });
      }
      emit(s, { type: 'project', id: p.id, name: p.name, reward: p.reward, rec });
      if (p.id === 'festival') ensureFair(s);
    }
  }
}

// ---------- kitchen ----------
export const stoveCount = (s) => 1 + s.upg.stove;
export const kitchenOpen = (s) => s.level >= D.KITCHEN_LVL;
export const unlockedRecipes = (s) => D.RECIPES.filter(r => r.lvl <= s.level);
function syncSlots(s) { while (s.kitchen.slots.length < stoveCount(s)) s.kitchen.slots.push({ r: null, left: 0, rep: true }); }
// how many of an item cooking may use: leave what open orders need
export const spare = (s, id) => Math.max(0, (s.inv[id] || 0) - reservedFor(s, id) - projectReserve(s, id));
export function canCook(s, id) {
  const r = RECIPE[id]; if (!r || r.lvl > s.level || !kitchenOpen(s)) return false;
  return Object.entries(r.items).every(([it, n]) => spare(s, it) >= n);
}
export function cook(s, k, id) {
  syncSlots(s);
  const sl = s.kitchen.slots[k]; if (!sl || k >= stoveCount(s) || sl.r && sl.left > 0 || !canCook(s, id)) return false;
  for (const [it, n] of Object.entries(RECIPE[id].items)) { s.inv[it] -= n; if (!s.inv[it]) delete s.inv[it]; }
  sl.r = id; sl.left = RECIPE[id].time; return true;
}
export function stopCooking(s, k) { const sl = s.kitchen.slots[k]; if (!sl || !sl.r) return false; sl.rep = false; if (sl.left <= 0) sl.r = null; return true; }
function kitchenTick(s, dt) {
  if (!kitchenOpen(s)) return;
  syncSlots(s);
  for (let k = 0; k < stoveCount(s); k++) {
    const sl = s.kitchen.slots[k]; if (!sl.r) continue;
    let t = dt;
    while (sl.r && t > 0) {
      if (sl.left > 0) { const d = Math.min(t, sl.left); sl.left -= d; t -= d; if (sl.left > 0) break;
        const id = sl.r; s.inv[id] = (s.inv[id] || 0) + 1; s.stats.cooked++; addXp(s, D.PRODUCTS[id].xp); }
      // finished: cook again if set to repeat. Without ingredients a repeating stove waits for them; otherwise it goes idle.
      const id = sl.r;
      if (!sl.rep) { sl.r = null; sl.left = 0; break; }
      if (!(canCook(s, id) && cookNow(s, sl, id))) { sl.left = 0; break; }
    }
  }
}
function cookNow(s, sl, id) {
  for (const [it, n] of Object.entries(RECIPE[id].items)) { s.inv[it] -= n; if (!s.inv[it]) delete s.inv[it]; }
  sl.left = RECIPE[id].time; return true;
}

// ---------- county fair (after the festival, one goal per season) ----------
export const fairOpen = (s) => s.proj.festival.done;
export const seasonNo = (s) => Math.floor(s.t / D.SEASON_LEN);
function ensureFair(s) {
  if (!fairOpen(s)) return;
  const n = seasonNo(s);
  if (s.fair && s.fair.n === n) return;
  const si = n % 4, plots = s.rows * s.cols;
  const pool = [];
  for (const c of unlockedCrops(s)) if (c.seasons.includes(si) && c.grow >= 120) pool.push({ id: c.id, q: Math.max(6, Math.round(plots * D.SEASON_LEN / (c.grow / growMult(s, c) / D.WATER_MULT) * 0.035)) });
  for (const r of unlockedRecipes(s)) if (canProduce(s, r) && Object.keys(r.items).every(it => !PRODUCER[it] || animalInSeason(s, ANIMAL[PRODUCER[it]]))) {
    // how many of this dish the farm's animals and trees can supply in one season (plus what's in the barn): gold (3x bronze) must fit
    let cap = Infinity;
    for (const [it, k] of Object.entries(r.items)) {
      const a = PRODUCER[it] && ANIMAL[PRODUCER[it]], T = TREE[it];
      const per = a ? s.animals[a.id].n * D.SEASON_LEN / a.every : T ? (treeInSeason(s, it) ? grownTrees(s, it) * T.yield * D.SEASON_LEN / T.every : 0) : Infinity;
      cap = Math.min(cap, Math.floor(((s.inv[it] || 0) + per) / k));
    }
    const q = Math.min(Math.max(2, Math.round(stoveCount(s) * D.SEASON_LEN / r.time * 0.2)), Math.floor(cap / 3));
    if (q >= 1) pool.push({ id: r.id, q });
  }
  if (!pool.length) for (const c of unlockedCrops(s)) pool.push({ id: c.id, q: 6 });
  const pick = pool[Math.floor(rand(s) * pool.length)];
  s.fair = { n, item: pick.id, tiers: [pick.q, pick.q * 2, pick.q * 3], given: 0, got: 0 };
  emit(s, { type: 'fair', item: pick.id });
}
export const fairNeed = (s, id) => s.fair && s.fair.item === id && s.fair.got < 3 ? s.fair.tiers[2] - s.fair.given : 0;
// a dish counts as producible when every ingredient is an unlocked crop or comes from an animal you own
const PRODUCER = Object.fromEntries(D.ANIMALS.map(a => [a.product, a.id]));
export function canProduce(s, r) {
  return Object.keys(r.items).every(it => CROP[it] ? cropOpen(s, CROP[it]) : PRODUCER[it] ? s.animals[PRODUCER[it]].n > 0 && (animalInSeason(s, ANIMAL[PRODUCER[it]]) || (s.inv[it] || 0) >= r.items[it]) : TREE[it] ? grownTrees(s, it) > 0 : false);
}
export function fairReward(s, tier) { const f = s.fair; return Math.round(f.tiers[tier] * sellPrice(s, f.item) * (1 + tier)); }
export function deliverFair(s) {
  const f = s.fair; if (!fairOpen(s) || !f || f.got >= 3) return 0;
  const give = Math.min(spare(s, f.item), f.tiers[2] - f.given); if (give <= 0) return 0;
  s.inv[f.item] -= give; if (!s.inv[f.item]) delete s.inv[f.item];
  f.given += give;
  while (f.got < 3 && f.given >= f.tiers[f.got]) {
    const coins = fairReward(s, f.got);
    f.got++; s.ribbons++; addCoins(s, coins); addXp(s, 40 * f.got);
    if (f.got === 3) s.stats.golds++;
    emit(s, { type: 'ribbon', tier: f.got, coins });
  }
  return give;
}

// ---------- pond ----------
export const pondOpen = (s) => s.level >= D.FISH_LVL;
export const fishPool = (s) => D.FISH.filter(f => f.lvl <= s.level && f.seasons.includes(seasonIdx(s)));
export const potsHeld = (s) => Object.values(s.pond.held).reduce((a, b) => a + b, 0);
export const potCap = (s) => s.pond.pots * D.POT_HOLD;
function pickFish(s) {
  const pool = fishPool(s); if (!pool.length) return null;
  let r = rand(s) * pool.reduce((a, f) => a + f.w, 0), k = 0;
  for (; k < pool.length - 1; k++) { r -= pool[k].w; if (r <= 0) break; }
  return pool[k].id;
}
function landFish(s, id) {
  s.inv[id] = (s.inv[id] || 0) + 1; s.stats.fish++; s.stats.fishKinds[id] = (s.stats.fishKinds[id] || 0) + 1;
  addXp(s, D.PRODUCTS[id].xp);
}
// the rod: call when the player reels in on time; returns the fish caught
export const bitesLeft = (s) => s.pond.rodSeason === seasonNo(s) ? Math.max(0, D.ROD_CAP - s.pond.rodN) : D.ROD_CAP;
export function reelIn(s) {
  if (!pondOpen(s) || bitesLeft(s) <= 0) return null;
  if (s.pond.rodSeason !== seasonNo(s)) { s.pond.rodSeason = seasonNo(s); s.pond.rodN = 0; }
  s.pond.rodN++;
  const id = rand(s) < D.KOI_CHANCE ? 'koi' : pickFish(s); if (!id) return null;
  landFish(s, id); emit(s, { type: 'fish', id });
  return id;
}
export function buyPot(s) {
  const k = s.pond.pots; if (!pondOpen(s) || k >= D.POTS || s.level < D.POT_LVL[k] || s.coins < D.POT_COST[k]) return false;
  s.coins -= D.POT_COST[k]; s.pond.pots++; return true;
}
export function emptyPots(s) {
  let n = 0;
  for (const [id, c] of Object.entries(s.pond.held)) { for (let i = 0; i < c; i++) landFish(s, id); n += c; }
  s.pond.held = {}; return n;
}
function pondTick(s, dt) {
  if (!s.pond.pots) return;
  s.pond.timer += dt;
  while (s.pond.timer >= D.POT_EVERY) {
    s.pond.timer -= D.POT_EVERY;
    for (let p = 0; p < s.pond.pots && potsHeld(s) < potCap(s); p++) { const id = pickFish(s); if (id) s.pond.held[id] = (s.pond.held[id] || 0) + 1; }
  }
}

// ---------- orchard ----------
export const orchardOpen = (s) => s.level >= D.ORCHARD_LVL;
export const treeGrown = (tr) => !!tr && tr.age >= TREE[tr.k].grow;
export const grownTrees = (s, k) => s.orchard.trees.filter(tr => treeGrown(tr) && (!k || tr.k === k)).length;
export const treeHold = (k) => TREE[k].yield * D.TREE_HOLD;
export const treeInSeason = (s, k) => TREE[k].seasons.includes(seasonIdx(s));
export const fruitWaiting = (s) => s.orchard.trees.reduce((a, tr) => a + (tr ? tr.store : 0), 0);
export function buyPlot(s) {
  const k = s.orchard.plots; if (!orchardOpen(s) || k >= D.TREE_PLOTS || s.level < D.PLOT_LVL[k] || s.coins < D.PLOT_COST[k]) return false;
  s.coins -= D.PLOT_COST[k]; s.orchard.plots++; return true;
}
export function plantTree(s, i, k) {
  const tr = TREE[k]; if (!tr || !orchardOpen(s) || i < 0 || i >= s.orchard.plots || s.orchard.trees[i] || s.level < tr.lvl || s.coins < tr.cost) return false;
  s.coins -= tr.cost; s.orchard.trees[i] = { k, age: 0, store: 0, timer: 0 }; return true;
}
export function clearTree(s, i) { if (!s.orchard.trees[i]) return false; s.orchard.trees[i] = null; return true; }
export function pickTree(s, i) {
  const tr = s.orchard.trees[i]; if (!tr || !tr.store) return 0;
  const n = tr.store; s.inv[tr.k] = (s.inv[tr.k] || 0) + n; tr.store = 0;
  addXp(s, D.PRODUCTS[tr.k].xp * n); s.stats.fruit += n;
  return n;
}
export function pickAll(s) { let n = 0; for (let i = 0; i < D.TREE_PLOTS; i++) n += pickTree(s, i); return n; }
function orchardTick(s, dt) {
  const si = seasonIdx(s);
  for (const tr of s.orchard.trees) {
    if (!tr) continue;
    const T = TREE[tr.k];
    if (tr.age < T.grow) {
      tr.age += dt;
      if (tr.age >= T.grow) { s.stats.treesGrown[tr.k] = 1; emit(s, { type: 'treeGrown', k: tr.k }); }
      continue;
    }
    if (!T.seasons.includes(si)) continue;          // resting out of season
    tr.timer += dt;
    while (tr.timer >= T.every) {
      const room = treeHold(tr.k) - tr.store;
      if (room <= 0) { tr.timer = Math.min(tr.timer, T.every); break; }
      tr.timer -= T.every; tr.store += Math.min(T.yield, room);
    }
  }
}

// ---------- decor and visitors ----------
export const DEC = Object.fromEntries(D.DECOR.map(d => [d.id, d]));
export const visitCap = (s) => D.VISIT_CAP + (s.decor.gazebo ? 1 : 0);
export const visitEvery = (s) => D.VISIT_EVERY / (1 + charm(s) / 25);
export const visitsOpen = (s) => s.level >= D.VISIT_LVL;
export const townsOpen = (s) => D.TOWNS.filter(t => t.charm <= charm(s));
export function buyDecor(s, id) {
  const d = DEC[id]; if (!d || s.decor[id] || s.level < d.lvl || s.coins < d.cost) return false;
  s.coins -= d.cost; s.decor[id] = 1; s.visitTimer = Math.min(s.visitTimer, 30); return true;
}
function makeVisitor(s) {
  const towns = townsOpen(s);
  // towns you have no postcard from yet are three times as likely
  const tw = towns.map(t => s.cards[t.id] ? 1 : 3), tot = tw.reduce((a, b) => a + b, 0);
  let r = rand(s) * tot, ti = 0; for (; ti < towns.length - 1; ti++) { r -= tw[ti]; if (r <= 0) break; }
  const names = D.VISITOR_NAMES.filter(n => !s.visitors.some(x => x.name === n));
  const v = { name: names[Math.floor(rand(s) * names.length)], town: towns[ti].id, want: null, q: 0, coins: 0, born: s.t };
  const pool = [];
  // crops: only ones in season now, or ones already in the barn (enough for the smallest ask)
  // ...and they prefer what you can hand over soon: crops in the barn, then quick growers; slow crops are asked for less, and in smaller lots
  for (const c of unlockedCrops(s)) {
    const stock = s.inv[c.id] || 0, off = offSeason(s, c);
    if (off && stock < 3) continue;
    const eff = c.grow / growMult(s, c) / D.WATER_MULT;
    const hi = off ? Math.max(3, Math.min(8, stock)) : Math.max(3, Math.min(8, Math.round(8 * 240 / eff)));
    let w = thrives(s, c) ? 2 : off ? 0.5 : 1;
    if (stock >= hi) w *= 2.5; else if (eff > 300) w *= 0.4; else if (eff <= 120) w *= 1.5;
    pool.push({ id: c.id, w, q: [3, hi] });
  }
  for (const a of D.ANIMALS) if (s.animals[a.id].n > 0 && (animalInSeason(s, a) || (s.inv[a.product] || 0) >= 4)) pool.push({ id: a.product, w: 1.2, q: [2, 4] });
  for (const T of D.TREES) if (grownTrees(s, T.id) && (treeInSeason(s, T.id) || (s.inv[T.id] || 0) >= 3)) pool.push({ id: T.id, w: 1, q: [3, treeInSeason(s, T.id) ? 6 : Math.max(3, Math.min(6, s.inv[T.id]))] });
  for (const rc of unlockedRecipes(s)) if (kitchenOpen(s) && canProduce(s, rc)) pool.push({ id: rc.id, w: 0.8, q: [1, 2] });
  if (rand(s) < 0.3 || !pool.length) {   // a sightseer: just wants to look around, and tips (also when nothing fits right now)
    const top = Math.max(...unlockedCrops(s).map(c => sellPrice(s, c.id)));
    v.coins = Math.round(top * (2 + charm(s) / 20));
    return v;
  }
  let tw2 = pool.reduce((a, x) => a + x.w, 0), r2 = rand(s) * tw2, k = 0;
  for (; k < pool.length - 1; k++) { r2 -= pool[k].w; if (r2 <= 0) break; }
  const it = pool[k];
  v.want = it.id; v.q = it.q[0] + Math.floor(rand(s) * (it.q[1] - it.q[0] + 1));
  v.coins = Math.round(v.q * sellPrice(s, it.id) * (1.8 + charm(s) / 150));
  return v;
}
// friend towns: look after enough visitors from a town and it sends a gift every season
export const friendTowns = (s) => D.TOWNS.filter(t => (s.cards[t.id] || 0) >= D.FRIEND_CARDS);
export const giftValue = (s) => Math.round(Math.max(...unlockedCrops(s).map(c => sellPrice(s, c.id))) * D.FRIEND_GIFT);
function friendGifts(s) {
  const n = friendTowns(s).length; if (!n) return;
  const coins = giftValue(s) * n; addCoins(s, coins); s.stats.gifts += n;
  emit(s, { type: 'gifts', n, coins });
}
export const canServe = (s, k) => { const v = s.visitors[k]; return !!v && (!v.want || (s.inv[v.want] || 0) >= v.q); };
export function serveVisitor(s, k) {
  if (!canServe(s, k)) return false;
  const v = s.visitors[k];
  if (v.want) { s.inv[v.want] -= v.q; if (!s.inv[v.want]) delete s.inv[v.want]; }
  addCoins(s, v.coins); addXp(s, 5 + Math.round(charm(s) / 4));
  const first = !s.cards[v.town];
  s.cards[v.town] = (s.cards[v.town] || 0) + 1; s.stats.visitors++;
  s.visitors.splice(k, 1); s.visitTimer = Math.min(s.visitTimer, 20);
  emit(s, { type: 'visitor', name: v.name, town: v.town, coins: v.coins, first });
  return true;
}
// while you're away, visitors wait three times as long at the gate
let awayNow = false;
export const visitorLeavesIn = (s, v) => (v.away ? D.VISIT_LIFE * D.VISIT_AWAY_WAIT : D.VISIT_LIFE) - (s.t - v.born);
function visitorTick(s, dt) {
  for (let k = s.visitors.length - 1; k >= 0; k--) if (visitorLeavesIn(s, s.visitors[k]) <= 0) {
    const v = s.visitors.splice(k, 1)[0]; s.stats.missed++;
    emit(s, { type: 'visitorLeft', name: v.name, town: v.town, want: v.want });
  }
  if (!visitsOpen(s) || s.visitors.length >= visitCap(s)) return;
  s.visitTimer -= dt;
  if (s.visitTimer <= 0) { const v = makeVisitor(s); if (awayNow) v.away = true; s.visitors.push(v); s.visitTimer = visitEvery(s) * (0.7 + rand(s) * 0.6); emit(s, { type: 'visitorCame', name: v.name, town: v.town }); }
}

// ---------- orders ----------
const VILLAGERS = ['Granny Wren', 'Baker Tom', 'Little Ivy', 'Mayor Pell', 'Doc Alder', 'Chef Rosa', 'Old Barley', 'Teacher Lin', 'Smith Ada', 'Fisher Moss'];
function makeOrder(s) {
  const pool = [];
  for (const c of unlockedCrops(s)) pool.push({ id: c.id, w: thrives(s, c) ? 3 : offSeason(s, c) ? 0.6 : 1.4, per: c.grow, sell: c.sell, xp: c.xp });
  for (const a of D.ANIMALS) if (s.animals[a.id].n > 0 && (animalInSeason(s, a) || (s.inv[a.product] || 0) >= 4)) pool.push({ id: a.product, w: 1.6, per: a.every / s.animals[a.id].n, sell: D.PRODUCTS[a.product].sell, xp: D.PRODUCTS[a.product].xp });
  for (const T of D.TREES) { const n = grownTrees(s, T.id); if (n && treeInSeason(s, T.id)) pool.push({ id: T.id, w: 1.2, per: T.every / T.yield / n, sell: D.PRODUCTS[T.id].sell, xp: D.PRODUCTS[T.id].xp }); }
  for (const r of unlockedRecipes(s)) if (kitchenOpen(s) && canProduce(s, r)) pool.push({ id: r.id, w: 0.7, per: r.time * 2, sell: D.PRODUCTS[r.id].sell, xp: D.PRODUCTS[r.id].xp, dish: true });
  const kinds = 1 + (rand(s) < 0.55 ? 1 : 0) + (s.level >= 6 && rand(s) < 0.4 ? 1 : 0);
  const items = {}; let value = 0, xp = 0;
  const big = s.proj.bridge.done ? 1.3 : 1;
  for (let k = 0; k < kinds && pool.length; k++) {
    let tot = pool.reduce((a, x) => a + x.w, 0), r = rand(s) * tot, pick = 0;
    for (; pick < pool.length - 1; pick++) { r -= pool[pick].w; if (r <= 0) break; }
    const it = pool.splice(pick, 1)[0];
    const plots = s.rows * s.cols;
    const isProduct = !CROP[it.id];
    let q = it.dish ? 1 + rand(s) * 2.5 : isProduct ? (2 + rand(s) * 4) * Math.max(1, 60 / it.per) : (plots * 0.5 + rand(s) * plots * 0.6) * Math.min(1.6, 90 / it.per + 0.35);
    q = Math.max(it.dish ? 1 : 2, Math.min(60, Math.round(q * big)));
    items[it.id] = q; value += q * it.sell; xp += q * it.xp;
  }
  const free = VILLAGERS.filter(n => !s.orders.some(o => o.who === n));   // one order per villager at a time
  return {
    who: free[Math.floor(rand(s) * free.length)],
    items, coins: Math.round(value * (1.7 + rand(s) * 0.6) * priceMult(s)), xp: Math.round(xp * 1.5) + 2,
    hearts: Object.keys(items).length, born: s.t,
  };
}

// ---------- simulation step ----------
function helperAct(s, row, h) {
  const base = row * D.MAX_COLS;
  for (let c = 0; c < s.cols; c++) {
    const i = base + c; if (isRipe(s.tiles[i])) {
      const id = harvest(s, i);
      if (h.sell) {
        const keep = reservedFor(s, id) + projectReserve(s, id) + fairNeed(s, id);
        if ((s.inv[id] || 0) > keep) sell(s, id, 1);
      }
      return true;
    }
  }
  for (let c = 0; c < s.cols; c++) { const i = base + c; if (!s.tiles[i].c && plant(s, i, h.seed)) return true; }
  for (let c = 0; c < s.cols; c++) { const i = base + c; if (s.tiles[i].c && water(s, i)) return true; }
  return false;
}
// helpers keep goods back for an unfinished project the player has reached
function projectReserve(s, id) {
  for (const p of D.PROJECTS) {
    const st = s.proj[p.id]; if (st.done || s.level < p.lvl) continue;
    const need = (p.items[id] || 0) - (st.items[id] || 0); if (need > 0) return need;
    return 0;
  }
  return 0;
}

// ---------- weather ----------
// Spring and autumn get showers that water the field; summer is sunny, winter frosty. Fixed by farm time, so it is the same on every replay.
const hash = (n) => { let x = Math.imul(n ^ 0x5bd1e995, 0x2c1b3c6d); x ^= x >>> 15; x = Math.imul(x, 0x297a2d39); return ((x ^ (x >>> 13)) >>> 0) / 4294967296; };
export function weather(s) {
  const si = seasonIdx(s);
  if (si === 1) return 'sun';
  if (si === 3) return 'snow';
  if (s.t < D.SEASON_LEN) return 'clear';   // no showers in the very first spring: new players learn to water by hand
  const slot = Math.floor(s.t / D.RAIN_SLOT), into = s.t - slot * D.RAIN_SLOT;
  return hash(slot) < D.RAIN_CHANCE && into < D.RAIN_LEN ? 'rain' : 'clear';
}
export function tick(s, dt) {
  const before = seasonIdx(s);
  s.t += dt;
  if (weather(s) === 'rain') for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) {
    const t = s.tiles[r * D.MAX_COLS + c]; if (t.c && t.p < 1 && t.w < s.t + 20) t.w = s.t + 20;   // the rain keeps planted soil wet
  }
  // crops grow (the moist/dry boundary is split exactly)
  for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) {
    const t = s.tiles[r * D.MAX_COLS + c];
    if (!t.c || t.p >= 1) continue;
    const cr = CROP[t.c], g = growMult(s, cr, r < greenRows(s)) / cr.grow;
    const start = s.t - dt, wet = Math.max(0, Math.min(dt, t.w - start));
    t.p = Math.min(1, t.p + g * (wet * D.WATER_MULT + (dt - wet)));
  }
  // helpers
  for (let r = 0; r < s.rows; r++) {
    const h = s.helpers[r]; if (!h) continue;
    const iv = helperInterval(s, h);
    h.acc += dt;
    while (h.acc >= iv) { h.acc -= iv; if (!helperAct(s, r, h)) { h.acc = Math.min(h.acc, iv); break; } }
  }
  // mill keeps the feed bin topped up
  if (s.millAuto && s.proj.mill.done && s.feed < feedCap(s) * 0.3) {
    for (const id of Object.keys(D.FEED_FROM)) {
      const stoves = s.kitchen.slots.reduce((a, sl) => a + (sl.r && sl.rep ? RECIPE[sl.r].items[id] || 0 : 0), 0);   // one batch for each repeating stove
      const spare = (s.inv[id] || 0) - reservedFor(s, id) - projectReserve(s, id) - stoves;
      if (spare > 0) mill(s, id, spare);
    }
  }
  kitchenTick(s, dt);
  orchardTick(s, dt);
  pondTick(s, dt);
  // animals
  for (const a of D.ANIMALS) {
    const st = s.animals[a.id]; if (!st.n) continue;
    if (!animalInSeason(s, a)) continue;     // ducks rest through winter
    st.timer += dt;
    while (st.timer >= a.every) {
      const room = st.n * D.STORE_PER_ANIMAL - st.store;
      let units = Math.min(st.n, room);
      if (a.feed) units = Math.min(units, Math.floor(s.feed / a.feed));
      if (units <= 0) { st.timer = Math.min(st.timer, a.every); break; }
      st.timer -= a.every; st.store += units; s.feed -= units * a.feed;
    }
  }
  // village board: unfilled orders leave after a while so the board never stalls
  for (let k = s.orders.length - 1; k >= 0; k--) {
    const o = s.orders[k];
    if (s.t - (o.born ?? s.t) >= D.ORDER_LIFE) { s.orders.splice(k, 1); s.orderTimer = Math.min(s.orderTimer, 8); emit(s, { type: 'orderLeft', who: o.who }); }
  }
  ensureFair(s);
  visitorTick(s, dt);
  if (s.orders.length < orderSlots(s)) {
    s.orderTimer -= dt;
    if (s.orderTimer <= 0) { s.orders.push(makeOrder(s)); s.orderTimer = 25; }
  }
  if (seasonIdx(s) !== before) { s.stats.seasons++; emit(s, { type: 'season', season: seasonIdx(s) }); friendGifts(s); }
}

// Offline catch-up in coarse steps. Returns a summary of what happened.
export function catchUp(s, seconds) {
  const cap = offlineCap(s), secs = Math.max(0, Math.min(seconds, cap));
  awayNow = true;
  for (const v of s.visitors) v.away = true;   // whoever is already at the gate waits longer too
  const b = { fish: potsHeld(s), fruit: fruitWaiting(s), visitors: s.stats.visitors, missed: s.stats.missed, gifts: s.stats.gifts, coins: s.coins, harvested: s.stats.harvested, products: animalStore(s), level: s.level, t: s.t };
  const evSave = s.ev; s.ev = [];
  let left = secs;
  while (left > 0) { const d = Math.min(5, left); tick(s, d); left -= d; }
  awayNow = false;
  const came = s.ev.filter(e => e.type === 'visitorCame').length;
  const levelEv = s.ev.filter(e => e.type === 'level' || e.type === 'project');
  s.ev = evSave; for (const e of levelEv) emit(s, e);
  s.stats.bestAway = Math.max(s.stats.bestAway, seconds);
  return { away: seconds, simulated: secs, capped: seconds > cap, coins: s.coins - b.coins, harvested: s.stats.harvested - b.harvested,
    products: animalStore(s) - b.products, fruit: fruitWaiting(s) - b.fruit, fish: potsHeld(s) - b.fish, visitorsCame: came, visitorsWaiting: s.visitors.length, visitorsMissed: s.stats.missed - b.missed, gifts: s.stats.gifts - b.gifts, levels: s.level - b.level, seasons: Math.floor(s.t / D.SEASON_LEN) - Math.floor(b.t / D.SEASON_LEN) };
}
const animalStore = (s) => D.ANIMALS.reduce((a, x) => a + s.animals[x.id].store, 0);

// ---------- achievements ----------
const ACH_TEST = {
  firstHarvest: s => s.stats.harvested >= 1, h100: s => s.stats.harvested >= 100, h1000: s => s.stats.harvested >= 1000, h10000: s => s.stats.harvested >= 10000,
  water200: s => s.stats.watered >= 200,
  c1k: s => s.stats.earned >= 1e3, c100k: s => s.stats.earned >= 1e5, c10m: s => s.stats.earned >= 1e7,
  helper1: s => helperCount(s) >= 1, helperAll: s => helperCount(s) >= D.MAX_ROWS,
  chicken: s => s.animals.chicken.n > 0, cow: s => s.animals.cow.n > 0, animals10: s => animalCount(s) >= 10,
  allAnimals: s => D.ANIMALS.every(a => s.animals[a.id].n > 0),
  gen2: s => s.gen >= 2, heir25: s => s.heir >= 25, gen2fest: s => s.gen >= 2 && s.proj.festival.done,
  duck: s => s.animals.duck.n > 0, goat: s => s.animals.goat.n > 0, alpaca: s => s.animals.alpaca.n > 0, animals25: s => animalCount(s) >= 25,
  order1: s => s.stats.orders >= 1, order25: s => s.stats.orders >= 25, order100: s => s.stats.orders >= 100,
  allLand: s => s.rows >= D.MAX_ROWS && s.cols >= D.MAX_COLS,
  project1: s => D.PROJECTS.some(p => s.proj[p.id].done), festival: s => s.proj.festival.done,
  year: s => s.stats.harvestSeasons === 15, allCrops: s => D.CROPS.every(c => c.heir || s.stats.grown[c.id]),
  heirCrops: s => HEIR_CROPS.every(c => s.stats.grown[c.id]), gen5: s => s.gen >= 5,
  quicker: s => { const f = s.stats.fest || []; return f.some((x, i) => i && f[i - 1].gen === x.gen - 1 && x.t < f[i - 1].t); },
  lvl10: s => s.level >= 10, lvl20: s => s.level >= 20, offline1h: s => s.stats.bestAway >= 3600,
  winterCrop: s => s.stats.winterThrive > 0,
  ribbon1: s => s.ribbons >= 1, gold: s => s.stats.golds >= 1, ribbon24: s => s.ribbons >= 24,
  glass: s => greenRows(s) > 0,
  decor1: s => charm(s) > 0, decorAll: s => D.DECOR.every(d => s.decor[d.id]),
  visitor1: s => s.stats.visitors >= 1, visitor50: s => s.stats.visitors >= 50,
  friend1: s => friendTowns(s).length >= 1, friend6: s => friendTowns(s).length >= 6,
  cards6: s => Object.keys(s.cards).length >= 6, cardsAll: s => D.TOWNS.every(t => s.cards[t.id]),
  fish1: s => s.stats.fish >= 1, fish100: s => s.stats.fish >= 100, koi: s => (s.stats.fishKinds.koi || 0) > 0,
  allFish: s => D.FISH.every(f => s.stats.fishKinds[f.id]), pots6: s => s.pond.pots >= D.POTS,
  fruit1: s => s.stats.fruit >= 1, fruit500: s => s.stats.fruit >= 500, grove: s => grownTrees(s) >= D.TREE_PLOTS,
  allTrees: s => D.TREES.every(t => s.stats.treesGrown[t.id]),
  chef1: s => s.stats.cooked >= 1, chef100: s => s.stats.cooked >= 100,
};
export function checkAch(s) {
  for (const a of D.ACHIEVEMENTS) if (!s.ach[a.id] && ACH_TEST[a.id]?.(s)) { s.ach[a.id] = Math.round(s.t); emit(s, { type: 'ach', id: a.id, name: a.name }); }
}

// ---------- number formatting ----------
const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
export function fmt(n) {
  if (!isFinite(n)) return '∞';
  const neg = n < 0; n = Math.abs(n);
  let out;
  if (n < 1000) out = String(Math.floor(n));
  else {
    let e = Math.min(SUFFIX.length - 1, Math.floor(Math.log10(n) / 3));
    let v = n / Math.pow(1000, e);
    if (v >= 999.5 && e < SUFFIX.length - 1) { e++; v /= 1000; }   // 999,999 reads 1M, not 1000K
    out = (v >= 100 ? v.toFixed(0) : (v >= 10 ? v.toFixed(1) : v.toFixed(2)).replace(/\.?0+$/, '')) + SUFFIX[e];
    if (e === SUFFIX.length - 1 && n >= 1e36) out = n.toExponential(2);
  }
  return (neg ? '-' : '') + out;
}
export function fmtTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  if (sec < 60) return sec + 's';
  if (sec < 3600) return Math.floor(sec / 60) + 'm ' + String(sec % 60).padStart(2, '0') + 's';
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h + 'h ' + String(m).padStart(2, '0') + 'm';
}
