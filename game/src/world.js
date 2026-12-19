// Seeded course generation: rings, cargo stars, storm clouds, birds, islands, clouds.
// A seed fully determines a course, so ?seed=42 always flies the same archipelago.
import { COURSE, LEVELS } from './config.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function buildCourse(seed, levelIndex) {
  const cfg = LEVELS[levelIndex];
  const rng = makeRng(seed * 7919 + levelIndex * 104729 + 13);
  const rings = [];
  let x = 0, y = 52;
  for (let i = 0; i < cfg.rings; i++) {
    x = clamp(x + (rng() * 2 - 1) * cfg.sway, -72, 72);
    y = clamp(y + (rng() * 2 - 1) * 34, 22, 98);
    rings.push({ d: 420 + i * cfg.spacing + rng() * 60, x, y, r: COURSE.ringRadius, state: 'pending', id: i });
  }
  const finishD = rings[rings.length - 1].d + 260;

  // Stars arc between consecutive rings, tempting you off the safe line.
  const stars = [];
  for (let i = 0; i < cfg.stars; i++) {
    const a = rings[Math.floor(rng() * rings.length)];
    stars.push({
      d: a.d + 90 + rng() * 180,
      x: clamp(a.x + (rng() * 2 - 1) * 42, -88, 88),
      y: clamp(a.y + (rng() * 2 - 1) * 30, 14, 106),
      taken: false, spin: rng() * Math.PI * 2,
    });
  }

  // Storms sit near (never exactly on) the racing line between rings.
  const storms = [];
  for (let i = 0; i < cfg.storms; i++) {
    const a = rings[Math.floor(rng() * (rings.length - 1))];
    const b = rings[a.id + 1];
    storms.push({
      d: (a.d + b.d) / 2 + (rng() * 2 - 1) * 60,
      x: clamp((a.x + b.x) / 2 + (rng() < 0.5 ? -1 : 1) * (26 + rng() * 26), -92, 92),
      y: clamp((a.y + b.y) / 2 + (rng() * 2 - 1) * 22, 24, 100),
      r: 21 + rng() * 8, hit: false, seed: rng() * 100,
    });
  }

  const birds = [];
  for (let i = 0; i < cfg.birds; i++) {
    birds.push({
      d: 600 + rng() * (finishD - 800),
      x: (rng() * 2 - 1) * 80, y: 26 + rng() * 72,
      vx: (rng() < 0.5 ? -1 : 1) * (7 + rng() * 9),
      phase: rng() * Math.PI * 2, hit: false, counted: false,
    });
  }

  // Scenery: islands on the sea, clouds at altitude, distant peaks.
  const islands = [], clouds = [], peaks = [];
  for (let d = 120; d < finishD + 1400; d += 170 + rng() * 260) {
    islands.push({ d, x: (rng() * 2 - 1) * 330, w: 90 + rng() * 190, h: 16 + rng() * 30, palms: 2 + Math.floor(rng() * 5), seed: rng() * 100 });
  }
  for (let d = 80; d < finishD + 1200; d += 130 + rng() * 220) {
    clouds.push({ d, x: (rng() * 2 - 1) * 300, y: 78 + rng() * 90, w: 60 + rng() * 130, seed: rng() * 100 });
  }
  for (let i = 0; i < 14; i++) peaks.push({ x: -1.2 + i * 0.19 + rng() * 0.06, h: 0.10 + rng() * 0.16, w: 0.16 + rng() * 0.14 });

  return { cfg, rings, stars, storms, birds, islands, clouds, peaks, finishD };
}
