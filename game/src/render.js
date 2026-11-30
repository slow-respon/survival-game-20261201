// Emberfall Vale — everything the eye sees. One job: paint the vale, the
// wanderer, the wolves, the firelight, and the HUD in one art style.
import { CONFIG } from './config.js';
import { clamp, lerp } from './random.js';
import { daylight, isNight } from './weather.js';
import { ITEM_ORDER, ITEMS, RECIPES, BUILDINGS } from './craft.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(20,26,18,0.82)';
  rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(214,164,84,0.85)';
  ctx.lineWidth = 2; ctx.stroke();
}

function heart(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s, y - s * 0.5, x - s * 0.45, y - s, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.45, y - s, x + s, y - s * 0.5, x, y + s * 0.35);
  ctx.fill();
}

export function drawIcon(ctx, icon, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  if (icon === 'log') {
    ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-s * 0.5, -s * 0.28, s, s * 0.56);
    ctx.fillStyle = '#c9a06b'; ctx.beginPath(); ctx.arc(s * 0.5, 0, s * 0.28, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5d3a1a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s * 0.5, 0, s * 0.16, 0, 7); ctx.stroke();
  } else if (icon === 'stone') {
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath(); ctx.moveTo(-s * 0.45, s * 0.3); ctx.lineTo(-s * 0.3, -s * 0.35); ctx.lineTo(s * 0.35, -s * 0.3); ctx.lineTo(s * 0.45, s * 0.25); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.35); ctx.lineTo(0, -s * 0.3); ctx.lineTo(-s * 0.1, 0); ctx.closePath(); ctx.fill();
  } else if (icon === 'fiber') {
    ctx.strokeStyle = '#c9b458'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(i * s * 0.22, s * 0.4);
      ctx.quadraticCurveTo(i * s * 0.3, 0, i * s * 0.45, -s * 0.4); ctx.stroke();
    }
  } else if (icon === 'berry') {
    ctx.fillStyle = '#c94f6d';
    for (const [dx, dy] of [[-0.2, 0.1], [0.22, 0.05], [0, -0.22]]) {
      ctx.beginPath(); ctx.arc(dx * s, dy * s, s * 0.24, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.arc(-s * 0.2, s * 0.02, s * 0.07, 0, 7); ctx.fill();
  } else if (icon === 'meal') {
    ctx.fillStyle = '#e08a3c'; ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a4a1a';
    ctx.beginPath(); ctx.arc(-s * 0.15, -s * 0.05, s * 0.12, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.18, s * 0.12, s * 0.1, 0, 7); ctx.fill();
  } else if (icon === 'torch') {
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, s * 0.45); ctx.lineTo(0, -s * 0.05); ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.moveTo(0, -s * 0.5); ctx.quadraticCurveTo(s * 0.28, -s * 0.1, 0, s * 0.12);
    ctx.quadraticCurveTo(-s * 0.28, -s * 0.1, 0, -s * 0.5); ctx.fill();
  } else if (icon === 'spear') {
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-s * 0.4, s * 0.45); ctx.lineTo(s * 0.3, -s * 0.3); ctx.stroke();
    ctx.fillStyle = '#d8d3c0';
    ctx.beginPath(); ctx.moveTo(s * 0.3, -s * 0.3); ctx.lineTo(s * 0.52, -s * 0.52); ctx.lineTo(s * 0.12, -s * 0.12); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawTree(ctx, t, time) {
  const sway = Math.sin(time * 0.7 + t.sway) * 0.02;
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 6, 34 * t.size, 10 * t.size, 0, 0, 7); ctx.fill();
  ctx.rotate(sway);
  ctx.fillStyle = '#5d3a1a';
  ctx.fillRect(-5 * t.size, -6, 10 * t.size, 22);
  ctx.fillStyle = t.tint;
  for (let i = 0; i < 3; i++) {
    const w = (46 - i * 11) * t.size;
    const y = -14 - i * 26 * t.size;
    ctx.beginPath();
    ctx.moveTo(0, y - 26 * t.size);
    ctx.lineTo(w / 2, y + 8); ctx.lineTo(-w / 2, y + 8);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawRock(ctx, r) {
  ctx.save(); ctx.translate(r.x, r.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 8, 26 * r.size, 8, 0, 0, 7); ctx.fill();
  ctx.fillStyle = r.tint;
  ctx.beginPath();
  ctx.moveTo(-24 * r.size, 8); ctx.lineTo(-16 * r.size, -16 * r.size);
  ctx.lineTo(6 * r.size, -20 * r.size); ctx.lineTo(24 * r.size, 2); ctx.lineTo(12 * r.size, 10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.beginPath(); ctx.moveTo(-16 * r.size, -16 * r.size); ctx.lineTo(6 * r.size, -20 * r.size); ctx.lineTo(0, -6); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawBush(ctx, b, time) {
  ctx.save(); ctx.translate(b.x, b.y);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(0, 6, 26 * b.size, 8, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#2f6b35';
  for (const [dx, dy, r] of [[-12, 0, 13], [10, -2, 14], [0, -10, 15]]) {
    ctx.beginPath(); ctx.arc(dx * b.size, dy * b.size, r * b.size, 0, 7); ctx.fill();
  }
  if (b.hp > 0) {
    ctx.fillStyle = '#d84a6b';
    const n = b.berries;
    for (let i = 0; i < n; i++) {
      const a = (i / Math.max(1, n)) * Math.PI * 2 + time * 0.1;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 12 * b.size, -6 + Math.sin(a) * 7 * b.size, 3.4, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

function drawTuft(ctx, t) {
  ctx.strokeStyle = '#a8b04a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(t.x + i * 5, t.y + 4);
    ctx.quadraticCurveTo(t.x + i * 6, t.y - 8, t.x + i * 9, t.y - 14 * t.size); ctx.stroke();
  }
}

function drawWolf(ctx, w, time) {
  const bob = Math.sin(w.howl * 6) * 2;
  ctx.save(); ctx.translate(w.x, w.y + bob * 0.4);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 4, 26, 7, 0, 0, 7); ctx.fill();
  const body = w.hurtFlash > 0.4 ? '#8a8f9c' : '#3a3f4a';
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(-6, -12, 24, 11, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-30, -8, 10, 6, 0.6, 0, 7); ctx.fill();
  // Head, ears, glowing eyes — the threat must read at a glance.
  ctx.beginPath(); ctx.arc(16, -18, 11, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(8, -26); ctx.lineTo(11, -36); ctx.lineTo(15, -27); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(18, -27); ctx.lineTo(22, -36); ctx.lineTo(25, -26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.arc(19, -20, 2.4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(12, -20, 2.4, 0, 7); ctx.fill();
  if (w.state === 'chase' || w.state === 'gnaw') {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('!', 16, -44);
  }
  if (w.hp < w.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-16, -38, 34, 5);
    ctx.fillStyle = '#d84a4a'; ctx.fillRect(-16, -38, 34 * (w.hp / w.maxHp), 5);
  }
  ctx.restore();
}

function drawPlayer(ctx, p, time) {
  const bob = p.moving ? Math.sin(p.stepPhase) * 2.5 : Math.sin(time * 2) * 1;
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 6, 18, 6, 0, 0, 7); ctx.fill();
  ctx.translate(0, bob * 0.4);
  // Cloak, hood, satchel — a wanderer, not a soldier.
  ctx.fillStyle = '#7a4a2b';
  ctx.beginPath();
  ctx.moveTo(0, -34); ctx.lineTo(13, -6); ctx.lineTo(16, 6); ctx.lineTo(-16, 6); ctx.lineTo(-13, -6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5d3a1a';
  ctx.beginPath(); ctx.arc(0, -26, 11, 0, 7); ctx.fill();
  ctx.fillStyle = '#2a1a0e';
  ctx.beginPath(); ctx.arc(p.facing * 3, -25, 7, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2d06b';
  ctx.beginPath(); ctx.arc(p.facing * 5, -26, 1.8, 0, 7); ctx.fill();
  // Spear in hand when crafted; a swing arcs when gathering or fighting.
  if (p.hasSpear || p.swing > 0) {
    ctx.save();
    ctx.translate(p.facing * 12, -12);
    ctx.rotate(p.swing > 0 ? -1.2 + (1 - p.swing) * 1.8 : -0.5);
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(0, -22); ctx.stroke();
    ctx.fillStyle = '#d8d3c0';
    ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(5, -18); ctx.lineTo(-5, -18); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  if (p.hasTorch) {
    ctx.save(); ctx.translate(-p.facing * 14, -10);
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, -4); ctx.stroke();
    const fl = 1 + Math.sin(time * 9) * 0.15;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.moveTo(0, -16 * fl); ctx.quadraticCurveTo(7, -4, 0, 2); ctx.quadraticCurveTo(-7, -4, 0, -16 * fl); ctx.fill();
    ctx.restore();
  }
  if (p.hurtFlash > 0) {
    ctx.fillStyle = `rgba(216,60,60,${p.hurtFlash * 0.4})`;
    ctx.beginPath(); ctx.arc(0, -14, 26, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function drawBuilding(ctx, b, time) {
  ctx.save(); ctx.translate(b.x, b.y);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 8, b.radius, b.radius * 0.32, 0, 0, 7); ctx.fill();
  if (b.kind === 'campfire') {
    ctx.fillStyle = '#8a8d94';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 20, Math.sin(a) * 8, 6, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = '#5d3a1a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-12, 4); ctx.lineTo(12, -4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, 4); ctx.lineTo(-12, -4); ctx.stroke();
    const fl = 1 + Math.sin(time * 11 + b.x) * 0.18 + Math.sin(time * 23) * 0.08;
    const grad = ctx.createRadialGradient(0, -8, 2, 0, -8, 34 * fl);
    grad.addColorStop(0, 'rgba(255,220,120,0.95)');
    grad.addColorStop(0.5, 'rgba(255,150,50,0.55)');
    grad.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, -8, 34 * fl, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffcf5e';
    ctx.beginPath(); ctx.moveTo(0, -30 * fl); ctx.quadraticCurveTo(10, -10, 0, 2); ctx.quadraticCurveTo(-10, -10, 0, -30 * fl); ctx.fill();
    ctx.fillStyle = '#ff7a2a';
    ctx.beginPath(); ctx.moveTo(0, -18 * fl); ctx.quadraticCurveTo(6, -6, 0, 2); ctx.quadraticCurveTo(-6, -6, 0, -18 * fl); ctx.fill();
  } else if (b.kind === 'wall') {
    for (let i = -2; i <= 2; i++) {
      ctx.fillStyle = i % 2 ? '#7a5230' : '#8a5f36';
      ctx.beginPath();
      ctx.moveTo(i * 11 - 5, 10); ctx.lineTo(i * 11 - 5, -22);
      ctx.lineTo(i * 11, -30); ctx.lineTo(i * 11 + 5, -22); ctx.lineTo(i * 11 + 5, 10);
      ctx.closePath(); ctx.fill();
    }
    if (b.hp < b.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-26, -38, 52, 5);
      ctx.fillStyle = '#d8a03c'; ctx.fillRect(-26, -38, 52 * (b.hp / b.maxHp), 5);
    }
  } else {
    // Shelter: a canvas A-frame, warm inside.
    ctx.fillStyle = '#c9b183';
    ctx.beginPath(); ctx.moveTo(-44, 12); ctx.lineTo(0, -34); ctx.lineTo(44, 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a6f45';
    ctx.beginPath(); ctx.moveTo(-44, 12); ctx.lineTo(0, -34); ctx.lineTo(0, 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a2a16';
    ctx.beginPath(); ctx.moveTo(-14, 12); ctx.lineTo(0, -14); ctx.lineTo(14, 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5d3a1a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-48, 12); ctx.lineTo(48, 12); ctx.stroke();
  }
  ctx.restore();
}

function drawBar(ctx, x, y, w, h, frac, colorA, colorB) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x, y, w, h, h / 2); ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, colorA); grad.addColorStop(1, colorB);
  ctx.fillStyle = grad;
  if (frac > 0.02) { rr(ctx, x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), h - 4, (h - 4) / 2); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
  rr(ctx, x, y, w, h, h / 2); ctx.stroke();
}

export function drawGame(G) {
  const { ctx, world, player, sky } = G;
  const W = CONFIG.canvasW;
  const H = CONFIG.canvasH;
  const time = G.time;
  const camX = clamp(G.cam.x, 0, CONFIG.worldW - W);
  const camY = clamp(G.cam.y, 0, CONFIG.worldH - H);
  G.cam.x = camX; G.cam.y = camY;

  // ---- ground ----
  const ground = ctx.createLinearGradient(0, 0, 0, H);
  ground.addColorStop(0, '#4d7a45'); ground.addColorStop(1, '#3c6138');
  ctx.fillStyle = ground; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(-camX, -camY);
  for (const p of world.patches) {
    ctx.fillStyle = p.color; ctx.globalAlpha = p.alpha;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Pond, still and blue, ringed with reeds.
  ctx.fillStyle = '#3f7d9e';
  ctx.beginPath(); ctx.ellipse(world.pond.x, world.pond.y, world.pond.r, world.pond.r * 0.72, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.ellipse(world.pond.x - 20, world.pond.y - 14, 70, 18, -0.2, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2f6b35'; ctx.lineWidth = 3;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const rx = world.pond.x + Math.cos(a) * (world.pond.r + 6);
    const ry = world.pond.y + Math.sin(a) * (world.pond.r * 0.72 + 6);
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx, ry - 16); ctx.stroke();
  }
  // Old standing stones.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const sx = world.ruins.x + Math.cos(a) * 70;
    const sy = world.ruins.y + Math.sin(a) * 46;
    ctx.fillStyle = '#7d838d';
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(a * 0.4);
    ctx.fillRect(-7, -34, 14, 40); ctx.restore();
  }
  for (const f of world.flowers) {
    ctx.fillStyle = f.color;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.size, 0, 7); ctx.fill();
  }
  for (const t of world.tufts) if (t.hp > 0) drawTuft(ctx, t);

  // ---- painter's order: everything standing, sorted by feet ----
  const drawables = [];
  for (const t of world.trees) if (t.hp > 0) drawables.push({ y: t.y, f: () => drawTree(ctx, t, time) });
  for (const r of world.rocks) if (r.hp > 0) drawables.push({ y: r.y, f: () => drawRock(ctx, r) });
  for (const b of world.bushes) drawables.push({ y: b.y, f: () => drawBush(ctx, b, time) });
  for (const b of G.buildings) drawables.push({ y: b.y, f: () => drawBuilding(ctx, b, time) });
  for (const w of G.wolves) drawables.push({ y: w.y, f: () => drawWolf(ctx, w, time) });
  drawables.push({ y: player.y, f: () => drawPlayer(ctx, player, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();

  // Gather particles: wood chips, sparks, smoke.
  for (const pt of G.particles) {
    ctx.globalAlpha = clamp(pt.life / pt.max, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size || 3, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Build ghost: what the click would place, green when it can be built.
  if (G.buildMode) {
    const def = BUILDINGS[G.buildMode];
    const mx = G.input.mouse.worldX;
    const my = G.input.mouse.worldY;
    const ok = def && G.canBuildHere(mx, my);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = ok ? '#7ddc7d' : '#dc5a5a';
    ctx.beginPath(); ctx.arc(mx, my, G.buildMode === 'shelter' ? 52 : 26, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(def ? `${def.label} — click to build (Esc cancels)` : '', mx, my - 40);
  }
  // Click target ring: the game answers every click at once.
  if (G.clickRing) {
    ctx.globalAlpha = clamp(G.clickRing.life / 0.4, 0, 1);
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(G.clickRing.x, G.clickRing.y, 26 * (1 - G.clickRing.life / 0.4) + 8, 0, 7); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // ---- light: day fades to a violet night, fires punch holes in it ----
  const dl = daylight(sky);
  if (dl < 0.98) {
    if (!G.lightCanvas) {
      G.lightCanvas = document.createElement('canvas');
      G.lightCanvas.width = W; G.lightCanvas.height = H;
    }
    const lc = G.lightCanvas.getContext('2d');
    lc.clearRect(0, 0, W, H);
    lc.globalCompositeOperation = 'source-over';
    const dark = (1 - dl) * 0.62;
    lc.fillStyle = `rgba(10,14,38,${dark})`;
    lc.fillRect(0, 0, W, H);
    lc.globalCompositeOperation = 'destination-out';
    const hole = (sx, sy, r, strength) => {
      const g = lc.createRadialGradient(sx, sy, 4, sx, sy, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.beginPath(); lc.arc(sx, sy, r, 0, 7); lc.fill();
    };
    for (const b of G.buildings) {
      if (b.kind === 'campfire') {
        const fl = 1 + Math.sin(time * 11 + b.x) * 0.12;
        hole(b.x - camX, b.y - camY, CONFIG.campfireLight * fl, 0.95);
      }
    }
    if (player.hasTorch) hole(player.x - camX, player.y - camY, CONFIG.torchLight, 0.9);
    hole(player.x - camX, player.y - camY, 70, 0.5);
    ctx.drawImage(G.lightCanvas, 0, 0);
    // Warm dusk wash.
    if (sky.time >= CONFIG.duskStart && sky.time < CONFIG.nightStart) {
      ctx.fillStyle = 'rgba(255,140,60,0.08)';
      ctx.fillRect(0, 0, W, H);
    }
  }

  // ---- weather on top: embers, fireflies, rain, dawn fog ----
  for (const e of sky.embers) {
    ctx.globalAlpha = e.a * 0.8;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(e.x, e.y, e.s, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (isNight(sky)) {
    for (const f of sky.fireflies) {
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(f.p));
      ctx.fillStyle = '#d8f79a';
      ctx.beginPath(); ctx.arc(f.x, f.y, 2.4, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Stars.
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 40; i++) {
      const sx = (i * 197.3) % W;
      const sy = (i * 89.7) % 260;
      ctx.globalAlpha = 0.3 + 0.4 * Math.abs(Math.sin(time * 0.8 + i));
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  if (sky.rain > 0.05) {
    ctx.strokeStyle = `rgba(180,200,230,${0.35 * sky.rain})`;
    ctx.lineWidth = 1.5;
    for (const d of sky.rainDrops) {
      ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 6, d.y + 18); ctx.stroke();
    }
  }
  if (sky.fog > 0.2) {
    ctx.fillStyle = `rgba(200,210,220,${sky.fog * 0.22})`;
    ctx.fillRect(0, 0, W, H);
  }

  // ---- HUD ----
  if (G.state === 'play' || G.state === 'paused') {
    drawHud(G, W, H, dl);
  }
  if (G.state === 'title') drawTitle(G, W, H);
  if (G.state === 'over') drawGameOver(G, W, H);
  if (G.state === 'paused') {
    ctx.fillStyle = 'rgba(8,12,10,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f2e6c8'; ctx.font = 'bold 44px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('Paused', W / 2, H / 2 - 10);
    ctx.font = '18px Georgia, serif';
    ctx.fillText('Press P or Esc to keep surviving', W / 2, H / 2 + 28);
  }
}

function drawHud(G, W, H, dl) {
  const { ctx, player, sky } = G;
  ctx.textAlign = 'left';
  // Top-left: day, clock, health, hunger.
  panel(ctx, 16, 14, 300, 108);
  const night = isNight(sky);
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillStyle = '#f2e6c8';
  ctx.fillText(`Day ${sky.day}`, 30, 40);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = night ? '#b9c8ff' : '#ffd98a';
  const phase = night ? 'Night — wolves hunt' : sky.time < CONFIG.dawnEnd ? 'Dawn' : sky.time < CONFIG.duskStart ? 'Daylight — gather' : 'Dusk — get to fire';
  ctx.fillText(phase, 96, 40);
  // Clock arc.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(292, 34, 11, -Math.PI / 2, -Math.PI / 2 + sky.time * Math.PI * 2); ctx.stroke();
  ctx.fillStyle = night ? '#dfe6ff' : '#ffd98a';
  ctx.beginPath(); ctx.arc(292, 34, 5, 0, 7); ctx.fill();

  heart(ctx, 40, 66, 9, '#e05252');
  drawBar(ctx, 56, 56, 236, 16, player.hp / player.maxHp, '#e05252', '#ff8a5c');
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Georgia, serif';
  ctx.fillText(`${Math.ceil(player.hp)}`, 296, 68);
  drawIcon(ctx, 'berry', 40, 96, 20);
  drawBar(ctx, 56, 88, 236, 16, player.hunger / player.maxHunger, '#e08a3c', '#f2c14e');
  ctx.fillText(`${Math.ceil(player.hunger)}`, 296, 100);

  // Top-right: wolves abroad, sound, pause.
  const wolvesOut = G.wolves.length;
  if (wolvesOut > 0) {
    panel(ctx, W - 216, 14, 200, 40);
    ctx.fillStyle = '#ffb347'; ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(`Wolves near: ${wolvesOut}`, W - 200, 40);
  }
  G.uiButtons = [];
  const mute = { id: 'mute', x: W - 66, y: 66, w: 50, h: 34, label: G.sound.muted ? 'Muted' : 'Sound' };
  const pause = { id: 'pause', x: W - 126, y: 66, w: 50, h: 34, label: 'Pause' };
  for (const b of [mute, pause]) {
    panel(ctx, b.x, b.y, b.w, b.h);
    ctx.fillStyle = '#f2e6c8'; ctx.font = '13px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 22);
    G.uiButtons.push(b);
  }
  ctx.textAlign = 'left';

  // Toast banner.
  const toast = G.toasts[0];
  if (toast) {
    ctx.font = 'bold 17px Georgia, serif';
    const tw = ctx.measureText(toast.text).width + 36;
    panel(ctx, (W - tw) / 2, 14, tw, 38);
    ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center';
    ctx.fillText(toast.text, W / 2, 39);
    ctx.textAlign = 'left';
  }

  // Bottom centre: inventory.
  const slotW = 58;
  const invW = ITEM_ORDER.length * slotW + 16;
  const invX = (W - invW) / 2;
  const invY = H - 78;
  panel(ctx, invX, invY, invW, 62);
  ITEM_ORDER.forEach((kind, i) => {
    const x = invX + 8 + i * slotW;
    const y = invY + 6;
    const selected = G.selectedItem === kind;
    if (selected) {
      ctx.fillStyle = 'rgba(214,164,84,0.35)';
      rr(ctx, x, y, 50, 50, 8); ctx.fill();
    }
    ctx.strokeStyle = selected ? '#ffd98a' : 'rgba(255,255,255,0.2)';
    ctx.lineWidth = selected ? 2 : 1;
    rr(ctx, x, y, 50, 50, 8); ctx.stroke();
    drawIcon(ctx, ITEMS[kind].icon, x + 25, y + 22, 30);
    const n = G.inv[kind] || 0;
    ctx.fillStyle = n > 0 ? '#fff' : 'rgba(255,255,255,0.4)';
    ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(String(n), x + 25, y + 46);
    G.uiButtons.push({ id: `item:${kind}`, x, y, w: 50, h: 50, label: kind });
  });
  ctx.textAlign = 'left';
  ctx.font = '12px Georgia, serif'; ctx.fillStyle = 'rgba(242,230,200,0.7)';
  ctx.fillText('Click a slot to eat (berry / meal) — Q eats a berry', invX, invY - 8);

  // Bottom right: build & craft.
  const actions = [
    { id: 'build:campfire', ...BUILDINGS.campfire, cost: BUILDINGS.campfire.cost },
    { id: 'build:wall', ...BUILDINGS.wall, cost: BUILDINGS.wall.cost },
    { id: 'build:shelter', ...BUILDINGS.shelter, cost: BUILDINGS.shelter.cost },
    { id: 'craft:torch', ...RECIPES.torch, cost: RECIPES.torch.cost },
    { id: 'craft:spear', ...RECIPES.spear, cost: RECIPES.spear.cost },
    { id: 'craft:meal', ...RECIPES.meal, cost: RECIPES.meal.cost },
  ];
  const ax = W - 218;
  let ay = H - 78 - actions.length * 36 - 8;
  panel(ctx, ax - 10, ay - 30, 218, actions.length * 36 + 46);
  ctx.fillStyle = '#f2e6c8'; ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('Build & Craft', ax, ay - 8);
  for (const a of actions) {
    const afford = G.canAffordAction(a);
    const active = G.buildMode === a.id.slice(6) && a.id.startsWith('build:');
    ctx.fillStyle = active ? 'rgba(214,164,84,0.4)' : afford ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.25)';
    rr(ctx, ax, ay, 198, 30, 7); ctx.fill();
    ctx.fillStyle = afford ? '#f2e6c8' : 'rgba(242,230,200,0.45)';
    ctx.font = '13px Georgia, serif';
    const cost = Object.entries(a.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
    ctx.fillText(`[${a.key}] ${a.label}`, ax + 10, ay + 19);
    ctx.font = '11px Georgia, serif'; ctx.textAlign = 'right';
    ctx.fillText(cost, ax + 190, ay + 19);
    ctx.textAlign = 'left';
    G.uiButtons.push({ id: a.id, x: ax, y: ay, w: 198, h: 30, label: a.label });
    ay += 36;
  }

  // Controls hint, fading once the player knows the vale.
  if (G.playTime < 25) {
    ctx.globalAlpha = clamp(1 - G.playTime / 25, 0.15, 0.85);
    ctx.fillStyle = '#f2e6c8'; ctx.font = '13px Georgia, serif';
    ctx.fillText('WASD move · Click: gather / fight · 1-3 build · 4-6 craft · Q eat · P pause', 16, H - 16);
    ctx.globalAlpha = 1;
  }

  // Hurt / starving vignette.
  if (player.hurtFlash > 0 || player.hp < 30 || player.hunger < 20) {
    const a = Math.max(player.hurtFlash * 0.35, player.hp < 30 ? 0.18 + 0.08 * Math.sin(time * 5) : 0, player.hunger < 20 ? 0.12 : 0);
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.75);
    vg.addColorStop(0, 'rgba(180,30,30,0)');
    vg.addColorStop(1, `rgba(180,30,30,${a})`);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }
}

function drawTitle(G, W, H) {
  const { ctx } = G;
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(8,14,10,0.25)');
  grad.addColorStop(1, 'rgba(8,14,10,0.78)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = '15px Georgia, serif';
  ctx.fillText('A  S U R V I V A L  G A M E', W / 2, 168);
  ctx.fillStyle = '#f7ead0';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.shadowColor = 'rgba(255,150,50,0.8)'; ctx.shadowBlur = 34;
  ctx.fillText('Emberfall Vale', W / 2, 252);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillStyle = '#e8d9b8';
  ctx.fillText('Gather by day. Build before dark. The wolves come at night.', W / 2, 292);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#cfc4a4';
  ctx.fillText('WASD / arrows to walk · Click to chop, mine, pick and fight', W / 2, 348);
  ctx.fillText('1-3 build a campfire, palisade or shelter · 4-6 craft torch, spear, roast berries', W / 2, 374);
  ctx.fillText('Q eat · P pause · Survive as many days as you can', W / 2, 400);
  const pulse = 0.65 + 0.35 * Math.sin(G.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('Press Enter or click to begin', W / 2, 470);
  ctx.globalAlpha = 1;
  ctx.font = '13px Georgia, serif'; ctx.fillStyle = 'rgba(207,196,164,0.8)';
  ctx.fillText('An original game — every tree, wolf and ember drawn in code, no files fetched.', W / 2, H - 26);
  ctx.textAlign = 'left';
}

function drawGameOver(G, W, H) {
  const { ctx } = G;
  ctx.fillStyle = 'rgba(10,8,8,0.72)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e05252'; ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('The vale claims you', W / 2, 250);
  ctx.fillStyle = '#f2e6c8'; ctx.font = '20px Georgia, serif';
  ctx.fillText(`You survived ${G.sky.day} day${G.sky.day === 1 ? '' : 's'} in Emberfall Vale.`, W / 2, 300);
  ctx.fillText(`Wolves driven off: ${G.stats.wolvesRepelled} · Structures raised: ${G.stats.built}`, W / 2, 334);
  ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('Press R to wander the vale again', W / 2, 400);
  ctx.textAlign = 'left';
}
