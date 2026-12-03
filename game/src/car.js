// STORMBREAK GP — car physics and handling per car.
// A car lives on the circuit: track distance, lateral offset from the
// centreline and speed. Throttle and brake change speed; steering moves the
// car across the road. A corner has a safe speed from its curvature: enter
// too fast and the car slides wide, lays skid marks and bleeds speed. Each
// car model bends those numbers differently through its grip and handling.

import { kmhToPx, WET_GRIP } from './config.js';
import { pointAt, cornerLimitAt, wrapDist, HALF_WIDTH } from './track.js';

export function makeCar(track, spec, startS, gridSlot) {
  return {
    spec,
    s: startS - 26 - gridSlot * 46,
    lat: (gridSlot % 2 === 0 ? -1 : 1) * 24,
    speed: 0,
    topPx: kmhToPx(spec.topKmh),
    accel: spec.accel,
    grip: spec.grip,
    handling: spec.handling,
    lap: 1,
    lapStart: 0,
    lastLap: null,
    bestLap: null,
    finished: false,
    finishTime: null,
    sliding: false,
    offTrack: false,
    steer: 0,
    tilt: 0,
    slipstream: false,
    grades: [],
    brakedInZone: false,
    zoneEntrySpeed: null,
    skid: [],
    smoke: [],
  };
}

export function carPosition(track, car) {
  const p = pointAt(track, car.s);
  return {
    x: p.x + p.nx * car.lat,
    y: p.y + p.ny * car.lat,
    angle: p.angle + car.tilt,
    tx: p.tx, ty: p.ty,
  };
}

export function carKmh(car) {
  return car.speed / 0.55;
}

// One physics step for the player car. input: { throttle, brake, steer }.
// weatherGrip is 1 on dry road, WET_GRIP inside the rain band.
export function stepPlayer(track, car, input, dt, weatherGrip, now) {
  const limit = cornerLimitAt(track, car.s + 30, car.topPx) * car.grip * weatherGrip;
  car.limit = limit;
  const topNow = car.topPx * (car.slipstream ? 1.06 : 1); // drafting: +12 km/h
  if (input.throttle) car.speed += car.accel * dt * (car.speed < topNow ? 1 : 0.2);
  if (input.brake) car.speed -= 150 * dt;
  car.speed -= car.speed * 0.12 * dt; // rolling drag
  if (car.speed < 0) car.speed = 0;
  if (car.speed > topNow) car.speed = topNow;

  // Steering: across the road, faster when the car is moving, eased by handling.
  const steerRate = 150 * car.handling * Math.min(1, car.speed / 60 + 0.25);
  car.steer = input.steer;
  car.lat += input.steer * steerRate * dt;
  car.tilt += ((input.steer * 0.22) - car.tilt) * Math.min(1, dt * 8);

  // Corner overspeed: the car slides toward the outside of the bend.
  const p = pointAt(track, car.s);
  if (car.speed > limit * 1.04 && car.speed > 45) {
    car.sliding = true;
    const side = p.curv > 0 ? 1 : -1;
    // Outside of the bend is the side the centre of curvature is not on.
    car.lat += side * (car.speed - limit) * 0.55 * dt;
    car.speed -= (car.speed - limit) * 0.9 * dt;
    const pos = carPosition(track, car);
    car.skid.push({ x: pos.x, y: pos.y, a: 0.5, t: now });
    car.smoke.push({ x: pos.x, y: pos.y, r: 9 + Math.random() * 6, a: 0.5 });
    if (car.skid.length > 90) car.skid.shift();
    if (car.smoke.length > 40) car.smoke.shift();
  } else {
    car.sliding = false;
  }

  car.offTrack = Math.abs(car.lat) > HALF_WIDTH + 4;
  if (car.offTrack) car.speed -= car.speed * 0.55 * dt;
  if (Math.abs(car.lat) > HALF_WIDTH + 26) car.lat = Math.sign(car.lat) * (HALF_WIDTH + 26);

  car.s = wrapDist(track, car.s + car.speed * dt);
  for (const s of car.skid) s.a *= (1 - dt * 0.12);
  for (const p of car.smoke) { p.a *= (1 - dt * 0.9); p.r += dt * 22; }
  car.smoke = car.smoke.filter((p) => p.a > 0.02);
  return car;
}

// Grade a corner entry: how close the entry speed was to the corner's ideal.
export function gradeCorner(entrySpeed, ideal) {
  const r = entrySpeed / Math.max(ideal, 1);
  if (r <= 1.04) return 'S';
  if (r <= 1.14) return 'A';
  if (r <= 1.30) return 'B';
  return 'C';
}
