// Canvas 2D pseudo-3D renderer: the camera sits behind the plane, the course
// runs away from the viewer over a tropical sea. Everything is drawn with paths —
// no images, no libraries, 60fps on modest hardware.
import { COURSE, PALETTES } from './config.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const TAU = Math.PI * 2;

export function project(g, obj) {
  const rel = obj.d - g.plane.d;
  if (rel < 3 || rel > COURSE.viewDistance) return null;
  const scale = (COURSE.focal * (g.H / 720)) / rel;
  return {
    rel, scale,
    x: g.W / 2 + (obj.x - g.plane.x) * scale,
    y: g.H * 0.52 + (g.plane.y - obj.y) * scale,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSkySea(ctx, g) {
  const pal = PALETTES[g.level];
  const horizon = g.H * 0.52 + (g.plane.y - 55) * g.H * 0.0016;
  g.horizon = horizon;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, pal.skyTop); sky.addColorStop(0.62, pal.skyMid); sky.addColorStop(1, pal.skyLow);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, g.W, horizon + 1);

  // Sun with a soft halo, drifting against the plane's lateral motion.
  const sunX = g.W * (0.78 - g.level * 0.16) - g.plane.x * 0.7;
  const sunY = g.H * (0.16 + g.level * 0.13);
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, g.H * 0.34);
  halo.addColorStop(0, 'rgba(255,246,200,0.85)'); halo.addColorStop(1, 'rgba(255,246,200,0)');
  ctx.fillStyle = halo; ctx.fillRect(sunX - g.H * 0.34, sunY - g.H * 0.34, g.H * 0.68, g.H * 0.68);
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, g.H * 0.045, 0, TAU); ctx.fill();

  // Distant island peaks silhouetted on the horizon.
  ctx.fillStyle = 'rgba(38,84,120,0.55)';
  for (const p of g.course.peaks) {
    const px = (p.x - g.plane.x * 0.0016) * g.W;
    const pw = p.w * g.W, ph = p.h * g.H;
    ctx.beginPath();
    ctx.moveTo(px - pw / 2, horizon + 2);
    ctx.quadraticCurveTo(px, horizon - ph, px + pw / 2, horizon + 2);
    ctx.closePath(); ctx.fill();
  }

  const sea = ctx.createLinearGradient(0, horizon, 0, g.H);
  sea.addColorStop(0, pal.seaTop); sea.addColorStop(1, pal.seaLow);
  ctx.fillStyle = sea; ctx.fillRect(0, horizon, g.W, g.H - horizon);

  // Sun glitter path on the water.
  ctx.fillStyle = 'rgba(255,240,190,0.20)';
  ctx.beginPath();
  ctx.moveTo(sunX - g.W * 0.02, horizon);
  ctx.lineTo(sunX + g.W * 0.02, horizon);
  ctx.lineTo(sunX + g.W * 0.10, g.H);
  ctx.lineTo(sunX - g.W * 0.10, g.H);
  ctx.closePath(); ctx.fill();

  // Perspective wave bands rushing toward the camera sell the speed.
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 22; i++) {
    const rel = ((i * 46 - (g.plane.d % 46)) + 46) % (46 * 22);
    if (rel < 8) continue;
    const scale = (COURSE.focal * (g.H / 720)) / rel;
    const y = g.H * 0.52 + g.plane.y * scale;
    if (y > g.H + 4) continue;
    ctx.lineWidth = clamp(scale * 0.22, 0.6, 3.2);
    ctx.beginPath();
    ctx.moveTo(g.W / 2 - 260 * scale, y);
    ctx.lineTo(g.W / 2 + 260 * scale, y);
    ctx.stroke();
  }
  // Foam flecks.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 70; i++) {
    const seed = i * 137.5;
    const rel = ((seed * 7 - g.plane.d * 1.0) % 900 + 900) % 900 + 20;
    const scale = (COURSE.focal * (g.H / 720)) / rel;
    const fx = g.W / 2 + (((seed * 31) % 520) - 260 - g.plane.x) * scale;
    const fy = g.H * 0.52 + g.plane.y * scale;
    if (fy < horizon || fy > g.H) continue;
    ctx.fillRect(fx, fy, clamp(scale * 2.4, 1, 9), clamp(scale * 0.35, 0.6, 2.4));
  }
}

function drawIsland(ctx, g, isl) {
  const p = project(g, { d: isl.d, x: isl.x, y: 0 });
  if (!p) return;
  const w = isl.w * p.scale, h = isl.h * p.scale;
  if (w < 3) return;
  // Sandy shore then green dome.
  ctx.fillStyle = '#e8d29a';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 0.62, h * 0.34, 0, 0, TAU); ctx.fill();
  const dome = ctx.createLinearGradient(0, p.y - h, 0, p.y);
  dome.addColorStop(0, '#3fae5f'); dome.addColorStop(1, '#1e7a44');
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.moveTo(p.x - w / 2, p.y);
  ctx.quadraticCurveTo(p.x, p.y - h * 1.7, p.x + w / 2, p.y);
  ctx.closePath(); ctx.fill();
  // Palm silhouettes.
  if (w > 60) {
    ctx.strokeStyle = '#14532d'; ctx.lineCap = 'round';
    for (let i = 0; i < isl.palms; i++) {
      const t = (i + 0.5) / isl.palms - 0.5;
      const px = p.x + t * w * 0.72;
      const py = p.y - h * (1 - Math.abs(t) * 1.1) * 0.82;
      const ph = h * 0.85;
      ctx.lineWidth = Math.max(1.4, p.scale * 0.9);
      ctx.beginPath(); ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + ph * 0.16, py - ph * 0.6, px + ph * 0.3, py - ph);
      ctx.stroke();
      ctx.lineWidth = Math.max(1, p.scale * 0.55);
      for (let f = 0; f < 5; f++) {
        const a = -0.4 - f * 0.55;
        ctx.beginPath();
        ctx.moveTo(px + ph * 0.3, py - ph);
        ctx.quadraticCurveTo(
          px + ph * 0.3 + Math.cos(a) * ph * 0.4, py - ph + Math.sin(a) * ph * 0.34,
          px + ph * 0.3 + Math.cos(a) * ph * 0.62, py - ph + Math.sin(a) * ph * 0.34 + ph * 0.22);
        ctx.stroke();
      }
    }
  }
}

function puff(ctx, x, y, r, colour) {
  ctx.fillStyle = colour;
  for (const [dx, dy, rr] of [[-0.85, 0.16, 0.62], [-0.35, -0.14, 0.85], [0.25, -0.24, 1], [0.8, 0.1, 0.68], [0, 0.22, 0.8]]) {
    ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, rr * r * 0.62, 0, TAU); ctx.fill();
  }
}

function drawCloud(ctx, g, c) {
  const p = project(g, c);
  if (!p || p.rel < 90) return;
  const r = Math.min(c.w * p.scale * 0.5, g.H * 0.30);
  if (r < 4) return;
  ctx.save();
  ctx.globalAlpha = clamp((p.rel - 90) / 160, 0, 1);
  puff(ctx, p.x, p.y, r, PALETTES[g.level].cloud);
  puff(ctx, p.x, p.y + r * 0.16, r * 0.9, 'rgba(160,190,220,0.35)');
  ctx.restore();
}

function drawStorm(ctx, g, s) {
  const p = project(g, s);
  if (!p || p.rel < 30) return;
  const r = s.r * p.scale;
  if (r < 5) return;
  const flicker = Math.sin(g.time * 7 + s.seed) > 0.86;
  puff(ctx, p.x, p.y, r, 'rgba(52,58,78,0.94)');
  puff(ctx, p.x - r * 0.1, p.y - r * 0.28, r * 0.8, 'rgba(78,86,112,0.95)');
  // Rain streaks under the cell.
  ctx.strokeStyle = 'rgba(150,190,235,0.55)';
  ctx.lineWidth = Math.max(1, p.scale * 0.5);
  ctx.beginPath();
  for (let i = -3; i <= 3; i++) {
    const rx = p.x + i * r * 0.24 + Math.sin(g.time * 9 + i) * 2;
    ctx.moveTo(rx, p.y + r * 0.42);
    ctx.lineTo(rx - r * 0.12, p.y + r * 1.05);
  }
  ctx.stroke();
  // Lightning bolt.
  if (flicker || (g.time * 0.7 + s.seed) % 3 < 0.12) {
    ctx.fillStyle = '#ffe95e';
    const bx = p.x + Math.sin(s.seed) * r * 0.3, by = p.y + r * 0.3, bs = r * 0.75;
    ctx.beginPath();
    ctx.moveTo(bx, by); ctx.lineTo(bx - bs * 0.22, by + bs * 0.55); ctx.lineTo(bx + bs * 0.02, by + bs * 0.55);
    ctx.lineTo(bx - bs * 0.2, by + bs * 1.1); ctx.lineTo(bx + bs * 0.3, by + bs * 0.42); ctx.lineTo(bx + bs * 0.06, by + bs * 0.42);
    ctx.closePath(); ctx.fill();
  }
}

function drawRing(ctx, g, ring, isNext) {
  const p = project(g, ring);
  if (!p || p.rel < 34) return;
  const r = ring.r * p.scale;
  if (r < 3) return;
  const pulse = isNext ? 1 + Math.sin(g.time * 5) * 0.045 : 1;
  const R = r * pulse;
  if (ring.state === 'done') ctx.strokeStyle = 'rgba(120,255,170,0.75)';
  else if (ring.state === 'missed') ctx.strokeStyle = 'rgba(255,110,110,0.55)';
  else if (isNext) ctx.strokeStyle = '#ffd83d';
  else ctx.strokeStyle = 'rgba(140,230,255,0.8)';
  ctx.save();
  ctx.globalAlpha = clamp((p.rel - 34) / 70, 0, 1);
  ctx.lineWidth = clamp(p.scale * 1.5, 2, 16);
  ctx.shadowColor = isNext ? 'rgba(255,216,61,0.9)' : 'transparent';
  ctx.shadowBlur = isNext ? 26 : 0;
  ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, TAU); ctx.stroke();
  ctx.shadowBlur = 0;
  // Chevrons on the next ring point the way through.
  if (isNext && R > 26) {
    ctx.fillStyle = '#ffd83d';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + g.time * 0.9;
      const cx = p.x + Math.cos(a) * R, cy = p.y + Math.sin(a) * R;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(a + Math.PI / 2);
      const s = clamp(p.scale * 2.2, 4, 20);
      ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.7, s * 0.6); ctx.lineTo(-s * 0.7, s * 0.6);
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    // Distance label.
    ctx.font = `700 ${clamp(p.scale * 4, 12, 30)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,30,52,0.55)';
    const label = `${Math.max(0, Math.round(p.rel))} m`;
    const tw = ctx.measureText(label).width + 18;
    roundRect(ctx, p.x - tw / 2, p.y - R - clamp(p.scale * 7, 22, 48), tw, clamp(p.scale * 5.4, 18, 38), 9);
    ctx.fill();
    ctx.fillStyle = '#ffe98a';
    ctx.fillText(label, p.x, p.y - R - clamp(p.scale * 7, 22, 48) + clamp(p.scale * 4.2, 14, 28));
  }
  ctx.restore();
}

function drawStar(ctx, g, star) {
  if (star.taken) return;
  const p = project(g, star);
  if (!p || p.rel < 22) return;
  const r = clamp(4.6 * p.scale, 3, 34) * (1 + Math.sin(g.time * 4 + star.spin) * 0.12);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(g.time * 2 + star.spin) * 0.35);
  ctx.shadowColor = 'rgba(255,190,40,0.95)'; ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffcf3f';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.46;
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawBird(ctx, g, bird) {
  const p = project(g, bird);
  if (!p) return;
  const s = clamp(3.4 * p.scale, 2, 42);
  if (s < 3) return;
  const flap = Math.sin(g.time * 11 + bird.phase) * 0.75;
  ctx.strokeStyle = '#20303f';
  ctx.lineWidth = clamp(s * 0.16, 1.2, 5);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x - s, p.y - flap * s * 0.7);
  ctx.quadraticCurveTo(p.x - s * 0.4, p.y + s * 0.28, p.x, p.y);
  ctx.quadraticCurveTo(p.x + s * 0.4, p.y + s * 0.28, p.x + s, p.y - flap * s * 0.7);
  ctx.stroke();
  ctx.fillStyle = '#f4f7fa';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + s * 0.08, s * 0.34, s * 0.2, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff9f2e';
  ctx.beginPath(); ctx.moveTo(p.x + s * 0.3, p.y); ctx.lineTo(p.x + s * 0.55, p.y + s * 0.1); ctx.lineTo(p.x + s * 0.3, p.y + s * 0.2);
  ctx.closePath(); ctx.fill();
}

function drawParticles(ctx, g) {
  for (const pt of g.particles) {
    const a = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillStyle = pt.colour.replace('A', String(a * 0.85));
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * (1.6 - a * 0.6), 0, TAU); ctx.fill();
  }
}

// The hero plane, seen from behind-above: banked wings, spinning prop blur,
// cargo crate strapped underneath, scarf streaming in the slipstream.
function drawPlane(ctx, g) {
  const { W, H } = g;
  const shakeX = g.shake > 0 ? (Math.random() * 2 - 1) * g.shake * 14 : 0;
  const shakeY = g.shake > 0 ? (Math.random() * 2 - 1) * g.shake * 10 : 0;
  const bob = Math.sin(g.time * 2.1) * H * 0.006;
  const px = W / 2 + g.plane.bank * W * 0.035 + shakeX;
  const py = H * (g.state === 'title' || g.state === 'win' || g.state === 'gameover' ? 0.80 : 0.68) + bob + shakeY;
  g.planeScreen = { x: px, y: py };
  const s = clamp(H / 720, 0.55, 1.5);
  const invulnBlink = g.invuln > 0 && Math.floor(g.time * 14) % 2 === 0;

  // Shadow on the sea, shrinking as altitude grows.
  const shadowScale = (COURSE.focal * (H / 720)) / 130;
  const shadowY = H * 0.52 + g.plane.y * shadowScale * 0.62;
  ctx.fillStyle = `rgba(4,34,56,${clamp(0.34 - g.plane.y * 0.0018, 0.08, 0.34)})`;
  ctx.beginPath();
  ctx.ellipse(px, Math.min(shadowY, H * 0.97), 120 * s * clamp(1.15 - g.plane.y / 160, 0.45, 1.1), 15 * s, 0, 0, TAU);
  ctx.fill();

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(g.plane.bank * 0.42);
  ctx.scale(s, s);
  if (invulnBlink) ctx.globalAlpha = 0.45;

  // Tailplane + fin.
  ctx.fillStyle = '#d8434f';
  ctx.beginPath();
  ctx.moveTo(-58, 26); ctx.lineTo(-16, 12); ctx.lineTo(16, 12); ctx.lineTo(58, 26);
  ctx.lineTo(52, 38); ctx.lineTo(-52, 38); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b72e3c';
  ctx.beginPath();
  ctx.moveTo(-7, 16); ctx.lineTo(0, -34); ctx.lineTo(9, 16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd83d';
  ctx.beginPath(); ctx.arc(1, -16, 5.5, 0, TAU); ctx.fill();

  // Main wings with cream tips and roundels.
  const wingGrad = ctx.createLinearGradient(-190, 0, 190, 0);
  wingGrad.addColorStop(0, '#c93444'); wingGrad.addColorStop(0.5, '#e8505f'); wingGrad.addColorStop(1, '#c93444');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-196, -6); ctx.quadraticCurveTo(-120, -26, -34, -16);
  ctx.lineTo(34, -16); ctx.quadraticCurveTo(120, -26, 196, -6);
  ctx.quadraticCurveTo(120, 12, 34, 14); ctx.lineTo(-34, 14);
  ctx.quadraticCurveTo(-120, 12, -196, -6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff2d8';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(side * 178, -5, 20, 8.5, side * 0.06, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1d6fe0';
    ctx.beginPath(); ctx.arc(side * 128, -6, 13, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(side * 128, -6, 8, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d8434f';
    ctx.beginPath(); ctx.arc(side * 128, -6, 4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff2d8';
  }

  // Fuselage.
  const body = ctx.createLinearGradient(0, -52, 0, 44);
  body.addColorStop(0, '#fff6e3'); body.addColorStop(0.55, '#f3dfba'); body.addColorStop(1, '#d9b982');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.quadraticCurveTo(30, -48, 32, -8);
  ctx.quadraticCurveTo(30, 30, 13, 42);
  ctx.lineTo(-13, 42);
  ctx.quadraticCurveTo(-30, 30, -32, -8);
  ctx.quadraticCurveTo(-30, -48, 0, -58);
  ctx.closePath(); ctx.fill();
  // Racing stripe.
  ctx.fillStyle = '#1d6fe0';
  ctx.beginPath();
  ctx.moveTo(-31, 8); ctx.quadraticCurveTo(0, 18, 31, 8);
  ctx.lineTo(29, 20); ctx.quadraticCurveTo(0, 30, -29, 20); ctx.closePath(); ctx.fill();

  // Cockpit + pilot.
  ctx.fillStyle = '#7fd4f7';
  ctx.beginPath(); ctx.ellipse(0, -30, 17, 20, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-6, -38, 6, 10, -0.4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath(); ctx.arc(0, -26, 9.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#5b3a1e';
  ctx.beginPath(); ctx.arc(0, -30, 9.5, Math.PI, TAU); ctx.fill();
  // Streaming scarf.
  ctx.strokeStyle = '#ffd83d'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(6, -20);
  ctx.quadraticCurveTo(26 + Math.sin(g.time * 9) * 6, -6, 20 + Math.sin(g.time * 9 + 1.4) * 10, 16);
  ctx.stroke();

  // Cargo crate under the belly.
  ctx.fillStyle = '#a9743c';
  roundRect(ctx, -17, 34, 34, 24, 4); ctx.fill();
  ctx.strokeStyle = '#7c5226'; ctx.lineWidth = 3;
  ctx.strokeRect(-17, 34, 34, 24);
  ctx.beginPath(); ctx.moveTo(-17, 46); ctx.lineTo(17, 46); ctx.stroke();
  ctx.fillStyle = '#ffd83d';
  ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('★', 0, 51);

  // Propeller blur disc at the nose (top, since we look from behind-above).
  ctx.fillStyle = 'rgba(240,248,255,0.20)';
  ctx.beginPath(); ctx.ellipse(0, -60, 46, 10, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(60,50,40,0.55)'; ctx.lineWidth = 5;
  const pa = g.time * 46;
  ctx.beginPath();
  ctx.moveTo(Math.cos(pa) * -44, -60 + Math.sin(pa) * 4);
  ctx.lineTo(Math.cos(pa) * 44, -60 - Math.sin(pa) * 4);
  ctx.stroke();
  ctx.fillStyle = '#333';
  ctx.beginPath(); ctx.arc(0, -60, 6, 0, TAU); ctx.fill();

  ctx.restore();
}

function text(ctx, str, x, y, size, colour, align = 'center', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h, alpha = 0.55) {
  ctx.fillStyle = `rgba(6,28,48,${alpha})`;
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
}

function drawHUD(ctx, g) {
  const { W, H } = g;
  const u = clamp(H / 720, 0.6, 1.4);
  // Top-left: score + stars + hull.
  panel(ctx, 16 * u, 14 * u, 252 * u, 96 * u);
  text(ctx, `SCORE ${g.score.toLocaleString('en-US')}`, 34 * u, 38 * u, 25 * u, '#ffffff', 'left', 900);
  text(ctx, `★ ${g.starsGot}   COMBO ×${g.combo}`, 34 * u, 68 * u, 19 * u, '#ffd83d', 'left', 800);
  for (let i = 0; i < 3; i++) {
    text(ctx, i < g.hull ? '♥' : '♡', (38 + i * 30) * u, 94 * u, 24 * u, i < g.hull ? '#ff6b81' : 'rgba(255,255,255,0.4)', 'left', 900);
  }

  // Top-centre: timer bar + rings.
  const bw = Math.min(W * 0.36, 430 * u);
  panel(ctx, W / 2 - bw / 2, 14 * u, bw, 76 * u);
  const frac = clamp(g.timeLeft / g.course.cfg.time, 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, W / 2 - bw / 2 + 14 * u, 34 * u, bw - 28 * u, 16 * u, 8 * u); ctx.fill();
  ctx.fillStyle = g.timeLeft < 10 ? (Math.floor(g.time * 4) % 2 ? '#ff5252' : '#ff8a80') : '#3ddc84';
  if (frac > 0.01) { roundRect(ctx, W / 2 - bw / 2 + 14 * u, 34 * u, (bw - 28 * u) * frac, 16 * u, 8 * u); ctx.fill(); }
  text(ctx, `${Math.ceil(g.timeLeft)}s   ·   RING ${Math.min(g.nextRing + 1, g.course.rings.length)}/${g.course.rings.length}`,
    W / 2, 70 * u, 21 * u, '#ffffff');

  // Top-right: speed + altitude gauges.
  panel(ctx, W - 216 * u, 14 * u, 200 * u, 96 * u);
  text(ctx, `${Math.round(g.plane.speed * 1.94)} kt`, W - 34 * u, 40 * u, 27 * u, '#ffffff', 'right', 900);
  text(ctx, `${Math.round(g.plane.y * 32)} ft`, W - 34 * u, 72 * u, 21 * u, '#aee3ff', 'right', 800);
  text(ctx, g.audio.muted ? 'M · SOUND OFF' : 'M · SOUND ON', W - 34 * u, 97 * u, 13 * u, 'rgba(255,255,255,0.65)', 'right', 700);

  // Course progress strip along the bottom with ring dots.
  const sw = Math.min(W * 0.62, 720 * u), sx = W / 2 - sw / 2, sy = H - 34 * u;
  ctx.fillStyle = 'rgba(6,28,48,0.5)';
  roundRect(ctx, sx - 14 * u, sy - 13 * u, sw + 28 * u, 30 * u, 14 * u); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3 * u;
  ctx.beginPath(); ctx.moveTo(sx, sy + 2 * u); ctx.lineTo(sx + sw, sy + 2 * u); ctx.stroke();
  for (const ring of g.course.rings) {
    const rx = sx + (ring.d / g.course.finishD) * sw;
    ctx.fillStyle = ring.state === 'done' ? '#3ddc84' : ring.state === 'missed' ? '#ff5252'
      : ring.id === g.nextRing ? '#ffd83d' : 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(rx, sy + 2 * u, (ring.id === g.nextRing ? 7 : 5) * u, 0, TAU); ctx.fill();
  }
  const planeX = sx + clamp(g.plane.d / g.course.finishD, 0, 1) * sw;
  text(ctx, '✈', planeX, sy - 4 * u, 20 * u, '#ffffff');
  text(ctx, '🏁', sx + sw + 4 * u, sy + 2 * u, 16 * u, '#ffffff', 'left');

  // Next-ring guide arrow when the ring is off-centre.
  const ring = g.course.rings[g.nextRing];
  if (ring && g.state === 'playing') {
    const p = project(g, ring);
    if (p) {
      const dx = p.x - W / 2, dy = p.y - H * 0.52;
      const dist = Math.hypot(dx, dy);
      if (dist > Math.min(W, H) * 0.30) {
        const a = Math.atan2(dy, dx);
        const ax = W / 2 + Math.cos(a) * Math.min(W, H) * 0.30;
        const ay = H * 0.52 + Math.sin(a) * Math.min(W, H) * 0.30;
        ctx.save(); ctx.translate(ax, ay); ctx.rotate(a);
        ctx.fillStyle = 'rgba(255,216,61,0.92)';
        const s = 17 * u * (1 + Math.sin(g.time * 6) * 0.15);
        ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * 0.7, s * 0.62); ctx.lineTo(-s * 0.7, -s * 0.62);
        ctx.closePath(); ctx.fill(); ctx.restore();
      }
    }
  }

  // Floating score popups.
  for (const pop of g.popups) {
    const a = clamp(pop.life / pop.maxLife, 0, 1);
    ctx.globalAlpha = a;
    text(ctx, pop.text, pop.x, pop.y - (1 - a) * 56 * u, pop.size * u, pop.colour, 'center', 900);
    ctx.globalAlpha = 1;
  }

  if (g.banner && g.banner.life > 0) {
    const a = clamp(g.banner.life, 0, 1);
    ctx.globalAlpha = a;
    ctx.shadowColor = 'rgba(4,24,44,0.75)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    text(ctx, g.banner.text, W / 2, H * 0.30, 44 * u, '#ffffff', 'center', 900);
    if (g.banner.sub) text(ctx, g.banner.sub, W / 2, H * 0.30 + 42 * u, 21 * u, '#ffe98a', 'center', 700);
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.globalAlpha = 1;
  }
  if (g.flash > 0) {
    ctx.fillStyle = `rgba(255,60,60,${g.flash * 0.28})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function bigButton(ctx, g, label, y, primary = true) {
  const u = clamp(g.H / 720, 0.6, 1.4);
  const w = 340 * u, h = 62 * u, x = g.W / 2 - w / 2;
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  if (primary) { grad.addColorStop(0, '#ffb02e'); grad.addColorStop(1, '#f2790f'); }
  else { grad.addColorStop(0, 'rgba(255,255,255,0.24)'); grad.addColorStop(1, 'rgba(255,255,255,0.12)'); }
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 31 * u); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 31 * u); ctx.stroke();
  text(ctx, label, g.W / 2, y + h / 2 + 1, 25 * u, primary ? '#3a1c00' : '#ffffff', 'center', 900);
  return { x, y, w, h };
}

function drawTitle(ctx, g) {
  const { W, H } = g;
  const u = clamp(H / 720, 0.6, 1.4);
  ctx.fillStyle = 'rgba(4,24,44,0.34)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, '✈  SKY COURIER', W / 2, H * 0.16, 66 * u, '#ffffff', 'center', 900);
  text(ctx, 'A R C H I P E L A G O   R U N', W / 2, H * 0.16 + 52 * u, 26 * u, '#ffd83d', 'center', 900);
  panel(ctx, W / 2 - 370 * u, H * 0.285, 740 * u, 196 * u, 0.62);
  const lines = [
    'Thread the glowing rings in order before the clock runs out.',
    'Grab ★ cargo stars, dodge storm clouds and birds — 3 hits ends the run.',
    '',
    'Steer:  ← → ↑ ↓  or  WASD  or  mouse / touch drag',
    'Boost:  Shift / Space / hold pointer      Brake:  C      Pause:  P      Mute:  M',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, W / 2, H * 0.285 + (36 + i * 36) * u, (i < 2 ? 20 : 18.5) * u,
      i < 2 ? '#eaf6ff' : '#ffe98a', 'center', i < 2 ? 600 : 800);
  });
  g.buttons = [{ id: 'start', ...bigButton(ctx, g, '▶  TAKE OFF', H * 0.285 + 220 * u) }];
  if (g.best.score > 0) {
    text(ctx, `Best score ${g.best.score.toLocaleString('en-US')}${g.best.time ? `  ·  best full run ${g.best.time.toFixed(1)}s` : ''}`,
      W / 2, H * 0.285 + 316 * u, 19 * u, 'rgba(255,255,255,0.9)', 'center', 700);
  }
}

function drawEnd(ctx, g) {
  const { W, H } = g;
  const u = clamp(H / 720, 0.6, 1.4);
  ctx.fillStyle = 'rgba(4,24,44,0.48)';
  ctx.fillRect(0, 0, W, H);
  const won = g.state === 'win';
  text(ctx, won ? '🏆  DELIVERY COMPLETE!' : '💥  RUN OVER', W / 2, H * 0.20, 54 * u, won ? '#ffd83d' : '#ff8a80', 'center', 900);
  text(ctx, g.endReason, W / 2, H * 0.20 + 48 * u, 22 * u, '#eaf6ff', 'center', 700);
  panel(ctx, W / 2 - 280 * u, H * 0.34, 560 * u, 238 * u, 0.66);
  const rows = [
    ['Final score', g.score.toLocaleString('en-US')],
    ['Rings threaded', `${g.ringsDone} / ${g.ringsTotal}`],
    ['Cargo stars', `★ ${g.starsGot}`],
    ['Best combo', `×${g.bestCombo}`],
    ['Flight time', `${g.elapsed.toFixed(1)}s`],
    ['Best score', Math.max(g.best.score, g.score).toLocaleString('en-US')],
  ];
  rows.forEach(([k, v], i) => {
    const y = H * 0.34 + (34 + i * 36) * u;
    text(ctx, k, W / 2 - 240 * u, y, 21 * u, 'rgba(234,246,255,0.85)', 'left', 600);
    text(ctx, v, W / 2 + 240 * u, y, 21 * u, '#ffffff', 'right', 900);
  });
  g.buttons = [{ id: 'restart', ...bigButton(ctx, g, '↻  FLY AGAIN', H * 0.34 + 262 * u) }];
  text(ctx, 'or press Enter', W / 2, H * 0.34 + 352 * u, 17 * u, 'rgba(255,255,255,0.8)', 'center', 600);
}

function drawPaused(ctx, g) {
  const { W, H } = g;
  const u = clamp(H / 720, 0.6, 1.4);
  ctx.fillStyle = 'rgba(4,24,44,0.45)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, '⏸  PAUSED', W / 2, H * 0.38, 52 * u, '#ffffff', 'center', 900);
  g.buttons = [
    { id: 'resume', ...bigButton(ctx, g, '▶  RESUME', H * 0.46) },
    { id: 'restart', ...bigButton(ctx, g, '↻  RESTART RUN', H * 0.46 + 84 * u, false) },
  ];
}

export function render(ctx, g) {
  drawSkySea(ctx, g);
  // Painter's order, far to near, across every billboard kind.
  const items = [];
  for (const isl of g.course.islands) items.push({ d: isl.d, draw: () => drawIsland(ctx, g, isl) });
  for (const c of g.course.clouds) items.push({ d: c.d, draw: () => drawCloud(ctx, g, c) });
  for (const s of g.course.storms) if (!s.hit) items.push({ d: s.d, draw: () => drawStorm(ctx, g, s) });
  for (const ring of g.course.rings) items.push({ d: ring.d, draw: () => drawRing(ctx, g, ring, ring.id === g.nextRing) });
  for (const star of g.course.stars) items.push({ d: star.d, draw: () => drawStar(ctx, g, star) });
  for (const bird of g.course.birds) if (!bird.hit) items.push({ d: bird.d, draw: () => drawBird(ctx, g, bird) });
  items.sort((a, b) => b.d - a.d);
  for (const item of items) {
    const rel = item.d - g.plane.d;
    if (rel > 3 && rel < COURSE.viewDistance) item.draw();
  }
  drawParticles(ctx, g);
  drawPlane(ctx, g);
  if (g.state === 'playing' || g.state === 'paused' || g.state === 'countdown') drawHUD(ctx, g);
  if (g.state === 'countdown') {
    const n = Math.ceil(g.countdown);
    text(ctx, n > 0 ? String(n) : 'GO!', g.W / 2, g.H * 0.36, 92 * clamp(g.H / 720, 0.6, 1.4), '#ffd83d', 'center', 900);
    text(ctx, `${g.course.cfg.name} — ${g.course.rings.length} rings`, g.W / 2, g.H * 0.36 + 74 * clamp(g.H / 720, 0.6, 1.4), 24 * clamp(g.H / 720, 0.6, 1.4), '#ffffff', 'center', 800);
  }
  if (g.state === 'title') drawTitle(ctx, g);
  if (g.state === 'win' || g.state === 'gameover') drawEnd(ctx, g);
  if (g.state === 'paused') drawPaused(ctx, g);
}
