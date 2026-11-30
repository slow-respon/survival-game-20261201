// Emberfall Vale — screenshot staging. One job: given ?shot=day|night|camp|dawn
// (and ?seed=), pose the living game into a readable scene using only the
// game's own state, so a screenshot is a real render of real play.
import { CONFIG } from './config.js';
import { createBuilding, addItem } from './craft.js';
import { createWolf } from './creatures.js';
import { createWorld } from './world.js';

export const SHOT_NAMES = ['day', 'night', 'camp', 'dawn'];

export function shotFromUrl() {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('shot');
  const seed = Number.parseInt(q.get('seed') || '7', 10) || 7;
  return { shot: SHOT_NAMES.includes(shot) ? shot : null, seed };
}

export function applyShot(G, shot) {
  // Rebuild the vale from the fixed seed so the shot is reproducible.
  G.world = createWorld(G.seed);
  G.wolves = [];
  G.buildings = [];
  G.particles = [];
  const camp = G.world.camp;
  const p = G.player;
  p.x = camp.x; p.y = camp.y + 30;
  p.hp = 82; p.hunger = 68;
  p.hasTorch = true; p.hasSpear = true;
  G.inv.wood = 12; G.inv.stone = 8; G.inv.fiber = 6; G.inv.berry = 5; G.inv.meal = 2; G.inv.torch = 1; G.inv.spear = 1;

  if (shot === 'day') {
    G.sky.time = 0.24; G.sky.day = 1;
    G.buildings.push(createBuilding('campfire', camp.x - 90, camp.y - 60));
    // A pine mid-chop beside the player, berries in hand.
    const tree = G.world.trees.find((t) => Math.hypot(t.x - p.x, t.y - p.y) < 420);
    if (tree) { tree.hp = 1; p.x = tree.x - 70; p.y = tree.y + 40; p.swing = 0.7; }
    G.toasts = [{ text: 'Day 1 — Gather wood and stone before dark.', t: 0, dur: 99 }];
  } else if (shot === 'night') {
    G.sky.time = 0.74; G.sky.day = 1;
    G.buildings.push(createBuilding('campfire', camp.x - 40, camp.y - 90));
    G.buildings.push(createBuilding('wall', camp.x - 190, camp.y + 30));
    G.buildings.push(createBuilding('wall', camp.x + 150, camp.y + 60));
    const fire = G.buildings[0];
    for (const [dx, dy] of [[-260, -140], [240, -190], [300, 120]]) {
      const w = createWolf(fire.x + dx, fire.y + dy);
      w.state = 'chase';
      G.wolves.push(w);
    }
    p.x = fire.x + 60; p.y = fire.y + 90;
    G.toasts = [{ text: 'Night falls — the ember wolves are circling!', t: 0, dur: 99 }];
  } else if (shot === 'camp') {
    G.sky.time = 0.53; G.sky.day = 2;
    G.buildings.push(createBuilding('campfire', camp.x, camp.y - 40));
    G.buildings.push(createBuilding('shelter', camp.x - 170, camp.y + 60));
    for (const [dx, dy] of [[-120, -120], [120, -120], [-120, 110], [120, 110]]) {
      G.buildings.push(createBuilding('wall', camp.x + dx, camp.y + dy));
    }
    p.x = camp.x + 40; p.y = camp.y + 40;
    G.inv.wood = 24; G.inv.stone = 14; G.inv.fiber = 10; G.inv.berry = 9; G.inv.meal = 3;
    G.stats.built = 6;
    G.toasts = [{ text: 'Day 2 — A camp that holds. Cook, rest, survive.', t: 0, dur: 99 }];
  } else if (shot === 'dawn') {
    G.sky.time = 0.03; G.sky.day = 2;
    G.sky.rain = 0.5; G.sky.rainTarget = 0.5;
    G.buildings.push(createBuilding('campfire', camp.x - 60, camp.y - 70));
    G.buildings.push(createBuilding('shelter', camp.x + 150, camp.y + 40));
    p.x = camp.x + 20; p.y = camp.y + 10;
    p.hp = 64; p.hunger = 41;
    G.stats.wolvesRepelled = 3;
    G.toasts = [{ text: 'Dawn after the long night — you are still here.', t: 0, dur: 99 }];
  }
  // Pose the scene: time stands still, but fire and embers keep dancing.
  G.posed = true;
  G.cam.x = p.x - CONFIG.canvasW / 2;
  G.cam.y = p.y - CONFIG.canvasH / 2;
}
