// Emberfall Vale — the vale itself. One job: grow the world (pines, rocks,
// berry bushes, fibre grass, the pond and the old stones) and answer
// "what can be gathered here?".
import { CONFIG } from './config.js';
import { makeRng, range, pick, dist } from './random.js';

const TREE_SPOTS = 95;
const ROCK_SPOTS = 42;
const BUSH_SPOTS = 26;
const TUFT_SPOTS = 70;
const FLOWER_SPOTS = 90;

function scatter(rng, count, margin, avoid) {
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < count * 40) {
    guard++;
    const x = range(rng, margin, CONFIG.worldW - margin);
    const y = range(rng, margin, CONFIG.worldH - margin);
    let ok = true;
    for (const a of avoid) {
      if (dist(x, y, a.x, a.y) < a.r) { ok = false; break; }
    }
    if (ok) spots.push({ x, y });
  }
  return spots;
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  // The heart of the vale: a still pond ringed by old standing stones.
  const pond = { x: CONFIG.worldW * 0.62, y: CONFIG.worldH * 0.36, r: 150 };
  const ruins = { x: CONFIG.worldW * 0.24, y: CONFIG.worldH * 0.68, r: 120 };
  const camp = { x: CONFIG.worldW * 0.5, y: CONFIG.worldH * 0.55 };
  const avoid = [
    { x: pond.x, y: pond.y, r: pond.r + 70 },
    { x: ruins.x, y: ruins.y, r: ruins.r + 50 },
    { x: camp.x, y: camp.y, r: 190 },
  ];

  const trees = scatter(rng, TREE_SPOTS, 60, avoid).map((s) => ({
    kind: 'tree', x: s.x, y: s.y, hp: 3, maxHp: 3,
    size: range(rng, 0.85, 1.35), sway: range(rng, 0, Math.PI * 2),
    tint: pick(rng, ['#2c5d3f', '#356b46', '#274f38', '#3d7a4e']),
  }));
  const rocks = scatter(rng, ROCK_SPOTS, 60, avoid).map((s) => ({
    kind: 'rock', x: s.x, y: s.y, hp: 3, maxHp: 3,
    size: range(rng, 0.8, 1.5), tint: pick(rng, ['#8a8d94', '#757883', '#9aa0a8']),
  }));
  const bushes = scatter(rng, BUSH_SPOTS, 60, avoid).map((s) => ({
    kind: 'bush', x: s.x, y: s.y, hp: 2, maxHp: 2,
    size: range(rng, 0.9, 1.25), berries: 3, regrow: 0,
  }));
  const tufts = scatter(rng, TUFT_SPOTS, 50, avoid).map((s) => ({
    kind: 'tuft', x: s.x, y: s.y, hp: 1, maxHp: 1, size: range(rng, 0.8, 1.3),
  }));
  const flowers = scatter(rng, FLOWER_SPOTS, 50, avoid).map((s) => ({
    x: s.x, y: s.y, color: pick(rng, ['#e8a2c0', '#f2d06b', '#c9a7eb', '#f5f0dc']),
    size: range(rng, 2, 4),
  }));
  // Dirt patches and grass mottling, fixed at generation so the ground
  // reads as one painted vale instead of flat green.
  const patches = [];
  for (let i = 0; i < 46; i++) {
    patches.push({
      x: range(rng, 80, CONFIG.worldW - 80), y: range(rng, 80, CONFIG.worldH - 80),
      r: range(rng, 40, 130), color: pick(rng, ['#4d7a45', '#5d8a4a', '#6d5b3a', '#43683d']),
      alpha: range(rng, 0.25, 0.5),
    });
  }
  return {
    seed, pond, ruins, camp, trees, rocks, bushes, tufts, flowers, patches,
    nodes() { return [...trees, ...rocks, ...bushes, ...tufts]; },
  };
}

// The nearest living node within reach of a point, or null.
export function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const node of world.nodes()) {
    if (node.hp <= 0) continue;
    const d = dist(x, y, node.x, node.y);
    if (d < bestD) { bestD = d; best = node; }
  }
  return best;
}

// Berry bushes grow their fruit back a little after dawn.
export function regrowBushes(world, dt, isDawn) {
  if (!isDawn) return;
  for (const bush of world.bushes) {
    if (bush.hp < bush.maxHp) {
      bush.regrow += dt;
      if (bush.regrow > 6) { bush.hp = bush.maxHp; bush.berries = 3; bush.regrow = 0; }
    }
  }
}
