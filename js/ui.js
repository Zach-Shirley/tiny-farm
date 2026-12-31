// Tiny Farm page: rendering, input, saving. Game rules live in sim.js.
import * as D from './data.js';
import * as S from './sim.js';
import * as A from './art.js';
import { sfx, muted, setMuted } from './audio.js';

const SAVE_KEY = 'tiny-farm:save', UI_KEY = 'tiny-farm:ui';
const $ = (id) => document.getElementById(id);
const { fmt, fmtTime } = S;
const ic = (id, cls = 'ic') => `<span class="${cls}">${A.svg(A.itemIcon(id))}</span>`;
const nameOf = (id) => S.CROP[id]?.name || D.PRODUCTS[id]?.name || id;

let s, ui = { seed: 'turnip', tab: 'farm' }, started = false, paused = false, wiping = false;
try { Object.assign(ui, JSON.parse(localStorage.getItem(UI_KEY) || '{}')); } catch {}
let saved = null;
try { saved = localStorage.getItem(SAVE_KEY); } catch {}
s = (saved && S.load(saved)) || S.newState();
const isNew = !saved || !S.load(saved);
// Nothing is saved on the title screen, so time spent there still counts as time away when Start is pressed.
function save() { if (!started || wiping) return; s.lastSeen = Date.now(); try { localStorage.setItem(SAVE_KEY, S.serialize(s)); localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch {} }

// ---------- start / pause ----------
$('startArt').innerHTML = A.svg(A.soil(false, 1) + A.crop('pumpkin', 3, 1), '', '0 0 100 100') + A.svg(A.ANIMAL_ART.chicken) + A.svg(A.soil(true, 2) + A.crop('sunflower', 3, 2));
$('coinIco').innerHTML = A.svg(A.itemIcon('coin'));
$('heartIco').innerHTML = A.svg(A.itemIcon('heart'));
if (!isNew) { $('startBtn').textContent = 'Continue farming'; $('startNote').textContent = `Level ${s.level} · ${fmt(s.coins)} coins`; }
$('startBtn').onclick = () => {
  if (started) return;
  const away = (Date.now() - s.lastSeen) / 1000, awaySummary = !isNew && away > 60 ? S.catchUp(s, away) : null;
  $('startScreen').hidden = true; $('app').hidden = false; started = true; lastNow = Date.now();
  sfx.click(); showTab(ui.tab, true);
  if (awaySummary) showAway(awaySummary);
  save();
};
// the pond rod (see the pond section)
const fishing = { state: 'idle', at: 0, timer: 0, msg: 'Tap <b>Cast</b>, then reel in the moment the float dips.' };
function setPaused(p) { paused = p; if (p) { clearTimeout(fishing.timer); fishing.state = 'idle'; fishing.msg = 'Tap <b>Cast</b>, then reel in the moment the float dips.'; renderPond(); } $('pauseScreen').hidden = !p; $('pauseBtn').textContent = p ? '▶' : '❚❚'; if (!p) lastNow = Date.now(); save(); }
$('pauseBtn').onclick = () => setPaused(true);
$('resumeBtn').onclick = () => setPaused(false);
function syncMute() { $('muteBtn').textContent = muted ? '🔇' : '🔊'; $('muteBtn').setAttribute('aria-label', muted ? 'Unmute' : 'Mute'); }
$('muteBtn').onclick = () => { setMuted(!muted); syncMute(); sfx.click(); };
syncMute();

// ---------- modal ----------
function modal(html, buttons = [{ label: 'OK', primary: true }]) {
  $('modalCard').innerHTML = html + `<div class="rowC" style="justify-content:center;margin-top:12px;gap:8px">${buttons.map((b, k) => `<button class="btn ${b.primary ? 'primary' : ''}" data-k="${k}">${b.label}</button>`).join('')}</div>`;
  $('modal').hidden = false;
  $('modalCard').querySelectorAll('[data-k]').forEach(el => el.onclick = () => { $('modal').hidden = true; buttons[+el.dataset.k].fn?.(); });
}
function showAway(sum) {
  const parts = [];
  if (sum.harvested) parts.push(`Your helpers picked <b>${fmt(sum.harvested)}</b> crops.`);
  if (sum.coins > 0) parts.push(`You earned <b>${fmt(sum.coins)}</b> coins.`);
  if (sum.products) parts.push(`Your animals made <b>${fmt(sum.products)}</b> goods, waiting to be collected.`);
  if (sum.fish > 0) parts.push(`Your crab pots caught <b>${fmt(sum.fish)}</b> fish (Pond tab).`);
  if (sum.fruit > 0) parts.push(`<b>${fmt(sum.fruit)}</b> fruit ripened in the orchard, ready to pick.`);
  if (sum.visitorsCame || sum.visitorsMissed) {
    let v = `${sum.visitorsCame} visitor${sum.visitorsCame === 1 ? '' : 's'} came by.`;
    if (sum.visitorsWaiting) v += ` <b>${sum.visitorsWaiting}</b> ${sum.visitorsWaiting === 1 ? 'is' : 'are'} still waiting at the gate.`;
    if (sum.visitorsMissed) v += ` ${sum.visitorsMissed} couldn't wait and went home.`;
    parts.push(v);
  }
  if (D.ANIMALS.some(a => a.feed && s.animals[a.id].n) && s.feed < 1) parts.push(`⚠️ The feed bin ran empty, so animals stopped making goods. Refill it in the <b>Animals</b> tab.`);
  if (sum.gifts) parts.push(`💌 Friend towns sent ${sum.gifts} gift${sum.gifts > 1 ? 's' : ''}.`);
  if (sum.seasons) parts.push(`${sum.seasons} season change${sum.seasons > 1 ? 's' : ''} went by.`);
  if (!sum.harvested && s.tiles.some(t => t.c)) parts.unshift('Your crops kept growing while you were away. Some may be ready to pick.');
  if (!parts.length) parts.push('Your crops kept growing. Hire helpers to keep the farm busy while you\'re away.');
  modal(`<h2>Welcome back!</h2><p class="muted">You were away ${fmtTime(sum.away)}.</p><p>${parts.join('<br>')}</p>${sum.capped ? `<p class="muted"><small>Offline progress is capped at ${fmtTime(sum.simulated)}. A cosier farmhouse in the Shop lets it run longer.</small></p>` : ''}`, [{ label: 'Lovely', primary: true }]);
}

// ---------- toasts & floaters ----------
// Level-ups, finished projects and new generations are "important": on a full toast stack they are never pushed
// out by lesser news, which waits its turn instead (phones show one toast at a time).
const toastQ = [];
function toast(html, ms = 3200, imp = false) {
  const box = $('toasts'), max = innerWidth < 600 ? 1 : 2;
  if (!imp && box.children.length >= max && [...box.children].every(c => c.dataset.imp)) { if (toastQ.length < 4) toastQ.push([html, ms]); return; }
  const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = html; if (imp) el.dataset.imp = '1';
  box.appendChild(el);
  while (box.children.length > max) ([...box.children].find(c => !c.dataset.imp && c !== el) || box.firstChild).remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.remove(); if (toastQ.length && box.children.length < max) toast(...toastQ.shift()); }, 400); }, ms);
}
// "someone left" notes: at most one every 30 seconds, so a busy late game doesn't spam them
let lastQuiet = 0;
function quietToast(html, ms) { const now = performance.now(); if (now - lastQuiet < 30000) return; lastQuiet = now; toast(html, ms); }
function floater(text, x, y) {
  const el = document.createElement('div'); el.className = 'floater'; el.textContent = text;
  el.style.left = (x - 10) + 'px'; el.style.top = (y - 20) + 'px';
  document.body.appendChild(el); setTimeout(() => el.remove(), 900);
}
// the picked crop hops out of its patch and fades toward the top of the screen
function popIcon(id, i) {
  const t = tileEls[i]; if (!t || reduceMotion) return;
  const r = t.getBoundingClientRect(), el = document.createElement('div');
  el.className = 'popIcon'; el.innerHTML = A.svg(A.itemIcon(id));
  el.style.left = (r.left + r.width / 2 - 18) + 'px'; el.style.top = (r.top + r.height / 2 - 22) + 'px';
  el.style.setProperty('--dx', ((Math.random() - 0.5) * 40).toFixed(0) + 'px');
  document.body.appendChild(el); setTimeout(() => el.remove(), 700);
}
// a burst of leaves for level-ups
function leafBurst() {
  if (reduceMotion) return;
  const box = document.createElement('div'); box.className = 'burst';
  const ch = ['🍃', '🌿', '✿', '🌼'];
  for (let k = 0; k < 18; k++) {
    const sp = document.createElement('span'); sp.textContent = ch[k % 4];
    const a = (k / 18) * Math.PI * 2, d = 90 + Math.random() * 80;
    sp.style.setProperty('--x', (Math.cos(a) * d).toFixed(0) + 'px'); sp.style.setProperty('--y', (Math.sin(a) * d - 40).toFixed(0) + 'px');
    sp.style.animationDelay = (Math.random() * 0.12).toFixed(2) + 's';
    box.appendChild(sp);
  }
  document.body.appendChild(box); setTimeout(() => box.remove(), 1300);
}
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
function handleEvents() {
  for (const e of s.ev) {
    if (e.type === 'level') {
      sfx.level(); leafBurst();
      const un = [...e.crops.map(n => n + ' seeds'), ...e.animals.map(n => n === 'Sheep' ? n : n + 's')];
      if (e.level === 2) un.push('the village board');
      if (e.level === D.HELPER_UNLOCK_LVL) un.push('helpers (Shop)');
      if (e.level === D.KITCHEN_LVL) un.push('the kitchen (Barn)');
      if (e.level === D.ORCHARD_LVL) un.push('the orchard (Animals tab)');
      if (e.level === D.FISH_LVL) un.push('the pond (new Pond tab)');
      if (e.level === D.POT_LVL[0]) un.push('crab pots (Pond tab)');
      un.push(...D.FISH.filter(f => f.lvl === e.level && f.lvl > D.FISH_LVL).map(f => D.PRODUCTS[f.id].name + ' in the pond'));
      un.push(...D.TREES.filter(x => x.lvl === e.level && x.lvl > D.ORCHARD_LVL).map(x => x.name + ' trees'));
      un.push(...D.RECIPES.filter(r => r.lvl === e.level && r.lvl > D.KITCHEN_LVL).map(r => D.PRODUCTS[r.id].name + ' recipe'));
      toast(`<b>Level ${e.level}!</b>${un.length ? '<br>Unlocked: ' + un.join(', ') : ''}`, 5000, true);
    } else if (e.type === 'ach') { sfx.ach(); toast(`🏅 <b>${e.name}</b> <small>${D.ACHIEVEMENTS.find(a => a.id === e.id).desc}</small>`, 2600); }
    else if (e.type === 'order') { sfx.coin(); toast(`${e.who} says thank you! +${fmt(e.coins)} coins, +${e.hearts} ♥`); }
    else if (e.type === 'passOn') toast(`🌰 <b>Generation ${e.gen}</b> begins · ${e.heir} heirloom seeds${e.crops && e.crops.length ? `<br>New heirloom crop: ${e.crops.join(', ')}` : ''}`, e.crops && e.crops.length ? 5000 : 4000, true);
    else if (e.type === 'project') { sfx.level(); toast(`🎉 <b>${e.name}</b> is finished!<br>${e.reward}${e.rec && e.rec.prev != null ? `<br>⏱ ${fmtTime(e.rec.t)}: ${e.rec.t < e.rec.prev ? `${fmtTime(e.rec.prev - e.rec.t)} faster than` : `${fmtTime(e.rec.t - e.rec.prev)} slower than`} generation ${e.rec.gen - 1}` : ''}`, 6000, true); if (e.id === 'festival') setTimeout(festivalModal, 800); }
    else if (e.type === 'orderLeft') quietToast(`${e.who} found what they needed elsewhere. A new order is coming.`, 2600);
    else if (e.type === 'fair') toast(`🎀 <b>County Fair</b>: this season's showcase is ${nameOf(e.item)}. See the Village tab.`, 4500);
    else if (e.type === 'ribbon') { sfx.ach(); toast(`🎀 <b>${['Bronze', 'Silver', 'Gold'][e.tier - 1]} ribbon!</b> +${fmt(e.coins)} coins, and everything sells for a little more.`, 4000); }
    else if (e.type === 'visitorCame') { if (ui.tab !== 'village') toast(`🧳 ${e.name} from ${townName(e.town)} is at the gate.`, 2400); }
    else if (e.type === 'visitorLeft') quietToast(`${e.name} from ${townName(e.town)} couldn't wait any longer and headed home.`, 2400);
    else if (e.type === 'gifts') { sfx.coin(); toast(`💌 Gifts from ${e.n} friend town${e.n > 1 ? 's' : ''}: +${fmt(e.coins)} coins`, 3000); }
    else if (e.type === 'visitor') { sfx.coin(); toast(`${e.name} heads home happy. +${fmt(e.coins)} coins${e.first ? `<br>📮 <b>New postcard</b> from ${townName(e.town)}!` : ''}`, e.first ? 3800 : 2400); }
    else if (e.type === 'fish') { if (e.id === 'koi') { sfx.ach(); leafBurst(); } }
    else if (e.type === 'treeGrown') { sfx.level(); toast(`🌳 Your <b>${S.TREE[e.k].name} tree</b> has grown up${S.treeInSeason(s, e.k) ? ' and will fruit soon' : `. It fruits in ${seasonList(S.TREE[e.k].seasons, ' and ')}`}.`, 3600); }
    else if (e.type === 'season') { const se = D.SEASONS[e.season]; const resting = D.ANIMALS.filter(a => a.seasons && s.animals[a.id].n && a.seasons.includes(e.season) !== a.seasons.includes((e.season + 3) % 4)).map(a => a.seasons.includes(e.season) ? `Your ${a.name.toLowerCase()}s are laying again.` : `Your ${a.name.toLowerCase()}s rest until spring.`).join(' ');
      toast(`${se.icon} <b>${se.name}</b> has come. ${thrivingList(e.season)}${resting ? ' ' + resting : ''}`, 5000); }
  }
  s.ev.length = 0;
}
const townName = (id) => D.TOWNS.find(t => t.id === id)?.name || id;
function thrivingList(si) {
  const l = S.unlockedCrops(s).filter(c => c.seasons.includes(si)).map(c => c.name);
  return l.length ? 'Thriving now: ' + l.join(', ') + '.' : '';
}
function festivalModal() {
  modal(`<h2>Festival Champion!</h2><div class="startArt">${A.svg(A.crop('moonbean', 3, 1))}${A.svg(A.itemIcon('heart'))}${A.svg(A.crop('pumpkin', 3, 2))}</div><p>The whole village came out for your Harvest Festival. Tiny Farm isn't so tiny any more.</p><p class="muted">The County Fair now runs every season: enter its showcase for ribbons that make everything sell for more. When you're ready, the Village tab lets you pass the farm on to the next generation for heirloom seeds.</p>`, [{ label: 'Show me', primary: true, fn: showHeirloom }, { label: 'Later' }]);
}
// open the Village at the Heirloom seeds card (it sits above the board and projects)
function showHeirloom() {
  showTab('village');
  setTimeout(() => { const el = document.getElementById('heirTitle'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 80);
}

// ---------- field ----------
const field = $('field');
// Wide screens show the farm and one other tab side by side (the layout itself is in style.css, "desk")
const deskMq = matchMedia('(min-width: 1080px) and (min-height: 560px)');
const desk = () => deskMq.matches;
let sideTab = 'village'; // what the side panel shows when nothing else was picked
deskMq.addEventListener('change', () => { if (started) showTab(ui.tab, true); });
let tileEls = [], tileKeys = [], layoutKey = '';
let tsKey = '';
// On a phone held sideways the field is drawn on its side, each row running down the screen, so all 48 patches fit.
// Only the drawing turns: patch numbers, rows and saves are the same.
const turnMq = matchMedia('(max-height: 480px) and (min-width: 640px)');
function layoutField() {
  // sized from the field area's real height: it shrinks when Harvest all / Water all or a hint appear, so re-check every render
  const area = $('fieldArea');
  const canCol = s.cols < D.MAX_COLS, canRow = s.rows < D.MAX_ROWS, tags = s.helpers.some(Boolean) ? 24 : 0;
  // the biggest patch that fits, upright or on its side
  const fit = (side) => {
    const across = side ? s.rows : s.cols, down = side ? s.cols : s.rows;
    const w = (desk() ? area.clientWidth - 24 : Math.min(area.clientWidth, 720)) - (side ? 0 : 24) - 22 - 4 * across - ((side ? canRow : canCol) ? 46 : 0) - 8;
    const h = area.clientHeight - (side ? tags + 16 : 22) - 4 * down - ((side ? canCol : canRow) ? (side ? 32 : 44) : 0) - 8;
    return Math.floor(Math.min(desk() ? 168 : 104, w / across, h / down));
  };
  const turned = turnMq.matches && fit(true) > fit(false); area.classList.toggle('turned', turned);
  const ts = Math.max(innerHeight <= 480 ? 26 : 36, fit(turned));
  const tk = ts + ':' + s.cols + ':' + s.rows + turned + tags;
  if (tk !== tsKey) {
    tsKey = tk; field.style.setProperty('--ts', ts + 'px');
    field.style.gridTemplateColumns = turned ? `repeat(${s.rows}, ${ts}px)` : `24px repeat(${s.cols}, ${ts}px)`;
    field.style.gridTemplateRows = turned ? `${tags}px repeat(${s.cols}, ${ts}px)` : '';
  }
  const key = s.rows + 'x' + s.cols + 'g' + S.greenRows(s);
  if (key === layoutKey) return; layoutKey = key;
  let h = '';
  for (let r = 0; r < s.rows; r++) {
    h += `<div class="rowTag" data-row="${r}"></div>`;
    for (let c = 0; c < s.cols; c++) { const i = r * D.MAX_COLS + c; h += `<button class="tile${r < S.greenRows(s) ? ' gh' : ''}" data-i="${i}" aria-label="Patch ${r + 1}-${c + 1}"><span class="drop">💧</span><span class="sv"></span><span class="pb"><i></i></span></button>`; }
  }
  field.innerHTML = h;
  tileEls = []; tileKeys = [];
  field.querySelectorAll('.tile').forEach(el => { tileEls[+el.dataset.i] = el; });
  rowTagKey = '';
}
addEventListener('resize', () => { layoutKey = ''; if (started) layoutField(); });

// growth stages: seed, sprout, growing, almost ripe (4), ripe (3)
const stageOf = (t) => !t.c ? -1 : t.p >= 1 ? 3 : t.p < 0.12 ? 0 : t.p < 0.45 ? 1 : t.p < 0.8 ? 2 : 4;
function renderField() {
  for (let i = 0; i < tileEls.length; i++) {
    const el = tileEls[i]; if (!el) continue;
    const t = s.tiles[i], moist = S.isMoist(s, t), stg = stageOf(t);
    const key = `${t.c}|${stg}|${moist}`;
    if (tileKeys[i] !== key) {
      tileKeys[i] = key;
      // soil and plant are separate pictures so the plant can sway without redrawing the rough-edge filter
      el.querySelector('.sv').innerHTML = A.svg(A.soil(moist, i)) + (t.c ? A.svg(A.crop(t.c, stg, i), 'pl') : '');
      el.classList.toggle('ripe', stg === 3);
      el.classList.toggle('sway', stg === 1 || stg === 2 || stg === 4);
      el.style.setProperty('--sd', (-((i * 0.37) % 3)).toFixed(2) + 's');
      el.classList.toggle('dry', !!t.c && stg < 3 && !moist);
      el.setAttribute('aria-label', t.c ? `${S.CROP[t.c].name}${stg === 3 ? ', ready' : ''}` : 'Empty soil');
    }
    const pb = el.querySelector('.pb');
    if (t.c && t.p < 1) { pb.style.display = ''; pb.firstChild.style.width = (t.p * 100).toFixed(1) + '%'; } else pb.style.display = 'none';
  }
  renderRowTags();
  renderWeather();
}
// weather over the field: showers in spring and autumn (they water the soil), sun in summer, frost in winter
let lastWeather = '';
function renderWeather() {
  const w = S.weather(s); if (w === lastWeather) return;
  if (w === 'rain' && lastWeather) toast(`🌧 A ${D.SEASONS[S.seasonIdx(s)].name.toLowerCase()} shower is watering the field.`, 2600);
  lastWeather = w;
  $('weather').className = 'weather ' + w;
  $('field').classList.toggle('frost', w === 'snow');
  $('seasonIco').dataset.w = w;
}
let rowTagKey = '';
function renderRowTags() {
  const key = s.helpers.map(h => h ? h.seed : '-').join(',');
  if (key === rowTagKey) return; rowTagKey = key;
  field.querySelectorAll('.rowTag').forEach(el => {
    const r = +el.dataset.row, h = s.helpers[r];
    el.innerHTML = h ? A.svg(A.helperArt(r)) : '';
    el.title = h ? `${h.name} tends this row (${S.CROP[h.seed].name})` : '';
  });
}

// painting: drag across tiles to repeat the first action
let paint = null;
function tileAt(e) { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.tile'); return el && field.contains(el) ? +el.dataset.i : null; }
function act(i, kind, e) {
  if (kind === 'harvest') {
    const id = S.harvest(s, i); if (!id) return false;
    sfx.harvest(); popIcon(id, i); if (e) floater('+' + S.CROP[id].xp + 'xp', e.clientX, e.clientY);
  } else if (kind === 'plant') {
    if (!S.plant(s, i, ui.seed)) {
      if (!paint?.warned) { sfx.no(); flashHint(!S.cropOpen(s, S.CROP[ui.seed]) ? 'That seed is still locked.' : `Not enough coins for ${S.CROP[ui.seed].name} seeds (${S.seedCost(s, ui.seed)}). Sell some crops!`); if (paint) paint.warned = true; }
      return false;
    }
    sfx.plant();
  } else if (kind === 'water') { if (!S.water(s, i)) return false; sfx.water(); }
  else return false;
  tileKeys[i] = ''; tileEls[i]?.classList.add('pop'); setTimeout(() => tileEls[i]?.classList.remove('pop'), 260);
  return true;
}
field.addEventListener('pointerdown', (e) => {
  const row = e.target.closest('.rowTag'); if (row) { if (s.helpers[+row.dataset.row]) flashHint(row.title); else if (s.level >= D.HELPER_UNLOCK_LVL) flashHint('Hire a helper for this row in the Shop.'); return; }
  const i = tileAt(e); if (i == null) return;
  e.preventDefault();
  const kind = S.tapAction(s, i);
  if (!kind) { const t = s.tiles[i]; if (t.c) flashHint(`${S.CROP[t.c].name}: ready in ${fmtTime(S.timeLeft(s, i))}${S.isMoist(s, t) ? ' (watered)' : ''}${S.underGlass(s, i) ? ' · under glass' : ''}`); return; }
  try { field.setPointerCapture(e.pointerId); } catch {}
  paint = { kind, done: new Set([i]) };
  act(i, kind, e); afterAction();
});
field.addEventListener('pointermove', (e) => {
  if (!paint) return;
  const i = tileAt(e); if (i == null || paint.done.has(i)) return;
  paint.done.add(i);
  if (S.tapAction(s, i) === paint.kind && act(i, paint.kind, e)) afterAction();
});
const endPaint = () => { paint = null; };
field.addEventListener('pointerup', endPaint); field.addEventListener('pointercancel', endPaint); field.addEventListener('lostpointercapture', endPaint);

function afterAction() { renderField(); renderHud(); renderFarmBar(); }

// ---------- seed strip ----------
let seedKey = '';
function renderSeeds() {
  const si = S.seasonIdx(s), free = S.freeSeeds(s);
  const next = D.CROPS.find(c => !c.heir && c.lvl > s.level);
  const key = [s.level, s.heir, si, ui.seed, s.upg.seedbag, free, ...D.CROPS.map(c => S.seedCost(s, c.id) <= s.coins ? 1 : 0)].join();
  if (key === seedKey) return; seedKey = key;
  if (!S.cropOpen(s, S.CROP[ui.seed])) ui.seed = 'turnip';
  const list = S.unlockedCrops(s);
  let h = '';
  for (const c of list) {
    const cost = free && c.id === 'turnip' ? 0 : S.seedCost(s, c.id);
    h += `<button class="seed ${ui.seed === c.id ? 'sel' : ''}" data-seed="${c.id}" role="option" aria-selected="${ui.seed === c.id}" title="${c.name}: ${fmtTime(c.grow)} to grow, sells for ${fmt(S.sellPrice(s, c.id))}${S.thrives(s, c) ? ' (thriving this season)' : S.offSeason(s, c) ? ' (out of season: slow)' : ''}">
      ${S.thrives(s, c) ? '<span class="thr">✨</span>' : S.offSeason(s, c) ? '<span class="off">slow</span>' : ''}
      ${A.svg(A.crop(c.id, 3, 5))}<span class="nm">${c.heir ? '🌰' : ''}${c.name}</span><span class="cost" style="${cost > s.coins ? 'color:#b0452f' : ''}">${cost ? '🪙' + fmt(cost) : 'free'}·${fmtTime(c.grow / S.growMult(s, c)).replace(' ', '')}</span></button>`;
  }
  if (next) h += `<button class="seed locked" disabled>${A.svg(A.crop(next.id, 3, 5))}<span class="nm">${next.name}</span><span class="cost">Lv ${next.lvl}</span></button>`;
  $('seedStrip').innerHTML = h;
}
$('seedStrip').addEventListener('wheel', (e) => { const el = e.currentTarget; if (el.scrollWidth > el.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.currentTarget.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
$('seedStrip').addEventListener('click', (e) => { const b = e.target.closest('[data-seed]'); if (!b) return; ui.seed = b.dataset.seed; seedKey = ''; sfx.click(); renderSeeds();
  const c = S.CROP[ui.seed], se = D.SEASONS.map(x => x.name);
  flashHint(S.thrives(s, c) ? `✨ ${c.name} thrives in ${se[S.seasonIdx(s)].toLowerCase()}: grows faster and sells for more.` : S.offSeason(s, c) ? `"slow": ${c.name} is out of season. It grows slowly now; best in ${c.seasons.map(i => se[i].toLowerCase()).join(' and ')}.` : `${c.name}: ${fmtTime(c.grow)} to grow, sells for ${fmt(S.sellPrice(s, c.id))}.`); });

// ---------- yard: decor and visitors at the gate ----------
let yardKey = '';
function renderYard() {
  const el = $('yard'), open = S.visitsOpen(s);
  const key = open + D.DECOR.map(d => s.decor[d.id] ? 1 : 0).join('') + s.visitors.map((v, k) => v.name + S.canServe(s, k)).join();
  if (key === yardKey) return; yardKey = key;
  if (el.hidden === open) { el.hidden = !open; layoutKey = ''; layoutField(); }
  if (!open) return;
  let h = '';
  const owned = D.DECOR.filter(d => s.decor[d.id]);
  for (const d of owned) h += `<span class="dec" title="${d.name}">${A.svg(A.DECOR_ART[d.id])}</span>`;
  h = owned.length ? `<span class="decs">${h}</span>` : `<span class="yardNote">Decor from the Shop makes the farm charming.</span>`;
  h += `<span class="gate">`;
  s.visitors.forEach((v, k) => { h += `<span class="vis ${S.canServe(s, k) ? 'ok' : ''}" title="${v.name} from ${townName(v.town)}">${A.svg(A.visitorArt(v.name))}${S.canServe(s, k) ? '<i>!</i>' : ''}</span>`; });
  h += `</span>`;
  el.innerHTML = h;
  // many decorations on a narrow screen: two rows of smaller pictures instead of overlapping
  const decs = el.querySelector('.decs');
  if (decs) {
    const avail = el.clientWidth - el.querySelector('.gate').offsetWidth - 20, n = owned.length;
    const two = n * 37 > avail;
    const size = two ? Math.max(16, Math.min(25, Math.floor(avail / Math.ceil(n / 2)) - 1)) : 36;
    decs.classList.toggle('two', two); decs.style.setProperty('--ds', size + 'px');
    if (el.classList.contains('two') !== two) { el.classList.toggle('two', two); layoutKey = ''; layoutField(); }
  }
}
addEventListener('resize', () => { yardKey = ''; });
$('yard').addEventListener('click', () => showTab('village'));

// ---------- farm bar, hud ----------
function renderFarmBar() {
  $('harvestAll').hidden = !s.upg.basket; $('waterAll').hidden = !s.upg.can;
  const v = S.invValue(s, true);
  $('sellQuick').textContent = v > 0 ? `Sell crops +${fmt(v)}` : 'Sell';
  $('sellQuick').disabled = v <= 0;
  // expansions
  const br = $('buyRow'), bc = $('buyCol');
  if (s.rows < D.MAX_ROWS) {
    const lv = D.ROW_LVL[s.rows], cost = D.ROW_COST[s.rows];
    br.hidden = false; br.textContent = s.level < lv ? `New row at Lv ${lv}` : `＋ New row · 🪙${fmt(cost)}`;
    br.classList.toggle('cant', s.level < lv || s.coins < cost);
  } else br.hidden = true;
  if (s.cols < D.MAX_COLS) {
    const lv = D.COL_LVL[s.cols], cost = D.COL_COST[s.cols];
    bc.hidden = false; bc.textContent = s.level < lv ? `Wider at Lv ${lv}` : `＋ Widen · 🪙${fmt(cost)}`;
    bc.classList.toggle('cant', s.level < lv || s.coins < cost);
  } else bc.hidden = true;
}
$('buyRow').onclick = () => { if (S.buyRow(s)) { sfx.buy(); layoutField(); render(true); } else { sfx.no(); flashHint(s.level < D.ROW_LVL[s.rows] ? `Reach level ${D.ROW_LVL[s.rows]} to buy the next row.` : 'Not enough coins yet.'); } };
$('buyCol').onclick = () => { if (S.buyCol(s)) { sfx.buy(); layoutField(); render(true); } else { sfx.no(); flashHint(s.level < D.COL_LVL[s.cols] ? `Reach level ${D.COL_LVL[s.cols]} to widen the field.` : 'Not enough coins yet.'); } };
$('harvestAll').onclick = () => { const n = S.harvestAll(s); if (n) sfx.harvest(); else flashHint('Nothing is ripe yet.'); afterAction(); };
$('waterAll').onclick = () => { const n = S.waterAll(s); if (n) sfx.water(); else flashHint('Everything is already watered.'); afterAction(); };
$('sellQuick').onclick = (e) => { const v = S.sellAll(s, true); if (v) { sfx.coin(); floater('+' + fmt(v), e.clientX, e.clientY); bumpCoins(); } afterAction(); };
function bumpCoins() { const el = $('coinChip'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

let lastSeason = -1, shownCoins = s.coins;
function renderHud() {
  shownCoins = Math.abs(s.coins - shownCoins) < 1 || reduceMotion ? s.coins : shownCoins + (s.coins - shownCoins) * 0.35;
  $('coins').textContent = fmt(shownCoins);
  $('level').textContent = s.level;
  $('xpBar').style.width = Math.min(100, (s.xp / S.xpNeed(s)) * 100) + '%';
  $('hearts').textContent = fmt(s.hearts);
  const si = S.seasonIdx(s), se = D.SEASONS[si];
  $('seasonIco').textContent = S.weather(s) === 'rain' ? '🌧' : se.icon; $('seasonName').textContent = `${se.name} · Y${S.year(s)}${s.gen > 1 ? ` · Gen ${s.gen}` : ''}`;
  $('seasonLeft').textContent = fmtTime(S.seasonLeft(s)) + (innerWidth > 440 ? ' left' : '');
  $('seasonChip').title = `${se.name}, year ${S.year(s)}${s.gen > 1 ? ` of generation ${s.gen}` : ''}: ${fmtTime(S.seasonLeft(s))} left`;
  if (si !== lastSeason) { lastSeason = si; document.body.className = 'season-' + se.id; makeParticles(si); }
}
function makeParticles(si) {
  const ch = ['🌸', '✿', '🍂', '❄'][si], box = $('particles');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { box.innerHTML = ''; return; }
  let h = '';
  for (let k = 0; k < (si === 1 ? 0 : 7); k++) h += `<span style="left:${Math.random() * 100}%;animation-duration:${9 + Math.random() * 8}s;animation-delay:${-Math.random() * 15}s;font-size:${10 + Math.random() * 8}px">${ch}</span>`;
  box.innerHTML = h;
}

// ---------- hints ----------
const TUT = [
  [() => s.stats.harvested >= 1, 'Tap the ripe turnip to pick it ✦'],
  [() => s.stats.planted >= 1, 'Now tap empty soil to plant a new seed (choose which seed first)'],
  [() => s.stats.watered >= 1 || s.level >= 3, 'Tap a dry patch 💧 to water it. Wet soil grows twice as fast'],
  [() => s.stats.earned > 0, 'Tap the Sell button to turn your harvest into coins'],
  [() => s.level >= 2, 'Tip: drag across the field to plant, water or pick many patches at once'],
  [() => s.stats.orders >= 1 || s.level >= 4, 'Villagers post orders on the board. Open the Village tab'],
  [() => S.helperCount(s) >= 1 || s.level >= 6, 'Helpers tend a whole row for you, even offline. Hire one in the Shop'],
];
let hintFlash = null, hintTimer = 0;
function flashHint(t) { hintFlash = t; hintTimer = performance.now() + 2600; renderHint(); }
function renderHint() {
  let t = '';
  if (hintFlash && performance.now() < hintTimer) t = hintFlash;
  else { hintFlash = null; for (const [done, text] of TUT) if (!done()) { t = text; break; } }
  if ($('hint').textContent !== t) $('hint').textContent = t;
}

// ---------- tabs ----------
$('tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); });
function showTab(t, quiet = false) {
  const wide = desk();
  document.documentElement.classList.toggle('desk', wide);
  if (wide && t === 'farm') t = sideTab; // the farm is always in view here
  if (t !== 'farm') sideTab = t;
  ui.tab = t; if (!quiet) sfx.click();
  document.querySelectorAll('.tab').forEach(el => el.classList.toggle('active', el.id === 'tab-' + t || (wide && el.id === 'tab-farm')));
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  panelKey = ''; if (t === 'pond') renderPond(); if (t === 'farm' || wide) { yardKey = ''; renderYard(); layoutKey = ''; layoutField(); tileKeys = []; }
  render(true);
}

// panels re-render from an HTML string, but never while a finger or mouse is down on them
let pressing = false, panelKey = '';
document.querySelectorAll('.scroll').forEach(el => {
  el.addEventListener('pointerdown', () => { pressing = true; });
  el.addEventListener('scroll', () => { pressing = true; clearTimeout(el._t); el._t = setTimeout(() => { pressing = false; }, 250); }, { passive: true });
});
addEventListener('pointerup', () => setTimeout(() => { pressing = false; }, 60));
addEventListener('pointercancel', () => { pressing = false; });
function setPanel(el, html) { if (html !== panelKey && !pressing) { panelKey = html; el.innerHTML = html; } }

function btn(label, act, { disabled = false, cls = '', arg = '' } = {}) {
  return `<button class="btn ${cls}" data-act="${act}" data-arg="${arg}" ${disabled ? 'disabled' : ''}>${label}</button>`;
}
const coinsTxt = (n) => `🪙${fmt(n)}`;

function animalsHtml() {
  let h = '';
  const anyFeeders = D.ANIMALS.some(a => a.feed && s.animals[a.id].n);
  const fc = S.feedCap(s), fillCost = (fc - s.feed) * D.FEED_PRICE;
if (S.animalCount(s) > 0) {
    h += `<div class="card"><div class="rowC"><span class="art" style="width:46px;height:46px">${A.svg(A.itemIcon('feed'))}</span><div class="grow1"><b>Feed bin</b> ${s.feed} / ${fc}<div class="tbar"><i style="width:${(s.feed / fc) * 100}%"></i></div>
    <small>Animals eat feed for each thing they make. ${anyFeeders && s.feed < 6 ? '<b style="color:#b0452f">Almost empty!</b>' : ''}</small></div></div>
    <div class="rowC" style="margin-top:8px;flex-wrap:wrap;gap:6px">${btn(`Buy 10 · ${coinsTxt(10 * D.FEED_PRICE)}`, 'feed10', { disabled: s.coins < 10 * D.FEED_PRICE || s.feed + 10 > fc, cls: 'small' })}${btn(`Fill up · ${coinsTxt(fillCost)}`, 'feedFill', { disabled: fillCost <= 0 || s.coins < D.FEED_PRICE, cls: 'small' })}
    ${s.proj.mill.done ? `${btn(`Mill wheat (${s.inv.wheat || 0}) → 3 each`, 'mill', { arg: 'wheat', disabled: !s.inv.wheat, cls: 'small' })}${btn(`Mill corn (${s.inv.corn || 0}) → 6 each`, 'mill', { arg: 'corn', disabled: !s.inv.corn, cls: 'small' })}
    <label style="font-size:13px"><input type="checkbox" data-act="millAuto" ${s.millAuto ? 'checked' : ''}> Mill spare grain automatically</label>` : '<small class="muted">Raise the Old Mill (Village) to make feed from wheat and corn.</small>'}</div></div>`;
  } else h += `<div class="card muted"><small>Animals make eggs, milk, wool and more while you're away. Most of them eat feed, which you buy here once you have some.</small></div>`;
  const ready = D.ANIMALS.reduce((a, x) => a + s.animals[x.id].store, 0) + S.fruitWaiting(s);
  if (ready) h += `<div style="text-align:center;margin-bottom:10px">${btn(`Collect everything (${ready})`, 'collectAll', { cls: 'primary' })}</div>`;
  h += orchardHtml();
  for (const a of D.ANIMALS) {
    const st = s.animals[a.id], lock = s.level < a.lvl, cap = S.homeCap(s, a.id), cost = S.animalCost(s, a.id);
    if (lock && a.lvl > s.level + 4) continue;
    h += `<div class="card ${lock ? 'locked' : ''}"><div class="rowC"><span class="art">${A.svg(A.ANIMAL_ART[a.id])}</span><div class="grow1">
      <b>${a.name}${st.n !== 1 && a.id !== 'sheep' ? 's' : ''}</b> <small>${lock ? `unlocks at level ${a.lvl}` : `${st.n} / ${cap} in the ${a.home}`}</small><br>
      <small>Each makes ${ic(a.product)} ${D.PRODUCTS[a.product].name} every ${fmtTime(a.every)}${a.feed ? `, eats ${a.feed} feed` : ', needs no feed'} · sells ${coinsTxt(S.sellPrice(s, a.product))}</small>
      ${a.seasons ? `<br><small>${S.animalInSeason(s, a) ? `Lays in ${a.seasons.map(i => D.SEASONS[i].name).join(', ')}` : `<b>Resting until spring</b>: ducks don't lay in winter`}</small>` : ''}
      ${st.n ? `<div class="tbar"><i style="width:${Math.min(100, (st.timer / a.every) * 100)}%"></i></div>` : ''}</div></div>
      <div class="rowC" style="margin-top:8px;gap:6px;flex-wrap:wrap">${lock ? '' : btn(st.n >= cap ? `${a.home} full` : `Buy · ${coinsTxt(cost)}`, 'buyAnimal', { arg: a.id, disabled: st.n >= cap || s.coins < cost, cls: 'small' })}
      ${st.n ? btn(`Collect ${ic(a.product)} ${st.store}${st.store >= st.n * D.STORE_PER_ANIMAL ? ' (full)' : ''}`, 'collect', { arg: a.id, disabled: !st.store, cls: 'small green' }) : ''}</div></div>`;
  }
  if (s.level < D.ANIMALS[0].lvl) h = `<p class="muted" style="text-align:center">Chickens arrive at level ${D.ANIMALS[0].lvl} (you're level ${s.level}). Until then, grow and sell crops and fill orders in the Village to level up.</p>` + h;
  return h;
}

// ---------- pond ----------
// The rod is a small real-time game: cast, wait for the float to dip, tap within the window.
function fishSet(state, msg) { fishing.state = state; if (msg !== undefined) fishing.msg = msg; renderPond(); }
function fishTap() {
  clearTimeout(fishing.timer);
  if (paused) return;
  if (fishing.state === 'idle' || fishing.state === 'caught' || fishing.state === 'miss') {
    if (S.bitesLeft(s) <= 0) { fishing.shy = S.seasonNo(s); fishSet('idle', `The fish are shy now. They'll bite again when the season changes.`); return; }
    sfx.click();
    fishSet('wait', 'Waiting for a bite… reel in when the float dips.');
    const wait = (D.BITE_MIN + Math.random() * (D.BITE_MAX - D.BITE_MIN)) * 1000;
    fishing.timer = setTimeout(() => {
      fishing.at = performance.now(); fishSet('bite', '<b>A bite! Reel in!</b>');
      fishing.timer = setTimeout(() => fishSet('miss', 'It got away. Cast again?'), D.BITE_WINDOW * 1000 * (matchMedia('(pointer: coarse)').matches ? 1.2 : 1));
    }, wait);
  } else if (fishing.state === 'wait') fishSet('miss', 'Too soon! The fish swam off. Cast again?');
  else if (fishing.state === 'bite') {
    const id = S.reelIn(s);
    if (id) { sfx.harvest(); pressing = false; panelKey = ''; fishSet('caught', `${ic(id)} You caught ${id === 'koi' ? 'a <b>Golden Koi</b>! ✨' : `a <b>${nameOf(id)}</b>`} <small>(${coinsTxt(S.sellPrice(s, id))})</small>${S.bitesLeft(s) <= 0 ? '<br><small>That was the last bite this season.</small>' : ''}`); render(true); }
    else fishSet('miss', 'Nothing bites right now.');
  }
}
function renderPond() {
  const el = $('pondScene'); if (!el || ui.tab !== 'pond') return;
  const st = fishing.state, label = st === 'bite' ? 'Reel in!' : st === 'wait' ? 'Wait…' : 'Cast';
  el.innerHTML = `<button class="pondBtn" id="pondTap" aria-label="${label}">${A.svg(A.pondScene(st, S.seasonIdx(s)), 'pondSvg', '0 0 200 110')}</button>
    <div class="rowC" style="gap:8px;margin-top:6px"><div class="grow1 fishMsg"><span>${fishing.msg}</span></div><button class="btn ${st === 'bite' ? 'primary pulse' : st === 'wait' ? '' : 'green'}" id="castBtn">${label}</button></div>`;
}
$('pondScene').addEventListener('click', (e) => { if (e.target.closest('#pondTap, #castBtn')) fishTap(); });
function pondHtml() {
  const pool = S.fishPool(s);
  let h = `<small class="muted" style="display:block;margin:-2px 2px 10px">Biting now (${D.SEASONS[S.seasonIdx(s)].name}): ${pool.map(f => nameOf(f.id)).join(', ') || 'nothing'}. Rarely, a golden koi. <b>${S.bitesLeft(s)} / ${D.ROD_CAP}</b> bites left this season.</small>`;
  const p = s.pond, held = S.potsHeld(s), k = p.pots;
  h += `<div class="secTitle">Crab pots <small>${k} / ${D.POTS} · catch while you're away</small></div><div class="card">`;
  if (k) h += `<div class="rowC"><div class="grow1"><small>Each pot catches a fish every ${fmtTime(D.POT_EVERY)} and holds up to ${D.POT_HOLD}.</small><div class="tbar"><i style="width:${(held / S.potCap(s)) * 100}%"></i></div>
    <small>${held} / ${S.potCap(s)} fish waiting ${held >= S.potCap(s) ? '<b style="color:#b0452f">Full! Pots stop catching until emptied</b>' : ''} ${Object.entries(p.held).map(([id, n]) => `<span class="nw" title="${nameOf(id)}">${ic(id)}${n} ${nameOf(id)}</span>`).join(' ')}</small></div>${btn(held ? `Collect ${held} fish` : 'Empty', 'emptyPots', { disabled: !held, cls: 'small green' })}</div>`;
  else h += `<small>Crab pots catch fish slowly on their own, even while you're away.</small>`;
  if (k < D.POTS) h += `<div style="margin-top:8px">${s.level < D.POT_LVL[k] ? `<small class="muted">Next pot at level ${D.POT_LVL[k]}.</small>` : btn(`Set a pot · ${coinsTxt(D.POT_COST[k])}`, 'pot', { disabled: s.coins < D.POT_COST[k], cls: 'small' })}</div>`;
  h += `</div><div class="secTitle">Fish <small>${D.FISH.filter(f => s.stats.fishKinds[f.id]).length} / ${D.FISH.length} kinds caught</small></div><div class="fishGrid">`;
  for (const f of [...D.FISH, { id: 'koi', lvl: D.FISH_LVL, seasons: [] }]) {
    const lock = f.lvl > s.level, n = s.stats.fishKinds[f.id] || 0;
    h += `<div class="fishCard ${lock ? 'locked' : ''} ${n ? '' : 'unseen'}"><span class="art" style="width:40px;height:40px">${A.svg(A.itemIcon(f.id))}</span><b>${n || f.id === 'koi' || !lock ? nameOf(f.id) : '???'}</b>
      <small>${lock ? `level ${f.lvl}` : f.id === 'koi' ? 'rare, any season' : f.seasons.length === 4 ? 'all year' : [...f.seasons].sort((a, b) => a - b).map(i => D.SEASONS[i].icon).join(' ')} · ${coinsTxt(S.sellPrice(s, f.id))}${n ? ` · ${n} caught` : ''}</small></div>`;
  }
  return h + `</div><small class="muted" style="display:block;margin:6px 2px">Fish go to the Barn: sell them or cook Fish Stew, Fish Pie and Grilled Salmon.</small>`;
}

// ---------- orchard ----------
const seasonList = (arr, sep) => [...arr].sort((a, b) => a - b).map(i => D.SEASONS[i].name).join(sep);
function treeStatus(tr) {
  const T = S.TREE[tr.k];
  if (!S.treeGrown(tr)) return `Growing up · ${fmtTime(T.grow - tr.age)} left`;
  if (!S.treeInSeason(s, tr.k)) return tr.store ? `Fruit waiting · no more until ${seasonList(T.seasons, ' or ')}` : `Resting until ${seasonList(T.seasons, ' or ')}`;
  if (tr.store >= S.treeHold(tr.k)) return `Full! Pick it`;
  return `${T.yield} more in ${fmtTime(T.every - tr.timer)}`;
}
function orchardHtml() {
  if (!S.orchardOpen(s)) return s.level >= D.ORCHARD_LVL - 3 ? `<div class="card muted"><small>🌳 The orchard opens at level ${D.ORCHARD_LVL}: fruit trees you plant once that fruit every year.</small></div>` : '';
  const o = s.orchard, winter = S.seasonIdx(s) === 3;
  let h = `<div class="secTitle">Orchard <small>${S.grownTrees(s)} grown tree${S.grownTrees(s) === 1 ? '' : 's'} · plant once, fruits every year</small></div><div class="orch">`;
  for (let i = 0; i < D.TREE_PLOTS; i++) {
    const tr = o.trees[i];
    if (i >= o.plots) {
      if (i > o.plots) break;
      const lock = s.level < D.PLOT_LVL[i];
      h += `<div class="tree locked"><div class="tart">${A.svg(`<ellipse cx="50" cy="84" rx="30" ry="8" fill="#9b6c45" opacity=".35"/>`)}</div><small>${lock ? `New plot at level ${D.PLOT_LVL[i]}` : 'A new plot'}</small>${lock ? '' : btn(`Open · ${coinsTxt(D.PLOT_COST[i])}`, 'plot', { disabled: s.coins < D.PLOT_COST[i], cls: 'small' }) + (s.coins < D.PLOT_COST[i] ? `<small class="muted">${fmt(D.PLOT_COST[i] - s.coins)} more coins</small>` : '')}</div>`;
      continue;
    }
    if (!tr) { h += `<div class="tree empty"><div class="tart">${A.svg(`<ellipse cx="50" cy="84" rx="30" ry="8" fill="#9b6c45" opacity=".6"/><path d="M50 80 l0 -14 M43 73 l14 0" stroke="#5a3b28" stroke-width="3" opacity=".5"/>`)}</div><small>Empty plot</small>${btn('Plant a tree', 'treeMenu', { arg: i, cls: 'small primary' })}</div>`; continue; }
    const T = S.TREE[tr.k], grown = S.treeGrown(tr), stage = grown ? 2 : tr.age > T.grow / 2 ? 1 : 0;
    const bare = grown && winter && !S.treeInSeason(s, tr.k);
    h += `<div class="tree ${tr.store ? 'ripe' : ''}"><button class="xbtn" data-act="clearTree" data-arg="${i}" aria-label="Dig up tree" title="Dig up">✕</button><div class="tart">${A.svg(A.treeArt(tr.k, T.fruit, stage, tr.store, bare))}</div>
      <b>${T.name}</b><small>${treeStatus(tr)}</small>
      ${grown ? `<div class="tbar"><i style="width:${S.treeInSeason(s, tr.k) ? Math.min(100, (tr.timer / T.every) * 100) : 0}%"></i></div>` : `<div class="tbar"><i style="width:${(tr.age / T.grow) * 100}%;background:#7cb85a"></i></div>`}
      ${btn(`Pick ${ic(tr.k)} ${tr.store}`, 'pick', { arg: i, disabled: !tr.store, cls: 'small green' })}</div>`;
  }
  h += `</div>`;
  return h;
}
function treeMenu(i) {
  const rows = D.TREES.map(T => {
    const lock = s.level < T.lvl;
    return `<div class="card ${lock ? 'locked' : ''}" style="margin:6px 0"><div class="rowC"><span class="art" style="width:44px;height:44px">${A.svg(A.treeArt(T.id, T.fruit, 2, 5))}</span><div class="grow1" style="text-align:left"><b>${T.name} tree</b> <small>${lock ? `level ${T.lvl}` : coinsTxt(T.cost)}</small><br>
      <small>Grows up in <span class="nw">${fmtTime(T.grow)}</span>, then ${T.yield} ${ic(T.id)} every <span class="nw">${fmtTime(T.every)}</span> in ${seasonList(T.seasons, ' & ')} · sells ${coinsTxt(S.sellPrice(s, T.id))}</small></div>
      ${lock ? '' : `<button class="btn small primary" data-plant="${T.id}" ${s.coins < T.cost ? 'disabled' : ''}>Plant</button>`}</div></div>`;
  }).join('');
  modal(`<h2>Plant a fruit tree</h2><p class="muted"><small>A tree holds up to ${D.TREE_HOLD} pickings, so it keeps fruit for you while you're away.</small></p><div class="treeMenu">${rows}</div>`, [{ label: 'Not now' }]);
  $('modal').querySelectorAll('[data-plant]').forEach(b => b.addEventListener('click', () => { if (S.plantTree(s, i, b.dataset.plant)) { $('modal').hidden = true; leafBurst(); render(true); } }));
}

const heirBonus = (n) => { const e = S.heirEff(n); return `+${Math.round(D.HEIR_PRICE * 100 * e)}% prices, +${Math.round(D.HEIR_XP * 100 * e)}% XP, +${Math.round(D.HEIR_GROW * 100 * e)}% growth`; };
// heirloom crops to aim for, and how long each generation took to host the Festival
function familyHtml() {
  const f = s.stats.fest || [], best = f.length ? Math.min(...f.map(x => x.t)) : 0;
  let h = `<div class="secTitle">Family record</div><div class="card"><div class="heirCrops">`;
  for (const c of S.HEIR_CROPS) {
    const open = s.heir >= c.heir;
    h += `<span class="hc ${open ? '' : 'lock'}" title="${c.name}: ${open ? `unlocked, seeds from level ${c.lvl}` : `needs ${c.heir} heirloom seeds`}">${A.svg(A.crop(c.id, 3, 5))}<b>${c.name}</b><small>${open ? (s.stats.grown[c.id] ? 'grown ✓' : `Lv ${c.lvl}`) : `🌰 ${c.heir}`}</small></span>`;
  }
  h += `</div><small class="muted">Heirloom crops sell for more than their neighbours and unlock with heirloom seeds.</small>`;
  if (f.length) {
    h += `<div class="festRec">` + f.slice(-6).map(x => `<span>Gen ${x.gen}</span><b>${fmtTime(x.t)}${x.t === best && f.length > 1 ? ' 🏆' : ''}</b>`).join('') + `</div>`;
    if (!s.proj.festival.done && f.length) h += `<small class="muted">Festival this generation: ${fmtTime(s.t - S.genStartT(s))} so far · family best ${fmtTime(best)}</small>`;
  }
  return h + `</div>`;
}
function heirHtml() {
  if (!s.proj.festival.done && !s.heir) return '';
  const gain = S.heirGain(s), next = D.HEIR_DIV * Math.pow(gain + 1, 2) - S.genEarned(s);
  let h = `<div class="secTitle" id="heirTitle">Heirloom seeds <small>generation ${s.gen}${s.heir ? ` · 🌰 ${s.heir} · ${heirBonus(s.heir)}` : ''}</small></div><div class="card">`;
  if (!s.proj.festival.done) return h + `<small>Host the Harvest Festival again to pass the farm on to the next generation.</small></div>` + familyHtml();
  h += `<small>Hand the farm to the next generation: you start a fresh farm, but keep heirloom seeds that make every generation faster. Coins you earn this generation decide how many you get.</small>
    <div class="rowC" style="margin:8px 0;gap:10px;flex-wrap:wrap"><b>🌰 +${gain} heirloom${gain === 1 ? '' : 's'} now</b><small class="muted nw">next at ${coinsTxt(next)} more earned</small></div>
    ${btn('Pass the farm on…', 'passOn', { disabled: !S.canPassOn(s), cls: 'small' })}</div>`;
  return h + familyHtml();
}
function passOnModal() {
  const gain = S.heirGain(s), after = s.heir + gain;
  modal(`<h2>Pass the farm on?</h2><p>Generation ${s.gen + 1} starts a fresh farm with <b>🌰 ${after}</b> heirloom seeds: <b>${heirBonus(after)}</b>, for good. The village remembers your family too: you start with ♥ ${S.heirHearts(after)} goodwill.</p>
    ${(() => { const nw = S.HEIR_CROPS.filter(c => after >= c.heir && s.heir < c.heir), nx = S.HEIR_CROPS.find(c => after < c.heir);
      return `<p>${nw.length ? `🌰 New heirloom crop: <b>${nw.map(c => c.name).join(', ')}</b>. ` : ''}${nx ? `Next heirloom crop: ${nx.name} at ${nx.heir} seeds.` : ''}</p>`; })()}
    <p>The new generation begins on the first day of spring.</p><p><b>You keep:</b> heirloom seeds, achievements, the farm journal, town postcards and gifts from friend towns.<br><b>Starts over:</b> coins, level, land, crops, everything in the barn and kitchen, animals, trees, pots, helpers, shop upgrades (so the offline limit goes back to 2 hours), decor, village projects, fair ribbons and goodwill (♥ ${s.hearts} now).</p>
    <p>To pass the farm on again, the next generation hosts the Harvest Festival again.</p>
    <p class="muted"><small>Waiting longer earns more seeds: the count grows with the square root of what you earn this generation. The first ${D.HEIR_FULL} seeds count in full; after that each new seed adds a little less.</small></p>`,
    [{ label: 'Not yet', primary: true }, { label: `Pass it on (+${gain})`, fn: () => { if (S.passOn(s)) { shownCoins = s.coins; clearTimeout(fishing.timer); fishing.state = 'idle'; layoutKey = ''; panelKey = ''; sfx.level(); save(); render(true); showTab('farm'); } } }]);
}
function fairHtml() {
  if (!S.fairOpen(s)) return '';
  const f = s.fair; if (!f) return '';
  const names = ['Bronze', 'Silver', 'Gold'], cols = ['#c98a4a', '#b8c0c8', '#e9b737'];
  const have = Math.max(0, (s.inv[f.item] || 0) - S.reservedFor(s, f.item));
  let h = `<div class="secTitle">County Fair <small>🎀 ${s.ribbons} ribbon${s.ribbons === 1 ? '' : 's'} · +${Math.round(D.RIBBON_BONUS * 100 * Math.min(s.ribbons, D.RIBBON_CAP))}% prices</small></div>
    <div class="card"><div class="rowC"><span class="art" style="width:52px;height:52px">${A.svg(A.itemIcon(f.item))}</span><div class="grow1">
    <b>${D.SEASONS[f.n % 4].name} showcase: ${nameOf(f.item)}</b><br><small>Ends with the season, in ${fmtTime(S.seasonLeft(s))}. You've entered ${f.given}.</small>
    <div class="tbar"><i style="width:${Math.min(100, (f.given / f.tiers[2]) * 100)}%;background:var(--gold)"></i></div></div></div>
    <div style="margin:6px 0">${f.tiers.map((t, k) => `<span class="need ${f.got > k ? 'ok' : ''}"><i style="display:inline-block;width:13px;height:13px;border-radius:50%;background:${cols[k]};border:2px solid var(--ink);margin-right:2px"></i>${names[k]} ${t}${f.got > k ? ' ✓' : ` · ${coinsTxt(S.fairReward(s, k))}`}</span>`).join('')}</div>
    ${f.got < 3 && have <= 0 ? `<small class="muted">${(s.inv[f.item] || 0) > 0 ? `Your ${s.inv[f.item]} ${nameOf(f.item)} are held for village orders. Deliver or turn down that order to enter them.` : howToGet(f.item, f.tiers[f.got] - f.given)}</small><br>` : ''}
    ${f.got >= 3 ? '<small>Best in show this season! A new showcase comes with the next season.</small>' : btn(`Enter ${Math.min(have, f.tiers[2] - f.given)} ${nameOf(f.item)}`, 'fair', { disabled: have <= 0, cls: 'small primary' })}
    <br><small class="muted">Each ribbon adds ${D.RIBBON_BONUS * 100}% to every sale, up to ${D.RIBBON_CAP} ribbons. Helpers keep this season's fair crop.</small></div>`;
  return h;
}

function gateHtml() {
  if (!S.visitsOpen(s)) return '';
  const ch = S.charm(s);
  let h = `<div class="secTitle">At the gate <small>✿ ${ch} charm · +${(ch * D.CHARM_PRICE * 100).toFixed(1)}% prices</small></div>`;
  s.visitors.forEach((v, k) => {
    const ok = S.canServe(s, k), left = S.visitorLeavesIn(s, v);
    h += `<div class="card order ${ok ? 'ready' : ''}"><div class="rowC"><span class="art" style="width:46px;height:46px">${A.svg(A.visitorArt(v.name))}</span><div class="grow1"><b>${v.name}</b> <small>from ${townName(v.town)}</small><br>
      <small>${v.want ? `would love ${ic(v.want)} <span class="need ${ok ? 'ok' : 'no'}">${Math.min(s.inv[v.want] || 0, v.q)}/${v.q} ${nameOf(v.want)}</span>` : 'just came to look around.'}</small>${ok || !v.want ? '' : `<br><small class="muted">${howToGet(v.want, v.q - (s.inv[v.want] || 0))}</small>`}<br>
      <small class="muted">${v.want ? 'pays' : 'tips'} ${coinsTxt(v.coins)} · leaves in ${fmtTime(left)}${v.away ? ' · waited for you' : ''}</small></div>
      ${btn(v.want ? 'Sell to them' : 'Show around', 'serve', { arg: k, disabled: !ok, cls: ok ? 'primary small' : 'small' })}</div></div>`;
  });
  if (s.visitors.length < S.visitCap(s)) h += `<div class="card muted" style="text-align:center">Someone new comes by in about ${fmtTime(Math.max(0, s.visitTimer))}. More charm brings them sooner.</div>`;
  const got = D.TOWNS.filter(t => s.cards[t.id]).length;
  const fr = S.friendTowns(s).length;
  h += `<div class="card"><b>Postcards</b> <small>${got} / ${D.TOWNS.length} towns · each visitor you look after sends one home. ${D.FRIEND_CARDS} from one town make it a <b>friend town</b>, which sends a gift every season.</small><div class="cards">`;
  for (const t of D.TOWNS) {
    const n = s.cards[t.id] || 0, reach = t.charm <= ch, friend = n >= D.FRIEND_CARDS;
    h += `<span class="pc ${friend ? 'friend' : n ? 'got' : reach ? '' : 'far'}" title="${t.name}: ${n} postcard${n === 1 ? '' : 's'}">${friend ? '💌' : n ? '📮' : reach ? '✉' : '🔒'}<small>${n || reach ? t.name : `✿${t.charm}`}</small>${n && !friend ? `<small class="muted">${n}/${D.FRIEND_CARDS}</small>` : friend ? '<small>friend</small>' : ''}</span>`;
  }
  h += `</div>${fr ? `<small>💌 ${fr} friend town${fr > 1 ? 's' : ''}: ${coinsTxt(S.giftValue(s) * fr)} in gifts each season, even while you're away.</small>` : ''}</div>`;
  return h;
}

// a short "how do I get this?" line for something a visitor wants
function howToGet(id, n) {
  const c = S.CROP[id];
  if (c) return `Plant ${n} more ${c.name}: about ${fmtTime(c.grow / S.growMult(s, c) / D.WATER_MULT)} each if watered.`;
  if (S.RECIPE[id]) return `Cook it on a stove in the Barn kitchen.`;
  if (S.TREE[id]) return S.treeInSeason(s, id) ? `Pick it in the Orchard (Animals tab).` : `${S.TREE[id].name} trees fruit in ${seasonList(S.TREE[id].seasons, ' and ')}.`;
  return `Collect it from your animals (Animals tab).`;
}

function villageHtml() {
  let h = gateHtml() + fairHtml() + heirHtml() + `<div class="secTitle">Village board <small>${s.orders.length} / ${S.orderSlots(s)} orders</small></div>`;
  if (s.level < 2) h += `<div class="card muted">The board opens at level 2.</div>`;
  s.orders.forEach((o, k) => {
    const ok = S.canFill(s, k);
    h += `<div class="card order ${ok ? 'ready' : ''}"><button class="xbtn" data-act="discard" data-arg="${k}" aria-label="Turn down order" title="Turn down (a new one comes later)">✕</button>
      <div class="who">${o.who}</div><div style="margin:4px 0">${Object.entries(o.items).map(([id, n]) => `<span class="need ${(s.inv[id] || 0) >= n ? 'ok' : 'no'}" title="${nameOf(id)}">${ic(id)} ${Math.min(s.inv[id] || 0, n)}/${n} <small>${nameOf(id)}</small></span>`).join(' ')}</div>
      <div class="rowC"><span class="reward grow1">${coinsTxt(o.coins)} · ♥${o.hearts} · ${o.xp}xp<br><small>leaves in ${fmtTime(D.ORDER_LIFE - (s.t - (o.born ?? s.t)))}</small></span>${btn('Deliver', 'fill', { arg: k, disabled: !ok, cls: ok ? 'primary small' : 'small' })}</div></div>`;
  });
  if (s.level >= 2 && s.orders.length < S.orderSlots(s)) h += `<div class="card muted" style="text-align:center">A new order arrives in ${fmtTime(s.orderTimer)}…</div>`;
  h += `<div class="secTitle">Village projects <small>♥ ${fmt(s.hearts)} goodwill</small></div>`;
  let shownLocked = false;
  for (const p of D.PROJECTS) {
    const st = s.proj[p.id], lock = s.level < p.lvl;
    if (lock && shownLocked) break;
    if (lock) shownLocked = true;
    const n = S.projectNeeds(s, p.id);
    h += `<div class="card ${lock ? 'locked' : ''}"><b style="font-family:var(--hand);font-size:17px">${st.done ? '✅ ' : ''}${p.name}</b> <small>${lock ? `opens at level ${p.lvl}` : ''}</small><br><small>${p.reward}</small>`;
    if (!st.done) {
      h += `<div style="margin:6px 0">${n.items.map(it => `<span class="need ${it.have >= it.need ? 'ok' : 'no'}">${ic(it.id)} ${it.have}/${it.need}</span>`).join('')}</div>
        <div class="rowC"><div class="grow1"><small>${coinsTxt(n.coins.have)} / ${fmt(n.coins.need)}</small><div class="tbar"><i style="width:${(n.coins.have / n.coins.need) * 100}%;background:var(--gold)"></i></div>
        <small class="${n.hearts.have >= n.hearts.need ? '' : 'muted'}">Goodwill ♥ ${fmt(Math.min(n.hearts.have, n.hearts.need))} / ${n.hearts.need}</small></div>
        ${lock ? '' : btn('Give what I have', 'deliver', { arg: p.id, cls: 'small' })}</div>`;
    }
    h += `</div>`;
  }
  return h;
}

function shopHtml() {
  let h = `<div class="secTitle">Land</div><div class="card">`;
  if (s.rows < D.MAX_ROWS) h += `<div class="rowC" style="margin-bottom:6px"><span class="grow1">Row ${s.rows + 1} of ${D.MAX_ROWS}${s.level < D.ROW_LVL[s.rows] ? ` · <small>level ${D.ROW_LVL[s.rows]}</small>` : ''}</span>${btn(coinsTxt(D.ROW_COST[s.rows]), 'row', { disabled: s.level < D.ROW_LVL[s.rows] || s.coins < D.ROW_COST[s.rows], cls: 'small' })}</div>`;
  else h += `<div>All ${D.MAX_ROWS} rows are yours.</div>`;
  if (s.cols < D.MAX_COLS) h += `<div class="rowC"><span class="grow1">Widen to ${s.cols + 1} patches per row${s.level < D.COL_LVL[s.cols] ? ` · <small>level ${D.COL_LVL[s.cols]}</small>` : ''}</span>${btn(coinsTxt(D.COL_COST[s.cols]), 'col', { disabled: s.level < D.COL_LVL[s.cols] || s.coins < D.COL_COST[s.cols], cls: 'small' })}</div>`;
  else h += `<div>Every row is ${D.MAX_COLS} patches wide.</div>`;
  h += `</div><div class="secTitle">Helpers <small>each tends one row: picks, replants, waters</small></div>`;
  if (s.level < D.HELPER_UNLOCK_LVL) h += `<div class="card muted">Helpers can be hired from level ${D.HELPER_UNLOCK_LVL}.</div>`;
  else {
    const hireCost = D.HELPER_COST(S.helperCount(s));
    let shownHire = false;
    for (let r = 0; r < s.rows; r++) {
      const hp = s.helpers[r];
      if (!hp) {
        if (shownHire) continue; shownHire = true;
        h += `<div class="card rowC"><span class="art" style="opacity:.4">${A.svg(A.helperArt(r))}</span><div class="grow1"><b>${D.HELPER_NAMES[r]}</b> could tend row ${r + 1}.</div>${btn(`Hire · ${coinsTxt(hireCost)}`, 'hire', { arg: r, disabled: s.coins < hireCost, cls: 'small primary' })}</div>`;
        continue;
      }
      const tc = D.HELPER_LVL_COST(hp.lvl);
      h += `<div class="card"><div class="rowC"><span class="art">${A.svg(A.helperArt(r))}</span><div class="grow1"><b>${hp.name}</b> · row ${r + 1} · Lv ${hp.lvl}<br><small>works every ${S.helperInterval(s, hp).toFixed(1)}s</small><br>
        <label><small>Plants </small><select data-act="seedSel" data-arg="${r}">${S.unlockedCrops(s).map(c => `<option value="${c.id}" ${c.id === hp.seed ? 'selected' : ''}>${c.name}${S.thrives(s, c) ? ' ✨' : S.offSeason(s, c) ? ' (slow)' : ''}</option>`).join('')}</select></label>
        <label style="font-size:13px;white-space:nowrap"><input type="checkbox" data-act="helperSell" data-arg="${r}" ${hp.sell ? 'checked' : ''}> sell picks</label></div></div>
        <div style="text-align:right;margin-top:6px">${hp.lvl >= D.HELPER_MAX ? '<small>Fully trained</small>' : btn(`Train · ${coinsTxt(tc)}`, 'train', { arg: r, disabled: s.coins < tc, cls: 'small' })}</div></div>`;
    }
    if (S.helperCount(s) >= s.rows && s.rows < D.MAX_ROWS) h += `<div class="card muted">Buy another row to hire another helper.</div>`;
  }
  if (s.level >= D.VISIT_LVL) {
    h += `<div class="secTitle">Decor <small>✿ ${S.charm(s)} charm: visitors come sooner and from further away; +${D.CHARM_PRICE * 100}% prices per charm</small></div>`;
    let shownLock = 0;
    for (const d of D.DECOR) {
      if (s.decor[d.id]) continue;
      const lock = s.level < d.lvl; if (lock && shownLock++) continue;
      h += `<div class="card rowC ${lock ? 'locked' : ''}"><span class="art">${A.svg(A.DECOR_ART[d.id])}</span><div class="grow1"><b>${d.name}</b> <small>+${d.charm} charm</small>${d.note ? `<br><small>${d.note}</small>` : ''}</div>
        ${lock ? `<small>Lv ${d.lvl}</small>` : btn(coinsTxt(d.cost), 'decor', { arg: d.id, disabled: s.coins < d.cost, cls: 'small' })}</div>`;
    }
    const owned = D.DECOR.filter(d => s.decor[d.id]);
    if (owned.length) h += `<div class="card"><small>On the farm: ${owned.map(d => d.name).join(', ')}</small></div>`;
  }
  h += `<div class="secTitle">Upgrades</div>`;
  for (const u of D.UPGRADES) {
    const lv = s.upg[u.id], lock = s.level < u.lvl, max = lv >= u.max, cost = S.upgCost(s, u.id);
    if (lock && u.lvl > s.level + 3) continue;
    h += `<div class="card rowC ${lock ? 'locked' : ''}"><div class="grow1"><b>${u.name}</b> ${u.max > 1 ? `<small>${lv}/${u.max}</small>` : ''}<br><small>${u.desc}</small></div>
      ${lock ? `<small>Lv ${u.lvl}</small>` : max ? '<small>✔ done</small>' : btn(coinsTxt(cost), 'upg', { arg: u.id, disabled: s.coins < cost, cls: 'small' })}</div>`;
  }
  return h;
}

function kitchenHtml() {
  if (!S.kitchenOpen(s)) return `<div class="card muted">The kitchen opens at level ${D.KITCHEN_LVL}: cook crops and animal goods into dishes worth more.</div>`;
  let h = '';
  const recs = S.unlockedRecipes(s).slice().sort((a, b) => a.lvl - b.lvl), next = D.RECIPES.filter(r => r.lvl > s.level).sort((a, b) => a.lvl - b.lvl)[0];
  const ing = (r) => {   // each ingredient: what you can use / what the dish needs, and how many the board or a project is holding
    let held = [];
    const h = Object.entries(r.items).map(([id, n]) => {
      const sp = S.spare(s, id), hold = Math.min((s.inv[id] || 0) - sp, n);
      if (sp < n && hold > 0) held.push(`${hold} ${nameOf(id)}`);
      return `<span class="need ${sp >= n ? 'ok' : 'no'}" ${hold > 0 && sp < n ? 'title="held for an order or project"' : ''}>${ic(id)}${sp >= n ? n : `${Math.min(sp, n)}/${n}`}</span>`;
    }).join('');
    return h + (held.length ? `<br><small class="muted">Held for a village order or project: ${held.join(', ')}. Deliver that order, or turn it down, to cook with them.</small>` : '');
  };
  let firstIdle = -1, idle = 0;
  for (let k = 0; k < S.stoveCount(s); k++) {
    const sl = s.kitchen.slots[k] || { r: null };
    if (sl.r && sl.left <= 0) {
      const r = S.RECIPE[sl.r];
      h += `<div class="card rowC"><span class="art" style="width:52px;height:52px;opacity:.5">${A.svg(A.itemIcon(sl.r))}</span><div class="grow1"><b>Stove ${k + 1}: ${nameOf(sl.r)}</b> <small>waiting for ingredients</small><br>${ing(r)}
        <br>${btn('Cook something else', 'cookStop', { arg: k, cls: 'small' })}</div></div>`;
    } else if (sl.r) {
      const r = S.RECIPE[sl.r];
      h += `<div class="card rowC"><span class="art" style="width:52px;height:52px">${A.svg(A.itemIcon(sl.r))}</span><div class="grow1"><b>Stove ${k + 1}: ${nameOf(sl.r)}</b> <small>${fmtTime(sl.left)} left</small>
        <div class="tbar"><i style="width:${(1 - sl.left / r.time) * 100}%;background:var(--gold)"></i></div>
        <label style="font-size:13px"><input type="checkbox" data-act="cookRep" data-arg="${k}" ${sl.rep ? 'checked' : ''}> keep cooking while there are ingredients</label></div></div>`;
    } else {
      if (firstIdle < 0) firstIdle = k;
      idle++;
    }
  }
  if (firstIdle >= 0) h += `<div class="card"><b>${idle > 1 ? `${idle} stoves are idle` : `Stove ${firstIdle + 1} is idle`}</b> <small>pick a dish to cook</small><div class="recipes">${recs.map(r => `<button class="btn small recipe" data-act="cook" data-arg="${firstIdle}:${r.id}" ${S.canCook(s, r.id) ? '' : 'disabled'}>
        <span class="ic" style="width:30px;height:30px">${A.svg(A.itemIcon(r.id))}</span><span class="grow1"><b>${nameOf(r.id)}</b> ${coinsTxt(S.sellPrice(s, r.id))} · ${fmtTime(r.time)}<br>${ing(r)}</span></button>`).join('')}</div></div>`;
  h += `<small class="muted" style="display:block;margin:-4px 2px 8px">Cooking leaves alone anything open orders or the current village project still need.</small>`;
  if (next) h += `<div class="card muted"><small>Next recipe: ${nameOf(next.id)} at level ${next.lvl}.</small></div>`;
  return h;
}

function barnHtml() {
  const v = S.invValue(s, true), vAll = S.invValue(s, false);
  let h = `<div class="secTitle">Kitchen <small>${S.kitchenOpen(s) ? `${S.stoveCount(s)} stove${S.stoveCount(s) > 1 ? 's' : ''}` : ''}</small></div>` + kitchenHtml();
  h += `<div class="secTitle">Barn <small>worth ${coinsTxt(vAll)}${s.heir ? ` · 🌰 heirlooms +${Math.round(D.HEIR_PRICE * 100 * S.heirEff(s.heir))}% prices` : ''}</small></div>`;
  const items = Object.entries(s.inv).filter(([, n]) => n > 0);
  if (!items.length) h += `<div class="card muted">Empty. Harvested crops and animal goods are stored here.</div>`;
  else {
    h += `<div class="rowC" style="margin-bottom:8px;gap:6px">${btn(`Sell all but order goods · +${fmt(v)}`, 'sellAll', { disabled: v <= 0, cls: 'primary small' })}${btn(`Sell everything · +${fmt(vAll)}`, 'sellEvery', { cls: 'small' })}</div><div class="inv">`;
    for (const [id, n] of items) {
      const res = S.reservedFor(s, id), c = S.CROP[id];
      h += `<div class="card invItem"><span class="art">${A.svg(A.itemIcon(id))}</span><b>${nameOf(id)} ×${fmt(n)}</b><small>${coinsTxt(S.sellPrice(s, id))} each${c && S.thrives(s, c) ? ' ✨' : ''}</small>${res ? `<br><small>${Math.min(res, n)} for orders</small>` : ''}
        <div class="rowC" style="justify-content:center;gap:4px;margin-top:4px">${btn('Sell 1', 'sell1', { arg: id, cls: 'small' })}${btn('Sell all', 'sellN', { arg: id, cls: 'small' })}</div></div>`;
    }
    h += `</div>`;
  }
  const got = D.ACHIEVEMENTS.filter(a => s.ach[a.id]).length;
  h += `<div class="secTitle">Achievements <small>${got} / ${D.ACHIEVEMENTS.length}</small></div><div class="achs">`;
  for (const a of D.ACHIEVEMENTS) h += `<div class="card ach ${s.ach[a.id] ? '' : 'off'}"><b>🏅 ${a.name}</b>${a.desc}</div>`;
  h += `</div><div class="secTitle">Farm journal</div><div class="card statGrid">
    <span>Time farmed</span><b>${fmtTime(s.t - (s.stats.skipped || 0))}</b><span>Crops picked</span><b>${fmt(s.stats.harvested)}</b><span>Times watered</span><b>${fmt(s.stats.watered)}</b>
    <span>Animal goods</span><b>${fmt(s.stats.products)}</b><span>Orders filled</span><b>${fmt(s.stats.orders)}</b><span>Coins earned</span><b>${fmt(s.stats.earned)}</b>
    <span>Visitors welcomed</span><b>${fmt(s.stats.visitors)}</b><span>Generation</span><b>${s.gen}${s.heir ? ` · 🌰 ${s.heir}` : ''}</b>
    <span>Offline limit</span><b>${fmtTime(S.offlineCap(s))}</b></div>
    <div class="card"><b>Settings</b><div class="rowC" style="margin-top:6px;gap:6px;flex-wrap:wrap">${btn(muted ? '🔇 Sound off' : '🔊 Sound on', 'mute', { cls: 'small' })}${btn('Start a new farm', 'reset', { cls: 'small' })}</div>
    <small class="muted">Saves automatically in this browser. Keys: 1-9 seeds, H harvest all, W water all, S sell, P pause, M mute.</small></div>`;
  return h;
}

document.querySelector('main').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'SELECT' || b.type === 'checkbox') return;
  const a = b.dataset.act, arg = b.dataset.arg; let ok = true;
  switch (a) {
    case 'feed10': { const n = S.buyFeed(s, 10); ok = n > 0; if (ok) toast(`🌾 +${n} feed · bin ${s.feed} / ${S.feedCap(s)}`, 2000); break; }
    case 'feedFill': { const n = S.buyFeed(s, S.feedCap(s)); ok = n > 0; if (ok) toast(`🌾 Feed bin filled: +${n} feed (${s.feed} / ${S.feedCap(s)})`, 2400); break; }
    case 'mill': ok = S.mill(s, arg, 9999) > 0; break;
    case 'collectAll': { const g = S.collectAll(s), f = S.pickAll(s); ok = g + f > 0; if (ok) { sfx.cluck(); toast(`🧺 Collected ${[g ? `${fmt(g)} animal goods` : '', f ? `${fmt(f)} fruit` : ''].filter(Boolean).join(' and ')}. They're in the Barn.`, 2600); } break; }
    case 'collect': ok = S.collect(s, arg) > 0; if (ok) sfx.cluck(); break;
    case 'buyAnimal': ok = S.buyAnimal(s, arg); break;
    case 'pick': { const n = S.pickTree(s, +arg); ok = n > 0; if (ok) { sfx.harvest?.(); floater('+' + n, e.clientX, e.clientY); } break; }
    case 'pickAll': ok = S.pickAll(s) > 0; break;
    case 'pot': ok = S.buyPot(s); break;
    case 'emptyPots': { const n = S.emptyPots(s); ok = n > 0; if (ok) { sfx.harvest(); floater('+' + n + ' fish', e.clientX, e.clientY); toast(`🦀 ${n} fish from the crab pots. They're in the Barn.`, 2400); } break; }
    case 'plot': ok = S.buyPlot(s); if (ok) leafBurst(); break;
    case 'treeMenu': treeMenu(+arg); return;
    case 'clearTree': { const i = +arg, tr = s.orchard.trees[i]; if (!tr) return; modal(`<h2>Dig up this ${S.TREE[tr.k].name} tree?</h2><p>The plot will be free for a new sapling. You don't get the sapling's price back${tr.store ? `, and the ${tr.store} fruit on it are picked for you first` : ''}.</p>`, [{ label: 'Keep it', primary: true }, { label: 'Dig it up', fn: () => { S.pickTree(s, i); S.clearTree(s, i); render(true); } }]); return; }
    case 'fill': ok = S.fillOrder(s, +arg); break;
    case 'discard': ok = S.discardOrder(s, +arg); break;
    case 'deliver': {
      const p = D.PROJECTS.find(x => x.id === arg), give = Math.min(s.coins, p.coins - s.proj[arg].coins);
      if (give > 500 && give > s.coins * 0.5) {
        modal(`<h2>Give ${fmt(give)} coins?</h2><p>That's ${give >= s.coins ? 'all' : 'most'} of your coins, for the ${p.name}. You can also give only the goods it needs for now.</p>`, [
          { label: `Give ${fmt(give)} coins too`, primary: true, fn: () => { S.deliverProject(s, arg); render(true); } },
          { label: 'Goods only', fn: () => { if (!S.deliverProject(s, arg, false)) flashHint('No spare goods for it yet.'); render(true); } }]);
        return;
      }
      ok = S.deliverProject(s, arg); if (!ok) flashHint('You have nothing to give yet.'); break;
    }
    case 'row': ok = S.buyRow(s); layoutKey = ''; break;
    case 'col': ok = S.buyCol(s); layoutKey = ''; break;
    case 'hire': ok = S.hireHelper(s, +arg, bestHelperSeed()); rowTagKey = ''; break;
    case 'train': ok = S.trainHelper(s, +arg); break;
    case 'upg': ok = S.buyUpgrade(s, arg); layoutKey = ''; break;
    case 'sellAll': { const v = S.sellAll(s, true); ok = v > 0; if (ok) floater('+' + fmt(v), e.clientX, e.clientY); break; }
    case 'sellEvery': { const v = S.sellAll(s, false); ok = v > 0; if (ok) floater('+' + fmt(v), e.clientX, e.clientY); break; }
    case 'sell1': { const v = S.sell(s, arg, 1); ok = v > 0; if (ok) floater('+' + fmt(v), e.clientX, e.clientY); break; }
    case 'sellN': { const v = S.sell(s, arg, s.inv[arg] || 0); ok = v > 0; if (ok) floater('+' + fmt(v), e.clientX, e.clientY); break; }
    case 'fair': ok = S.deliverFair(s) > 0; break;
    case 'serve': ok = S.serveVisitor(s, +arg); break;
    case 'decor': ok = S.buyDecor(s, arg); if (ok) { yardKey = ''; leafBurst(); } break;
    case 'cookStop': ok = S.stopCooking(s, +arg); if (ok) s.kitchen.slots[+arg].rep = true; break;
    case 'cook': { const [k, id] = arg.split(':'); ok = S.cook(s, +k, id); break; }
    case 'mute': setMuted(!muted); syncMute(); break;
    case 'passOn': if (S.canPassOn(s)) passOnModal(); return;
    case 'reset': modal('<h2>Start a new farm?</h2><p>This wipes your farm, coins and achievements in this browser. It can\'t be undone.</p>', [{ label: 'Keep my farm', primary: true }, { label: 'Wipe and restart', fn: () => { wiping = true; try { localStorage.removeItem(SAVE_KEY); } catch {} location.reload(); } }]); return;
  }
  if (ok) { if (/sell/.test(a)) { sfx.coin(); bumpCoins(); } else if (!/collect/.test(a)) sfx.buy(); } else sfx.no();
  pressing = false; panelKey = ''; render(true); save();
});
document.querySelector('main').addEventListener('change', (e) => {
  const el = e.target, a = el.dataset.act, arg = el.dataset.arg;
  if (a === 'seedSel') { S.setHelperSeed(s, +arg, el.value); rowTagKey = ''; }
  if (a === 'helperSell') s.helpers[+arg].sell = el.checked;
  if (a === 'millAuto') s.millAuto = el.checked;
  if (a === 'cookRep') { const sl = s.kitchen.slots[+arg]; if (sl) sl.rep = el.checked; }
  pressing = false; panelKey = ''; render(true); save();
});
function bestHelperSeed() {
  let best = 'turnip', br = -1;
  for (const c of S.unlockedCrops(s)) { const r = (S.sellPrice(s, c.id) - S.seedCost(s, c.id)) * S.growMult(s, c) / c.grow; if (r > br) { br = r; best = c.id; } }
  return best;
}

// ---------- badges ----------
function renderBadges() {
  const set = (id, n) => { const el = $(id); el.textContent = n > 9 ? '9+' : n; el.classList.toggle('show', n > 0); };
  $('pondTab').hidden = !S.pondOpen(s);
  set('b-pond', S.potsHeld(s) && S.potsHeld(s) >= S.potCap(s) ? 1 : 0);
  set('b-animals', D.ANIMALS.reduce((a, x) => a + (s.animals[x.id].store ? 1 : 0), 0) + (s.orchard.trees.some(tr => tr && tr.store) ? 1 : 0));
  set('b-village', s.orders.filter((_, k) => S.canFill(s, k)).length + s.visitors.filter((_, k) => S.canServe(s, k)).length + (s.fair && s.fair.got < 3 && (s.inv[s.fair.item] || 0) > S.reservedFor(s, s.fair.item) ? 1 : 0));
  let shop = 0;
  if (s.level >= D.HELPER_UNLOCK_LVL && S.helperCount(s) < s.rows && s.coins >= D.HELPER_COST(S.helperCount(s))) shop++;
  for (const u of D.UPGRADES) if (s.level >= u.lvl && s.upg[u.id] < u.max && s.coins >= S.upgCost(s, u.id)) shop++;
  for (const d of D.DECOR) if (!s.decor[d.id] && s.level >= d.lvl && s.coins >= d.cost) { shop++; break; }
  set('b-shop', shop);
  let idle = 0;
  if (S.kitchenOpen(s)) for (let k = 0; k < S.stoveCount(s); k++) if (!s.kitchen.slots[k]?.r && S.unlockedRecipes(s).some(r => S.canCook(s, r.id))) idle++;
  set('b-barn', idle);
}

// ---------- main loop ----------
let lastNow = Date.now(), lastSave = 0, lastPanel = 0;
function render(force = false) {
  if (!started) return;
  renderHud(); renderBadges();
  if (fishing.shy != null && S.seasonNo(s) !== fishing.shy) { fishing.shy = null; fishSet('idle', 'The fish are biting again. Tap <b>Cast</b>!'); }
  if (ui.tab === 'farm' || desk()) { renderYard(); renderFarmBar(); renderHint(); layoutField(); renderField(); renderSeeds(); }
  const now = performance.now();
  if (ui.tab !== 'farm' && (force || now - lastPanel > 500)) {
    lastPanel = now;
    const html = ui.tab === 'animals' ? animalsHtml() : ui.tab === 'pond' ? pondHtml() : ui.tab === 'village' ? villageHtml() : ui.tab === 'shop' ? shopHtml() : barnHtml();
    setPanel($(ui.tab + 'List'), html);
  }
}
function loop() {
  const now = performance.now(), wall = Date.now(), dt = (wall - lastNow) / 1000; lastNow = wall;
  if (started && !paused) {
    if (dt > 30) { const sum = S.catchUp(s, dt); if (dt > 300) showAway(sum); }
    else if (dt > 0) S.tick(s, dt);
  }
  S.checkAch(s); handleEvents();
  render();
  if (now - lastSave > 5000) { lastSave = now; save(); }
}
setInterval(loop, 200);
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

// keyboard
addEventListener('keydown', (e) => {
  if (!started || e.target.tagName === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') { if (!$('modal').hidden) $('modal').hidden = true; else setPaused(!paused); return; }
  if (k === 'p') { setPaused(!paused); return; }
  if (k === 'm') { $('muteBtn').click(); return; }
  if (paused) return;
  if (/^[1-9]$/.test(k)) { const c = S.unlockedCrops(s)[+k - 1]; if (c) { ui.seed = c.id; seedKey = ''; renderSeeds(); } }
  if (k === 'h' && s.upg.basket) $('harvestAll').click();
  if (k === 'w' && s.upg.can) $('waterAll').click();
  if (ui.tab === 'pond' && (k === ' ' || k === 'f')) { e.preventDefault(); fishTap(); return; }
  if (k === 's') $('sellQuick').click();
});

// test hook (read-only use in automated checks)
window.__farm = { get s() { return s; }, S, D, save };
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
