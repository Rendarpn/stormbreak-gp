// STORMBREAK GP — car, track and race numbers: the single source of truth.
// Every number the HUD, the screenshots and the timing tower show comes from
// here, so a lap time, a top speed or a points value can never disagree
// between the game on screen and the results screen.

export const WORLD_W = 1280;
export const WORLD_H = 800;

// Speed mapping: 1 km/h of car speed is this many pixels per second on the
// circuit. At this scale a Tempest Loop lap takes roughly 38 seconds.
export const KMH_TO_PX = 0.55;

export const CARS = {
  COMET: {
    name: 'COMET', topKmh: 212, accel: 62, grip: 0.86, handling: 0.92,
    body: '#c98a2e', bodyDark: '#7a5316', bodyLight: '#e8b25e', wing: '#8a5f1c',
    drawLen: 80, drawWid: 27,
    desc: 'Long low silhouette, fastest on the straights, loosest in the wet',
  },
  FALCON: {
    name: 'FALCON', topKmh: 200, accel: 58, grip: 1.0, handling: 1.0,
    body: '#a33327', bodyDark: '#5f1d15', bodyLight: '#d25a44', wing: '#6e211a',
    drawLen: 72, drawWid: 31,
    desc: 'Mid silhouette with a rear wing, the balanced all-rounder',
  },
  BADGER: {
    name: 'BADGER', topKmh: 188, accel: 54, grip: 1.18, handling: 1.12,
    body: '#2e7f7a', bodyDark: '#174844', bodyLight: '#5fb3a8', wing: '#1d5753',
    drawLen: 64, drawWid: 31,
    desc: 'Compact tall silhouette, slowest outright, strongest grip',
  },
};
export const CAR_ORDER = ['COMET', 'FALCON', 'BADGER'];

export const TRACKS = {
  TEMPEST: {
    name: 'TEMPEST LOOP', short: 'TEMPEST LOOP', laps: 3, parLap: 37.82,
    desc: 'Serpentine loop with a crossover bridge, the hairpin THE HOOK and the S-bends of SERPENT',
  },
  SQUALL: {
    name: 'SQUALL RING', short: 'SQUALL RING', laps: 3, parLap: 31.4,
    desc: 'Wide fast sweepers, almost no braking, a pure speed race',
  },
};

// Points for places 1 to 8, paid at the finish of every race.
export const POINTS = [10, 8, 6, 5, 4, 3, 2, 1];

export const GRID_SIZE = 8;
export const RACE_LAPS = 3;
export const SLIPSTREAM_BONUS_KMH = 12;
export const WET_GRIP = 0.84;

export const AI_NAMES = ['VEX', 'MARA', 'JUNO', 'KETTLE', 'ORIN', 'SABLE', 'PIKE'];
export const AI_CARS = ['FALCON', 'BADGER', 'COMET', 'FALCON', 'BADGER', 'COMET', 'FALCON'];
// Rubber-band window: the field is pulled back together whenever it spreads
// further than this, so the race stays close for all three laps.
export const RUBBER_BAND_GAP = 420;

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

export function kmhToPx(kmh) {
  return kmh * KMH_TO_PX;
}
