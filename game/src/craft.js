// Emberfall Vale — inventory, crafting and building. One job: know what the
// player carries, what it can become, and what it can build.
import { CONFIG } from './config.js';

export const ITEMS = {
  wood: { name: 'Wood', color: '#8a5a2b', icon: 'log' },
  stone: { name: 'Stone', color: '#9aa0a8', icon: 'stone' },
  fiber: { name: 'Fibre', color: '#c9b458', icon: 'fiber' },
  berry: { name: 'Berry', color: '#c94f6d', icon: 'berry' },
  meal: { name: 'Roast Berry', color: '#e08a3c', icon: 'meal' },
  torch: { name: 'Torch', color: '#f2b13c', icon: 'torch' },
  spear: { name: 'Spear', color: '#d8d3c0', icon: 'spear' },
};

export const ITEM_ORDER = ['wood', 'stone', 'fiber', 'berry', 'meal', 'torch', 'spear'];

export const RECIPES = {
  torch: { cost: { wood: 2, fiber: 1 }, label: 'Torch', key: '4', hint: 'Light that follows you' },
  spear: { cost: { wood: 3, stone: 2 }, label: 'Spear', key: '5', hint: '3 damage, longer reach' },
  meal: { cost: { berry: 2 }, label: 'Roast Berries', key: '6', hint: 'Cook at a campfire', needsFire: true },
};

export const BUILDINGS = {
  campfire: { cost: { wood: 5, stone: 3 }, label: 'Campfire', key: '1', hint: 'Light, warmth, cooking' },
  wall: { cost: { wood: 4 }, label: 'Palisade', key: '2', hint: 'Wolves chew through it' },
  shelter: { cost: { wood: 8, fiber: 4 }, label: 'Shelter', key: '3', hint: 'Rest and heal inside' },
};

export function createInventory() {
  return { wood: 0, stone: 0, fiber: 0, berry: 0, meal: 0, torch: 0, spear: 0 };
}

export function addItem(inv, kind, n) {
  inv[kind] = (inv[kind] || 0) + n;
}

export function canAfford(inv, cost) {
  return Object.entries(cost).every(([k, v]) => (inv[k] || 0) >= v);
}

export function payCost(inv, cost) {
  if (!canAfford(inv, cost)) return false;
  for (const [k, v] of Object.entries(cost)) inv[k] -= v;
  return true;
}

export function createBuilding(kind, x, y) {
  const base = { kind, x, y, built: 0 };
  if (kind === 'campfire') return { ...base, radius: 26, light: CONFIG.campfireLight, flame: 0 };
  if (kind === 'wall') return { ...base, radius: 26, hp: CONFIG.wallHp, maxHp: CONFIG.wallHp };
  return { ...base, radius: 52 }; // shelter
}

export function buildingAt(buildings, x, y, radius) {
  return buildings.some((b) => Math.hypot(b.x - x, b.y - y) < b.radius + radius);
}

export function nearCampfire(buildings, x, y) {
  return buildings.some((b) => b.kind === 'campfire' && Math.hypot(b.x - x, b.y - y) < 150);
}

export function nearShelter(buildings, x, y) {
  return buildings.some((b) => b.kind === 'shelter' && Math.hypot(b.x - x, b.y - y) < 90);
}
