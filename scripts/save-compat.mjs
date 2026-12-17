// Loads a save written by v1 (scripts/fixtures/v1-save.json) with the current rules and plays on.
import fs from 'fs';
import * as S from '../js/sim.js';
const raw = fs.readFileSync(new URL('./fixtures/v1-save.json', import.meta.url), 'utf8');
const before = JSON.parse(raw);
const s = S.load(raw, before.lastSeen + 3600e3);
const fail = (m) => { console.error('FAIL', m); process.exit(1); };
if (!s) fail('load returned null');
for (const k of ['coins', 'level', 'rows', 'cols', 'hearts']) if (s[k] !== before[k]) fail(`${k} changed on load`);
if (JSON.stringify(s.inv) !== JSON.stringify(before.inv)) fail('inventory changed on load');
if (s.helpers.filter(Boolean).length !== before.helpers.filter(Boolean).length) fail('helpers lost');
if (!s.kitchen || s.kitchen.slots.length !== 1 || s.upg.stove !== 0 || s.stats.cooked !== 0) fail('new kitchen fields not filled');
const sum = S.catchUp(s, 3600);
s.inv.wheat = (s.inv.wheat || 0) + 9;
if (!S.cook(s, 0, 'bread')) fail('cannot cook after loading an old save');
for (let i = 0; i < 400; i++) { S.tick(s, 1); S.checkAch(s); }
if (!s.stats.cooked) fail('kitchen did not finish a dish');
const again = S.load(S.serialize(s));
if (!again || again.stats.cooked !== s.stats.cooked) fail('round trip lost data');
console.log('PASS', JSON.stringify({ level: s.level, offlineCoins: Math.round(sum.coins), harvested: sum.harvested, cooked: s.stats.cooked, ach: Object.keys(s.ach).length }));
