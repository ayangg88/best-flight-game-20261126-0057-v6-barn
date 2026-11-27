// config.js — Barnstormer Crop Duster: tuning, missions and world layout.
// One clear job: every number the game balances on lives here.
export const CFG = {
  worldSize: 2400, // playable patchwork, metres across
  cellSize: 200, // one hedgerow field, metres
  maxSpeed: 62, // m/s at full throttle (~223 km/h)
  minFlySpeed: 22, // below this the old Jenny stalls and sinks
  accel: 9, // m/s^2 toward throttle target
  climbRate: 0.38, // rad of pitch authority
  bankMax: 0.95, // rad of roll authority
  turnFactor: 0.021, // heading rate per rad of bank per m/s
  fuelBurn: 0.0045, // fraction per second at full throttle
  sprayAltMax: 60, // dusting only counts below 60 m
  sprayNeed: 2.0, // seconds of spray over a field to dust it
  ringRadius: 12,
  strip: { x: -350, y0: -300, y1: 100, halfW: 18, fenceY: 100 },
  start: { x: -350, y: -260, z: 0, heading: 0, speed: 0 }, // on the strip, nose north
  cameraDist: 15,
  cameraHeight: 4.6,
  fov: 1.22, // radians, vertical
};

// The three missions. Each has different goals, scoring and on-screen rules.
export const MISSIONS = [
  {
    id: 'dust',
    n: 1,
    name: 'DUSTING RUN',
    tag: 'DUSTING RUN',
    goal: 'Dust all 5 marked fields',
    constraint: 'STAY BELOW 60 M — SPRAY ON OVER MARKED FIELDS',
    brief: 'Low and slow over the corn. Spray ON only below 60 m, throttle gentle, and mind the hedges.',
    scoreField: 100,
    key: '1',
  },
  {
    id: 'tour',
    n: 2,
    name: 'BARNSTORMER TOUR',
    tag: 'BARNSTORMER TOUR',
    goal: 'Fly all 8 rings round the farm',
    constraint: 'FLY THROUGH ALL 8 RINGS — BARN, SILOS & WINDMILL',
    brief: 'A show circuit round the barn, the silos and the windmill. Thread every ring, no fuel stops.',
    scoreRing: 150,
    key: '2',
  },
  {
    id: 'mail',
    n: 3,
    name: 'MAIL DROP',
    tag: 'MAIL DROP',
    goal: 'Land on the grass strip & stop before the fence',
    constraint: 'LAND ON THE GRASS STRIP — STOP BEFORE THE FENCE — CROSSWIND!',
    brief: 'The mail sack is aboard. Crosswind from the west: crab in, flare late, stop before the fence.',
    scoreLand: 300,
    key: '3',
  },
];

// Patchwork field palette: 1930s farmland greens and golds.
export const FIELD_COLORS = [
  '#7fae4e', '#8fbf57', '#6d9e42', '#c9a94f', '#d9b95c',
  '#b98d3e', '#5f8f3e', '#e0c06a', '#7aa855', '#a8c25e',
];
export const FIELD_PLOWED = ['#8a6b42', '#7d5f3a', '#966f45'];
