// main.js — Barnstormer Crop Duster: the game loop, state machine,
// particles and screenshot mode. Wires config + world + physics +
// render + hud + audio + input together and nothing else.
import { CFG, MISSIONS } from './config.js';
import { buildWorld } from './world.js';
import { newPlane, newRun, updatePlane, loadBest, saveBest } from './physics.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import {
  cameraFor, makeProjector, drawSky, drawWorld, drawPlane,
  drawCockpitFrame, drawParticles,
} from './render.js';
import { drawHud, drawDialRow, drawTitle, drawPause, drawEnd } from './hud.js';
import { applyShot } from './shots.js';
import { clamp, mulberry32 } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const game = {
  p: newPlane(),
  world: buildWorld(1931),
  run: newRun('dust'),
  input: createInput(canvas),
  audio: createAudio(),
  state: 'title', // title | flying | paused | over
  camera: 'chase',
  t: 0,
  particles: [],
  record: false,
  shotMode: false,
  crashPlayed: false,
  winPlayed: false,
};

function setMission(id) {
  game.p = newPlane();
  game.world = buildWorld(1931);
  game.run = newRun(id);
  game.run.best = loadBest(id);
  game.run.running = true;
  game.particles = [];
  game.crashPlayed = false;
  game.winPlayed = false;
  game.state = 'flying';
}

function restart() { setMission(game.run.mission.id); }
function nextMission() {
  const i = MISSIONS.findIndex((m) => m.id === game.run.mission.id);
  setMission(MISSIONS[(i + 1) % MISSIONS.length].id);
}

game.setMission = setMission;

// Debug handle for play-testing (screenshots and the local test script).
window.__debug = game;

// Title-screen card hit test (same geometry as hud.drawTitle).
function titleCardAt(x, y) {
  const W = canvas.width, H = canvas.height;
  const cw = 300, ch = 150, gap = 26;
  const x0 = (W - (cw * 3 + gap * 2)) / 2;
  const y0 = H * 0.14 + 186;
  for (let i = 0; i < 3; i++) {
    const cx = x0 + i * (cw + gap);
    if (x >= cx && x <= cx + cw && y >= y0 && y <= y0 + ch) return MISSIONS[i].id;
  }
  return null;
}

canvas.addEventListener('click', (e) => {
  game.audio.unlock();
  if (game.state !== 'title') return;
  const r = canvas.getBoundingClientRect();
  const id = titleCardAt(e.clientX - r.left, e.clientY - r.top);
  if (id) setMission(id);
});

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

function spawnParticles(dt) {
  const p = game.p, W = canvas.width, H = canvas.height;
  const rng = Math.random;
  if (p.spray && !p.grounded && p.z <= CFG.sprayAltMax) {
    for (let i = 0; i < 6; i++) {
      game.particles.push({
        x: W / 2 + (rng() - 0.5) * 120, y: H * 0.62 + rng() * 20,
        vx: (rng() - 0.5) * 30, vy: 40 + rng() * 60,
        r: 3 + rng() * 5, life: 0.9, max: 0.9, color: 'rgba(230,240,200,A)',
      });
    }
  }
  if (p.grounded && p.speed > 6) {
    game.particles.push({
      x: W / 2 + (rng() - 0.5) * 90, y: H * 0.78,
      vx: (rng() - 0.5) * 20, vy: -14 - rng() * 20,
      r: 4 + rng() * 6, life: 0.7, max: 0.7, color: 'rgba(200,180,140,A)',
    });
  }
  if (p.crashed) {
    for (let i = 0; i < 4; i++) {
      game.particles.push({
        x: W / 2 + (rng() - 0.5) * 70, y: H * 0.6 + (rng() - 0.5) * 30,
        vx: (rng() - 0.5) * 24, vy: -30 - rng() * 30,
        r: 6 + rng() * 8, life: 1.4, max: 1.4, color: 'rgba(90,90,90,A)',
      });
    }
  }
  for (const pt of game.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);
}

function handleKeys() {
  const pressed = game.input.pressed;
  if (pressed.has('KeyC')) game.camera = game.camera === 'chase' ? 'cockpit' : 'chase';
  if (game.state === 'title') {
    if (pressed.has('Digit1')) setMission('dust');
    else if (pressed.has('Digit2')) setMission('tour');
    else if (pressed.has('Digit3')) setMission('mail');
  } else if (game.state === 'flying') {
    if (pressed.has('KeyP') || pressed.has('Escape')) game.state = 'paused';
    if (pressed.has('KeyR')) restart();
    if (pressed.has('KeyM')) nextMission();
    if (pressed.has('KeyT')) game.state = 'title';
  } else if (game.state === 'paused') {
    if (pressed.has('KeyP') || pressed.has('Escape')) game.state = 'flying';
    if (pressed.has('KeyR')) restart();
    if (pressed.has('KeyM')) nextMission();
    if (pressed.has('KeyT')) game.state = 'title';
  } else if (game.state === 'over') {
    if (pressed.has('KeyR')) restart();
    if (pressed.has('KeyM')) nextMission();
    if (pressed.has('KeyT')) game.state = 'title';
  }
  if (pressed.size) game.audio.unlock();
  game.input.clearPressed();
}

function render() {
  const W = canvas.width, H = canvas.height;
  const p = game.p, run = game.run;
  drawSky(ctx, W, H, game.t, p);
  const basis = cameraFor(p, game.camera);
  const P = makeProjector(W, H, basis);
  drawWorld(ctx, W, H, P, game.world, p, run, game.t);
  if (game.camera === 'chase') {
    drawPlane(ctx, W, H, p, game.t);
  } else {
    drawCockpitFrame(ctx, W, H, p, game.t);
  }
  drawParticles(ctx, W, H, game.particles);
  drawHud(ctx, W, H, p, run, game.t);
  drawDialRow(ctx, W, H, p, game.camera === 'cockpit');
  if (game.state === 'title') {
    drawTitle(ctx, W, H, game.t, MISSIONS.map((m) => loadBest(m.id)));
  } else if (game.state === 'paused') {
    drawPause(ctx, W, H);
  } else if (game.state === 'over') {
    drawEnd(ctx, W, H, p, run, game.record);
  }
  // Controls hint, flying only.
  if (game.state === 'flying') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('W/S throttle · ↑↓ pitch · ←→ bank · SPACE spray · C camera · P pause', 16, H - 14);
  }
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  game.t += dt;
  handleKeys();
  if (game.state === 'flying') {
    updatePlane(game.p, game.run, game.world, game.input, dt, game.t, game.shotMode);
    spawnParticles(dt);
    game.audio.update(game.p, dt);
    if (game.p.crashed && !game.crashPlayed) {
      game.crashPlayed = true;
      game.audio.thud();
      game.state = 'over';
    }
    if (game.run.done && !game.winPlayed) {
      game.winPlayed = true;
      game.audio.chime(true);
      game.record = saveBest(game.run.mission.id, game.run);
      game.state = 'over';
    }
  }
  render();
  // Test hook: the screenshot script reads this.
  window.BARN = {
    state: game.state, mission: game.run.mission.id,
    x: game.p.x, y: game.p.y, z: game.p.z, speed: game.p.speed,
    score: game.run.score, rings: game.run.ringsHit,
    fields: game.run.fieldsDusted, crashed: game.p.crashed,
    done: game.run.done, fuel: game.p.fuel, camera: game.camera,
  };
  if (!game.shotMode) requestAnimationFrame(frame);
}

// --- screenshot mode: one frozen, deterministic frame ---
if (shot) {
  applyShot(game, shot);
  // A fixed spray trail, only for shots where the spray is actually on.
  if (game.p.spray) {
    const rng = mulberry32(7);
    for (let i = 0; i < 26; i++) {
      game.particles.push({
        x: canvas.width / 2 + (rng() - 0.5) * 140, y: canvas.height * 0.62 + rng() * 30,
        vx: 0, vy: 0, r: 3 + rng() * 5, life: 0.9, max: 0.9, color: 'rgba(230,240,200,A)',
      });
    }
  }
  render();
  window.BARN = {
    state: game.state, mission: game.run.mission.id,
    x: game.p.x, y: game.p.y, z: game.p.z, speed: game.p.speed,
    score: game.run.score, rings: game.run.ringsHit,
    fields: game.run.fieldsDusted, crashed: game.p.crashed,
    done: game.run.done, fuel: game.p.fuel, camera: game.camera,
  };
  window.__ready = true;
} else {
  requestAnimationFrame(frame);
}
