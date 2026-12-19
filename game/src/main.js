// Sky Courier: Archipelago Run — game state, physics, collisions, flow.
// Fly through the glowing rings in order against the clock across 3 island
// courses, collecting cargo stars and dodging storm clouds and birds.
import { COURSE, LEVELS, SCORE } from './config.js';
import { buildCourse } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { render, project } from './render.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 1;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

// Surface any runtime error in the DOM so headless checks can count them.
let errorCount = 0;
addEventListener('error', (e) => {
  errorCount++;
  document.body.dataset.errors = String(errorCount);
  document.body.dataset.lastError = String(e.message || e.type);
});
document.body.dataset.errors = '0';

const audio = createAudio();

function loadBest() {
  try {
    return {
      score: Number(localStorage.getItem('sky-courier-best-score')) || 0,
      time: Number(localStorage.getItem('sky-courier-best-time')) || 0,
    };
  } catch { return { score: 0, time: 0 }; }
}
function saveBest() {
  try {
    localStorage.setItem('sky-courier-best-score', String(g.best.score));
    if (g.best.time) localStorage.setItem('sky-courier-best-time', String(g.best.time));
  } catch { /* private mode: best score just won't persist */ }
}

const g = {
  W: 1280, H: 720, time: 0, state: 'title', level: 0,
  course: buildCourse(seed, 0),
  plane: { d: 0, x: 0, y: 52, vx: 0, vy: 0, speed: COURSE.cruiseSpeed, bank: 0 },
  nextRing: 0, ringsDone: 0, ringsTotal: 0, starsGot: 0,
  score: 0, combo: 0, bestCombo: 0, hull: 3,
  timeLeft: LEVELS[0].time, elapsed: 0, countdown: 0, lastCount: 4,
  invuln: 0, shake: 0, flash: 0, banner: null,
  particles: [], popups: [], buttons: [], endReason: '',
  best: loadBest(), audio, planeScreen: { x: 640, y: 490 }, horizon: 374,
};

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  g.W = innerWidth; g.H = innerHeight;
  canvas.width = Math.round(g.W * dpr);
  canvas.height = Math.round(g.H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize);
resize();

function announce(msg) { statusEl.textContent = msg; }

function popup(text, x, y, colour = '#ffd83d', size = 30) {
  g.popups.push({ text, x, y, colour, size, life: 1.15, maxLife: 1.15 });
}

function burst(x, y, colour, n = 26, speed = 190) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.9);
    g.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      r: 2.5 + Math.random() * 4.5, life: 0.7 + Math.random() * 0.6,
      maxLife: 1.1, colour,
    });
  }
}

function startLevel(level, keepScore) {
  g.level = level;
  g.course = buildCourse(seed, level);
  g.plane = { d: 0, x: 0, y: 52, vx: 0, vy: 0, speed: COURSE.cruiseSpeed, bank: 0 };
  g.nextRing = 0; g.starsGot = keepScore ? g.starsGot : 0;
  if (!keepScore) { g.score = 0; g.ringsDone = 0; g.ringsTotal = 0; g.elapsed = 0; g.bestCombo = 0; }
  g.ringsTotal += g.course.rings.length;
  g.combo = 0; g.hull = 3; g.invuln = 0; g.shake = 0; g.flash = 0;
  g.timeLeft = g.course.cfg.time;
  g.particles = []; g.popups = []; g.banner = null;
  g.countdown = 3.2; g.lastCount = 4;
  g.state = 'countdown';
  announce(`${g.course.cfg.name}. Fly through ${g.course.rings.length} rings.`);
}

function endRun(won, reason) {
  g.state = won ? 'win' : 'gameover';
  g.endReason = reason;
  if (won) {
    g.score += Math.round(g.timeLeft) * SCORE.timeLeftPerSec + g.hull * SCORE.hullBonus;
    if (!g.best.time || g.elapsed < g.best.time) g.best.time = g.elapsed;
    audio.fanfare();
    burst(g.W / 2, g.H * 0.4, 'rgba(255,216,61,A)', 60, 320);
    burst(g.W / 2, g.H * 0.4, 'rgba(61,220,132,A)', 40, 260);
  } else {
    audio.gameOver();
  }
  if (g.score > g.best.score) g.best.score = g.score;
  saveBest();
  audio.engine(0, false);
  announce(won ? `Delivery complete. Score ${g.score}.` : `Run over. ${reason} Score ${g.score}.`);
}

function levelCleared() {
  const bonus = Math.round(g.timeLeft) * SCORE.timeLeftPerSec;
  g.score += bonus;
  if (g.level + 1 >= COURSE.levels) {
    endRun(true, 'All three island courses delivered, cargo intact!');
  } else {
    audio.fanfare();
    const next = g.level + 1;
    startLevel(next, true);
    g.banner = { text: `${LEVELS[next].name}`, sub: `Course clear! Time bonus +${bonus}`, life: 2.6 };
  }
}

function strike(kind, sx, sy) {
  if (g.invuln > 0) return;
  g.hull--; g.combo = 0; g.invuln = 1.6; g.shake = 1; g.flash = 1;
  g.plane.speed = Math.max(COURSE.minSpeed, g.plane.speed * 0.55);
  audio.hit();
  burst(sx, sy, 'rgba(255,120,80,A)', 30, 240);
  popup(kind === 'storm' ? '⚡ STORM HIT!' : '🐦 BIRD STRIKE!', g.W / 2, g.H * 0.42, '#ff8a80', 34);
  announce(kind === 'storm' ? 'Storm hit! Hull damaged.' : 'Bird strike! Hull damaged.');
  if (g.hull <= 0) endRun(false, 'The little plane took one hit too many.');
}

function passRing(ring) {
  const dx = g.plane.x - ring.x, dy = g.plane.y - ring.y;
  const off = Math.hypot(dx, dy);
  const p = project(g, { d: ring.d + 30, x: ring.x, y: ring.y });
  const sx = p ? p.x : g.W / 2, sy = p ? p.y : g.H * 0.45;
  if (off <= ring.r) {
    ring.state = 'done'; g.ringsDone++; g.combo++;
    g.bestCombo = Math.max(g.bestCombo, g.combo);
    const perfect = off <= ring.r * 0.38;
    const gained = SCORE.ring + (perfect ? SCORE.perfect : 0) + (g.combo - 1) * 60;
    g.score += gained;
    g.timeLeft += g.course.cfg.ringBonus;
    audio.ring(perfect);
    burst(sx, sy, perfect ? 'rgba(255,216,61,A)' : 'rgba(120,255,170,A)', perfect ? 44 : 28, 260);
    popup(perfect ? `PERFECT! +${gained}` : `+${gained}  ·  +${g.course.cfg.ringBonus}s`, sx, sy - 30,
      perfect ? '#ffd83d' : '#7dffb0', perfect ? 38 : 30);
    announce(perfect ? 'Perfect ring!' : 'Ring threaded.');
  } else {
    ring.state = 'missed'; g.combo = 0;
    g.timeLeft = Math.max(0, g.timeLeft - 3);
    audio.miss();
    popup('MISSED  −3s', sx, sy - 30, '#ff8a80', 32);
    announce('Ring missed. Minus three seconds.');
  }
  g.nextRing++;
  if (g.nextRing >= g.course.rings.length) levelCleared();
}

function update(dt) {
  g.time += dt;
  g.shake = Math.max(0, g.shake - dt * 2.4);
  g.flash = Math.max(0, g.flash - dt * 2.2);
  g.invuln = Math.max(0, g.invuln - dt);
  if (g.banner) g.banner.life -= dt;
  for (const pt of g.particles) {
    pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 130 * dt;
  }
  g.particles = g.particles.filter((pt) => pt.life > 0);
  for (const pop of g.popups) pop.life -= dt;
  g.popups = g.popups.filter((pop) => pop.life > 0);

  // Idle drift behind title / end screens keeps the world alive.
  if (g.state === 'title' || g.state === 'win' || g.state === 'gameover') {
    g.plane.d += 26 * dt;
    g.plane.x = Math.sin(g.time * 0.24) * 26;
    g.plane.y = 54 + Math.sin(g.time * 0.5) * 9;
    g.plane.bank = Math.cos(g.time * 0.24) * 0.35;
    if (g.plane.d > g.course.finishD - 500) g.plane.d = 0;
    emitTrail(dt, 0.4);
    return;
  }
  if (g.state === 'paused') return;

  if (g.state === 'countdown') {
    g.countdown -= dt;
    const n = Math.ceil(g.countdown);
    if (n !== g.lastCount && n >= 0) { g.lastCount = n; audio.count(n === 0); }
    g.plane.d += 18 * dt;
    emitTrail(dt, 0.5);
    if (g.countdown <= 0) { g.state = 'playing'; announce('Go!'); }
    return;
  }

  // --- playing ---
  input.poll();
  const targetSpeed = input.boost ? COURSE.maxSpeed : input.brake ? COURSE.minSpeed : COURSE.cruiseSpeed;
  g.plane.speed += clamp(targetSpeed - g.plane.speed, -46 * dt, 34 * dt);
  const agility = 62 * (0.75 + g.plane.speed / COURSE.maxSpeed * 0.5);
  g.plane.vx += (input.steerX * agility - g.plane.vx) * Math.min(1, dt * 4.2);
  g.plane.vy += (input.steerY * agility * 0.82 - g.plane.vy) * Math.min(1, dt * 4.2);
  g.plane.x = clamp(g.plane.x + g.plane.vx * dt, -COURSE.maxX, COURSE.maxX);
  g.plane.y = clamp(g.plane.y + g.plane.vy * dt, COURSE.minAlt, COURSE.maxAlt);
  g.plane.bank += (clamp(g.plane.vx / 62, -1, 1) - g.plane.bank) * Math.min(1, dt * 5);
  const prevD = g.plane.d;
  g.plane.d += g.plane.speed * dt;
  g.elapsed += dt;
  g.timeLeft -= dt;
  emitTrail(dt, input.boost ? 1.6 : 1);
  audio.engine((g.plane.speed - COURSE.minSpeed) / (COURSE.maxSpeed - COURSE.minSpeed), true);

  if (g.timeLeft <= 0) { g.timeLeft = 0; endRun(false, 'Out of time over the archipelago.'); return; }

  // Ring crossing: plane passes the ring's plane this frame.
  const ring = g.course.rings[g.nextRing];
  if (ring && prevD < ring.d && g.plane.d >= ring.d) passRing(ring);
  if (g.state !== 'playing') return;

  for (const star of g.course.stars) {
    if (star.taken || Math.abs(star.d - g.plane.d) > 14) continue;
    if (Math.hypot(star.x - g.plane.x, star.y - g.plane.y) <= COURSE.starRadius + 4) {
      star.taken = true; g.starsGot++;
      g.score += SCORE.star;
      audio.star();
      const p = project(g, { d: star.d + 26, x: star.x, y: star.y });
      if (p) { burst(p.x, p.y, 'rgba(255,207,63,A)', 18, 170); popup(`★ +${SCORE.star}`, p.x, p.y - 24, '#ffd83d', 26); }
    }
  }

  for (const storm of g.course.storms) {
    if (storm.hit || Math.abs(storm.d - g.plane.d) > 16) continue;
    if (Math.hypot(storm.x - g.plane.x, storm.y - g.plane.y) <= storm.r * 0.82) {
      storm.hit = true;
      strike('storm', g.planeScreen.x, g.planeScreen.y - 30);
      if (g.state !== 'playing') return;
    }
  }

  for (const bird of g.course.birds) {
    bird.x += bird.vx * dt;
    if (bird.x > 110) bird.vx = -Math.abs(bird.vx);
    if (bird.x < -110) bird.vx = Math.abs(bird.vx);
    if (bird.hit || Math.abs(bird.d - g.plane.d) > 12) continue;
    const off = Math.hypot(bird.x - g.plane.x, bird.y - g.plane.y);
    if (off <= 7) {
      bird.hit = true;
      strike('bird', g.planeScreen.x, g.planeScreen.y - 40);
      if (g.state !== 'playing') return;
    } else if (off <= 15 && !bird.counted && prevD < bird.d) {
      bird.counted = true;
      g.score += SCORE.nearMissBird;
      popup(`Near miss +${SCORE.nearMissBird}`, g.W / 2, g.H * 0.40, '#aee3ff', 24);
    }
  }
}

let trailAcc = 0;
function emitTrail(dt, rate) {
  trailAcc += dt * 60 * rate;
  while (trailAcc >= 1) {
    trailAcc -= 1;
    const s = clamp(g.H / 720, 0.55, 1.5);
    for (const side of [-1, 1]) {
      g.particles.push({
        x: g.planeScreen.x + side * 178 * s * Math.cos(g.plane.bank * 0.42),
        y: g.planeScreen.y + side * 178 * s * Math.sin(g.plane.bank * 0.42) * 0.4 + 6,
        vx: (Math.random() * 2 - 1) * 14, vy: 46 + Math.random() * 30,
        r: 3 + Math.random() * 3.5, life: 0.55 + Math.random() * 0.4, maxLife: 0.9,
        colour: 'rgba(255,255,255,A)',
      });
    }
  }
  if (g.particles.length > 420) g.particles.splice(0, g.particles.length - 420);
}

function activate(id) {
  audio.unlock(); audio.click();
  if (id === 'start' || id === 'restart') startLevel(0, false);
  else if (id === 'resume') { g.state = 'playing'; }
}

const input = createInput(canvas, (key) => {
  if (key === 'm') { audio.unlock(); const m = audio.toggleMute(); announce(m ? 'Sound off.' : 'Sound on.'); }
  if (key === 'p' || key === 'escape') {
    if (g.state === 'playing') { g.state = 'paused'; audio.engine(0, false); }
    else if (g.state === 'paused') g.state = 'playing';
  }
  if (key === 'enter' || key === ' ') {
    if (g.state === 'title') activate('start');
    else if (g.state === 'win' || g.state === 'gameover') activate('restart');
    else if (g.state === 'paused') activate('resume');
  }
  if (key === 'pointerdown') {
    audio.unlock();
    // Button hit-test uses the pointer position from the last render.
    const p = input.pointer;
    if (p) {
      const mx = ((p.nx + 1) / 2) * g.W, my = ((p.ny + 1) / 2) * g.H;
      for (const b of g.buttons) {
        if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) { activate(b.id); break; }
      }
    }
  }
});

// --- Screenshot staging (?shot=start|play|storm|end&seed=N) -----------------
// Deterministic scenes for the entry screenshots; normal play never uses these.
function stageShot() {
  if (!shot) return;
  if (shot === 'start') { g.state = 'title'; g.plane.d = 700; return; }
  startLevel(0, false);
  g.state = 'playing';
  const ring = g.course.rings[2];
  if (shot === 'play') {
    g.nextRing = 2; g.ringsDone = 2; g.combo = 2; g.bestCombo = 2;
    g.course.rings[0].state = 'done'; g.course.rings[1].state = 'done';
    g.score = 1240; g.starsGot = 3; g.timeLeft = 48; g.elapsed = 21.4;
    g.plane.d = ring.d - 152; g.plane.x = ring.x - 14; g.plane.y = ring.y + 5;
    g.plane.speed = 88; g.plane.bank = 0.38;
    g.banner = { text: 'PERFECT!', sub: 'Combo ×2 — keep threading the rings', life: 2 };
  } else if (shot === 'storm') {
    const storm = g.course.storms[0];
    g.level = 1; g.course = buildCourse(seed, 1);
    const s2 = g.course.storms[1] || storm;
    g.nextRing = 1; g.ringsDone = 1; g.combo = 1;
    g.course.rings[0].state = 'done';
    g.score = 2180; g.starsGot = 5; g.hull = 2; g.timeLeft = 39; g.elapsed = 34.8;
    g.plane.d = s2.d - 168; g.plane.x = s2.x + 34; g.plane.y = s2.y - 4;
    g.plane.speed = 96; g.plane.bank = -0.5;
    g.banner = { text: '⚡ STORM AHEAD', sub: 'Thread the ring, dodge the cell', life: 2 };
  } else if (shot === 'end') {
    g.level = 2; g.course = buildCourse(seed, 2);
    g.nextRing = g.course.rings.length;
    for (const r of g.course.rings) r.state = 'done';
    g.ringsDone = 37; g.ringsTotal = 39; g.starsGot = 17;
    g.combo = 6; g.bestCombo = 9; g.hull = 2;
    g.score = 21450; g.elapsed = 168.4; g.timeLeft = 23;
    g.plane.d = g.course.finishD - 110;
    g.endReason = 'All three island courses delivered, cargo intact!';
    g.state = 'win';
    burst(g.W / 2, g.H * 0.34, 'rgba(255,216,61,A)', 50, 300);
    burst(g.W / 2, g.H * 0.34, 'rgba(61,220,132,A)', 36, 240);
  }
  // Freeze the staged scene (still rendering particles/HUD) for a clean capture.
  g.frozen = true;
}
stageShot();

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (!g.frozen) update(dt);
  else { g.time += dt; for (const pt of g.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 130 * dt; } }
  render(ctx, g);
  document.body.dataset.state = g.state;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for automated play-testing; harmless in normal play.
window.__skyCourier = { g, startLevel, activate };
