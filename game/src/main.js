// STORMBREAK GP — race loop and state.
// The game runs as a small state machine: menu, start lights, racing,
// results. Each frame steps the weather, the player car, the seven rivals
// and the lap, braking and slipstream systems, then paints the scene and
// the HUD. Shot states for the screenshots are staged in shots.js.

import { CARS, CAR_ORDER, TRACKS, POINTS, RACE_LAPS, SLIPSTREAM_BONUS_KMH, formatTime, kmhToPx } from './config.js';
import { buildTrack, wrapDist } from './track.js';
import { makeCar, stepPlayer, carKmh, gradeCorner, carPosition } from './car.js';
import { makeRivals, stepRival, rankField, progressOf } from './ai.js';
import { makeWeather, stepWeather, gripAt, isWet } from './weather.js';
import { makeInput, attachInput, pollInput, consumePress, endFrame } from './input.js';
import { makeBackdrop, makeTrackLayer, drawScene } from './render.js';
import { loadAssets } from './assets.js';
import { drawHud, drawResults, drawMenu } from './hud.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const WORLD_W = 1280;
const WORLD_H = 800;

function fitCanvas() {
  canvas.width = WORLD_W;
  canvas.height = WORLD_H;
}

function newRace(carKey, trackKind) {
  const track = buildTrack(trackKind);
  const weather = makeWeather();
  const player = makeCar(track, CARS[carKey], track.startS, 7);
  player.name = 'YOU';
  const rivals = makeRivals(track, track.startS);
  const cars = [player, ...rivals];
  return {
    phase: 'menu',
    time: 0,
    raceTime: 0,
    countdownT: 0,
    flash: 0,
    nextFlash: 6 + Math.random() * 8,
    track, trackKind, carKey,
    carSpecs: CARS,
    weather,
    player, rivals, cars,
    ranking: rankField(track, player, rivals),
    banner: null,
    results: null,
    frozen: false,
    prevOff: new Map(cars.map((c) => [c, (((c.s - track.startS) % track.length) + track.length) % track.length])),
    distSinceCross: new Map(cars.map((c) => [c, 0])),
    lapStart: 0,
    zoneArmed: null,
    gradedCorners: new Set(),
  };
}

let state = newRace('COMET', 'TEMPEST');
let layers = null;
const input = attachInput(makeInput());

function rebuildTrack(kind) {
  state = newRace(state.carKey, kind);
  layers = { backdrop: layers.backdrop, trackLayer: makeTrackLayer(state.track) };
}

function startCountdown() {
  state.phase = 'countdown';
  state.countdownT = 0;
  state.raceTime = 0;
  state.lapStart = 0;
}

function progressOfCar(car) {
  return progressOf(state.track, car);
}

// Offset along the current lap only, for systems whose zones are stored
// as offsets (corners, braking zones, the start line itself).
function offsetOf(car) {
  const L = state.track.length;
  return (((car.s - state.track.startS) % L) + L) % L;
}

function checkLap(car) {
  const L = state.track.length;
  // Crossing detection uses the offset along the lap only: the total
  // progress includes (lap - 1) * L, which grows past the line window
  // after the first lap and would never fire again.
  const off = offsetOf(car);
  const prevOff = state.prevOff.get(car) ?? off;
  const delta = (off - prevOff + L) % L;
  const travelled = (state.distSinceCross.get(car) || 0) + delta;
  state.distSinceCross.set(car, travelled);
  state.prevOff.set(car, off);
  // Distance travelled since the last counted crossing: the grid sits
  // behind the start line, so the first crossing after GO is not a lap.
  if (prevOff > L - 120 && off < 120 && travelled > L * 0.75) {
    state.distSinceCross.set(car, 0);
    const lapTime = state.raceTime - state.lapStart;
    if (car === state.player) {
      state.player.lastLap = lapTime;
      if (!state.player.bestLap || lapTime < state.player.bestLap) state.player.bestLap = lapTime;
      state.player.lap += 1;
      state.lapStart = state.raceTime;
      if (state.player.lap > RACE_LAPS) finishRace();
    } else {
      car.lap += 1;
      if (car.lap > RACE_LAPS && !car.finished) {
        car.finished = true;
        car.finishTime = state.raceTime;
      }
    }
  }
}

function checkCorners() {
  const p = state.player;
  const prog = offsetOf(p);
  const L = state.track.length;
  for (const corner of state.track.corners) {
    const entryProg = (((corner.entryS - state.track.startS) % L) + L) % L;
    const key = corner.name;
    if (state.gradedCorners.has(key)) continue;
    const prev = state.prevProgPlayer ?? prog;
    if (prev < entryProg && prog >= entryProg && prog - prev < 200) {
      const entryKmh = carKmh(p);
      const idealKmh = corner.ideal / 0.55;
      const grade = gradeCorner(p.speed, corner.ideal);
      p.grades.push({ name: corner.name, grade, entryKmh, idealKmh });
      if (state.zoneArmed === corner.name && grade === 'S') {
        state.banner = { text: 'PERFECT BRAKE', sub: `${corner.name}  •  GRADE S`, until: state.time + 2.2 };
      }
      state.gradedCorners.add(key);
      state.zoneArmed = null;
    }
  }
  state.prevProgPlayer = prog;
}

function checkBrakeZones() {
  const p = state.player;
  const prog = offsetOf(p);
  const L = state.track.length;
  for (const zone of state.track.brakeZones) {
    const from = (((zone.from - state.track.startS) % L) + L) % L;
    const to = (((zone.to - state.track.startS) % L) + L) % L;
    const inside = from < to ? (prog >= from && prog <= to) : (prog >= from || prog <= to);
    if (inside && input.brake) state.zoneArmed = zone.name;
  }
}

function checkSlipstream() {
  const p = state.player;
  const pp = progressOfCar(p);
  p.slipstream = false;
  for (const r of state.rivals) {
    const rp = progressOfCar(r);
    const gap = rp - pp;
    if (gap > 0 && gap < 130 && Math.abs(r.lat - p.lat) < 36) {
      p.slipstream = true;
      break;
    }
  }
}

function finishRace() {
  state.phase = 'finished';
  state.player.finished = true;
  state.player.finishTime = state.raceTime;
  const ranking = rankField(state.track, state.player, state.rivals);
  const winner = ranking[0];
  state.results = ranking.map((r) => {
    let t;
    if (r.car.finished && r.car.finishTime) t = formatTime(r.car.finishTime);
    else if (r.isPlayer) t = formatTime(state.raceTime);
    else t = `+${((winner.progress - r.progress) * 0.011).toFixed(2)}s`;
    return { place: r.place, name: r.name, isPlayer: r.isPlayer, time: t, points: POINTS[r.place - 1] };
  });
}

function update(dt) {
  state.time += dt;
  stepWeather(state.weather, dt, WORLD_W);
  // Lightning: a rare soft flash across the whole scene.
  state.nextFlash -= dt;
  if (state.nextFlash <= 0) {
    state.flash = 1;
    state.nextFlash = 7 + Math.random() * 9;
  }
  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.4);

  if (state.phase === 'menu') {
    if (consumePress(input, 'car1')) state.carKey = 'COMET';
    if (consumePress(input, 'car2')) state.carKey = 'FALCON';
    if (consumePress(input, 'car3')) state.carKey = 'BADGER';
    if (consumePress(input, 'track')) {
      rebuildTrack(state.trackKind === 'TEMPEST' ? 'SQUALL' : 'TEMPEST');
    }
    if (consumePress(input, 'enter')) {
      state = newRace(state.carKey, state.trackKind);
      layers.trackLayer = makeTrackLayer(state.track);
      startCountdown();
    }
    // Gentle idle roll on the grid so the menu scene is alive.
    for (const c of state.cars) c.s = wrapDist(state.track, c.s + 2 * dt);
    state.ranking = rankField(state.track, state.player, state.rivals);
    return;
  }

  if (state.phase === 'countdown') {
    state.countdownT += dt;
    if (state.countdownT >= 2.4) {
      state.phase = 'racing';
      state.raceTime = 0;
      state.lapStart = 0;
    }
    return;
  }

  if (state.phase === 'racing') {
    state.raceTime += dt;
    pollInput(input);
    // Wet grip at the player's actual position on the road.
    const wetGrip = gripAt(state.weather, playerWorldX());
    stepPlayer(state.track, state.player, input, dt, wetGrip, state.time);
    const pp = progressOfCar(state.player);
    for (const r of state.rivals) {
      stepRival(state.track, r, pp, dt, gripAt(state.weather, rivalWorldX(r)));
    }
    checkBrakeZones();
    checkCorners();
    checkSlipstream();
    for (const c of state.cars) checkLap(c);
    state.ranking = rankField(state.track, state.player, state.rivals);
    return;
  }

  if (state.phase === 'finished') {
    if (consumePress(input, 'restart')) {
      state = newRace(state.carKey, state.trackKind);
      layers.trackLayer = makeTrackLayer(state.track);
      startCountdown();
    }
  }
}

function playerWorldX() {
  return carPosition(state.track, state.player).x;
}
function rivalWorldX(r) {
  return carPosition(state.track, r).x;
}

function draw() {
  ctx.clearRect(0, 0, WORLD_W, WORLD_H);
  drawScene(ctx, state, layers);
  if (state.phase === 'menu') drawMenu(ctx, state);
  else if (state.phase === 'finished') drawResults(ctx, state);
  else drawHud(ctx, state);
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  if (!state.frozen) update(dt);
  else state.time += dt;
  draw();
  window.__STORMBREAK_READY__ = true;
  endFrame(input);
  requestAnimationFrame(frame);
}

canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * WORLD_W;
  const y = ((e.clientY - rect.top) / rect.height) * WORLD_H;
  if (state.phase !== 'menu') return;
  const cars = ['COMET', 'FALCON', 'BADGER'];
  cars.forEach((name, i) => {
    const cx = 340 + i * 300;
    if (x > cx - 130 && x < cx + 130 && y > 300 && y < 450) state.carKey = name;
  });
  if (y > 500 && y < 620) {
    state = newRace(state.carKey, state.trackKind);
    layers.trackLayer = makeTrackLayer(state.track);
    startCountdown();
  }
});

fitCanvas();
window.addEventListener('resize', fitCanvas);
window.__STORMBREAK__ = {
  get state() { return state; },
  newRace: (car, track) => {
    state = newRace(car, track);
    layers.trackLayer = makeTrackLayer(state.track);
    startCountdown();
  },
};
// The painted sprites load first; only then do the backdrop, the track
// layer and the staged screenshot state get built, so the first frame the
// player or a screenshot ever sees already has the paintings in it.
loadAssets().then(() => {
  layers = { backdrop: makeBackdrop(), trackLayer: makeTrackLayer(state.track) };
  applyShot(state, (next) => {
    state = next;
    layers.trackLayer = makeTrackLayer(state.track);
  });
  requestAnimationFrame(frame);
});
