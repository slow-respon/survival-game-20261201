// Emberfall Vale — Ash, the wanderer. One job: the player's body, movement,
// hunger and health, and the swing of their hand.
import { CONFIG } from './config.js';
import { clamp, dist } from './random.js';

export function createPlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, facing: 1, moving: false,
    hp: 100, maxHp: 100, hunger: 100, maxHunger: 100,
    swing: 0, swingCooldown: 0, hurtFlash: 0, eatFlash: 0,
    hasTorch: false, hasSpear: false, stepPhase: 0,
  };
}

export function updatePlayer(player, input, dt, worldW, worldH, blockers) {
  let mx = 0;
  let my = 0;
  if (input.down('a', 'ArrowLeft')) mx -= 1;
  if (input.down('d', 'ArrowRight')) mx += 1;
  if (input.down('w', 'ArrowUp')) my -= 1;
  if (input.down('s', 'ArrowDown')) my += 1;
  const len = Math.hypot(mx, my) || 1;
  const speed = CONFIG.playerSpeed;
  player.vx = (mx / len) * speed;
  player.vy = (my / len) * speed;
  player.moving = mx !== 0 || my !== 0;
  if (player.moving) {
    player.facing = mx !== 0 ? Math.sign(mx) : player.facing;
    player.stepPhase += dt * 10;
  }

  let nx = clamp(player.x + player.vx * dt, 40, worldW - 40);
  let ny = clamp(player.y + player.vy * dt, 40, worldH - 40);
  // Solid things push back: walls, trees and rocks are not walked through.
  for (const b of blockers) {
    const d = dist(nx, ny, b.x, b.y);
    const min = CONFIG.playerRadius + (b.radius || 24);
    if (d < min && d > 0.01) {
      const push = (min - d) / d;
      nx += (nx - b.x) * push;
      ny += (ny - b.y) * push;
    }
  }
  player.x = nx;
  player.y = ny;

  player.swingCooldown = Math.max(0, player.swingCooldown - dt);
  player.swing = Math.max(0, player.swing - dt * 3.2);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt * 2.4);
  player.eatFlash = Math.max(0, player.eatFlash - dt * 2.4);
}

export function drainHunger(player, dt, isNight) {
  const rate = isNight ? CONFIG.hungerDrainNight : CONFIG.hungerDrainDay;
  player.hunger = Math.max(0, player.hunger - rate * dt);
  if (player.hunger <= 0) {
    // Starving slowly eats health — the vale does not forgive an empty belly.
    player.hp = Math.max(0, player.hp - 2.5 * dt);
  }
}

export function healPlayer(player, dt, amount) {
  if (player.hunger > 25) player.hp = Math.min(player.maxHp, player.hp + amount * dt);
}

export function hurtPlayer(player, amount) {
  player.hp = Math.max(0, player.hp - amount);
  player.hurtFlash = 1;
}

export function eatFood(player, kind) {
  if (kind === 'berry') {
    player.hunger = Math.min(player.maxHunger, player.hunger + CONFIG.berryFood);
  } else if (kind === 'meal') {
    player.hunger = Math.min(player.maxHunger, player.hunger + CONFIG.mealFood);
    player.hp = Math.min(player.maxHp, player.hp + CONFIG.mealHeal);
  }
  player.eatFlash = 1;
}
