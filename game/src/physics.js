// physics.js — the Jenny's flight model: throttle, pitch, bank, stall,
// gusts, fuel, spray, landings and crashes. No drawing here.
import { CFG, MISSIONS } from './config.js';
import { clamp, lerp, wrapAngle } from './random.js';
import { fieldAt, onStrip } from './world.js';

export function newPlane() {
  return {
    x: CFG.start.x, y: CFG.start.y, z: CFG.start.z,
    heading: CFG.start.heading, pitch: 0, bank: 0,
    speed: 0, throttle: 0, fuel: 1, spray: false,
    vz: 0, grounded: true, crashed: false, landed: false, braking: false,
    windX: 0, windY: 0, gust: 0,
  };
}

export function newRun(missionId) {
  return {
    mission: MISSIONS.find((m) => m.id === missionId) || MISSIONS[0],
    score: 0, time: 0, running: false, done: false,
    ringsHit: 0, fieldsDusted: 0, spraySeconds: 0,
    message: '', messageT: 0, best: null,
  };
}

// Wind: a steady westerly (the crosswind on the north-south strip)
// plus slow gusts that shove the plane sideways.
export function windAt(t, shotMode) {
  const g = shotMode ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.31) * Math.sin(t * 0.113);
  return { wx: -(3.5 + 3.0 * g), wy: 1.2 * Math.sin(t * 0.21), gust: g };
}

export function updatePlane(p, run, world, input, dt, t, shotMode) {
  if (p.crashed || run.done) return;

  // --- throttle (W/S or Shift/Ctrl), smoothed so the engine putters up ---
  if (input.throttleUp) p.throttle = clamp(p.throttle + dt * 0.7, 0, 1);
  if (input.throttleDown) p.throttle = clamp(p.throttle - dt * 0.9, 0, 1);
  p.spray = input.spray && !p.grounded;

  // --- pitch & bank from the stick (arrows), eased toward the target ---
  const pitchTarget = (input.pitchUp ? 1 : 0) * CFG.climbRate - (input.pitchDown ? 1 : 0) * CFG.climbRate;
  const bankTarget = (input.rollRight ? 1 : 0) * CFG.bankMax - (input.rollLeft ? 1 : 0) * CFG.bankMax;
  // Mouse: steer by how far the pointer sits from screen centre.
  const mouseBank = input.mouseActive ? clamp(input.mouseX * 1.4, -1, 1) * CFG.bankMax : 0;
  const mousePitch = input.mouseActive ? clamp(-input.mouseY * 1.2, -1, 1) * CFG.climbRate : 0;
  p.pitch = lerp(p.pitch, pitchTarget + mousePitch, 1 - Math.pow(0.0015, dt));
  p.bank = lerp(p.bank, bankTarget + mouseBank, 1 - Math.pow(0.004, dt));

  // --- speed: throttle pulls toward its target; drag bites at the top ---
  const target = p.throttle * CFG.maxSpeed;
  p.speed += clamp(target - p.speed, -CFG.accel * dt * 1.4, CFG.accel * dt);
  const stalled = p.speed < CFG.minFlySpeed && !p.grounded;

  // --- heading: bank turns the plane; stalls make the turn mushy ---
  const turnAuthority = stalled ? 0.35 : 1;
  p.heading += -p.bank * p.speed * CFG.turnFactor * turnAuthority * dt;

  // --- wind pushes the airframe sideways, gusts hardest near the ground ---
  const w = windAt(t, shotMode);
  p.windX = w.wx; p.windY = w.wy; p.gust = w.gust;
  const windK = p.z < 120 ? 1 : 0.4;

  // --- move: forward along the heading, up by pitch, sink when stalled ---
  const fx = Math.sin(p.heading), fy = Math.cos(p.heading);
  let vz = Math.sin(p.pitch) * p.speed;
  if (stalled) vz -= (CFG.minFlySpeed - p.speed) * 0.55;
  if (p.grounded) vz = 0;
  p.vz = vz;
  p.x += fx * p.speed * dt + w.wx * windK * dt * (p.grounded ? 0 : 1);
  p.y += fy * p.speed * dt + w.wy * windK * dt * (p.grounded ? 0 : 1);
  p.z += vz * dt;

  // --- fuel: the engine drinks by throttle; the strip tank refills you ---
  if (!p.grounded && p.speed > 1) p.fuel = Math.max(0, p.fuel - CFG.fuelBurn * (0.35 + 0.65 * p.throttle) * dt);
  if (p.fuel <= 0 && p.throttle > 0) { p.throttle = 0; }
  if (p.grounded && p.speed < 2 && onStrip(p.x, p.y)) {
    p.fuel = Math.min(1, p.fuel + dt * 0.25);
  }

  // --- take-off roll: the Jenny lifts off once she has flying speed ---
  if (p.grounded) {
    if (p.speed > CFG.minFlySpeed + 4 && p.pitch > 0.08) {
      p.grounded = false; p.braking = false; p.z = 0.5;
      setMessage(run, 'AIRBORNE — GEAR UP, FLY HER GENTLE');
    } else if (p.speed > 55 && Math.abs(p.x - CFG.strip.x) > 60) {
      crash(p, run, 'RAN OFF THE STRIP INTO THE CORN');
    }
  }

  // --- braking after a mail touchdown: stop before the fence to win ---
  if (p.braking && p.grounded && !p.crashed) {
    p.throttle = 0;
    p.speed = Math.max(0, p.speed - 10 * dt);
    if (p.y >= CFG.strip.fenceY) {
      crash(p, run, 'THROUGH THE FENCE — MAIL EVERYWHERE');
    } else if (p.speed < 3) {
      p.braking = false; p.landed = true;
      run.done = true; run.score += run.mission.scoreLand;
      setMessage(run, 'MAIL DELIVERED — STOPPED BEFORE THE FENCE! +' + run.mission.scoreLand);
    }
  }

  // --- world edge: the valley turns you back ---
  const half = CFG.worldSize / 2 - 40;
  if (Math.abs(p.x) > half || Math.abs(p.y) > half) {
    p.heading = wrapAngle(p.heading + Math.PI);
    p.x = clamp(p.x, -half, half); p.y = clamp(p.y, -half, half);
    setMessage(run, 'EDGE OF THE VALLEY — TURNED BACK');
  }

  // --- ground contact: strip landings, fence, or a crash in the fields ---
  if (p.z <= 0 && !p.grounded) {
    p.z = 0;
    const strip = onStrip(p.x, p.y);
    const gentle = p.vz > -4.5 && p.speed < 34 && Math.abs(p.bank) < 0.35 && Math.abs(p.pitch) < 0.3;
    if (strip && gentle) {
      p.grounded = true;
      if (run.mission.id === 'mail' && !run.done) {
        // Mail Drop: touch down, then brake — stop before the fence to win.
        p.braking = true;
        setMessage(run, 'TOUCHDOWN — BRAKING FOR THE FENCE!');
      } else {
        setMessage(run, p.speed < 8 ? 'DOWN SAFE — REFUELLING AT THE STRIP' : 'TOUCHDOWN — ROLLING OUT');
      }
    } else if (strip && !gentle) {
      crash(p, run, p.vz <= -4.5 ? 'HARD LANDING — GEAR COLLAPSED' : 'TOO FAST FOR THE STRIP');
    } else {
      crash(p, run, 'BELLY LANDING IN THE FIELDS');
    }
  }

  // --- fuel out: glide her down, dead stick ---
  if (p.fuel <= 0 && !p.grounded && p.z < 3) {
    crash(p, run, 'OUT OF FUEL — DEAD-STICK IN THE CORN');
  }

  // --- mission progress ---
  if (run.running && !run.done) run.time += dt;
  if (run.mission.id === 'dust') updateDusting(p, run, world, dt);
  if (run.mission.id === 'tour') updateTour(p, run, world);
  if (run.messageT > 0) run.messageT -= dt;
}

export function setMessage(run, msg) { run.message = msg; run.messageT = 4.5; }

export function crash(p, run, why) {
  p.crashed = true; p.speed = 0; p.z = 0;
  setMessage(run, 'CRASHED — ' + why);
}

function updateDusting(p, run, world, dt) {
  if (!p.spray || p.grounded) return;
  const f = fieldAt(world, p.x, p.y);
  if (!f || f.done) return;
  if (p.z <= CFG.sprayAltMax && p.speed > 12) {
    f.dusted += dt; run.spraySeconds += dt;
    if (f.dusted >= CFG.sprayNeed) {
      f.done = true; run.fieldsDusted++; run.score += run.mission.scoreField;
      setMessage(run, f.name + ' DUSTED ' + run.fieldsDusted + '/5  +' + run.mission.scoreField);
      if (run.fieldsDusted >= 5) {
        run.done = true; run.score += 200;
        setMessage(run, 'DUSTING RUN COMPLETE! ALL 5 FIELDS  +200 BONUS');
      }
    }
  }
}

function updateTour(p, run, world) {
  const next = world.rings.find((r) => !r.done);
  if (!next) return;
  const dx = p.x - next.x, dy = p.y - next.y, dz = p.z - next.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (dist < CFG.ringRadius + 2 && p.speed > 10) {
    next.done = true; run.ringsHit++; run.score += run.mission.scoreRing;
    setMessage(run, 'RING ' + run.ringsHit + '/8 — THREADED! +' + run.mission.scoreRing);
    if (run.ringsHit >= 8) {
      run.done = true; run.score += 250;
      setMessage(run, 'BARNSTORMER TOUR COMPLETE! ALL 8 RINGS  +250 BONUS');
    }
  }
}

// Best times live in localStorage when the browser allows it.
export function loadBest(missionId) {
  try { return JSON.parse(localStorage.getItem('barnstormer-best-' + missionId) || 'null'); } catch { return null; }
}
export function saveBest(missionId, run) {
  try {
    const prev = loadBest(missionId);
    if (!prev || run.time < prev.time || run.score > prev.score) {
      localStorage.setItem('barnstormer-best-' + missionId, JSON.stringify({ time: run.time, score: run.score }));
      return true;
    }
  } catch { /* hosted pages may block storage; the run still counts */ }
  return false;
}
