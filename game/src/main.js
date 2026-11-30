// Emberfall Vale — the loop that ties it together. One job: own the game
// state, run each frame (input, world, wolves, weather), and answer clicks.
import { CONFIG } from './config.js';
import { makeRng, clamp, dist, range } from './random.js';
import { createWorld, nearestNode, regrowBushes } from './world.js';
import { createInput } from './input.js';
import { createPlayer, updatePlayer, drainHunger, healPlayer, hurtPlayer, eatFood } from './player.js';
import { spawnNightWolves, updateWolves, hurtWolf } from './creatures.js';
import { createInventory, addItem, canAfford, payCost, createBuilding, nearCampfire, nearShelter, BUILDINGS, RECIPES } from './craft.js';
import { createSky, updateSky, isNight, isDawn, daylight } from './weather.js';
import { createSound } from './sound.js';
import { drawGame } from './render.js';
import { shotFromUrl, applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const { shot, seed } = shotFromUrl();

function newGame(seedValue) {
  const world = createWorld(seedValue);
  const G = {
    canvas, ctx, world, seed: seedValue,
    rng: makeRng(seedValue + 101),
    player: createPlayer(world.camp.x, world.camp.y + 30),
    wolves: [],
    buildings: [],
    particles: [],
    sky: createSky(),
    inv: createInventory(),
    cam: { x: world.camp.x - CONFIG.canvasW / 2, y: world.camp.y - CONFIG.canvasH / 2 },
    toasts: [{ text: 'Day 1 — Gather wood and stone before dark.', t: 0, dur: 6 }],
    state: 'title',
    buildMode: null,
    selectedItem: 'wood',
    stats: { wolvesRepelled: 0, built: 0, gathered: 0 },
    input: createInput(canvas),
    sound: createSound(),
    time: 0, playTime: 0, spawnedNightForDay: 0, lastDay: 1,
    clickRing: null, posed: false, lightCanvas: null, uiButtons: [],
    titlePan: 0,
  };
  G.canAffordAction = (a) => canAfford(G.inv, a.cost);
  G.canBuildHere = (x, y) => {
    const r = G.buildMode === 'shelter' ? 52 : 26;
    if (x < 60 || y < 60 || x > CONFIG.worldW - 60 || y > CONFIG.worldH - 60) return false;
    if (dist(x, y, G.world.pond.x, G.world.pond.y) < G.world.pond.r + r) return false;
    if (G.buildings.some((b) => dist(x, y, b.x, b.y) < b.radius + r + 8)) return false;
    if (nearestNode(G.world, x, y, r + 30)) return false;
    return true;
  };
  return G;
}

let G = newGame(seed);
if (shot) {
  applyShot(G, shot);
  G.state = 'play';
}

function toast(text, dur) {
  G.toasts.push({ text, t: 0, dur: dur || 4 });
  if (G.toasts.length > 2) G.toasts.shift();
}

function burst(x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    G.particles.push({
      kind: 'chip', x, y, vx: Math.cos(a) * speed * Math.random(), vy: Math.sin(a) * speed * Math.random() - 20,
      life: 0.6, max: 0.6, color, size: range(Math.random, 2, 4),
    });
  }
}

function tryGatherOrAttack(wx, wy) {
  const p = G.player;
  if (p.swingCooldown > 0) return;
  // A wolf close at hand is fought first — the click is a swing either way.
  const wolf = G.wolves.find((w) => dist(p.x, p.y, w.x, w.y) < (p.hasSpear ? CONFIG.spearRange : 90));
  p.swing = 1;
  p.swingCooldown = CONFIG.swingCooldownSec;
  if (wolf) {
    const dmg = p.hasSpear ? CONFIG.spearDamage : CONFIG.fistDamage;
    hurtWolf(G, wolf, dmg);
    G.sound.chop();
    return;
  }
  const node = nearestNode(G.world, wx, wy, 70) || nearestNode(G.world, p.x, p.y, CONFIG.gatherRange);
  if (!node) { toast('Nothing to gather here — walk up to a pine, rock or berry bush.'); return; }
  if (dist(p.x, p.y, node.x, node.y) > CONFIG.gatherRange) { toast('Too far — walk closer, then click.'); return; }
  node.hp -= 1;
  G.stats.gathered += 1;
  const kind = node.kind === 'tree' ? 'wood' : node.kind === 'rock' ? 'stone' : node.kind === 'bush' ? 'berry' : 'fiber';
  const amount = node.kind === 'bush' ? 2 : 1;
  addItem(G.inv, kind, amount);
  burst(node.x, node.y - 10, kind === 'wood' ? '#8a5a2b' : kind === 'stone' ? '#9aa0a8' : kind === 'berry' ? '#d84a6b' : '#c9b458', 8, 90);
  G.sound.chop();
  if (node.hp <= 0) {
    addItem(G.inv, kind, 1);
    toast(`+${amount + 1} ${kind} — the ${node.kind} is spent.`);
    G.sound.pickup();
  }
}

function tryBuild(wx, wy) {
  const kind = G.buildMode;
  const def = BUILDINGS[kind];
  if (!def) return;
  if (!canAfford(G.inv, def.cost)) {
    const missing = Object.entries(def.cost).filter(([k, v]) => (G.inv[k] || 0) < v).map(([k, v]) => `${v - (G.inv[k] || 0)} more ${k}`).join(', ');
    toast(`Need ${missing} for a ${def.label}.`);
    return;
  }
  if (!G.canBuildHere(wx, wy)) { toast('No room here — find clear ground.'); return; }
  payCost(G.inv, def.cost);
  G.buildings.push(createBuilding(kind, wx, wy));
  G.stats.built += 1;
  burst(wx, wy, '#d6a454', 12, 70);
  G.sound.build();
  toast(`${def.label} raised! ${kind === 'campfire' ? 'Wolves fear its light.' : kind === 'shelter' ? 'Rest inside to heal.' : 'It will hold the wolves back.'}`);
  G.buildMode = null;
}

function tryCraft(id) {
  const recipe = RECIPES[id];
  if (!recipe) return;
  if (recipe.needsFire && !nearCampfire(G.buildings, G.player.x, G.player.y)) {
    toast('Roast berries only beside a campfire.');
    return;
  }
  if (!canAfford(G.inv, recipe.cost)) { toast(`Not enough for ${recipe.label}.`); return; }
  payCost(G.inv, recipe.cost);
  if (id === 'torch') { G.player.hasTorch = true; addItem(G.inv, 'torch', 1); toast('Torch lit — the dark shrinks back.'); }
  else if (id === 'spear') { G.player.hasSpear = true; addItem(G.inv, 'spear', 1); toast('Spear crafted — 3 damage, longer reach.'); }
  else if (id === 'meal') { addItem(G.inv, 'meal', 1); toast('Berries roasted — a real meal.'); G.sound.cook(); }
  G.sound.pickup();
}

function eat(kind) {
  if ((G.inv[kind] || 0) <= 0) { toast(`No ${kind} to eat.`); return; }
  G.inv[kind] -= 1;
  eatFood(G.player, kind);
  G.sound.eat();
}

function handleUiClick(mx, my) {
  for (const b of G.uiButtons) {
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
      if (b.id === 'mute') { G.sound.muted = !G.sound.muted; }
      else if (b.id === 'pause') { G.state = 'paused'; }
      else if (b.id.startsWith('item:')) {
        const kind = b.id.slice(5);
        G.selectedItem = kind;
        if (kind === 'berry' || kind === 'meal') eat(kind);
      } else if (b.id.startsWith('build:')) {
        const kind = b.id.slice(6);
        G.buildMode = G.buildMode === kind ? null : kind;
        G.sound.click();
      } else if (b.id.startsWith('craft:')) {
        tryCraft(b.id.slice(6));
      }
      return true;
    }
  }
  return false;
}

function update(dt) {
  G.time += dt;
  const input = G.input;
  const p = G.player;

  // Title and game-over screens answer keys, not the world.
  if (G.state === 'title') {
    G.titlePan += dt * 12;
    G.cam.x = clamp(G.world.camp.x - CONFIG.canvasW / 2 + Math.sin(G.titlePan * 0.05) * 120, 0, CONFIG.worldW - CONFIG.canvasW);
    G.cam.y = clamp(G.world.camp.y - CONFIG.canvasH / 2 + Math.cos(G.titlePan * 0.04) * 60, 0, CONFIG.worldH - CONFIG.canvasH);
    if (input.down('Enter') || input.consumeClick()) {
      G.state = 'play';
      G.sound.ensure();
      G.sound.click();
    }
    input.consumeAnyKey();
    return;
  }
  if (G.state === 'over') {
    if (input.down('r') || input.down('R')) {
      G = newGame((seed + Math.floor(Math.random() * 900) + 1));
      G.state = 'play';
    }
    return;
  }
  if (G.state === 'paused') {
    if (input.down('p') || input.down('P') || input.down('Escape')) G.state = 'play';
    input.consumeClick();
    return;
  }

  // ---- play ----
  G.playTime += dt;
  const night = isNight(G.sky);
  const dawn = isDawn(G.sky);

  if (input.down('p') || input.down('P')) { G.state = 'paused'; return; }
  if (input.down('m') || input.down('M')) G.sound.muted = !G.sound.muted;
  if (input.down('Escape') && G.buildMode) { G.buildMode = null; input.keys.delete('Escape'); }

  // Hotkeys: build, craft, eat.
  if (input.down('1')) { G.buildMode = G.buildMode === 'campfire' ? null : 'campfire'; input.keys.delete('1'); }
  if (input.down('2')) { G.buildMode = G.buildMode === 'wall' ? null : 'wall'; input.keys.delete('2'); }
  if (input.down('3')) { G.buildMode = G.buildMode === 'shelter' ? null : 'shelter'; input.keys.delete('3'); }
  if (input.down('4')) { tryCraft('torch'); input.keys.delete('4'); }
  if (input.down('5')) { tryCraft('spear'); input.keys.delete('5'); }
  if (input.down('6')) { tryCraft('meal'); input.keys.delete('6'); }
  if (input.down('q') || input.down('Q')) { eat('berry'); input.keys.delete('q'); input.keys.delete('Q'); }

  if (!G.posed) {
    updateSky(G.sky, dt, G.rng);
    drainHunger(p, dt, night);
    regrowBushes(G.world, dt, dawn);
    if (G.sky.day !== G.lastDay) {
      G.lastDay = G.sky.day;
      toast(`Day ${G.sky.day} — the vale wakes. Gather, build, be ready.`, 5);
    }
    // Nightfall: the wolves come, more of them each night.
    if (night && G.spawnedNightForDay !== G.sky.day) {
      G.spawnedNightForDay = G.sky.day;
      const count = Math.min(1 + G.sky.day, 6);
      spawnNightWolves(G, count);
      toast(`Night ${G.sky.day} — ${count} ember wolves are hunting!`, 5);
      G.sound.howl();
    }
    if (!night) G.spawnedNightForDay = 0;
  } else {
    // A posed scene breathes but never advances: fire, embers, wolves idle.
    for (const w of G.wolves) w.howl += dt * 0.2;
    if (G.sky.rain > 0.05) {
      for (let i = 0; i < 2; i++) G.sky.rainDrops.push({ x: range(Math.random, 0, CONFIG.canvasW), y: -10, v: range(Math.random, 500, 700) });
    }
    G.sky.rainDrops = G.sky.rainDrops.filter((d) => { d.y += d.v * dt; return d.y < CONFIG.canvasH + 10; });
  }

  // Solid blockers: standing trees, rocks, walls.
  const blockers = [];
  for (const t of G.world.trees) if (t.hp > 0) blockers.push({ x: t.x, y: t.y, radius: 14 });
  for (const r of G.world.rocks) if (r.hp > 0) blockers.push({ x: r.x, y: r.y, radius: 20 });
  for (const b of G.buildings) if (b.kind === 'wall') blockers.push({ x: b.x, y: b.y, radius: 24 });
  updatePlayer(p, input, dt, CONFIG.worldW, CONFIG.worldH, blockers);

  // Fire heals, shelter rests — but a posed scene never advances.
  if (!G.posed) {
    if (nearCampfire(G.buildings, p.x, p.y)) healPlayer(p, dt, CONFIG.campfireRegen);
    if (nearShelter(G.buildings, p.x, p.y)) healPlayer(p, dt, CONFIG.shelterRegen);
  }

  // Wolves.
  if (!G.posed) {
    const hit = updateWolves(G, dt);
    if (hit && hit.hitPlayer) {
      hurtPlayer(p, hit.damage);
      G.sound.hurt();
      burst(p.x, p.y - 12, '#e05252', 8, 80);
    }
  }

  // Campfire smoke, drifting up.
  for (const b of G.buildings) {
    if (b.kind === 'campfire' && Math.random() < dt * 6) {
      G.particles.push({ kind: 'smoke', x: b.x + range(Math.random, -6, 6), y: b.y - 26, vx: range(Math.random, -4, 4), vy: -26, life: 1.6, max: 1.6, color: 'rgba(200,200,200,0.5)', size: 4 });
    }
  }
  // Particles age.
  for (const pt of G.particles) {
    pt.x += (pt.vx || 0) * dt;
    pt.y += (pt.vy || 0) * dt;
    pt.life -= dt;
  }
  G.particles = G.particles.filter((pt) => pt.life > 0);
  if (G.clickRing) {
    G.clickRing.life -= dt;
    if (G.clickRing.life <= 0) G.clickRing = null;
  }
  for (const t of G.toasts) t.t += dt;
  G.toasts = G.toasts.filter((t) => t.t < t.dur);

  // Camera follows, looking a little toward the mouse.
  const lookX = (input.mouse.x - CONFIG.canvasW / 2) * 0.12;
  const lookY = (input.mouse.y - CONFIG.canvasH / 2) * 0.12;
  G.cam.x = clamp(p.x + lookX - CONFIG.canvasW / 2, 0, CONFIG.worldW - CONFIG.canvasW);
  G.cam.y = clamp(p.y + lookY - CONFIG.canvasH / 2, 0, CONFIG.worldH - CONFIG.canvasH);
  input.mouse.worldX = input.mouse.x + G.cam.x;
  input.mouse.worldY = input.mouse.y + G.cam.y;

  // Clicks: HUD first, then the world.
  if (input.consumeClick()) {
    const mx = input.mouse.x;
    const my = input.mouse.y;
    if (!handleUiClick(mx, my)) {
      const wx = input.mouse.worldX;
      const wy = input.mouse.worldY;
      G.clickRing = { x: wx, y: wy, life: 0.4 };
      if (G.buildMode) tryBuild(wx, wy);
      else tryGatherOrAttack(wx, wy);
    }
  }

  if (p.hp <= 0) {
    G.state = 'over';
    G.sound.hurt();
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  update(dt);
  drawGame(G);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
