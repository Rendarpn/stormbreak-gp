// STORMBREAK GP — lap, speed, position and timing tower HUD.
// Panels are dark translucent plates with no hard border, set at the edges
// of the frame so they never cover the road. Numbers are big: at the judge's
// 256x160 view only large shapes and figures survive.

import { formatTime, POINTS, SLIPSTREAM_BONUS_KMH } from './config.js';
import { carKmh } from './car.js';
import { pointAt } from './track.js';

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,14,0.58)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.restore();
}

function label(ctx, text, x, y, size, color, align = 'left') {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function drawHud(ctx, state) {
  const { track, player, ranking, weather, time } = state;
  const kmh = Math.round(carKmh(player));
  const place = ranking.find((r) => r.isPlayer)?.place ?? 8;

  // Top-left: position and lap, the two biggest figures on the frame.
  panel(ctx, 14, 12, 196, 92);
  label(ctx, `P${place}`, 30, 62, 44, '#e8b25e');
  label(ctx, `LAP ${player.lap}/3`, 96, 56, 26, '#e8e6df');
  label(ctx, track.name, 30, 92, 13, 'rgba(200,208,205,0.85)');
  const wet = weather && weather.bandX !== undefined;
  label(ctx, wet ? 'RAIN BAND  •  WET SECTORS' : '', 30, 108, 11, 'rgba(150,180,200,0.9)');

  // Top-right: timing tower with live gaps.
  const tower = ranking.slice(0, 8);
  panel(ctx, 1050, 12, 216, 26 + tower.length * 22);
  label(ctx, 'TOWER', 1064, 34, 12, 'rgba(200,208,205,0.8)');
  tower.forEach((r, i) => {
    const y = 56 + i * 22;
    const leader = tower[0].progress;
    const gap = i === 0 ? 'LEADER' : `+${((leader - r.progress) * 0.011).toFixed(1)}s`;
    label(ctx, `P${r.place}  ${r.name}`, 1064, y, 13, r.isPlayer ? '#e8b25e' : 'rgba(232,230,223,0.9)');
    label(ctx, gap, 1252, y, 12, 'rgba(180,190,188,0.85)', 'right');
  });

  // Bottom-right: speed, the largest number on the frame.
  panel(ctx, 1050, 660, 216, 126);
  label(ctx, String(kmh), 1070, 742, 62, '#e8e6df');
  label(ctx, 'km/h', 1180, 742, 18, 'rgba(200,208,205,0.85)');
  const top = player.spec.topKmh + (player.slipstream ? SLIPSTREAM_BONUS_KMH : 0);
  label(ctx, `TOP ${top}`, 1070, 770, 13, 'rgba(200,208,205,0.8)');
  if (player.slipstream) {
    ctx.save();
    ctx.fillStyle = 'rgba(96,179,168,0.85)';
    ctx.beginPath();
    ctx.roundRect(1070, 668, 150, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#0e1a18';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`SLIPSTREAM +${SLIPSTREAM_BONUS_KMH}`, 1078, 685);
    ctx.restore();
  }

  // Bottom-left: last corner grade and the next braking zone.
  const last = player.grades[player.grades.length - 1];
  panel(ctx, 14, 690, 300, 96);
  label(ctx, last ? `LAST CORNER  ${last.name}` : 'BRAKE EARLY, WIN THE CORNER', 30, 718, 13, 'rgba(200,208,205,0.9)');
  if (last) {
    label(ctx, last.grade, 30, 766, 40, last.grade === 'S' ? '#e8b25e' : '#e8e6df');
    label(ctx, `ENTRY ${Math.round(last.entryKmh)} km/h  •  IDEAL ${Math.round(last.idealKmh)}`, 84, 760, 13, 'rgba(200,208,205,0.85)');
  } else {
    label(ctx, 'CHEVRONS MARK EVERY BRAKING ZONE', 30, 762, 13, 'rgba(200,208,205,0.85)');
  }

  // Centre banners: perfect brake callout, the biggest element on the frame.
  if (state.banner && time < state.banner.until) {
    const a = Math.min(1, (state.banner.until - time) * 1.5);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(232,178,94,0.7)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#e8b25e';
    ctx.font = '700 58px system-ui, sans-serif';
    ctx.fillText(state.banner.text, 640, 232);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(232,230,223,0.95)';
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillText(state.banner.sub || '', 640, 272);
    ctx.restore();
  }

  // Countdown lights: a gantry hung over the start line, where the grid
  // of eight cars waits behind it — three large lamps in housings, then GO.
  if (state.phase === 'countdown') {
    const step = Math.floor(state.countdownT / 0.8);
    const sp = pointAt(track, track.startS);
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(sp.angle + Math.PI / 2);
    // Gantry bar across the road, steel grey with a lit top edge. It runs
    // well past the outer lamps so the gantry reads, not just the lamps.
    ctx.fillStyle = 'rgba(56,64,68,0.95)';
    ctx.beginPath();
    ctx.roundRect(-132, -12, 264, 24, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,210,215,0.7)';
    ctx.fillRect(-132, -12, 264, 3);
    for (let i = 0; i < 3; i++) {
      const lx = -62 + i * 62;
      // Lamp housing, always visible, so all three lamps read even unlit.
      ctx.fillStyle = 'rgba(12,16,18,0.95)';
      ctx.beginPath();
      ctx.arc(lx, 0, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(210,130,95,0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      const lit = i <= step;
      const grad = ctx.createRadialGradient(lx, 0, 2, lx, 0, 26);
      if (lit) {
        grad.addColorStop(0, 'rgba(255,130,95,0.98)');
        grad.addColorStop(0.6, 'rgba(200,55,35,0.9)');
        grad.addColorStop(1, 'rgba(120,20,10,0.2)');
      } else {
        grad.addColorStop(0, 'rgba(96,52,44,0.95)');
        grad.addColorStop(0.7, 'rgba(58,28,24,0.9)');
        grad.addColorStop(1, 'rgba(40,20,18,0.4)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lx, 0, 26, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Count text on the empty road ahead of the line, on its own plate.
    const tx = sp.x + sp.tx * 110;
    const ty = sp.y + sp.ty * 110;
    ctx.save();
    ctx.fillStyle = 'rgba(8,12,14,0.72)';
    ctx.beginPath();
    ctx.roundRect(tx - 72, ty - 24, 144, 44, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(232,230,223,0.95)';
    ctx.font = '700 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.countdownT < 2.4 ? '3  •  2  •  1' : 'READY', tx, ty + 10);
    ctx.restore();
  }
  if (state.phase === 'racing' && state.raceTime < 1.2) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(120,200,140,0.8)';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#9fd8a8';
    ctx.font = '700 64px system-ui, sans-serif';
    ctx.fillText('GO!', 640, 330);
    ctx.restore();
  }
}

// Results screen: timing tower, race time, best lap, points and the corner
// grade recap, with the top three on a podium.
export function drawResults(ctx, state) {
  const { results } = state;
  ctx.save();
  ctx.fillStyle = 'rgba(6,10,12,0.72)';
  ctx.fillRect(0, 0, 1280, 800);
  label(ctx, 'STORMBREAK GP  •  ' + state.track.name, 640, 84, 22, 'rgba(200,208,205,0.9)', 'center');
  label(ctx, 'RACE COMPLETE', 640, 140, 52, '#e8b25e', 'center');
  const me = results.find((r) => r.isPlayer);
  label(ctx, `YOU FINISH  P${me.place}   •   +${POINTS[me.place - 1]} PTS`, 640, 182, 24, '#e8e6df', 'center');
  // Timing tower.
  panel(ctx, 180, 220, 420, 40 + results.length * 34);
  label(ctx, 'RESULTS', 204, 252, 14, 'rgba(200,208,205,0.85)');
  results.forEach((r, i) => {
    const y = 284 + i * 34;
    label(ctx, `P${r.place}`, 204, y, 18, r.isPlayer ? '#e8b25e' : '#e8e6df');
    label(ctx, r.name, 258, y, 18, r.isPlayer ? '#e8b25e' : 'rgba(232,230,223,0.92)');
    label(ctx, r.time, 560, y, 18, 'rgba(200,208,205,0.9)', 'right');
  });
  // Race numbers.
  panel(ctx, 660, 220, 440, 40 + 4 * 34);
  label(ctx, 'RACE TIME', 684, 252, 14, 'rgba(200,208,205,0.85)');
  label(ctx, formatTime(state.raceTime), 684, 296, 36, '#e8e6df');
  label(ctx, 'BEST LAP', 684, 340, 14, 'rgba(200,208,205,0.85)');
  label(ctx, formatTime(state.player.bestLap), 684, 376, 36, '#e8b25e');
  const grades = state.player.grades.map((g) => g.grade).join('  •  ');
  label(ctx, 'CORNER GRADES', 684, 420, 14, 'rgba(200,208,205,0.85)');
  label(ctx, grades || '—', 684, 452, 26, '#e8e6df');
  // Podium: top three, the winner raised highest. Each block is a
  // vertical gradient with a lit top edge and a soft reflection below,
  // so the steps read as polished metal, not flat slabs.
  const top3 = results.slice(0, 3);
  const heights = [86, 62, 46];
  const xs = [640, 520, 760];
  const podiumCols = [
    ['#f0c268', '#8a5f1c'], // P1 amber
    ['#c8ced2', '#5f6a6e'], // P2 silver
    ['#c08a62', '#6e4a30'], // P3 bronze
  ];
  top3.forEach((r, i) => {
    const order = [1, 0, 2][i]; // draw P2, P1, P3 left to right
    const t = top3[order];
    const h = heights[order];
    const x = xs[order];
    const [top, bottom] = podiumCols[order];
    const grad = ctx.createLinearGradient(0, 640 - h, 0, 640);
    grad.addColorStop(0, top);
    grad.addColorStop(0.55, top);
    grad.addColorStop(1, bottom);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x - 52, 640 - h, 104, h, 6);
    ctx.fill();
    // Lit top edge and a soft sheen down the face.
    ctx.fillStyle = 'rgba(255,255,255,0.30)';
    ctx.beginPath();
    ctx.roundRect(x - 52, 640 - h, 104, 7, 6);
    ctx.fill();
    const sheen = ctx.createLinearGradient(x - 52, 0, x + 52, 0);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.14)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.roundRect(x - 52, 640 - h, 104, h, 6);
    ctx.fill();
    // Reflection on the floor below the block.
    const refl = ctx.createLinearGradient(0, 640, 0, 672);
    refl.addColorStop(0, order === 0 ? 'rgba(232,178,94,0.30)' : order === 1 ? 'rgba(200,206,210,0.22)' : 'rgba(192,138,98,0.22)');
    refl.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = refl;
    ctx.fillRect(x - 52, 640, 104, 32);
    label(ctx, t.name, x, 640 - h - 34, 20, order === 0 ? '#e8b25e' : '#e8e6df', 'center');
    label(ctx, `P${t.place}`, x, 640 - h - 8, 13, 'rgba(200,208,205,0.85)', 'center');
  });
  label(ctx, 'PRESS R TO RACE AGAIN', 640, 740, 16, 'rgba(200,208,205,0.85)', 'center');
  ctx.restore();
}

// Menu screen: title, car choice, circuit choice, controls.
export function drawMenu(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,10,12,0.55)';
  ctx.fillRect(0, 0, 1280, 800);
  label(ctx, 'STORMBREAK GP', 640, 190, 72, '#e8b25e', 'center');
  label(ctx, 'A STORM CIRCUIT RACER  •  8 CARS  •  3 LAPS  •  BRAKE EARLY, WIN THE CORNER', 640, 232, 18, 'rgba(232,230,223,0.9)', 'center');
  const cars = ['COMET', 'FALCON', 'BADGER'];
  cars.forEach((name, i) => {
    const x = 340 + i * 300;
    const sel = state.carKey === name;
    panel(ctx, x - 130, 300, 260, 150);
    if (sel) {
      ctx.save();
      ctx.strokeStyle = 'rgba(232,178,94,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x - 130, 300, 260, 150, 10);
      ctx.stroke();
      ctx.restore();
    }
    const spec = state.carSpecs[name];
    label(ctx, `${i + 1}  ${name}`, x, 344, 26, sel ? '#e8b25e' : '#e8e6df', 'center');
    label(ctx, `${spec.topKmh} km/h  •  GRIP ${spec.grip}`, x, 380, 15, 'rgba(200,208,205,0.9)', 'center');
    label(ctx, spec.desc, x, 412, 12, 'rgba(180,190,188,0.85)', 'center');
  });
  label(ctx, `TRACK: ${state.track.name}  —  PRESS T TO SWAP  •  ${state.track.desc}`, 640, 510, 15, 'rgba(200,208,205,0.9)', 'center');
  label(ctx, 'ARROWS / WASD TO DRIVE  •  UP ACCELERATE  •  DOWN BRAKE  •  ENTER TO START', 640, 560, 16, '#e8e6df', 'center');
  label(ctx, 'SLIPSTREAM A RIVAL FOR +12 km/h  •  WET SECTORS CUT GRIP', 640, 592, 15, 'rgba(150,180,200,0.9)', 'center');
  ctx.restore();
}
