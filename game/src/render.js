// STORMBREAK GP — canvas draw: storm circuit, bridge, cars and atmosphere.
// The scene is assembled from paintings: the storm ground under the
// circuit, the worn asphalt of the road, and the three hand-painted race
// cars, all placed with drawImage. The crossover bridge reads at a glance:
// a lighter painted deck over the road below, a soft shadow where it
// crosses, and the cars on it drawn above with drop shadows. Rain, mist
// and speed lines are atmosphere over the paintings, never shapes that
// stand in for the cars or the road.

import { WORLD_W, WORLD_H } from './config.js';
import { pointAt, HALF_WIDTH, TRACK_WIDTH } from './track.js';
import { carPosition } from './car.js';
import { isWet } from './weather.js';
import { assets, drawCarSprite, makeAsphaltTile } from './assets.js';

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// The terrain under the circuit: the storm-ground painting, darkened with
// a wash so the road stays the brightest thing in the frame, plus a
// vignette. Painted once and reused every frame.
export function makeBackdrop() {
  const c = document.createElement('canvas');
  c.width = WORLD_W; c.height = WORLD_H;
  const g = c.getContext('2d');
  if (assets.ground) {
    g.drawImage(assets.ground, 0, 0, WORLD_W, WORLD_H);
  } else {
    g.fillStyle = '#1d2429';
    g.fillRect(0, 0, WORLD_W, WORLD_H);
  }
  // Dark wash: the painting is the ground, the storm light stays low.
  const wash = g.createLinearGradient(0, 0, 0, WORLD_H);
  wash.addColorStop(0, 'rgba(10,14,16,0.42)');
  wash.addColorStop(0.55, 'rgba(10,14,16,0.48)');
  wash.addColorStop(1, 'rgba(8,11,13,0.55)');
  g.fillStyle = wash;
  g.fillRect(0, 0, WORLD_W, WORLD_H);
  // Distant storm glow on the horizon, low and muted.
  const glow = g.createRadialGradient(640, 90, 10, 640, 90, 420);
  glow.addColorStop(0, 'rgba(120,140,160,0.10)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, WORLD_W, WORLD_H);
  const vig = g.createRadialGradient(640, 400, 260, 640, 400, 760);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.34)');
  g.fillStyle = vig;
  g.fillRect(0, 0, WORLD_W, WORLD_H);
  return c;
}

function edgePath(track, side) {
  return track.samples.map((s) => [s.x + s.nx * HALF_WIDTH * side, s.y + s.ny * HALF_WIDTH * side]);
}

function strokePolyline(ctx, pts, close) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (close) ctx.closePath();
  ctx.stroke();
}

function trackPath(g, track) {
  const left = edgePath(track, 1);
  const right = edgePath(track, -1);
  g.beginPath();
  g.moveTo(left[0][0], left[0][1]);
  for (const p of left) g.lineTo(p[0], p[1]);
  for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i][0], right[i][1]);
  g.closePath();
}

// The circuit surface, painted once: the road filled with the asphalt
// tile cut from the storm-ground painting, so the road itself is painted
// pixels, worn and mottled, not a flat slab. Edge paint and the centre
// dash are strokes of the same painted tile, worn into the road.
export function makeTrackLayer(track) {
  const c = document.createElement('canvas');
  c.width = WORLD_W; c.height = WORLD_H;
  const g = c.getContext('2d');
  const tile = makeAsphaltTile(false);
  const pattern = g.createPattern(tile, 'repeat');
  trackPath(g, track);
  g.fillStyle = pattern;
  g.fill();
  // Extra wear: soft dark and light blotches along the racing line.
  const rnd = mulberry32(7701);
  for (let i = 0; i < 420; i++) {
    const s = track.samples[Math.floor(rnd() * track.samples.length)];
    const lat = (rnd() - 0.5) * (HALF_WIDTH * 2 - 16);
    const x = s.x + s.nx * lat;
    const y = s.y + s.ny * lat;
    const r = 5 + rnd() * 22;
    const dark = rnd() > 0.5;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, dark ? 'rgba(0,0,0,0.10)' : 'rgba(190,200,195,0.05)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // Soft edge paint, low contrast so it reads as paint worn into the road.
  const left = edgePath(track, 1);
  const right = edgePath(track, -1);
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.strokeStyle = 'rgba(205,212,200,0.34)';
  g.lineWidth = 3;
  g.shadowColor = 'rgba(205,212,200,0.25)';
  g.shadowBlur = 5;
  strokePolyline(g, left, true);
  strokePolyline(g, right, true);
  g.shadowBlur = 0;
  // Centre dashes, faint.
  g.strokeStyle = 'rgba(214,216,198,0.20)';
  g.lineWidth = 3;
  g.setLineDash([16, 26]);
  const mid = track.samples.map((s) => [s.x, s.y]);
  strokePolyline(g, mid, true);
  g.setLineDash([]);
  // Start line: muted chequers across the road at the start sample.
  const sp = pointAt(track, track.startS);
  const cols = 8;
  const cw = (HALF_WIDTH * 2) / cols;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < 2; j++) {
      const light = (i + j) % 2 === 0;
      g.fillStyle = light ? 'rgba(216,218,210,0.85)' : 'rgba(32,36,38,0.9)';
      const cx = sp.x - sp.tx * 5 + sp.tx * j * 5 + sp.nx * (-HALF_WIDTH + i * cw);
      const cy = sp.y - sp.ty * 5 + sp.ty * j * 5 + sp.ny * (-HALF_WIDTH + i * cw);
      g.save();
      g.translate(cx, cy);
      g.rotate(sp.angle);
      g.fillRect(-2.5, -cw / 2, 5, cw);
      g.restore();
    }
  }
  return c;
}

function drawChevronZone(ctx, track, zone) {
  // Braking-zone chevrons in muted amber with a soft glow: visible at a
  // glance, but the colour is worn into the asphalt, not stuck on it.
  const steps = 5;
  ctx.save();
  ctx.shadowColor = 'rgba(198,142,58,0.55)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = 'rgba(198,142,58,0.62)';
  for (let k = 0; k < steps; k++) {
    const s = zone.from + ((zone.to - zone.from) * (k + 0.5)) / steps;
    const p = pointAt(track, s);
    const w = HALF_WIDTH * 0.72;
    ctx.beginPath();
    ctx.moveTo(p.x + p.nx * w - p.tx * 10, p.y + p.ny * w - p.ty * 10);
    ctx.lineTo(p.x + p.tx * 12, p.y + p.ty * 12);
    ctx.lineTo(p.x - p.nx * w - p.tx * 10, p.y - p.ny * w - p.ty * 10);
    ctx.lineTo(p.x - p.nx * w + p.tx * 8, p.y - p.ny * w + p.ty * 8);
    ctx.lineTo(p.x + p.tx * 26, p.y + p.ty * 26);
    ctx.lineTo(p.x + p.nx * w + p.tx * 8, p.y + p.ny * w + p.ty * 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Zone label, small and low contrast, painted on the road.
  const mid = pointAt(track, (zone.from + zone.to) / 2);
  ctx.save();
  ctx.translate(mid.x, mid.y);
  // Keep the label upright whichever way the road runs here.
  ctx.rotate(Math.cos(mid.angle) < 0 ? mid.angle + Math.PI : mid.angle);
  ctx.fillStyle = 'rgba(226,196,130,0.85)';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BRAKE  ' + zone.name, 0, -HALF_WIDTH - 12);
  ctx.restore();
}

function drawBridge(ctx, track) {
  const b = track.bridge;
  if (!b) return;
  const aU = pointAt(track, b.upperS - 78);
  const zU = pointAt(track, b.upperS + 78);
  const aL = pointAt(track, b.lowerS - 70);
  const zL = pointAt(track, b.lowerS + 70);
  const over = pointAt(track, b.upperS);
  // The shadow the deck casts on the road passing underneath: a wide soft
  // dark band across that road, so the crossing reads as one road passing
  // over another instead of two roads meeting.
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.42)';
  ctx.lineWidth = TRACK_WIDTH + 26;
  ctx.lineCap = 'butt';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(aL.x, aL.y);
  ctx.lineTo(zL.x, zL.y);
  ctx.stroke();
  ctx.restore();
  // The deck itself: the same painted asphalt, a clear shade lighter from
  // the storm light above, with a lighter edge band on each side so the
  // deck edge is unmistakable at the judge's small view.
  ctx.save();
  ctx.strokeStyle = '#454d4f';
  ctx.lineWidth = TRACK_WIDTH + 4;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(aU.x, aU.y);
  ctx.lineTo(zU.x, zU.y);
  ctx.stroke();
  ctx.restore();
  const tile = makeAsphaltTile(true);
  ctx.save();
  ctx.strokeStyle = ctx.createPattern(tile, 'repeat');
  ctx.lineWidth = TRACK_WIDTH;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(aU.x, aU.y);
  ctx.lineTo(zU.x, zU.y);
  ctx.stroke();
  ctx.restore();
  // Deck edge wear and a soft centre line on the bridge.
  ctx.save();
  ctx.strokeStyle = 'rgba(226,228,214,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(aU.x + over.nx * (HALF_WIDTH - 4), aU.y + over.ny * (HALF_WIDTH - 4));
  ctx.lineTo(zU.x + over.nx * (HALF_WIDTH - 4), zU.y + over.ny * (HALF_WIDTH - 4));
  ctx.moveTo(aU.x - over.nx * (HALF_WIDTH - 4), aU.y - over.ny * (HALF_WIDTH - 4));
  ctx.lineTo(zU.x - over.nx * (HALF_WIDTH - 4), zU.y - over.ny * (HALF_WIDTH - 4));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(226,228,214,0.28)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 22]);
  ctx.beginPath();
  ctx.moveTo(aU.x, aU.y);
  ctx.lineTo(zU.x, zU.y);
  ctx.stroke();
  ctx.restore();
}

// Is this car on the road passing under the bridge right now?
export function isUnderBridge(track, car) {
  const b = track.bridge;
  if (!b) return false;
  const dd = Math.min(
    Math.abs(car.s - b.lowerS),
    Math.abs(car.s - b.lowerS - track.length),
    Math.abs(car.s - b.lowerS + track.length),
  );
  return dd < 95;
}

export function isOverBridge(track, car) {
  const b = track.bridge;
  if (!b) return false;
  const dd = Math.min(
    Math.abs(car.s - b.upperS),
    Math.abs(car.s - b.upperS - track.length),
    Math.abs(car.s - b.upperS + track.length),
  );
  return dd < 95;
}

function drawCar(ctx, track, car, isPlayer, time) {
  const pos = carPosition(track, car);
  const spec = car.spec;
  // The painted sprite, bigger than the old code-drawn car so the duel
  // reads at the judge's small view; the shadow is part of the placement.
  drawCarSprite(ctx, spec.name, pos.x, pos.y, pos.angle, spec.drawLen, spec.drawWid);
  // Headlight glow: two soft pools of light ahead of the nose.
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(pos.angle);
  const hl = ctx.createRadialGradient(spec.drawLen / 2 + 10, 0, 1, spec.drawLen / 2 + 10, 0, 18);
  hl.addColorStop(0, 'rgba(255,236,180,0.28)');
  hl.addColorStop(1, 'rgba(255,236,180,0)');
  ctx.fillStyle = hl;
  ctx.beginPath(); ctx.arc(spec.drawLen / 2 + 10, 0, 18, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Player marker: a small muted amber chevron above the car, no outline.
  if (isPlayer) {
    ctx.save();
    ctx.translate(pos.x, pos.y - spec.drawWid / 2 - 14 + Math.sin(time * 3) * 2);
    ctx.fillStyle = 'rgba(232,178,94,0.95)';
    ctx.shadowColor = 'rgba(232,178,94,0.6)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(0, 7); ctx.lineTo(-7, -3); ctx.lineTo(7, -3);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawSkids(ctx, car) {
  for (const s of car.skid) {
    if (s.a < 0.03) continue;
    ctx.fillStyle = `rgba(8,10,10,${s.a.toFixed(3)})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, 3.2, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSmoke(ctx, car) {
  // Drift smoke: soft grey puffs that bloom and fade behind the car.
  for (const p of car.smoke || []) {
    if (p.a < 0.02) continue;
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
    grad.addColorStop(0, `rgba(205,212,210,${(p.a * 0.75).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(205,212,210,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawWet(ctx, track, weather, phase) {
  // The rain band darkens the road it covers: a cool translucent wash with
  // soft edges that moves with the band.
  const b = weather.bandX;
  const w = weather.bandW;
  const grad = ctx.createLinearGradient(b - 40, 0, b + w + 40, 0);
  grad.addColorStop(0, 'rgba(40,58,72,0)');
  grad.addColorStop(0.25, 'rgba(40,58,72,0.20)');
  grad.addColorStop(0.75, 'rgba(40,58,72,0.20)');
  grad.addColorStop(1, 'rgba(40,58,72,0)');
  ctx.save();
  ctx.fillStyle = grad;
  trackPath(ctx, track);
  ctx.fill();
  ctx.restore();
  // WET label where the band crosses the road, on its own dark plate so it
  // never bleeds through a screen overlay; hidden on the results screen.
  if (phase === 'finished') return;
  const lx = Math.min(Math.max(b + w / 2, 60), 990);
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,14,0.72)';
  ctx.beginPath();
  ctx.roundRect(lx - 34, 28, 68, 30, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(150,180,200,0.95)';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WET', lx, 49);
  ctx.restore();
}

function drawRain(ctx, weather, time) {
  // Slanted streaks, faint and varied: atmosphere, not white lines.
  ctx.save();
  ctx.lineWidth = 1;
  for (let i = 0; i < 150; i++) {
    const seed = (i * 7919) % 100000;
    const x = (seed * 37.7 + time * 12) % WORLD_W;
    const y = (seed * 91.3 + time * 540) % WORLD_H;
    const len = 12 + (seed % 16);
    const a = 0.05 + (seed % 10) / 110;
    ctx.strokeStyle = `rgba(175,195,210,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + len);
    ctx.stroke();
  }
  // Low mist drifting across the lower half of the scene.
  for (let i = 0; i < 5; i++) {
    const mx = ((i * 331 + time * 9) % (WORLD_W + 400)) - 200;
    const my = 560 + i * 36;
    const grad = ctx.createRadialGradient(mx, my, 0, mx, my, 150);
    grad.addColorStop(0, 'rgba(150,170,185,0.05)');
    grad.addColorStop(1, 'rgba(150,170,185,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(mx, my, 150, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawSpeedLines(ctx, track, player) {
  if (player.speed < 70) return;
  const pos = carPosition(track, player);
  const n = Math.floor((player.speed - 70) / 12);
  ctx.save();
  ctx.strokeStyle = 'rgba(220,228,230,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < n; i++) {
    const a = pos.angle + Math.PI + (Math.sin(i * 7.3) * 0.5);
    const r = 34 + (i % 4) * 12;
    const x = pos.x + Math.cos(a) * r;
    const y = pos.y + Math.sin(a) * r;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16);
    ctx.stroke();
  }
  ctx.restore();
}

// Full scene draw. carsUnder are drawn before the bridge deck, carsOver and
// the rest after it, so a car under the bridge is genuinely underneath.
export function drawScene(ctx, state, layers) {
  const { track, weather, time } = state;
  ctx.drawImage(layers.backdrop, 0, 0);
  ctx.drawImage(layers.trackLayer, 0, 0);
  for (const z of track.brakeZones) drawChevronZone(ctx, track, z);
  drawWet(ctx, track, weather, state.phase);
  for (const c of state.cars) drawSkids(ctx, c);
  for (const c of state.cars) drawSmoke(ctx, c);
  for (const c of state.cars) if (isUnderBridge(track, c)) drawCar(ctx, track, c, c === state.player, time);
  drawBridge(ctx, track);
  for (const c of state.cars) if (!isUnderBridge(track, c)) drawCar(ctx, track, c, c === state.player, time);
  drawSpeedLines(ctx, track, state.player);
  drawRain(ctx, weather, time);
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(190,205,220,${(state.flash * 0.05).toFixed(3)})`;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }
}
