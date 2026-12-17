// Big-number formatting: trailing zeros of whole numbers stay, and values round up into the next suffix.
import { fmt } from '../js/sim.js';
const cases = [[0, '0'], [999, '999'], [1000, '1K'], [1500, '1.5K'], [10500, '10.5K'], [100000, '100K'], [170000, '170K'], [999999, '1M'], [2.5e6, '2.5M'], [120e6, '120M'], [1e9, '1B'], [1.234e12, '1.23T']];
const bad = cases.filter(([n, want]) => fmt(n) !== want).map(([n, want]) => `${n}: ${fmt(n)} (want ${want})`);
console.log(bad.length ? 'FAIL ' + bad.join(', ') : `PASS ${cases.length} cases`);
process.exit(bad.length ? 1 : 0);
