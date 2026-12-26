// Small synthesized sound effects. No audio files.
const KEY = 'tiny-farm:mute';
let ctx = null, master = null;
export let muted = false;
try { muted = localStorage.getItem(KEY) === '1'; } catch {}

function ac() {
  if (muted) return null;
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
    master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export function setMuted(m) { muted = m; try { localStorage.setItem(KEY, m ? '1' : '0'); } catch {} if (m && ctx) ctx.suspend(); }

function tone(freq, dur, { type = 'sine', vol = 0.5, at = 0, slide = 0 } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
let last = {};
function limit(name, ms = 45) { const n = performance.now(); if (n - (last[name] || 0) < ms) return false; last[name] = n; return true; }

export const sfx = {
  plant() { if (limit('p')) { tone(330, 0.09, { type: 'triangle', vol: 0.3, slide: -120 }); } },
  water() { if (limit('w')) { tone(900 + Math.random() * 200, 0.12, { vol: 0.18, slide: -500 }); tone(1300, 0.08, { vol: 0.1, at: 0.04, slide: -600 }); } },
  harvest() { if (limit('h')) { const f = 520 + Math.random() * 60; tone(f, 0.1, { type: 'triangle', vol: 0.3 }); tone(f * 1.5, 0.12, { type: 'triangle', vol: 0.2, at: 0.05 }); } },
  coin() { if (limit('c', 80)) { tone(988, 0.08, { type: 'square', vol: 0.08 }); tone(1319, 0.16, { type: 'square', vol: 0.08, at: 0.07 }); } },
  buy() { tone(440, 0.08, { type: 'triangle', vol: 0.25 }); tone(660, 0.14, { type: 'triangle', vol: 0.25, at: 0.07 }); },
  no() { if (limit('n', 150)) tone(180, 0.15, { type: 'triangle', vol: 0.2, slide: -40 }); },
  level() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.25, at: i * 0.09 })); },
  ach() { [784, 988, 1175].forEach((f, i) => tone(f, 0.18, { type: 'sine', vol: 0.25, at: i * 0.07 })); },
  cluck() { if (limit('k', 120)) { tone(700, 0.05, { type: 'square', vol: 0.06, slide: 300 }); tone(600, 0.06, { type: 'square', vol: 0.06, at: 0.07, slide: 200 }); } },
  click() { if (limit('t', 30)) tone(600, 0.04, { type: 'triangle', vol: 0.15 }); },
};
