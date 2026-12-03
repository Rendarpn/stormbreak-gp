// STORMBREAK GP — rival drivers and the rubber band.
// Seven AI cars share the circuit with the player. Each one chases its own
// corner speed with a skill factor, follows a weaving racing line, and is
// pulled back toward the player whenever the field spreads too far, so the
// race stays close for all three laps instead of stringing out.

import { RUBBER_BAND_GAP } from './config.js';
import { pointAt, cornerLimitAt, wrapDist } from './track.js';
import { makeCar, carKmh } from './car.js';

export function makeRivals(track, startS) {
  const rivals = [];
  const names = ['VEX', 'MARA', 'JUNO', 'KETTLE', 'ORIN', 'SABLE', 'PIKE'];
  const cars = ['FALCON', 'BADGER', 'COMET', 'FALCON', 'BADGER', 'COMET', 'FALCON'];
  const skill = [0.99, 0.97, 0.96, 0.94, 0.93, 0.91, 0.90];
  const specs = {
    COMET: { name: 'COMET', topKmh: 212, accel: 60, grip: 0.88, handling: 0.94, body: '#c98a2e', bodyDark: '#7a5316', bodyLight: '#e8b25e', wing: '#8a5f1c' },
    FALCON: { name: 'FALCON', topKmh: 200, accel: 57, grip: 1.0, handling: 1.0, body: '#a33327', bodyDark: '#5f1d15', bodyLight: '#d25a44', wing: '#6e211a' },
    BADGER: { name: 'BADGER', topKmh: 188, accel: 53, grip: 1.16, handling: 1.1, body: '#2e7f7a', bodyDark: '#174844', bodyLight: '#5fb3a8', wing: '#1d5753' },
  };
  for (let i = 0; i < 7; i++) {
    const car = makeCar(track, specs[cars[i]], startS, i);
    car.name = names[i];
    car.skill = skill[i];
    car.phase = i * 1.7;
    car.topPx = car.topPx * 0.99;
    rivals.push(car);
  }
  return rivals;
}

export function stepRival(track, car, playerProgress, dt, weatherGrip) {
  const limit = cornerLimitAt(track, car.s + 40, car.topPx) * car.grip * weatherGrip;
  let target = Math.min(car.topPx * car.skill, limit * 0.99);
  // Rubber band: a rival far behind the player gains pace, one far ahead
  // eases off, so the eight-car field never strings out.
  const gap = playerProgress - (car.lap * track.length + car.s);
  if (gap > RUBBER_BAND_GAP) target *= 1.07;
  else if (gap < -RUBBER_BAND_GAP * 1.5) target *= 0.94;
  if (car.speed < target) car.speed += car.accel * dt;
  else car.speed -= 90 * dt;
  if (car.speed < 0) car.speed = 0;
  // Weaving racing line: each rival holds its own lane through the bends.
  const line = Math.sin(car.s * 0.004 + car.phase) * 22;
  car.lat += (line - car.lat) * Math.min(1, dt * 1.6);
  car.tilt = Math.sin(car.s * 0.004 + car.phase + 0.6) * 0.05;
  car.s = wrapDist(track, car.s + car.speed * dt);
  return car;
}

// Total race progress of a car, for positions and the timing tower.
export function progressOf(track, car) {
  return (car.lap - 1) * track.length + (car.s - track.startS + track.length) % track.length;
}

export function rankField(track, player, rivals) {
  const all = [{ car: player, isPlayer: true, name: 'YOU' }, ...rivals.map((r) => ({ car: r, isPlayer: false, name: r.name }))];
  for (const e of all) e.progress = progressOf(track, e.car);
  all.sort((a, b) => b.progress - a.progress);
  all.forEach((e, i) => { e.place = i + 1; });
  return all;
}
