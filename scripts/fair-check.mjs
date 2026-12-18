// Every County Fair showcase, dish order and visitor wish must be something the farm can produce right now.
import * as S from '../js/sim.js';
import * as D from '../js/data.js';
let fairs = 0, dishOrders = 0, visitors = 0, bad = [];
const ANIMAL_OF = Object.fromEntries(D.ANIMALS.map(a => [a.product, a.id]));
for (let trial = 0; trial < 300; trial++) {
  const s = S.newState(1000 + trial);
  s.coins = 1e7; S.addXp(s, 200 + trial * 400);
  S.buyRow(s); S.buyRow(s); S.buyCol(s);
  for (const a of D.ANIMALS) if ((trial >> D.ANIMALS.indexOf(a)) & 1) S.buyAnimal(s, a.id);   // a different mix of animals each trial
  s.proj.bridge.done = true; s.proj.festival.done = true;
  for (let k = 0; k < 40; k++) {
    S.tick(s, D.SEASON_LEN / 4);
    const f = s.fair;
    if (f && f.n === S.seasonNo(s)) {
      fairs++;
      const r = S.RECIPE[f.item];
      if (r ? !S.canProduce(s, r) : S.CROP[f.item].lvl > s.level) bad.push(`fair ${f.item} at L${s.level}`);
      if (r && Object.keys(r.items).some(it => ANIMAL_OF[it] && !S.animalInSeason(s, S.ANIMAL[ANIMAL_OF[it]]))) bad.push(`fair ${f.item} needs a resting animal in season ${S.seasonIdx(s)}`);
    }
    for (const o of s.orders) for (const id of Object.keys(o.items)) if (S.RECIPE[id]) { dishOrders++; if (!S.canProduce(s, S.RECIPE[id])) bad.push(`order ${id} at L${s.level}`); }
    s.orders.length = 0;
    for (const v of s.visitors) {
      visitors++;
      if (!D.TOWNS.some(t => t.id === v.town && t.charm <= S.charm(s))) bad.push(`visitor from ${v.town} at charm ${S.charm(s)}`);
      const id = v.want; if (!id) continue;
      const ok = S.RECIPE[id] ? S.canProduce(s, S.RECIPE[id]) : S.CROP[id] ? S.CROP[id].lvl <= s.level : s.animals[ANIMAL_OF[id]]?.n > 0;
      if (!ok) bad.push(`visitor wants ${id} at L${s.level}`);
    }
    s.visitors.length = 0; s.visitTimer = 0;
    if (k === 20) for (const d of D.DECOR) S.buyDecor(s, d.id);
  }
}
// visitors only ask for crops in season, or ones the barn already holds enough of
let cropWishes = 0;
for (let trial = 0; trial < 60; trial++) {
  const s = S.newState(5000 + trial); s.coins = 1e7; S.addXp(s, 300 + trial * 900);
  if (trial % 2) for (const c of S.unlockedCrops(s)) s.inv[c.id] = trial % 4 === 1 ? 5 : 1;
  for (let step = 0; step < 3000; step++) {
    const n = s.visitors.length; s.visitTimer = Math.min(s.visitTimer, 1); S.tick(s, 1);
    if (s.visitors.length > n) { const v = s.visitors[s.visitors.length - 1], c = S.CROP[v.want];
      if (c) { cropWishes++; if (S.offSeason(s, c) && (s.inv[c.id] || 0) < v.q) bad.push(`visitor wants off-season ${c.id} x${v.q} with ${s.inv[c.id] || 0} in the barn`); } }
    if (s.visitors.length >= S.visitCap(s)) s.visitors.length = 0;
  }
}
console.log(bad.length ? 'FAIL' : 'PASS', JSON.stringify({ fairsChecked: fairs, dishOrdersChecked: dishOrders, visitorsChecked: visitors, cropWishes, bad: bad.slice(0, 5) }));
process.exit(bad.length ? 1 : 0);
