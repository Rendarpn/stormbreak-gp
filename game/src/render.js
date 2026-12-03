// STORMBREAK GP — canvas draw: storm circuit, bridge, cars and atmosphere.
// Everything is painted to sit in the same scene: asphalt with worn texture
// instead of a flat slab, cars shaded with gradients and soft shadows instead
// of hard outlines, rain as a faint atmospheric layer instead of white lines
// pasted on top. Nothing here has a hard border or a flat sticker colour.

import { WORLD_W, WORLD_H } from './config.js';
import { pointAt, HALF_WIDTH, TRACK_WIDTH } from './track.js';
import { carPosition } from './car.js';
import { isWet } from './weather.js';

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

// The terrain under the circuit: dark storm ground, soft mottled patches and
// a vignette, painted once and reused every frame.
export function makeBackdrop() {
  const c = document.createElement('canvas');
  c.width = WORLD_W; c.height = WORLD_H;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, '#232c31');
  sky.addColorStop(0.55, '#1d2429');
  sky.addColorStop(1, '#171d20');
  g.fillStyle = sky;
  g.fillRect(0, 0, WORLD_W, WORLD_H);
  const rnd = mulberry32(4102);
  for (let i = 0; i < 260; i++) {
    const x = rnd() * WORLD_W;
    const y = rnd() * WORLD_H;
    const r = 24 + rnd() * 90;
    const tones = ['rgba(46,64,58,0.20)', 'rgba(52,58,52,0.16)', 'rgba(38,50,62,0.20)', 'rgba(58,56,44,0.12)'];
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, tones[i % tones.length]);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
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
  const pts = track.samples.map((s) => [s.x + s.nx * HALF_WIDTH * side, s.y + s.ny * HALF_WIDTH * side]);
  return pts;
}

function strokePolyline(ctx, pts, close) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (close) ctx.closePath();
  ctx.stroke();
}

// The circuit surface, painted once: worn asphalt, soft edge lines, a faint
// centre dash and the chequered start line. Wet patches and the bridge deck
// are drawn live because the rain band and the cars move.
export function makeTrackLayer(track) {
  const c = document.createElement('canvas');
  c.width = WORLD_W; c.height = WORLD_H;
  const g = c.getContext('2d');
  const left = edgePath(track, 1);
  const right = edgePath(track, -1);
  g.beginPath();
  g.moveTo(left[0][0], left[0][1]);
  for (const p of left) g.lineTo(p[0], p[1]);
  for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i][0], right[i][1]);
  g.closePath();
  const asph = g.createLinearGradient(0, 0, WORLD_W, WORLD_H);
  asph.addColorStop(0, '#33393d');
  asph.addColorStop(0.5, '#2b3134');
  asph.addColorStop(1, '#272c2f');
  g.fillStyle = asph;
  g.fill();
  // Worn texture: soft dark and light blotches along the road.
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
  // Soft edge lines, low contrast so they read as paint worn into the road.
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
  // Shadow the deck casts on the road passing underneath: a soft darkening
  // of that road, not a black hole.
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.30)';
  ctx.lineWidth = TRACK_WIDTH + 12;
  ctx.lineCap = 'butt';
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(aL.x, aL.y);
  ctx.lineTo(zL.x, zL.y);
  ctx.stroke();
  ctx.restore();
  // The deck itself: the same worn asphalt as the road, a shade lighter
  // from the storm light above, square ends that follow the road instead
  // of a rounded pill pasted over it.
  ctx.save();
  ctx.strokeStyle = '#33393d';
  ctx.lineWidth = TRACK_WIDTH + 4;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(aU.x, aU.y);
  ctx.lineTo(zU.x, zU.y);
  ctx.stroke();
  ctx.restore();
  // Deck edge wear and a soft centre line on the bridge.
  ctx.save();
  ctx.strokeStyle = 'rgba(210,214,200,0.30)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(aU.x + over.nx * (HALF_WIDTH - 4), aU.y + over.ny * (HALF_WIDTH - 4));
  ctx.lineTo(zU.x + over.nx * (HALF_WIDTH - 4), zU.y + over.ny * (HALF_WIDTH - 4));
  ctx.moveTo(aU.x - over.nx * (HALF_WIDTH - 4), aU.y - over.ny * (HALF_WIDTH - 4));
  ctx.lineTo(zU.x - over.nx * (HALF_WIDTH - 4), zU.y - over.ny * (HALF_WIDTH - 4));
  ctx.stroke();
  ctx.restore();
}

// Is this car on the road passing under the bridge right now?
export function isUnderBridge(track, car) {
  const b = track.bridge;
  if (!b) return false;
  const d = Math.abs(((car.s - b.lowerS + track.length * 1.5) % track.length) - track.length / 2);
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
  const L = 34;
  const Wd = 17;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  // Soft ground shadow, offset down-right as if the storm light comes from
  // above-left; it grounds the car on the asphalt instead of floating it.
  ctx.save();
  ctx.translate(5, 7);
  ctx.rotate(pos.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.filter = 'blur(3px)';
  roundRectPath(ctx, -L / 2, -Wd / 2, L, Wd, 8);
  ctx.fill();
  ctx.restore();
  ctx.rotate(pos.angle);
  // Body: a gradient of the car's own colour, light on the spine, dark at
  // the sills, edged with a darker tone of the same hue, never black.
  const grad = ctx.createLinearGradient(0, -Wd / 2, 0, Wd / 2);
  grad.addColorStop(0, spec.bodyLight);
  grad.addColorStop(0.45, spec.body);
  grad.addColorStop(1, spec.bodyDark);
  ctx.fillStyle = grad;
  ctx.strokeStyle = spec.bodyDark;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 1;
  roundRectPath(ctx, -L / 2, -Wd / 2, L, Wd, 7);
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Cabin glass: a darker, cooler gradient that melts into the body.
  const glass = ctx.createLinearGradient(-4, -6, 6, 6);
  glass.addColorStop(0, 'rgba(38,52,58,0.95)');
  glass.addColorStop(1, 'rgba(16,24,28,0.95)');
  ctx.fillStyle = glass;
  roundRectPath(ctx, -5, -6.5, 13, 13, 5);
  ctx.fill();
  // Rear wing for the winged cars, same hue family as the body.
  if (spec.name !== 'BADGER') {
    ctx.fillStyle = spec.wing;
    roundRectPath(ctx, -L / 2 - 3, -Wd / 2 - 1, 5, Wd + 2, 2);
    ctx.fill();
  }
  // Wheels: dark rounded blocks tucked under the body, barely proud of it.
  ctx.fillStyle = 'rgba(12,14,15,0.92)';
  for (const [wx, wy] of [[-11, -Wd / 2 - 1], [9, -Wd / 2 - 1], [-11, Wd / 2 - 3], [9, Wd / 2 - 3]]) {
    roundRectPath(ctx, wx, wy, 8, 5, 2);
    ctx.fill();
  }
  // Headlight glow: two soft pools of light ahead of the nose.
  const hl = ctx.createRadialGradient(L / 2 + 8, 0, 1, L / 2 + 8, 0, 16);
  hl.addColorStop(0, 'rgba(255,236,180,0.28)');
  hl.addColorStop(1, 'rgba(255,236,180,0)');
  ctx.fillStyle = hl;
  ctx.beginPath(); ctx.arc(L / 2 + 8, 0, 16, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Player marker: a small muted amber chevron above the car, no outline.
  if (isPlayer) {
    ctx.save();
    ctx.translate(pos.x, pos.y - 26 + Math.sin(time * 3) * 2);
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

function drawWet(ctx, track, weather) {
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
  ctx.beginPath();
  const left = edgePath(track, 1);
  const right = edgePath(track, -1);
  ctx.moveTo(left[0][0], left[0][1]);
  for (const p of left) ctx.lineTo(p[0], p[1]);
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // WET label where the band crosses the road, kept clear of the tower.
  ctx.save();
  ctx.fillStyle = 'rgba(150,180,200,0.75)';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WET', Math.min(b + w / 2, 990), 46);
  ctx.restore();
}

function drawRain(ctx, weather, time) {
  // Slanted streaks, faint and varied: atmosphere, not white lines.
  ctx.save();
  ctx.lineWidth = 1;
  for (let i = 0; i < 110; i++) {
    const seed = (i * 7919) % 100000;
    const x = (seed * 37.7 + time * 12) % WORLD_W;
    const y = (seed * 91.3 + time * 540) % WORLD_H;
    const len = 12 + (seed % 16);
    const a = 0.04 + (seed % 10) / 120;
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
  drawWet(ctx, track, weather);
  for (const c of state.cars) drawSkids(ctx, c);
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
