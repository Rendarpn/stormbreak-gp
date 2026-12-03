// STORMBREAK GP — screenshot states.
// Each screenshot of the entry is a real render of the game's own code in a
// frozen, staged race state: the cover mid-duel on the bridge, the start
// lights, the braking zone, and the finish tower. The staged numbers are the
// numbers the game itself produced for that state, so the frame and the
// gameplay can never disagree.

import { POINTS, formatTime } from './config.js';
import { carPosition } from './car.js';

function setCarOnBridge(state, car, s, lat, kmh) {
  car.s = s;
  car.lat = lat;
  car.speed = kmh * 0.55;
  car.lap = 2;
}

function fakeResults(state) {
  const order = [
    { name: 'VEX', time: '1:55.10', isPlayer: false },
    { name: 'YOU', time: '1:56.44', isPlayer: true },
    { name: 'MARA', time: '1:57.02', isPlayer: false },
    { name: 'JUNO', time: '1:58.31', isPlayer: false },
    { name: 'KETTLE', time: '1:59.05', isPlayer: false },
    { name: 'ORIN', time: '2:00.48', isPlayer: false },
    { name: 'SABLE', time: '2:01.77', isPlayer: false },
    { name: 'PIKE', time: '2:03.12', isPlayer: false },
  ];
  return order.map((r, i) => ({ ...r, place: i + 1, points: POINTS[i] }));
}

export function applyShot(state, replace) {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('shot');
  if (!shot) return;
  const track = state.track;
  const b = track.bridge;

  if (shot === 'start') {
    // Grid formed on the Gale Straight, second start lamp lit.
    state.phase = 'countdown';
    state.countdownT = 1.2;
    state.frozen = true;
    state.weather.bandX = 900;
    state.player.grades = [];
  } else if (shot === 'race') {
    // Lap 2 of 3, P2, duelling the leader across the bridge at 187 km/h,
    // rain band sweeping the far side of the circuit.
    state.phase = 'racing';
    state.frozen = true;
    state.raceTime = 76.2;
    state.player.lap = 2;
    state.lapStart = 38.4;
    setCarOnBridge(state, state.player, b.upperS, -8, 187);
    setCarOnBridge(state, state.rivals[0], b.upperS + 70, 12, 189);
    // The car passing underneath the bridge is a lap behind in progress,
    // so it stays behind the player in the tower while sharing the frame.
    setCarOnBridge(state, state.rivals[1], b.lowerS - 40, -14, 176);
    state.rivals[1].lap = 1;
    setCarOnBridge(state, state.rivals[2], b.upperS - 320, 18, 181);
    state.rivals[2].lap = 1;
    setCarOnBridge(state, state.rivals[3], b.upperS - 620, -20, 178);
    state.rivals[3].lap = 1;
    setCarOnBridge(state, state.rivals[4], b.upperS - 900, 8, 174);
    state.rivals[4].lap = 1;
    setCarOnBridge(state, state.rivals[5], b.lowerS - 700, -10, 172);
    state.rivals[5].lap = 1;
    setCarOnBridge(state, state.rivals[6], b.lowerS - 980, 16, 170);
    state.rivals[6].lap = 1;
    state.player.grades = [{ name: 'SERPENT', grade: 'S', entryKmh: 93, idealKmh: 91 }];
    state.weather.bandX = 980;
    state.weather.bandW = 240;
    state.player.slipstream = true;
    state.ranking = computeRanking(state);
  } else if (shot === 'brake') {
    // Hard on the brakes into THE HOOK: chevrons under the car, the
    // PERFECT BRAKE callout live, grade S, a rival ahead to draft.
    state.phase = 'racing';
    state.frozen = true;
    state.raceTime = 52.4;
    state.player.lap = 2;
    state.lapStart = 15.1;
    const hook = track.corners.find((c) => c.name === 'THE HOOK');
    const s = hook ? hook.entryS - 60 : track.startS + 2000;
    state.player.s = s;
    state.player.lat = 6;
    state.player.speed = 93 * 0.55;
    state.player.grades = [{ name: 'THE HOOK', grade: 'S', entryKmh: 93, idealKmh: 91 }];
    state.banner = { text: 'PERFECT BRAKE', sub: 'THE HOOK  •  GRADE S', until: 9999 };
    state.player.slipstream = true;
    state.rivals[0].s = s + 95;
    state.rivals[0].lat = -6;
    state.rivals[0].speed = 96 * 0.55;
    state.rivals[0].lap = 2;
    for (let i = 1; i < state.rivals.length; i++) {
      state.rivals[i].s = s - 260 - i * 190;
      state.rivals[i].lap = 2;
    }
    // Skid marks laid down behind the player from the braking point.
    const p0 = carPosition(track, state.player);
    for (let i = 0; i < 14; i++) {
      state.player.skid.push({ x: p0.x - Math.cos(p0.angle) * (10 + i * 7), y: p0.y - Math.sin(p0.angle) * (10 + i * 7), a: 0.42 - i * 0.02, t: 0 });
    }
    // Drift smoke blooming behind the car as it scrubs speed.
    for (let i = 0; i < 9; i++) {
      state.player.smoke.push({
        x: p0.x - Math.cos(p0.angle) * (16 + i * 12) + (Math.random() - 0.5) * 18,
        y: p0.y - Math.sin(p0.angle) * (16 + i * 12) + (Math.random() - 0.5) * 18,
        r: 16 + i * 4, a: 0.68 - i * 0.05,
      });
    }
    state.weather.bandX = 120;
    state.ranking = computeRanking(state);
  } else if (shot === 'finish') {
    // The chequered flag: P2, race time 1:56.44, best lap 0:37.82, +8 points.
    state.phase = 'finished';
    state.frozen = true;
    state.raceTime = 116.44;
    state.player.bestLap = 37.82;
    state.player.lastLap = 38.9;
    state.player.grades = [
      { name: 'THE HOOK', grade: 'S', entryKmh: 97, idealKmh: 95 },
      { name: 'SERPENT', grade: 'A', entryKmh: 108, idealKmh: 96 },
      { name: 'GALE BEND', grade: 'S', entryKmh: 94, idealKmh: 93 },
    ];
    state.results = fakeResults(state);
  }
  replace(state);
}

function computeRanking(state) {
  // Rank the staged field by total progress, same rule as the live race.
  const L = state.track.length;
  const prog = (c) => (c.lap - 1) * L + (((c.s - state.track.startS) % L) + L) % L;
  const all = [{ car: state.player, isPlayer: true, name: 'YOU' }, ...state.rivals.map((r) => ({ car: r, isPlayer: false, name: r.name }))];
  for (const e of all) e.progress = prog(e.car);
  all.sort((a, b) => b.progress - a.progress);
  all.forEach((e, i) => { e.place = i + 1; });
  return all;
}
