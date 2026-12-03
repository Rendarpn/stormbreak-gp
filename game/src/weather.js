// STORMBREAK GP — moving rain band and wet grip.
// A band of heavy rain sweeps slowly across the circuit. Road inside the
// band is wet: grip drops, the asphalt darkens, and the sector is marked
// WET. The band never sits still, so the wet sectors move through the race
// and a dry racing line can turn treacherous mid-lap.

import { WET_GRIP } from './config.js';

export function makeWeather() {
  return {
    bandX: 300, bandW: 260, dir: 1, speed: 26,
    drops: [],
    time: 0,
  };
}

export function stepWeather(w, dt, width) {
  w.time += dt;
  w.bandX += w.dir * w.speed * dt;
  if (w.bandX > width - 140) { w.bandX = width - 140; w.dir = -1; }
  if (w.bandX < 40) { w.bandX = 40; w.dir = 1; }
  return w;
}

// Grip factor at a road position: wet inside the band, dry outside it.
export function gripAt(w, x) {
  const inBand = x > w.bandX && x < w.bandX + w.bandW;
  return inBand ? WET_GRIP : 1;
}

export function isWet(w, x) {
  return x > w.bandX && x < w.bandX + w.bandW;
}

// Rain streaks for the frame: slanted, faint, part of the atmosphere rather
// than lines pasted on top of the scene.
export function rainDrops(w, width, height, count) {
  const drops = [];
  for (let i = 0; i < count; i++) {
    const seed = (i * 7919 + Math.floor(w.time * 60)) % 100000;
    const rx = (seed * 37.7) % width;
    const ry = (seed * 91.3 + w.time * 520) % height;
    drops.push({ x: rx, y: ry, len: 14 + (seed % 16), a: 0.05 + (seed % 10) / 100 });
  }
  return drops;
}
