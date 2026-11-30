// Emberfall Vale — the ember wolves. One job: the night's threat. They stalk
// from the treeline, fear campfire light, chew through palisades, and back
// off when hurt.
import { CONFIG } from './config.js';
import { clamp, dist, range } from './random.js';

export function createWolf(x, y) {
  return {
    x, y, hp: CONFIG.wolfHp, maxHp: CONFIG.wolfHp,
    state: 'stalk', attackCooldown: 0, hurtFlash: 0,
    howl: range(Math.random, 0, 2), targetWall: null, speedJitter: range(Math.random, 0.9, 1.1),
  };
}

export function spawnNightWolves(G, count) {
  const rng = G.rng;
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const r = 520 + rng() * 260;
    const x = clamp(G.player.x + Math.cos(angle) * r, 60, CONFIG.worldW - 60);
    const y = clamp(G.player.y + Math.sin(angle) * r, 60, CONFIG.worldH - 60);
    G.wolves.push(createWolf(x, y));
  }
}

export function updateWolves(G, dt) {
  const p = G.player;
  for (const wolf of G.wolves) {
    wolf.attackCooldown = Math.max(0, wolf.attackCooldown - dt);
    wolf.hurtFlash = Math.max(0, wolf.hurtFlash - dt * 2);
    wolf.howl += dt;
    const dPlayer = dist(wolf.x, wolf.y, p.x, p.y);
    const nearFire = G.buildings.some(
      (b) => b.kind === 'campfire' && dist(wolf.x, wolf.y, b.x, b.y) < CONFIG.wolfCampfireFear,
    );

    // A hurt wolf slinks away; a wolf at the fire's edge circles instead.
    if (wolf.hp <= 2 || nearFire) {
      wolf.state = 'circle';
      const away = Math.atan2(wolf.y - p.y, wolf.x - p.x) + 0.9;
      wolf.x += Math.cos(away) * CONFIG.wolfSpeed * 0.55 * dt;
      wolf.y += Math.sin(away) * CONFIG.wolfSpeed * 0.55 * dt;
      continue;
    }

    if (dPlayer < CONFIG.wolfChaseRadius) {
      wolf.state = 'chase';
      // A palisade between wolf and prey gets chewed first.
      const wall = G.buildings.find(
        (b) => b.kind === 'wall' && dist(wolf.x, wolf.y, b.x, b.y) < 70 && dist(b.x, b.y, p.x, p.y) < dPlayer,
      );
      if (wall) {
        wolf.targetWall = wall;
        wolf.state = 'gnaw';
        if (wolf.attackCooldown <= 0) {
          wall.hp -= 4;
          wolf.attackCooldown = CONFIG.wolfAttackCooldownSec;
          G.particles.push({ kind: 'chip', x: wall.x, y: wall.y - 10, vx: 0, vy: -30, life: 0.5, max: 0.5, color: '#8a5a2b' });
          if (wall.hp <= 0) G.buildings.splice(G.buildings.indexOf(wall), 1);
        }
        continue;
      }
      wolf.targetWall = null;
      const a = Math.atan2(p.y - wolf.y, p.x - wolf.x);
      wolf.x += Math.cos(a) * CONFIG.wolfSpeed * wolf.speedJitter * dt;
      wolf.y += Math.sin(a) * CONFIG.wolfSpeed * wolf.speedJitter * dt;
      if (dPlayer < 44 && wolf.attackCooldown <= 0) {
        wolf.attackCooldown = CONFIG.wolfAttackCooldownSec;
        return { hitPlayer: true, damage: CONFIG.wolfDamage, x: wolf.x, y: wolf.y };
      }
    } else {
      wolf.state = 'stalk';
      const a = Math.atan2(p.y - wolf.y, p.x - wolf.x);
      wolf.x += Math.cos(a) * CONFIG.wolfSpeed * 0.35 * dt;
      wolf.y += Math.sin(a) * CONFIG.wolfSpeed * 0.35 * dt;
    }
    wolf.x = clamp(wolf.x, 30, CONFIG.worldW - 30);
    wolf.y = clamp(wolf.y, 30, CONFIG.worldH - 30);
  }
  return null;
}

export function hurtWolf(G, wolf, damage) {
  wolf.hp -= damage;
  wolf.hurtFlash = 1;
  for (let i = 0; i < 6; i++) {
    G.particles.push({
      kind: 'spark', x: wolf.x, y: wolf.y - 12, vx: range(Math.random, -70, 70),
      vy: range(Math.random, -90, -10), life: 0.5, max: 0.5, color: '#ffb347',
    });
  }
  if (wolf.hp <= 0) {
    G.wolves.splice(G.wolves.indexOf(wolf), 1);
    G.stats.wolvesRepelled += 1;
    G.toasts.push({ text: 'Wolf driven off! The vale is quieter now.', t: 0, dur: 3 });
  }
}
