// STORMBREAK GP — circuit spline, crossover bridge, sectors and braking zones.
// Each circuit is a closed Catmull-Rom spline through hand-placed control
// points. The spline is sampled once into a polyline; every other system
// (cars, AI, weather, render) works in track distance along that polyline.
// TEMPEST LOOP crosses over itself once: the two diagonals meet at one
// point, and the diagonal that runs later in the loop is the bridge deck.

import { WORLD_W, WORLD_H } from './config.js';

const TEMPEST_POINTS = [
  [300, 620], [430, 570], [580, 490], [720, 410], [880, 300],
  [1010, 330], [1100, 450], [1060, 560], [930, 650],
  [800, 580], [640, 470], [480, 360], [350, 300],
  [240, 380], [200, 500], [260, 600],
];

const SQUALL_POINTS = [
  [640, 170], [900, 195], [1080, 340], [1105, 520],
  [960, 665], [640, 705], [340, 660], [175, 520], [168, 340], [360, 195],
];

export const TRACK_WIDTH = 92;
export const HALF_WIDTH = TRACK_WIDTH / 2;

// Control-point indices that bound the two diagonals of TEMPEST LOOP.
const BRIDGE_UPPER_A = 0; // first diagonal, runs over the top
const BRIDGE_UPPER_B = 4;
const BRIDGE_LOWER_A = 9; // second diagonal, runs underneath
const BRIDGE_LOWER_B = 12;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function sampleSpline(points, perSegment) {
  const pts = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let k = 0; k < perSegment; k++) pts.push(catmullRom(p0, p1, p2, p3, k / perSegment));
  }
  return pts;
}

function buildSamples(points) {
  const raw = sampleSpline(points, 14);
  const samples = [];
  let total = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    samples.push({ x: a[0], y: a[1], s: total, seg });
    total += seg;
  }
  const length = total;
  // Tangent, normal and curvature per sample, from neighbours.
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i];
    const q = samples[(i + 1) % samples.length];
    const r = samples[(i - 1 + samples.length) % samples.length];
    const dx = q.x - r.x;
    const dy = q.y - r.y;
    const len = Math.hypot(dx, dy) || 1;
    p.tx = dx / len;
    p.ty = dy / len;
    p.nx = -p.ty;
    p.ny = p.tx;
    const a1 = Math.atan2(q.y - p.y, q.x - p.x);
    const a0 = Math.atan2(p.y - r.y, p.x - r.x);
    let d = a1 - a0;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    p.curv = Math.abs(d) / Math.max(p.seg, 1);
    p.angle = Math.atan2(p.ty, p.tx);
  }
  return { samples, length };
}

// Find where the two diagonals of TEMPEST LOOP cross, in track distance.
function findBridge(samples) {
  const n = samples.length;
  const per = 14;
  const upperIdx = (i) => i; // control-point segment i lives at sample i*per
  let best = null;
  for (let a = BRIDGE_UPPER_A * per; a < BRIDGE_UPPER_B * per; a++) {
    for (let b = BRIDGE_LOWER_A * per; b < BRIDGE_LOWER_B * per; b++) {
      const pa = samples[a % n];
      const pb = samples[b % n];
      const d = Math.hypot(pa.x - pb.x, pa.y - pb.y);
      if (!best || d < best.d) best = { d, a: pa, b: pb, sa: pa.s, sb: pb.s };
    }
  }
  if (!best) return null;
  return {
    x: (best.a.x + best.b.x) / 2,
    y: (best.a.y + best.b.y) / 2,
    upperS: best.sa,
    lowerS: best.sb,
    gap: best.d,
  };
}

function cornerLimit(curv, topPx) {
  // A corner's safe speed falls as curvature rises; straights allow full speed.
  if (curv < 0.0006) return topPx;
  const v = Math.sqrt(2.6 / Math.max(curv, 0.0006));
  return Math.max(50, Math.min(topPx, v));
}

export function buildTrack(kind) {
  const points = kind === 'SQUALL' ? SQUALL_POINTS : TEMPEST_POINTS;
  const { samples, length } = buildSamples(points);
  const track = {
    kind,
    name: kind === 'SQUALL' ? 'SQUALL RING' : 'TEMPEST LOOP',
    desc: kind === 'SQUALL'
      ? 'Wide fast sweepers, almost no braking, a pure speed race'
      : 'Serpentine loop with a crossover bridge, the hairpin THE HOOK and the S-bends of SERPENT',
    samples,
    length,
    width: WORLD_W,
    height: WORLD_H,
    bridge: kind === 'TEMPEST' ? findBridge(samples) : null,
    startS: 0,
    corners: [],
    brakeZones: [],
  };
  // Start line sits on the Gale Straight, the long first diagonal.
  const startPt = kind === 'TEMPEST' ? [500, 530] : [640, 170];
  let bestD = Infinity;
  for (const sm of samples) {
    const d = Math.hypot(sm.x - startPt[0], sm.y - startPt[1]);
    if (d < bestD) { bestD = d; track.startS = sm.s; }
  }
  // Corners: runs of samples whose curvature stays high. Each one gets a
  // braking zone in front of it and an ideal entry speed.
  const n = samples.length;
  let i = 0;
  while (i < n) {
    if (samples[i].curv > 0.0042) {
      let j = i;
      let peak = 0;
      let peakS = samples[i].s;
      while (j < i + n && samples[j % n].curv > 0.0032) {
        if (samples[j % n].curv > peak) { peak = samples[j % n].curv; peakS = samples[j % n].s; }
        j++;
      }
      const len = j - i;
      if (len > 6) {
        const entryS = samples[i].s;
        const ideal = cornerLimit(peak, 118);
        track.corners.push({ entryS, peakS, peak, ideal, len });
        track.brakeZones.push({
          from: entryS - 190, to: entryS, ideal, name: '',
        });
      }
      i = j;
    } else i++;
  }
  // Name the corners: the tightest one is THE HOOK, the next is SERPENT.
  track.corners.sort((a, b) => b.peak - a.peak);
  const names = ['THE HOOK', 'SERPENT', 'GALE BEND', 'SQUALL TURN', 'STORM KINK'];
  track.corners.forEach((c, idx) => {
    c.name = names[idx] || `TURN ${idx + 1}`;
    const z = track.brakeZones.find((bz) => Math.abs(bz.to - c.entryS) < 1);
    if (z) z.name = c.name;
  });
  track.corners.sort((a, b) => a.entryS - b.entryS);
  track.brakeZones.sort((a, b) => a.from - b.from);
  return track;
}

export function pointAt(track, s) {
  const n = track.samples.length;
  const len = track.length;
  let d = ((s % len) + len) % len;
  // Binary search would do; the sample count is small, linear walk is fine
  // and this runs once per car per frame.
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (track.samples[mid].s <= d) lo = mid; else hi = mid - 1;
  }
  const a = track.samples[lo];
  const b = track.samples[(lo + 1) % n];
  const segLen = b.s > a.s ? b.s - a.s : len - a.s + b.s;
  const t = segLen > 0 ? (d - a.s) / segLen : 0;
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny,
    angle: a.angle, curv: a.curv,
  };
}

export function cornerLimitAt(track, s, topPx) {
  return cornerLimit(pointAt(track, s).curv, topPx);
}

export function wrapDist(track, s) {
  const len = track.length;
  return ((s % len) + len) % len;
}
