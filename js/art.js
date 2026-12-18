// Hand-drawn style SVG art, generated from a few shapes and each crop's colours.
// Everything is drawn in a 100x100 box with a brown ink outline; a wobble filter (#wob) roughens edges.
import { CROP } from './sim.js';

const INK = '#5a3b28';
const st = (fill, w = 3) => `fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

// small seeded jitter so each tile looks a little different but stays stable
const jit = (i, k) => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;

export function soil(moist, i = 0) {
  const base = moist ? '#7a4e33' : '#b98559', dark = moist ? '#5d3a25' : '#9b6c45';
  const a = (jit(i, 1) - 0.5) * 4;
  let lines = '';
  for (let k = 0; k < 3; k++) {
    const y = 30 + k * 20 + (jit(i, k + 2) - 0.5) * 4;
    lines += `<path d="M18 ${y} q16 ${-3 + a} 32 0 t32 0" fill="none" stroke="${dark}" stroke-width="3" stroke-linecap="round"/>`;
  }
  const drops = moist ? `<circle cx="${22 + jit(i, 9) * 50}" cy="${20 + jit(i, 8) * 55}" r="2.5" fill="#9ad0ff" opacity=".8"/><circle cx="${30 + jit(i, 7) * 40}" cy="${30 + jit(i, 6) * 40}" r="2" fill="#9ad0ff" opacity=".7"/>` : '';
  return `<path d="M8 12 Q50 ${6 + a} 92 11 Q95 50 91 89 Q50 ${94 - a} 9 90 Q4 50 8 12Z" ${st(base, 3)}/>${lines}${drops}`;
}

function leaf(x, y, ang, len, col, w = 0.45) {
  const r = (ang * Math.PI) / 180, dx = Math.cos(r) * len, dy = Math.sin(r) * len;
  const nx = -dy * w, ny = dx * w;
  return `<path d="M${x} ${y} Q${x + dx / 2 + nx} ${y + dy / 2 + ny} ${x + dx} ${y + dy} Q${x + dx / 2 - nx} ${y + dy / 2 - ny} ${x} ${y}Z" ${st(col, 2.5)}/>`;
}
function sprout(col, s = 1) {
  return `<path d="M50 70 L50 ${70 - 14 * s}" stroke="${INK}" stroke-width="3" fill="none"/>` + leaf(50, 70 - 12 * s, -150, 14 * s, col) + leaf(50, 70 - 12 * s, -30, 14 * s, col);
}
function seedMound() {
  return `<ellipse cx="50" cy="66" rx="14" ry="7" ${st('#8a5a3a', 2.5)}/><circle cx="46" cy="63" r="2" fill="${INK}"/><circle cx="54" cy="64" r="2" fill="${INK}"/>`;
}

// stage: 0 seed, 1 sprout, 2 growing, 3 ripe
export function crop(id, stage, i = 0) {
  const c = CROP[id]; if (!c) return '';
  if (stage === 0) return seedMound();
  // 4: almost ripe: the ripe plant a little smaller, fruit still green-tinged
  if (stage === 4) return `<g transform="translate(50 78) scale(.86) translate(-50 -78)" filter="url(#unripe)">${crop(id, 3, i)}</g>`;
  if (stage === 1) return sprout(c.leaf, 1);
  const g = stage === 2;
  switch (c.shape) {
    case 'root': {
      let s = '';
      if (!g) s += `<ellipse cx="50" cy="66" rx="${c.id === 'carrot' ? 9 : 14}" ry="${c.id === 'carrot' ? 12 : 11}" ${st(c.fruit, 3)}/><path d="M42 68 q8 4 16 0" stroke="${c.fruit2 || INK}" stroke-width="2.5" fill="none"/>`;
      const n = g ? 3 : 5;
      for (let k = 0; k < n; k++) s += leaf(50, g ? 66 : 56, -90 + (k - (n - 1) / 2) * 26, g ? 22 : 30, c.leaf, 0.35);
      return s;
    }
    case 'leafy': {
      const r = g ? 13 : 22; let s = '';
      for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2 + jit(i, k); s += `<ellipse cx="${50 + Math.cos(a) * r * 0.55}" cy="${58 + Math.sin(a) * r * 0.4}" rx="${r * 0.55}" ry="${r * 0.42}" ${st(c.leaf, 2.5)}/>`; }
      s += `<circle cx="50" cy="57" r="${r * 0.6}" ${st(c.fruit, 2.5)}/>`;
      if (!g) s += `<path d="M44 55 q6 -6 12 0" stroke="${INK}" stroke-width="2" fill="none"/>`;
      return s;
    }
    case 'bush': {
      const r = g ? 16 : 24;
      let s = `<path d="M${50 - r} 70 Q${50 - r - 4} ${68 - r} ${50 - r * 0.3} ${64 - r * 1.1} Q50 ${56 - r * 1.4} ${50 + r * 0.4} ${64 - r * 1.1} Q${50 + r + 4} ${68 - r} ${50 + r} 70Z" ${st(c.leaf, 3)}/>`;
      s += leaf(50 - r * 0.4, 60 - r * 0.5, -120, 10, shade(c.leaf, -18)) + leaf(50 + r * 0.4, 60 - r * 0.6, -50, 10, shade(c.leaf, -18));
      if (!g) for (let k = 0; k < 5; k++) s += `<circle cx="${50 + (jit(i, k) - 0.5) * r * 1.5}" cy="${62 - jit(i, k + 5) * r}" r="${c.id === 'blueberry' ? 5 : 6.5}" ${st(c.fruit, 2.5)}/>`;
      return s;
    }
    case 'stalk': {
      const h = g ? 30 : 46; let s = '';
      for (let k = -1; k <= 1; k++) {
        const x = 50 + k * 14;
        s += `<path d="M${x} 74 Q${x + k * 3} ${74 - h / 2} ${x + k * 5} ${74 - h}" stroke="${INK}" stroke-width="6" fill="none"/><path d="M${x} 74 Q${x + k * 3} ${74 - h / 2} ${x + k * 5} ${74 - h}" stroke="${g ? c.leaf : shade(c.fruit, -10)}" stroke-width="3" fill="none"/>`;
        s += leaf(x + k * 2, 74 - h * 0.45, k < 0 ? -150 : -30, 14, c.leaf, 0.3);
        if (!g) s += c.id === 'corn'
          ? `<ellipse cx="${x + k * 4}" cy="${74 - h * 0.7}" rx="5" ry="11" ${st(c.fruit, 2.5)}/>` + leaf(x + k * 4, 74 - h * 0.55, -90 + k * 8, 14, c.leaf, 0.3)
          : `<ellipse cx="${x + k * 5}" cy="${74 - h - 4}" rx="4.5" ry="10" ${st(c.fruit, 2.5)}/>`;
      }
      return s;
    }
    case 'flower': {
      const h = g ? 26 : 40;
      let s = `<path d="M50 74 L50 ${74 - h}" stroke="${INK}" stroke-width="6"/><path d="M50 74 L50 ${74 - h}" stroke="${c.leaf}" stroke-width="3"/>` + leaf(50, 66, -150, 16, c.leaf) + leaf(50, 60, -30, 16, c.leaf);
      if (g) return s + `<circle cx="50" cy="${74 - h}" r="6" ${st(shade(c.leaf, 10), 2.5)}/>`;
      const cy = 74 - h, pr = c.id === 'sunflower' ? 15 : 12;
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; s += `<ellipse cx="${50 + Math.cos(a) * pr * 0.75}" cy="${cy + Math.sin(a) * pr * 0.75}" rx="${pr * 0.45}" ry="${pr * 0.28}" transform="rotate(${(a * 180) / Math.PI} ${50 + Math.cos(a) * pr * 0.75} ${cy + Math.sin(a) * pr * 0.75})" ${st(c.fruit, 2)}/>`; }
      return s + `<circle cx="50" cy="${cy}" r="${pr * 0.45}" ${st(c.fruit2, 2.5)}/>`;
    }
    case 'vine': {
      let s = `<path d="M22 70 Q36 56 50 66 T80 60" stroke="${INK}" stroke-width="5" fill="none"/><path d="M22 70 Q36 56 50 66 T80 60" stroke="${c.leaf}" stroke-width="2.5" fill="none"/>`;
      s += leaf(30, 62, -110, 16, c.leaf, 0.6) + leaf(70, 62, -70, 16, c.leaf, 0.6);
      if (g) return s + `<circle cx="52" cy="66" r="7" ${st(c.fruit, 2.5)}/>`;
      if (c.id === 'pumpkin') return s + `<ellipse cx="50" cy="64" rx="21" ry="15" ${st(c.fruit, 3)}/><path d="M50 50 Q44 64 50 79 M50 50 Q56 64 50 79 M36 54 Q30 64 37 76 M64 54 Q70 64 63 76" stroke="${INK}" stroke-width="2" fill="none"/><path d="M50 50 l2 -8" stroke="${INK}" stroke-width="4"/>`;
      return s + `<ellipse cx="50" cy="64" rx="21" ry="16" ${st(c.fruit, 3)}/><path d="M33 58 Q50 54 67 58 M31 66 Q50 62 69 66 M34 73 Q50 70 66 73" stroke="#4d8a3a" stroke-width="2.5" fill="none"/>`;
    }
    case 'magic': {
      let s = `<path d="M50 76 Q38 56 52 44 T50 ${g ? 34 : 18}" stroke="${INK}" stroke-width="5" fill="none"/><path d="M50 76 Q38 56 52 44 T50 ${g ? 34 : 18}" stroke="${c.leaf}" stroke-width="2.5" fill="none"/>`;
      s += leaf(46, 60, -160, 14, c.leaf) + leaf(52, 48, -20, 14, c.leaf);
      if (!g) for (const [x, y] of [[38, 40], [62, 34], [50, 24]]) s += `<ellipse cx="${x}" cy="${y}" rx="6" ry="9" ${st(c.fruit, 2.5)}/><circle cx="${x - 1}" cy="${y - 2}" r="2" fill="#fff"/>`;
      return s;
    }
  }
  return '';
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt)), g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt)), b = Math.max(0, Math.min(255, (n & 255) + amt));
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}

// Item icons (crop when ripe, or an animal product)
const PRODUCT_ART = {
  egg: `<ellipse cx="50" cy="54" rx="20" ry="26" ${st('#fbf3e2')}/><path d="M40 44 q4 -6 8 -6" stroke="#fff" stroke-width="4" fill="none"/>`,
  milk: `<path d="M36 34 L36 26 L64 26 L64 34 L70 44 L70 82 Q50 88 30 82 L30 44Z" ${st('#ffffff')}/><path d="M30 56 L70 56 L70 70 L30 70Z" ${st('#8fc1e6', 2.5)}/><rect x="38" y="20" width="24" height="8" rx="3" ${st('#e05a4a', 2.5)}/>`,
  wool: `<g ${st('#f5efe6')}><circle cx="38" cy="56" r="14"/><circle cx="60" cy="52" r="15"/><circle cx="50" cy="40" r="13"/><circle cx="52" cy="66" r="13"/></g>`,
  honey: `<path d="M32 40 Q30 84 50 84 Q70 84 68 40Z" ${st('#f2b134')}/><rect x="30" y="28" width="40" height="12" rx="4" ${st('#c98a3c')}/><path d="M38 52 q12 8 24 0" stroke="#fff3c4" stroke-width="3" fill="none"/>`,
  truffle: `<path d="M28 62 Q26 40 46 36 Q70 32 74 54 Q76 74 52 76 Q30 78 28 62Z" ${st('#5b4334')}/><circle cx="44" cy="50" r="2.5" fill="#3a2a20"/><circle cx="58" cy="58" r="2.5" fill="#3a2a20"/><circle cx="50" cy="66" r="2" fill="#3a2a20"/>`,
  duckegg: `<ellipse cx="50" cy="54" rx="19" ry="25" ${st('#cfe3d6')}/><circle cx="44" cy="46" r="2" fill="#9fb8a8"/><circle cx="56" cy="62" r="2.5" fill="#9fb8a8"/><path d="M40 42 q4 -6 8 -6" stroke="#fff" stroke-width="4" fill="none"/>`,
  goatmilk: `<path d="M30 40 Q30 30 42 30 L58 30 Q70 30 70 40 L72 78 Q72 86 50 86 Q28 86 28 78Z" ${st('#c98a5a')}/><path d="M70 46 q12 2 10 16 q-2 10 -10 10" fill="none" stroke="${INK}" stroke-width="3"/><path d="M30 52 L71 52 L71 64 L29 64Z" ${st('#fffdf6', 2.5)}/><path d="M42 30 L42 22 L58 22 L58 30" ${st('#a86a3e', 2.5)}/>`,
  fleece: `<g ${st('#e9c9a0')}><circle cx="36" cy="58" r="13"/><circle cx="56" cy="50" r="15"/><circle cx="68" cy="64" r="12"/><circle cx="48" cy="68" r="12"/><circle cx="44" cy="42" r="11"/></g><path d="M40 56 q6 -6 12 0 M54 64 q6 -6 12 0" stroke="#c9a376" stroke-width="2.5" fill="none"/>`,
  custard: `<path d="M24 50 L76 50 L70 78 Q50 84 30 78Z" ${st('#f2efe6')}/><ellipse cx="50" cy="50" rx="26" ry="8" ${st('#f6d36a', 2.5)}/><path d="M38 48 q12 -6 24 0" stroke="#c98a3c" stroke-width="3" fill="none"/>`,
  goatcheese: `<path d="M22 46 Q22 36 50 36 Q78 36 78 46 L78 70 Q78 80 50 80 Q22 80 22 70Z" ${st('#fbf6e8')}/><ellipse cx="50" cy="46" rx="28" ry="9" ${st('#fffdf6', 2.5)}/><path d="M44 44 q4 -6 10 -2" stroke="#7aa85a" stroke-width="3" fill="none"/><circle cx="58" cy="46" r="2.5" fill="#7aa85a"/>`,
  scarf: `<path d="M28 26 Q50 40 72 26 L74 40 Q50 54 26 40Z" ${st('#c98a5a')}/><path d="M56 46 L64 84 L50 86 L44 48Z" ${st('#c98a5a')}/><path d="M48 60 L60 58 M50 70 L62 68" stroke="#f2d29a" stroke-width="3"/><path d="M50 86 l-2 6 M56 85 l0 7 M62 84 l2 6" stroke="${INK}" stroke-width="2"/>`,
  bread: `<path d="M18 66 Q16 38 50 36 Q84 38 82 66 Q82 74 74 74 L26 74 Q18 74 18 66Z" ${st('#d99a52')}/><path d="M34 46 l6 12 M48 42 l6 14 M62 44 l5 12" stroke="#a8692e" stroke-width="3" fill="none"/>`,
  jam: `<path d="M30 40 L70 40 L72 82 Q50 88 28 82Z" ${st('#c8304a')}/><rect x="28" y="28" width="44" height="12" rx="3" ${st('#f4efe0', 2.5)}/><path d="M28 34 l44 0" stroke="#e05a6a" stroke-width="3" stroke-dasharray="4 4"/><rect x="38" y="54" width="24" height="16" rx="3" ${st('#fffaf0', 2)}/>`,
  cheese: `<path d="M18 68 L62 30 L84 52 L84 72 L18 72Z" ${st('#f3c94a')}/><path d="M18 68 L84 52" stroke="${INK}" stroke-width="2.5"/><circle cx="44" cy="64" r="4" fill="#d9a830"/><circle cx="66" cy="63" r="3" fill="#d9a830"/><circle cx="58" cy="46" r="3" fill="#d9a830"/>`,
  soup: `<path d="M16 50 L84 50 Q82 80 50 82 Q18 80 16 50Z" ${st('#f2efe6')}/><ellipse cx="50" cy="50" rx="34" ry="8" ${st('#ee8a2a', 2.5)}/><path d="M40 40 q4 -8 0 -14 M54 40 q4 -8 0 -14" stroke="#c9b9a0" stroke-width="2.5" fill="none"/>`,
  sweater: `<path d="M34 24 L66 24 L86 38 L78 52 L70 46 L70 82 L30 82 L30 46 L22 52 L14 38Z" ${st('#c95a5a')}/><path d="M42 24 Q50 34 58 24" ${st('#a84646', 2.5)}/><path d="M34 60 L66 60 M34 68 L66 68" stroke="#f5efe6" stroke-width="3" stroke-dasharray="5 4"/>`,
  cake: `<rect x="20" y="44" width="60" height="34" rx="6" ${st('#f2d29a')}/><path d="M20 54 Q30 62 40 54 Q50 62 60 54 Q70 62 80 54" ${st('#f2b134', 2.5)}/><path d="M50 44 L50 30" stroke="${INK}" stroke-width="3"/><path d="M50 30 q-4 -6 0 -10 q4 4 0 10" ${st('#ffcf4a', 2)}/>`,
  sorbet: `<path d="M30 54 L70 54 L60 84 L40 84Z" ${st('#f2efe6')}/><circle cx="40" cy="48" r="12" ${st('#9ed27a')}/><circle cx="60" cy="48" r="12" ${st('#f08a8a')}/><circle cx="50" cy="36" r="12" ${st('#b9e08a')}/>`,
  pie: `<ellipse cx="50" cy="62" rx="34" ry="16" ${st('#d99a52')}/><ellipse cx="50" cy="56" rx="30" ry="12" ${st('#e8b46a', 2.5)}/><path d="M32 56 l36 0 M38 50 l24 12 M38 62 l24 -12" stroke="#b07a3c" stroke-width="2.5"/><circle cx="50" cy="56" r="4" fill="#5b4334"/>`,
  apple: `<circle cx="50" cy="56" r="24" ${st('#e0473f')}/><path d="M50 34 q2 -10 8 -12" stroke="${INK}" stroke-width="3" fill="none"/><path d="M52 30 q12 -8 18 2 q-10 6 -18 -2Z" ${st('#6fa84a', 2.5)}/><path d="M38 48 q4 -6 10 -6" stroke="#ffb0a8" stroke-width="3" fill="none"/>`,
  cherry: `<path d="M38 60 Q44 30 60 22 Q62 36 64 58" stroke="#4e7a34" stroke-width="3" fill="none"/><circle cx="36" cy="66" r="14" ${st('#b3203a')}/><circle cx="64" cy="64" r="14" ${st('#c42a44')}/><path d="M60 22 q12 -4 16 6 q-10 4 -16 -6Z" ${st('#6fa84a', 2.5)}/>`,
  pear: `<path d="M50 28 Q40 30 42 46 Q26 58 32 74 Q40 86 50 86 Q60 86 68 74 Q74 58 58 46 Q60 30 50 28Z" ${st('#c8d24a')}/><path d="M50 28 q0 -8 4 -12" stroke="${INK}" stroke-width="3" fill="none"/><path d="M40 62 q2 -6 6 -8" stroke="#eef08a" stroke-width="3" fill="none"/>`,
  peach: `<circle cx="50" cy="56" r="25" ${st('#f4a261')}/><path d="M50 32 Q42 56 50 80" stroke="#d97a3a" stroke-width="2.5" fill="none"/><path d="M52 32 q10 -10 20 -4 q-8 8 -20 4Z" ${st('#6fa84a', 2.5)}/><circle cx="62" cy="50" r="7" fill="#f7c08a"/>`,
  plum: `<ellipse cx="50" cy="58" rx="22" ry="25" ${st('#6b3fa0')}/><path d="M50 33 q-6 20 0 48" stroke="#4e2c78" stroke-width="2.5" fill="none"/><path d="M50 33 q2 -8 6 -10" stroke="${INK}" stroke-width="3" fill="none"/><path d="M40 46 q3 -5 8 -6" stroke="#b39ad8" stroke-width="3" fill="none"/>`,
  cider: `<path d="M34 30 L66 30 L62 84 L38 84Z" ${st('#f2efe6')}/><path d="M36 44 L64 44 L61 82 L39 82Z" ${st('#e0a040', 2.5)}/><circle cx="46" cy="58" r="2" fill="#fff3c4"/><circle cx="54" cy="68" r="2" fill="#fff3c4"/><circle cx="68" cy="34" r="9" ${st('#e0473f', 2.5)}/>`,
  tart: `<path d="M16 58 L84 58 L78 76 L22 76Z" ${st('#d99a52')}/><ellipse cx="50" cy="58" rx="34" ry="9" ${st('#b3203a', 2.5)}/>${[[36, 55], [50, 53], [64, 56], [43, 61], [58, 61]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5" ${st('#d43a52', 1.5)}/>`).join('')}`,
  cobbler: `<path d="M18 52 L82 52 L76 80 L24 80Z" ${st('#c98a4a')}/><path d="M18 52 Q26 40 36 50 Q44 38 54 50 Q62 38 72 50 Q78 42 82 52" ${st('#f2d29a', 2.5)}/><circle cx="34" cy="62" r="5" ${st('#f4a261', 2)}/><circle cx="52" cy="66" r="5" ${st('#f4a261', 2)}/><circle cx="66" cy="60" r="5" ${st('#f4a261', 2)}/>`,
  stew: `<path d="M16 50 L84 50 Q82 80 50 82 Q18 80 16 50Z" ${st('#8a6a4a')}/><ellipse cx="50" cy="50" rx="34" ry="8" ${st('#e8c07a', 2.5)}/><circle cx="40" cy="50" r="4" fill="#c89a5c"/><path d="M54 48 q6 -4 12 0 q-6 4 -12 0Z" fill="#9bb35a"/><path d="M40 40 q4 -8 0 -14 M56 40 q4 -8 0 -14" stroke="#c9b9a0" stroke-width="2.5" fill="none"/>`,
  fishpie: `<ellipse cx="50" cy="62" rx="34" ry="16" ${st('#d99a52')}/><ellipse cx="50" cy="56" rx="30" ry="12" ${st('#f2d29a', 2.5)}/><path d="M36 56 q10 -10 22 0 q-10 8 -22 0Z M58 56 l8 -6 0 12Z" ${st('#e8b46a', 2)}/><circle cx="41" cy="55" r="1.8" fill="${INK}"/>`,
  grilled: `<ellipse cx="50" cy="62" rx="36" ry="14" ${st('#f2efe6')}/><path d="M26 58 Q48 42 70 58 Q48 72 26 58Z" ${st('#e8836a')}/><path d="M70 58 l10 -8 0 16Z" ${st('#e8836a', 2.5)}/><path d="M38 52 l-4 12 M48 50 l-4 14 M58 52 l-4 12" stroke="#a8503a" stroke-width="2.5"/><circle cx="32" cy="57" r="2" fill="${INK}"/>`,
  coin: `<circle cx="50" cy="50" r="30" ${st('#f4c542')}/><circle cx="50" cy="50" r="20" fill="none" stroke="#c99a1e" stroke-width="3"/><path d="M50 38 L50 62" stroke="#c99a1e" stroke-width="5"/>`,
  heart: `<path d="M50 80 Q18 58 22 38 Q28 20 50 34 Q72 20 78 38 Q82 58 50 80Z" ${st('#e8606a')}/><path d="M32 38 q4 -8 10 -6" stroke="#ffd0d4" stroke-width="3" fill="none"/>`,
  feed: `<path d="M30 34 L70 34 L76 84 L24 84Z" ${st('#d9b77a')}/><path d="M30 34 Q50 24 70 34" ${st('#c79c56')}/><text x="50" y="68" font-size="18" text-anchor="middle" fill="${INK}" font-family="inherit">FEED</text>`,
};
export function fishArt(col, belly = '#fffaf0') {
  return `<path d="M16 52 Q40 26 68 46 L86 32 L84 52 L86 72 L68 58 Q40 78 16 52Z" ${st(col)}/><path d="M22 54 Q42 66 64 56" stroke="${belly}" stroke-width="4" fill="none" opacity=".7"/><path d="M42 40 q8 -8 14 -2" ${st(col, 2.5)}/><circle cx="28" cy="48" r="3" fill="${INK}"/><path d="M50 46 q4 6 0 12" stroke="${INK}" stroke-width="2" fill="none" opacity=".6"/>`;
}
const FISH_COL = { perch: '#9bb35a', trout: '#b98a6a', carp: '#c9a040', catfish: '#7a6a5a', pike: '#6f8f5a', salmon: '#e8836a', eel: '#4f5f6a', koi: '#f2b134' };
export function itemIcon(id) {
  if (PRODUCT_ART[id]) return PRODUCT_ART[id];
  if (FISH_COL[id]) return fishArt(FISH_COL[id], id === 'koi' ? '#fff3c4' : '#fffaf0');
  const c = CROP[id]; if (!c) return '';
  // ripe crop pulled up: shift up a little so it centres in the icon
  return `<g transform="translate(0 -10)">${crop(id, 3, 3)}</g>`;
}
export const svg = (inner, cls = '', vb = '0 0 100 100') => `<svg class="${cls}" viewBox="${vb}" aria-hidden="true">${inner}</svg>`;

// Animals for the animals tab
export const ANIMAL_ART = {
  chicken: `<ellipse cx="50" cy="60" rx="24" ry="19" ${st('#fffaf0')}/><circle cx="68" cy="40" r="11" ${st('#fffaf0')}/><path d="M78 40 l8 3 -8 3Z" ${st('#f2a33a', 2)}/><path d="M64 29 q3 -7 6 0 q3 -7 6 1" ${st('#e0473f', 2)}/><circle cx="70" cy="38" r="2" fill="${INK}"/><path d="M30 52 q-10 -6 -6 8 q4 6 10 2" ${st('#fffaf0', 2.5)}/><path d="M44 78 l0 8 M56 78 l0 8" stroke="#f2a33a" stroke-width="3"/>`,
  cow: `<rect x="22" y="40" width="54" height="32" rx="14" ${st('#ffffff')}/><path d="M34 44 q8 4 4 14 q-8 2 -10 -6Z" fill="${INK}"/><path d="M58 60 q8 -6 14 2 q-4 8 -12 4Z" fill="${INK}"/><ellipse cx="78" cy="48" rx="12" ry="11" ${st('#ffffff')}/><ellipse cx="84" cy="54" rx="7" ry="5" ${st('#f4b6b0', 2)}/><path d="M72 37 l-4 -7 M84 37 l4 -7" stroke="${INK}" stroke-width="3"/><circle cx="76" cy="46" r="2" fill="${INK}"/><path d="M30 72 l0 12 M42 72 l0 12 M58 72 l0 12 M68 72 l0 12" stroke="${INK}" stroke-width="4"/>`,
  sheep: `<g ${st('#f5efe6')}><circle cx="36" cy="54" r="13"/><circle cx="52" cy="48" r="14"/><circle cx="64" cy="58" r="12"/><circle cx="46" cy="64" r="12"/></g><ellipse cx="76" cy="48" rx="9" ry="11" ${st('#5a4a44')}/><circle cx="78" cy="45" r="2" fill="#fff"/><path d="M40 74 l0 12 M60 72 l0 12" stroke="${INK}" stroke-width="4"/>`,
  bee: `<path d="M30 80 L30 44 Q50 22 70 44 L70 80Z" ${st('#e9b956')}/><path d="M30 56 L70 56 M30 68 L70 68" stroke="${INK}" stroke-width="2.5"/><ellipse cx="50" cy="74" rx="6" ry="4" fill="${INK}"/><ellipse cx="76" cy="30" rx="7" ry="5" ${st('#f6d04d', 2)}/><path d="M74 26 l0 8 M78 26 l0 8" stroke="${INK}" stroke-width="2"/><ellipse cx="74" cy="24" rx="5" ry="3" fill="#e8f4ff" stroke="${INK}" stroke-width="1.5"/>`,
  duck: `<ellipse cx="46" cy="62" rx="26" ry="16" ${st('#fffaf0')}/><circle cx="70" cy="40" r="11" ${st('#4f8a5a')}/><path d="M80 40 q10 1 10 5 q-6 3 -10 1Z" ${st('#f2a33a', 2)}/><circle cx="72" cy="38" r="2" fill="${INK}"/><path d="M62 50 Q66 56 66 60" stroke="${INK}" stroke-width="2.5" fill="none"/><path d="M28 56 q10 -8 22 0" stroke="#d9d2c0" stroke-width="3" fill="none"/><path d="M40 78 l-2 8 h6 M54 78 l-2 8 h6" stroke="#f2a33a" stroke-width="3" fill="none"/>`,
  goat: `<rect x="22" y="44" width="50" height="26" rx="12" ${st('#efe6d6')}/><ellipse cx="76" cy="44" rx="10" ry="12" ${st('#efe6d6')}/><path d="M72 34 q-4 -12 4 -14 M80 34 q2 -12 10 -10" stroke="#8a7a6a" stroke-width="3.5" fill="none"/><circle cx="78" cy="42" r="2" fill="${INK}"/><path d="M76 56 l2 10 4 -8Z" ${st('#d9cbb4', 2)}/><path d="M18 46 l-6 -6" stroke="${INK}" stroke-width="3"/><path d="M30 70 l0 14 M42 70 l0 14 M56 70 l0 14 M66 70 l0 14" stroke="${INK}" stroke-width="4"/>`,
  alpaca: `<ellipse cx="42" cy="62" rx="24" ry="16" ${st('#e9c9a0')}/><path d="M58 58 L62 28 Q64 20 72 22 Q80 24 76 32 L70 60Z" ${st('#e9c9a0')}/><path d="M66 22 l-2 -8 5 5 M74 22 l2 -8 -5 4" ${st('#e9c9a0', 2)}/><circle cx="72" cy="28" r="2" fill="${INK}"/><path d="M76 32 q-3 3 -6 1" stroke="${INK}" stroke-width="2" fill="none"/><path d="M28 76 l0 10 M40 77 l0 10 M50 77 l0 10 M60 74 l0 10" stroke="${INK}" stroke-width="4"/>`,
  pig: `<ellipse cx="48" cy="58" rx="28" ry="20" ${st('#f6b6c0')}/><ellipse cx="76" cy="54" rx="8" ry="7" ${st('#f39aa8', 2.5)}/><circle cx="74" cy="53" r="1.5" fill="${INK}"/><circle cx="78" cy="53" r="1.5" fill="${INK}"/><circle cx="66" cy="46" r="2" fill="${INK}"/><path d="M58 38 l6 -6 2 9Z" ${st('#f6b6c0', 2)}/><path d="M20 54 q-6 -4 -4 4 q4 2 2 -4" fill="none" stroke="${INK}" stroke-width="2.5"/><path d="M32 76 l0 8 M44 77 l0 8 M56 77 l0 8 M66 75 l0 8" stroke="${INK}" stroke-width="4"/>`,
};

export function helperArt(i) {
  const hats = ['#d9534f', '#5b8fd6', '#e8b04a', '#7a5ca8', '#4fa36b', '#d97a3a', '#3f8a8a', '#a8584f'];
  return `<circle cx="50" cy="44" r="16" ${st('#f2c9a0')}/><path d="M30 40 Q50 18 70 40Z" ${st(hats[i % 8])}/><path d="M24 40 L76 40" stroke="${INK}" stroke-width="3"/><circle cx="44" cy="46" r="2" fill="${INK}"/><circle cx="56" cy="46" r="2" fill="${INK}"/><path d="M45 53 q5 4 10 0" stroke="${INK}" stroke-width="2" fill="none"/><path d="M30 86 Q32 62 50 62 Q68 62 70 86Z" ${st('#6f8fb5')}/>`;
}

// Decor for the farm yard
export const DECOR_ART = {
  scarecrow: `<path d="M50 30 L50 90" stroke="${INK}" stroke-width="5"/><path d="M24 46 L76 46" stroke="${INK}" stroke-width="5"/><path d="M36 46 L64 46 L60 72 L40 72Z" ${st('#c96a4a')}/><circle cx="50" cy="30" r="11" ${st('#e9cf8a')}/><path d="M34 24 L66 24 L58 12 L42 12Z" ${st('#9b6c45')}/><circle cx="46" cy="30" r="1.8" fill="${INK}"/><circle cx="54" cy="30" r="1.8" fill="${INK}"/><path d="M22 46 l-6 6 M78 46 l6 6" stroke="#e7c25a" stroke-width="3"/>`,
  flowers: `<path d="M14 82 Q50 66 86 82 L86 90 L14 90Z" ${st('#9b6c45')}/>${[[26, 64, '#e2434b'], [40, 56, '#f6c32c'], [54, 60, '#9b6fd0'], [68, 54, '#ef8a2f'], [78, 66, '#e8606a']].map(([x, y, c]) => `<path d="M${x} 80 L${x} ${y}" stroke="#4e9a45" stroke-width="3"/><circle cx="${x}" cy="${y}" r="7" ${st(c, 2.5)}/><circle cx="${x}" cy="${y}" r="2.5" fill="#fff3c4"/>`).join('')}`,
  bench: `<rect x="14" y="40" width="72" height="12" rx="3" ${st('#b07a4a')}/><rect x="14" y="58" width="72" height="10" rx="3" ${st('#c98a5a')}/><path d="M22 68 L22 86 M78 68 L78 86 M22 52 L22 58 M78 52 L78 58" stroke="${INK}" stroke-width="5"/>`,
  birdbath: `<path d="M44 88 L56 88 L54 56 L46 56Z" ${st('#c9c4b8')}/><ellipse cx="50" cy="54" rx="30" ry="9" ${st('#d9d4c8')}/><ellipse cx="50" cy="52" rx="22" ry="5" fill="#9ad0ff"/><ellipse cx="66" cy="38" rx="8" ry="6" ${st('#5b8fd6', 2.5)}/><circle cx="72" cy="33" r="5" ${st('#5b8fd6', 2.5)}/><path d="M76 33 l5 1 -5 2Z" fill="#f2a33a"/>`,
  windmill: `<path d="M38 90 L44 40 L56 40 L62 90Z" ${st('#f2e6cc')}/><rect x="46" y="72" width="8" height="18" ${st('#9b6c45', 2.5)}/><g transform="rotate(20 50 38)"><path d="M50 38 L50 8 L58 10 L54 38Z M50 38 L80 38 L78 46 L50 42Z M50 38 L50 68 L42 66 L46 38Z M50 38 L20 38 L22 30 L50 34Z" ${st('#e8606a', 2.5)}/></g><circle cx="50" cy="38" r="4" ${st('#f4c542', 2)}/>`,
  pond: `<ellipse cx="50" cy="68" rx="40" ry="18" ${st('#7cc0e8')}/><path d="M24 66 q8 -3 16 0 M56 74 q8 -3 16 0" stroke="#d6efff" stroke-width="3" fill="none"/><ellipse cx="56" cy="58" rx="10" ry="7" ${st('#fffaf0', 2.5)}/><circle cx="63" cy="50" r="5" ${st('#fffaf0', 2.5)}/><path d="M67 50 l6 1 -6 2Z" fill="#f2a33a"/><circle cx="64" cy="49" r="1.3" fill="${INK}"/><path d="M14 64 L12 44 M18 64 L20 46" stroke="#4e9a45" stroke-width="3"/>`,
  gazebo: `<path d="M16 44 L50 16 L84 44Z" ${st('#c95a5a')}/><path d="M22 44 L22 86 M78 44 L78 86 M41 44 L41 86 M59 44 L59 86" stroke="${INK}" stroke-width="4"/><path d="M22 44 L22 86 M78 44 L78 86 M41 44 L41 86 M59 44 L59 86" stroke="#fffaf0" stroke-width="2"/><rect x="14" y="84" width="72" height="6" rx="2" ${st('#b07a4a', 2.5)}/><path d="M22 62 Q50 70 78 62" stroke="${INK}" stroke-width="2" fill="none"/>`,
  lanterns: `<path d="M8 30 Q50 52 92 30" stroke="${INK}" stroke-width="2.5" fill="none"/>${[[20, 38, '#f4c542'], [36, 44, '#e8606a'], [52, 46, '#f2b134'], [68, 43, '#9b6fd0'], [82, 37, '#ef8a2f']].map(([x, y, c]) => `<rect x="${x - 6}" y="${y}" width="12" height="16" rx="5" ${st(c, 2.5)}/><circle cx="${x}" cy="${y + 8}" r="3" fill="#fff8d0"/>`).join('')}<path d="M8 30 L8 90 M92 30 L92 90" stroke="${INK}" stroke-width="4"/>`,
  fountain: `<ellipse cx="50" cy="78" rx="38" ry="12" ${st('#d9d4c8')}/><ellipse cx="50" cy="76" rx="30" ry="7" fill="#7cc0e8"/><rect x="45" y="40" width="10" height="36" ${st('#c9c4b8', 2.5)}/><ellipse cx="50" cy="42" rx="16" ry="5" ${st('#d9d4c8', 2.5)}/><path d="M50 36 Q40 16 30 40 M50 36 Q60 16 70 40 M50 36 L50 18" stroke="#9ad0ff" stroke-width="3" fill="none"/>`,
  topiary: `<rect x="42" y="74" width="16" height="14" ${st('#b07a4a', 2.5)}/><circle cx="50" cy="56" r="18" ${st('#4e9a45')}/><circle cx="50" cy="30" r="12" ${st('#5ea640')}/><circle cx="50" cy="14" r="6" ${st('#6fb04e', 2.5)}/><path d="M38 52 q4 -4 8 0 M52 62 q4 -4 8 0" stroke="#3f7a3a" stroke-width="2" fill="none"/>`,
  statue: `<rect x="26" y="76" width="48" height="14" rx="3" ${st('#c9c4b8')}/><ellipse cx="50" cy="56" rx="28" ry="21" ${st('#ee8a2a')}/><path d="M50 36 Q42 56 50 76 M50 36 Q58 56 50 76 M32 42 Q24 56 33 70 M68 42 Q76 56 67 70" stroke="${INK}" stroke-width="2.5" fill="none"/><path d="M50 36 l3 -10" stroke="${INK}" stroke-width="5"/><path d="M38 82 L62 82" stroke="#f4c542" stroke-width="3"/>`,
  balloon: `<path d="M50 8 Q20 8 22 36 Q24 54 42 64 L58 64 Q76 54 78 36 Q80 8 50 8Z" ${st('#e8606a')}/><path d="M50 8 Q36 30 42 64 M50 8 Q64 30 58 64" stroke="#f4c542" stroke-width="5" fill="none"/><path d="M50 8 Q36 30 42 64 M50 8 Q64 30 58 64" stroke="${INK}" stroke-width="1.5" fill="none"/><path d="M42 64 L42 76 M58 64 L58 76" stroke="${INK}" stroke-width="2"/><rect x="40" y="76" width="20" height="14" rx="2" ${st('#b07a4a', 2.5)}/>`,
};
// A visitor: hat and coat colours come from the name, and they carry a little bag
export function visitorArt(name = '') {
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hats = ['#5b8fd6', '#e8b04a', '#7a5ca8', '#4fa36b', '#d97a3a', '#3f8a8a', '#c95a5a'], coats = ['#e8a0b4', '#8fbf6a', '#9fb7e0', '#e0c070', '#b9a0d8'];
  const skin = ['#f2c9a0', '#d9a878', '#a8764e', '#f5d5b8'][h % 4];
  return `<path d="M28 88 Q30 60 50 60 Q70 60 72 88Z" ${st(coats[h % 5])}/><circle cx="50" cy="42" r="15" ${st(skin)}/><path d="M30 36 Q50 20 70 36 L74 38 L26 38Z" ${st(hats[(h >> 3) % 7])}/><circle cx="44" cy="44" r="2" fill="${INK}"/><circle cx="56" cy="44" r="2" fill="${INK}"/><path d="M45 50 q5 4 10 0" stroke="${INK}" stroke-width="2" fill="none"/><rect x="66" y="70" width="16" height="14" rx="3" ${st('#9b6c45', 2.5)}/><path d="M70 70 q4 -6 8 0" stroke="${INK}" stroke-width="2.5" fill="none"/>`;
}

// Fruit trees for the orchard. stage: 0 sapling, 1 young, 2 grown. fruit: how many fruits to hang (0-9). bare: winter.
export function treeArt(k, fruitCol, stage, fruit = 0, bare = false) {
  if (stage === 0) return `<path d="M50 88 L50 56" stroke="#8a5a3a" stroke-width="5"/><path d="M50 64 q-12 -6 -14 -16 q12 2 14 16Z" ${st('#6fa84a', 2.5)}/><path d="M50 58 q12 -8 14 -18 q-12 2 -14 18Z" ${st('#7cb85a', 2.5)}/><ellipse cx="50" cy="90" rx="16" ry="4" fill="#9b6c45" opacity=".6"/>`;
  const r = stage === 1 ? 22 : 32, cy = stage === 1 ? 46 : 40;
  const leaf = bare ? 'none' : k === 'cherry' || k === 'peach' ? '#6fae4e' : '#5c9c3e';
  let h = `<ellipse cx="50" cy="92" rx="26" ry="5" fill="#9b6c45" opacity=".5"/><path d="M46 92 L47 ${cy + 8} M54 92 L53 ${cy + 8}" stroke="${INK}" stroke-width="3"/><path d="M47 92 L47 ${cy + 8} L53 ${cy + 8} L53 92Z" fill="#8a5a3a"/>`;
  if (bare) h += `<path d="M50 ${cy + 10} L34 ${cy - 8} M50 ${cy + 6} L66 ${cy - 10} M50 ${cy + 4} L50 ${cy - 18} M38 ${cy - 2} L28 ${cy - 6}" stroke="#8a5a3a" stroke-width="4" stroke-linecap="round"/>`;
  else h += `<g ${st(leaf)}><circle cx="${50 - r * 0.55}" cy="${cy + 4}" r="${r * 0.62}"/><circle cx="${50 + r * 0.55}" cy="${cy + 4}" r="${r * 0.62}"/><circle cx="50" cy="${cy - r * 0.35}" r="${r * 0.7}"/></g><circle cx="50" cy="${cy}" r="${r * 0.55}" fill="${leaf}"/>`;
  const spots = [[34, -4], [62, -8], [48, 8], [40, 14], [60, 10], [50, -16], [28, 8], [70, 4], [44, -12]];
  for (let n = 0; n < Math.min(fruit, 9); n++) { const [x, dy] = spots[n]; h += `<circle cx="${x}" cy="${cy + dy}" r="5.5" ${st(fruitCol, 2)}/>`; }
  return h;
}

// The pond scene. state: idle | wait | bite | caught | miss
export function pondScene(state, season = 0) {
  const water = season === 3 ? '#9cc4d4' : '#6fb2d0';
  let h = `<rect x="0" y="0" width="200" height="110" fill="${season === 3 ? '#eef3f6' : '#bfe0a0'}"/>
    <ellipse cx="100" cy="66" rx="88" ry="36" ${st(water)}/><ellipse cx="100" cy="66" rx="70" ry="26" fill="#86c2dc" opacity=".5"/>
    <path d="M20 52 l0 -22 M26 54 l2 -26 M14 56 l-2 -18" stroke="#5c8c3e" stroke-width="3"/><ellipse cx="26" cy="27" rx="2.5" ry="6" fill="#8a5a3a"/><ellipse cx="13" cy="37" rx="2.5" ry="6" fill="#8a5a3a"/>
    <path d="M178 58 l2 -20 M172 60 l-2 -16" stroke="#5c8c3e" stroke-width="3"/>
    <path d="M140 96 L196 96 L196 104 L140 104Z" ${st('#b07a4a', 2.5)}/><path d="M148 104 l0 6 M186 104 l0 6" stroke="${INK}" stroke-width="3"/>
    <path d="M168 96 Q150 30 104 ${state === 'bite' ? 70 : 62}" stroke="${INK}" stroke-width="1.5" fill="none" opacity="${state === 'wait' || state === 'bite' ? .8 : 0}"/>
    <path d="M170 96 L156 40" stroke="#8a5a3a" stroke-width="4" stroke-linecap="round"/>`;
  if (state === 'wait' || state === 'bite') {
    const y = state === 'bite' ? 70 : 62;
    h += `<g class="${state === 'bite' ? 'dip' : 'float'}"><circle cx="104" cy="${y}" r="5" ${st('#e0473f', 2)}/><path d="M99 ${y} l10 0" stroke="#fff" stroke-width="2"/></g>`;
    if (state === 'bite') h += `<ellipse cx="104" cy="72" rx="14" ry="4" fill="none" stroke="#fff" stroke-width="2" class="ripple"/><text x="104" y="48" text-anchor="middle" font-size="22" font-weight="700" fill="#e0473f" stroke="${INK}" stroke-width="1">!</text>`;
    else h += `<ellipse cx="104" cy="64" rx="9" ry="2.5" fill="none" stroke="#fff" stroke-width="1.5" opacity=".7"/>`;
  }
  return h;
}
