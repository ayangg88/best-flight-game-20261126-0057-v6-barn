// world.js — builds the farm: patchwork fields, the river, the dirt strip,
// the barn, silos, windmill, the five dusting fields and the eight tour rings.
// Pure data + generation; nothing here draws or flies.
import { CFG, FIELD_COLORS, FIELD_PLOWED } from './config.js';
import { mulberry32, pick } from './random.js';

export function buildWorld(seed = 1931) {
  const rng = mulberry32(seed);
  const half = CFG.worldSize / 2;
  const n = CFG.worldSize / CFG.cellSize;

  // Patchwork fields: one coloured quad per cell, hedgerow borders implied.
  const fields = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x0 = -half + i * CFG.cellSize;
      const y0 = -half + j * CFG.cellSize;
      const plowed = rng() < 0.18;
      fields.push({
        x0, y0, x1: x0 + CFG.cellSize, y1: y0 + CFG.cellSize,
        color: plowed ? pick(rng, FIELD_PLOWED) : pick(rng, FIELD_COLORS),
        shade: 0.92 + rng() * 0.16,
        cx: x0 + CFG.cellSize / 2, cy: y0 + CFG.cellSize / 2,
      });
    }
  }

  // The river: a lazy S-curve across the east side, drawn as fat quads.
  const river = [];
  for (let y = -half; y < half; y += 120) {
    const x = 620 + Math.sin(y * 0.0016) * 190 + Math.sin(y * 0.0007) * 60;
    river.push({ x, y, w: 46 });
  }

  // Five marked dusting fields (corn, west of the river, clear of the strip).
  const dustFields = [
    { x0: -900, y0: 300, x1: -700, y1: 500, name: 'NORTH CORN' },
    { x0: -650, y0: 620, x1: -450, y1: 820, name: 'TOP ACRES' },
    { x0: -950, y0: -700, x1: -750, y1: -500, name: 'SOUTH CORN' },
    { x0: -250, y0: 500, x1: -50, y1: 700, name: 'HILL CORN' },
    { x0: -100, y0: -820, x1: 100, y1: -620, name: 'BOTTOM CORN' },
  ].map((f) => ({ ...f, cx: (f.x0 + f.x1) / 2, cy: (f.y0 + f.y1) / 2, dusted: 0, done: false }));

  // Farm buildings clustered by the strip's north end.
  const buildings = {
    barn: { x: 60, y: 150, w: 70, d: 46, h: 30, roofH: 16 },
    silo1: { x: 150, y: 140, r: 13, h: 58 },
    silo2: { x: 182, y: 140, r: 11, h: 48 },
    windmill: { x: -60, y: 260, h: 64 },
    farmhouse: { x: 60, y: 240, w: 44, d: 34, h: 18, roofH: 10 },
  };

  // Eight tour rings: round the barn, the silos and the windmill, at
  // varied heights so the circuit climbs, dives and banks.
  const rings = [
    { x: 60, y: 60, z: 55, face: 0 }, // low, south of the barn
    { x: 150, y: 150, z: 70, face: Math.PI / 2 }, // between the silos
    { x: -60, y: 260, z: 80, face: 0 }, // at the windmill
    { x: -260, y: 180, z: 60, face: Math.PI / 2 }, // west turn
    { x: -300, y: -80, z: 90, face: 0 }, // high south leg
    { x: 60, y: -220, z: 55, face: Math.PI / 2 }, // low east leg
    { x: 320, y: 40, z: 100, face: 0 }, // high east turn
    { x: 200, y: 260, z: 65, face: Math.PI / 2 }, // home, over the silos
  ].map((r, i) => ({ ...r, index: i, done: false }));

  // Scattered trees (hedgerow dots) and hay bales for scale.
  const trees = [];
  for (let k = 0; k < 260; k++) {
    const x = -half + rng() * CFG.worldSize;
    const y = -half + rng() * CFG.worldSize;
    if (Math.abs(x - CFG.strip.x) < 60 && y > -340 && y < 140) continue; // keep the strip clear
    if (Math.abs(x - 60) < 120 && Math.abs(y - 180) < 120) continue; // keep the yard clear
    trees.push({ x, y, r: 4 + rng() * 5, h: 9 + rng() * 7 });
  }
  const bales = [];
  for (let k = 0; k < 60; k++) {
    bales.push({
      x: -half + rng() * CFG.worldSize,
      y: -half + rng() * CFG.worldSize,
      a: rng() * Math.PI,
    });
  }

  // Clouds: fixed puffs the renderer hangs in the sky.
  const clouds = [];
  for (let k = 0; k < 26; k++) {
    clouds.push({
      x: -half + rng() * CFG.worldSize,
      y: -half + rng() * CFG.worldSize,
      z: 260 + rng() * 120,
      s: 60 + rng() * 90,
    });
  }

  return { fields, river, dustFields, buildings, rings, trees, bales, clouds };
}

export function fieldAt(world, x, y) {
  return world.dustFields.find((f) => x >= f.x0 && x <= f.x1 && y >= f.y0 && y <= f.y1) || null;
}

export function onStrip(x, y) {
  const s = CFG.strip;
  return Math.abs(x - s.x) <= s.halfW && y >= s.y0 && y <= s.y1;
}
