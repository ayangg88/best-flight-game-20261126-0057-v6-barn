// hud.js — glass HUD, lit brass cockpit dials, mission banner,
// title / pause / end screens. Everything the pilot reads.
import { CFG } from './config.js';
import { clamp, fmt, fmtTime, compass } from './random.js';

function glass(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = 'rgba(12,18,26,0.42)';
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath(); ctx.roundRect(x + 1, y + 1, w - 2, h * 0.42, [r, r, 4, 4]); ctx.fill();
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(255,255,255,0.22)') {
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2); ctx.fill();
}

export function drawHud(ctx, W, H, p, run, t) {
  ctx.textBaseline = 'alphabetic';
  // --- top-left: ALT / SPD / HDG ---
  glass(ctx, 16, 14, 250, 92);
  ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('ALTITUDE', 30, 36); ctx.fillText('SPEED', 30, 62); ctx.fillText('HEADING', 30, 88);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 20px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(Math.max(0, Math.round(p.z)) + ' m', 250, 38);
  ctx.fillText(Math.round(p.speed * 3.6) + ' km/h', 250, 64);
  ctx.fillText(compass(p.heading), 250, 90);

  // --- top-right: fuel, throttle, timer, score ---
  glass(ctx, W - 266, 14, 250, 92);
  ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('FUEL', W - 252, 36); ctx.fillText('THROTTLE', W - 252, 62);
  ctx.fillText('TIME  ' + fmtTime(run.time), W - 252, 88);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 20px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(String(run.score), W - 30, 90);
  bar(ctx, W - 196, 26, 150, 10, p.fuel, p.fuel < 0.25 ? '#ff5a3c' : '#7ed957');
  bar(ctx, W - 196, 52, 150, 10, p.throttle, '#ffb828');
  if (p.fuel < 0.25 && !p.grounded) {
    ctx.fillStyle = Math.sin(t * 8) > 0 ? '#ff5a3c' : '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL — LAND AT THE STRIP', W - 141, 122);
  }

  // --- mission banner: name, goal and the constraint, always on screen ---
  const m = run.mission;
  const bw = 640, bx = (W - bw) / 2;
  glass(ctx, bx, 14, bw, 62);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb828'; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(m.tag + '  ·  ' + m.goal, W / 2, 38);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(m.constraint, W / 2, 60);
  // Mission progress chips under the banner.
  ctx.font = 'bold 12px system-ui, sans-serif';
  if (m.id === 'dust') {
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText('FIELDS DUSTED  ' + run.fieldsDusted + ' / 5', W / 2, 94);
  } else if (m.id === 'tour') {
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText('RINGS  ' + run.ringsHit + ' / 8', W / 2, 94);
  } else {
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(p.grounded ? 'ON THE GROUND — REFUELLING' : 'FLY TO THE STRIP — WIND FROM THE WEST ' + Math.round(Math.abs(p.windX)) + ' m/s', W / 2, 94);
  }

  // --- centre flash message ---
  if (run.messageT > 0 && run.message) {
    const a = clamp(run.messageT, 0, 1);
    ctx.globalAlpha = a;
    ctx.font = 'bold 22px system-ui, sans-serif';
    const w = ctx.measureText(run.message).width + 36;
    glass(ctx, (W - w) / 2, H * 0.30, w, 44, 22);
    ctx.fillStyle = run.message.startsWith('CRASHED') ? '#ff8a70' : '#ffe9b0';
    ctx.textAlign = 'center';
    ctx.fillText(run.message, W / 2, H * 0.30 + 30);
    ctx.globalAlpha = 1;
  }

  // --- stall / spray warnings ---
  if (p.speed < CFG.minFlySpeed && !p.grounded && !p.crashed) {
    ctx.fillStyle = Math.sin(t * 10) > 0 ? '#ff5a3c' : '#fff';
    ctx.font = 'bold 18px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⚠ STALL — NOSE DOWN, THROTTLE UP', W / 2, H * 0.40);
  }
  if (p.spray) {
    ctx.fillStyle = '#c8f5c0';
    ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('SPRAYING ✦ ' + (p.z <= CFG.sprayAltMax ? 'BELOW 60 m — GOOD' : 'TOO HIGH — GET BELOW 60 m'), W / 2, H * 0.44);
  }
}

// One brass dial: lit face, tick marks, needle, glass glint.
export function drawDial(ctx, x, y, r, label, value, min, max, unit, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  // Brass ring + lit cream face.
  const ring = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
  ring.addColorStop(0, '#e8c96a'); ring.addColorStop(0.7, '#a8842e'); ring.addColorStop(1, '#6e5518');
  ctx.fillStyle = ring;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  const face = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r * 0.86);
  face.addColorStop(0, '#fff8dd'); face.addColorStop(1, '#e8d9a8');
  ctx.fillStyle = face;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2); ctx.fill();
  // Tick marks only — no numbers around the rim (they collided with the
  // label at small sizes). Cardinal letters for the compass only.
  const start = Math.PI * 0.75, sweep = Math.PI * 1.5;
  ctx.strokeStyle = '#3a2a1a'; ctx.fillStyle = '#3a2a1a';
  const steps = opts.steps || 5;
  for (let i = 0; i <= steps; i++) {
    const a = start + (sweep * i) / steps;
    const x1 = Math.cos(a) * r * 0.72, y1 = Math.sin(a) * r * 0.72;
    const x2 = Math.cos(a) * r * 0.82, y2 = Math.sin(a) * r * 0.82;
    ctx.lineWidth = i % 2 === 0 ? 2.5 : 1.2;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  if (opts.cardinal) {
    ctx.font = 'bold ' + Math.max(9, r * 0.2) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const letters = ['N', 'E', 'S', 'W'];
    for (let i = 0; i < 4; i++) {
      const aa = -Math.PI / 2 + (i * Math.PI) / 2;
      ctx.fillText(letters[i], Math.cos(aa) * r * 0.58, Math.sin(aa) * r * 0.58);
    }
  }
  // Needle.
  const frac = clamp((value - min) / (max - min), 0, 1);
  const na = start + sweep * frac;
  ctx.strokeStyle = '#b3271e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(na) * r * 0.68, Math.sin(na) * r * 0.68); ctx.stroke();
  ctx.fillStyle = '#3a2a1a';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.09, 0, Math.PI * 2); ctx.fill();
  // Label at the top inside the face, digital readout at the bottom.
  ctx.fillStyle = '#3a2a1a';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold ' + Math.max(9, r * 0.17) + 'px system-ui, sans-serif';
  ctx.fillText(label, 0, -r * 0.42);
  ctx.font = 'bold ' + Math.max(10, r * 0.24) + 'px system-ui, sans-serif';
  ctx.fillText(fmt(value, opts.decimals || 0) + (unit || ''), 0, r * 0.52);
  // Glass glint.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.8, Math.PI * 1.05, Math.PI * 1.45); ctx.stroke();
  ctx.restore();
}

// The dial row: altimeter, airspeed, compass, fuel, RPM.
export function drawDialRow(ctx, W, H, p, big = false) {
  const r = big ? 62 : 40;
  const y = big ? H - r - 26 : H - r - 14;
  const gap = r * 2 + (big ? 26 : 14);
  const total = gap * 5 - (big ? 26 : 14);
  let x = (W - total) / 2 + r;
  const deg = ((p.heading * 180 / Math.PI) % 360 + 360) % 360;
  drawDial(ctx, x, y, r, 'ALTITUDE', Math.max(0, p.z), 0, 200, ' m', { steps: 4 }); x += gap;
  drawDial(ctx, x, y, r, 'AIRSPEED', p.speed * 3.6, 0, 240, '', { steps: 4 }); x += gap;
  drawDial(ctx, x, y, r, 'HEADING', deg, 0, 360, '°', { steps: 8, cardinal: true }); x += gap;
  drawDial(ctx, x, y, r, 'FUEL', p.fuel * 100, 0, 100, '%', { steps: 4 }); x += gap;
  drawDial(ctx, x, y, r, 'ENGINE', p.throttle * 100, 0, 100, '%', { steps: 4 });
}

// --- screens ---
export function drawTitle(ctx, W, H, t, bests) {
  ctx.fillStyle = 'rgba(20,16,8,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb828';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('✦  GOLDEN VALLEY AIRFIELD  ·  EST. 1931  ✦', W / 2, H * 0.14 + 18);
  ctx.fillStyle = '#fff6cf';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('BARNSTORMER', W / 2, H * 0.14 + 76);
  ctx.font = 'italic 30px Georgia, serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText('Crop Duster', W / 2, H * 0.14 + 116);
  ctx.fillStyle = '#fff';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('A 1930s biplane, a patchwork valley, three jobs to fly. Pick a mission, mind your fuel,', W / 2, H * 0.14 + 148);
  ctx.fillText('and never trust the wind on the grass strip.', W / 2, H * 0.14 + 170);

  // Three mission cards.
  const cards = [
    { n: '1', name: 'DUSTING RUN', rule: 'STAY BELOW 60 m · SPRAY ON', goal: 'Dust 5 marked fields' },
    { n: '2', name: 'BARNSTORMER TOUR', rule: 'FLY ALL 8 RINGS', goal: 'Barn, silos & windmill' },
    { n: '3', name: 'MAIL DROP', rule: 'LAND & STOP BEFORE THE FENCE', goal: 'Crosswind landing' },
  ];
  const cw = 300, ch = 150, gap = 26;
  const x0 = (W - (cw * 3 + gap * 2)) / 2;
  const y0 = H * 0.14 + 186;
  cards.forEach((c, i) => {
    const x = x0 + i * (cw + gap);
    glass(ctx, x, y0, cw, ch, 16);
    ctx.fillStyle = '#ffb828'; ctx.font = 'bold 26px Georgia, serif';
    ctx.fillText(c.n, x + cw / 2, y0 + 40);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(c.name, x + cw / 2, y0 + 70);
    ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(c.rule, x + cw / 2, y0 + 96);
    ctx.fillStyle = '#d8e6f2'; ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(c.goal, x + cw / 2, y0 + 120);
    const b = bests[i];
    if (b) {
      ctx.fillStyle = '#7ed957'; ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText('BEST  ' + fmtTime(b.time) + '  ·  ' + b.score + ' PTS', x + cw / 2, y0 + 140);
    }
  });

  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('PRESS  1 · 2 · 3  TO FLY A MISSION      —      OR CLICK A CARD', W / 2, y0 + ch + 36);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText('W / S throttle   ·   ↑ ↓ pitch   ·   ← → bank   ·   SPACE spray   ·   C camera   ·   P pause   ·   R restart', W / 2, y0 + ch + 62);
  ctx.fillStyle = '#c8d6e2';
  ctx.fillText('Mouse steers too — hold the pointer left or right of centre to bank.', W / 2, y0 + ch + 86);
}

export function drawPause(ctx, W, H) {
  ctx.fillStyle = 'rgba(10,12,16,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6cf'; ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('PAUSED', W / 2, H * 0.42);
  ctx.fillStyle = '#ffe9b0'; ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('P resume  ·  R restart  ·  M change mission  ·  T title screen', W / 2, H * 0.42 + 40);
}

export function drawEnd(ctx, W, H, p, run, isRecord) {
  ctx.fillStyle = 'rgba(10,12,16,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  const won = run.done;
  ctx.fillStyle = won ? '#7ed957' : '#ff8a70';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText(won ? 'MISSION COMPLETE!' : 'CRASHED', W / 2, H * 0.34);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(run.mission.name + '  ·  SCORE ' + run.score + '  ·  TIME ' + fmtTime(run.time), W / 2, H * 0.34 + 42);
  if (isRecord) {
    ctx.fillStyle = '#ffb828'; ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('★ NEW BEST TIME FOR THIS MISSION ★', W / 2, H * 0.34 + 72);
  }
  ctx.fillStyle = '#ffe9b0'; ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('R fly again  ·  M next mission  ·  T title screen', W / 2, H * 0.34 + 108);
}
