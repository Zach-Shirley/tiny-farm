// Every County Fair showcase and every dish order must be something the farm can produce right now.
import * as S from '../js/sim.js';
import * as D from '../js/data.js';
let fairs = 0, dishOrders = 0, bad = [];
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
    }
    for (const o of s.orders) for (const id of Object.keys(o.items)) if (S.RECIPE[id]) { dishOrders++; if (!S.canProduce(s, S.RECIPE[id])) bad.push(`order ${id} at L${s.level}`); }
    s.orders.length = 0;
  }
}
console.log(bad.length ? 'FAIL' : 'PASS', JSON.stringify({ fairsChecked: fairs, dishOrdersChecked: dishOrders, bad: bad.slice(0, 5) }));
process.exit(bad.length ? 1 : 0);
