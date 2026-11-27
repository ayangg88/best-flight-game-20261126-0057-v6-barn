// shots.js — deterministic scenes for the four screenshots.
// Each sets the plane, the mission and the camera, then freezes the sim
// so headless Chromium captures the same frame every time.
import { CFG } from './config.js';

export const SHOT_NAMES = ['cover', 'cockpit', 'tour', 'mail'];

export function applyShot(game, shot) {
  // setMission FIRST: it replaces game.p / game.world / game.run, so
  // the plane and world below must be read after it runs.
  if (shot === 'cover') game.setMission('dust');
  else game.setMission(shot === 'mail' ? 'mail' : 'tour');
  const p = game.p, world = game.world;
  game.shotMode = true;
  game.state = 'flying';
  game.camera = shot === 'cockpit' ? 'cockpit' : 'chase';

  if (shot === 'cover') {
    // Dusting Run: low pass at 42 m over North Corn, spray on, the grass
    // strip and the barn ahead, a tour ring in the distance.
    p.x = -900; p.y = 480; p.z = 42; p.heading = 2.2; // south-east, toward the strip
    p.speed = 38; p.throttle = 0.62; p.fuel = 0.82; p.spray = true;
    p.bank = -0.18; p.pitch = 0.02; p.grounded = false;
    world.dustFields[0].dusted = 1.4; // mid-spray progress bar
    game.run.time = 48; game.run.score = 100; game.run.fieldsDusted = 1;
    world.dustFields[4].done = true;
    game.run.message = 'NORTH CORN DUSTED 1/5  +100';
    game.run.messageT = 99;
  } else if (shot === 'cockpit') {
    // Cockpit close-up: lit brass dials, low over the patchwork and river.
    p.x = 420; p.y = -80; p.z = 68; p.heading = Math.PI; // south, river on the left
    p.speed = 46; p.throttle = 0.72; p.fuel = 0.64; p.spray = false;
    p.bank = 0.12; p.pitch = 0; p.grounded = false;
    game.run.time = 96; game.run.score = 300; game.run.ringsHit = 2;
    world.rings[0].done = true; world.rings[1].done = true;
    game.run.message = 'RING 2/8 — THREADED! +150';
    game.run.messageT = 99;
  } else if (shot === 'tour') {
    // Barnstormer Tour: ring 3 at the windmill, barn and silos ahead.
    p.x = -60; p.y = 60; p.z = 74; p.heading = 0; // north, at the windmill ring
    p.speed = 44; p.throttle = 0.7; p.fuel = 0.71; p.spray = false;
    p.bank = -0.22; p.pitch = 0.03; p.grounded = false;
    game.run.time = 74; game.run.score = 300; game.run.ringsHit = 2;
    world.rings[0].done = true; world.rings[1].done = true;
    game.run.message = 'RING 3/8 AHEAD — THREAD THE WINDMILL';
    game.run.messageT = 99;
  } else if (shot === 'mail') {
    // Mail Drop: final approach to the grass strip, fence at the far end.
    p.x = -350; p.y = -260; p.z = 26; p.heading = 0; // north, down the strip
    p.speed = 30; p.throttle = 0.3; p.fuel = 0.38; p.spray = false;
    p.bank = 0.05; p.pitch = -0.06; p.grounded = false;
    game.run.time = 132; game.run.score = 0;
    p.windX = -5; p.windY = 0.8; // the westerly crosswind, frozen for the shot
    game.run.message = 'FINAL — FLARE LATE, STOP BEFORE THE FENCE';
    game.run.messageT = 99;
  }
  game.t = shot === 'cover' ? 12.4 : shot === 'cockpit' ? 31.7 : shot === 'tour' ? 22.1 : 41.3;
}
