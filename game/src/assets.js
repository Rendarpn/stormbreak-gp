// STORMBREAK GP — hand-painted sprite assembly.
// The cars and the storm ground are paintings, not code shapes: three
// top-down race cars and one storm-terrain painting, loaded once and then
// placed, rotated and scaled with drawImage. The engine never redraws a
// car body or the terrain from canvas shapes; it assembles the paintings.

const SPRITES = {
  COMET: './assets/car-comet.png',
  FALCON: './assets/car-falcon.png',
  BADGER: './assets/car-badger.png',
};
const GROUND = './assets/storm-ground.jpg';

export const assets = {
  cars: {},
  ground: null,
  ready: false,
};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('sprite failed to load: ' + src));
    img.src = src;
  });
}

export async function loadAssets() {
  if (assets.ready) return assets;
  const entries = await Promise.all(
    Object.entries(SPRITES).map(async ([key, src]) => [key, await loadImage(src)]),
  );
  for (const [key, img] of entries) assets.cars[key] = img;
  assets.ground = await loadImage(GROUND);
  assets.ready = true;
  return assets;
}

// Place one painted car sprite on the scene: nose points along angle,
// length and width come from the car's own draw size in config.js.
export function drawCarSprite(ctx, specKey, x, y, angle, len, wid) {
  const img = assets.cars[specKey];
  if (!img || !Number.isFinite(len) || !Number.isFinite(wid)) return false;
  ctx.save();
  ctx.translate(x, y);
  // Soft ground shadow first, so the painted car sits on the road.
  const sh = ctx.createRadialGradient(4, 6, 2, 4, 6, len * 0.55);
  sh.addColorStop(0, 'rgba(0,0,0,0.42)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(4, 6, len * 0.55, wid * 0.62, angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(angle);
  ctx.drawImage(img, -len / 2, -wid / 2, len, wid);
  ctx.restore();
  return true;
}

// A tile of the storm-ground painting, darkened into worn asphalt, for
// filling the circuit surface with painted pixels instead of a flat slab.
export function makeAsphaltTile(lighten) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const img = assets.ground;
  if (img) g.drawImage(img, 120, 180, 420, 420, 0, 0, 256, 256);
  g.fillStyle = lighten ? 'rgba(52,58,60,0.42)' : 'rgba(16,20,22,0.55)';
  g.fillRect(0, 0, 256, 256);
  return c;
}
