// Emberfall Vale — sky, weather and the drifting world. One job: the
// day-night rhythm, the ash on the wind, the rain, and the fireflies.
import { CONFIG } from './config.js';
import { range } from './random.js';

export function createSky() {
  return {
    time: 0.1, // 0..1 across one day: dawn, day, dusk, night
    day: 1,
    rain: 0, // 0 dry .. 1 downpour
    rainTarget: 0,
    rainTimer: 40,
    fog: 0,
    embers: [],
    fireflies: [],
    rainDrops: [],
  };
}

export function isNight(sky) {
  return sky.time >= CONFIG.nightStart && sky.time < CONFIG.nightEnd;
}

export function isDawn(sky) {
  return sky.time < CONFIG.dawnEnd || sky.time >= CONFIG.nightEnd;
}

// 0 = pitch dark, 1 = full daylight. Drives the lighting overlay.
export function daylight(sky) {
  const t = sky.time;
  if (t < CONFIG.dawnEnd) return 0.25 + (t / CONFIG.dawnEnd) * 0.75;
  if (t < CONFIG.duskStart) return 1;
  if (t < CONFIG.nightStart) return 1 - ((t - CONFIG.duskStart) / (CONFIG.nightStart - CONFIG.duskStart)) * 0.8;
  if (t < CONFIG.nightEnd) return 0.2;
  return 0.2 + ((t - CONFIG.nightEnd) / (1 - CONFIG.nightEnd)) * 0.05;
}

export function updateSky(sky, dt, rng) {
  sky.time += dt / CONFIG.dayLengthSec;
  if (sky.time >= 1) {
    sky.time -= 1;
    sky.day += 1;
  }
  sky.rainTimer -= dt;
  if (sky.rainTimer <= 0) {
    sky.rainTimer = range(rng, 35, 80);
    sky.rainTarget = rng() < 0.3 ? range(rng, 0.4, 1) : 0;
  }
  sky.rain += (sky.rainTarget - sky.rain) * dt * 0.4;
  sky.fog = isDawn(sky) ? 0.5 : 0.12;

  // Embers ride the wind all day; fireflies only after dark.
  if (sky.embers.length < 60 && rng() < 0.5) {
    sky.embers.push({ x: range(rng, 0, CONFIG.canvasW), y: range(rng, -10, CONFIG.canvasH), vx: range(rng, 8, 30), vy: range(rng, 4, 16), s: range(rng, 1, 2.6), a: range(rng, 0.3, 0.8) });
  }
  for (const e of sky.embers) {
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (e.x > CONFIG.canvasW + 10 || e.y > CONFIG.canvasH + 10) { e.x = -10; e.y = range(rng, -10, CONFIG.canvasH * 0.5); }
  }
  if (isNight(sky) && sky.fireflies.length < 26 && rng() < 0.3) {
    sky.fireflies.push({ x: range(rng, 0, CONFIG.canvasW), y: range(rng, 0, CONFIG.canvasH), p: range(rng, 0, 6.28), s: range(rng, 0.5, 1.4) });
  }
  if (!isNight(sky)) sky.fireflies.length = 0;
  for (const f of sky.fireflies) {
    f.p += dt * f.s;
    f.x += Math.sin(f.p * 0.7) * 12 * dt;
    f.y += Math.cos(f.p * 0.5) * 10 * dt;
  }
  if (sky.rain > 0.05) {
    for (let i = 0; i < 3; i++) {
      sky.rainDrops.push({ x: range(rng, 0, CONFIG.canvasW), y: -10, v: range(rng, 500, 700) });
    }
  }
  for (const d of sky.rainDrops) d.y += d.v * dt;
  sky.rainDrops = sky.rainDrops.filter((d) => d.y < CONFIG.canvasH + 10);
}
