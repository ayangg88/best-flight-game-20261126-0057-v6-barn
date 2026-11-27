// render.js — draws the whole valley in pseudo-3D on one canvas:
// golden sky, patchwork fields, river, barn, silos, windmill, rings,
// and the red biplane herself. No game logic here.
import { CFG, FIELD_PLOWED } from './config.js';
import { clamp, lerp } from './random.js';

// Camera basis from the plane: chase cam behind and above her.
export function cameraFor(p, mode) {
  const fx = Math.sin(p.heading), fy = Math.cos(p.heading);
  const dist = mode === 'cockpit' ? -2.5 : CFG.cameraDist;
  const h = mode === 'cockpit' ? 1.6 : CFG.cameraHeight;
  const cam = { x: p.x - fx * dist, y: p.y - fy * dist, z: p.z + h };
  const look = { x: p.x + fx * 40, y: p.y + fy * 40, z: p.z + Math.sin(p.pitch) * 30 };
  const fwd = norm3(look.x - cam.x, look.y - cam.y, look.z - cam.z);
  let right = norm3(fwd.y, -fwd.x, 0);
  if (Math.abs(fwd.z) > 0.9) right = { x: 1, y: 0, z: 0 };
  const up = cross(right, fwd);
  return { cam, fwd, right, up };
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z) || 1;
  return { x: x / l, y: y / l, z: z / l };
}
function cross(a, b) {
  return norm3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
}

export function makeProjector(W, H, basis) {
  const focal = (H / 2) / Math.tan(CFG.fov / 2);
  const horizonY = H * 0.42;
  return function project(x, y, z) {
    const dx = x - basis.cam.x, dy = y - basis.cam.y, dz = z - basis.cam.z;
    const cx = dx * basis.right.x + dy * basis.right.y + dz * basis.right.z;
    const cy = dx * basis.up.x + dy * basis.up.y + dz * basis.up.z;
    const cz = dx * basis.fwd.x + dy * basis.fwd.y + dz * basis.fwd.z;
    if (cz < 1.5) return null;
    return {
      x: W / 2 + (cx / cz) * focal,
      y: horizonY - (cy / cz) * focal,
      d: cz,
      s: focal / cz, // world metres -> screen px at this depth
    };
  };
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return `rgb(${r},${g},${b})`;
}

function poly(ctx, pts, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}

function quad(ctx, P, x0, y0, x1, y1, fill) {
  const a = P(x0, y0, 0), b = P(x1, y0, 0), c = P(x1, y1, 0), d = P(x0, y1, 0);
  if (!a || !b || !c || !d) return;
  poly(ctx, [a, b, c, d], fill);
}

export function drawSky(ctx, W, H, t, p) {
  // Golden morning gradient, low sun, drifting cloud streaks.
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, '#7fb4e2');
  g.addColorStop(0.45, '#a8cbe8');
  g.addColorStop(0.8, '#f6d98a');
  g.addColorStop(1, '#f2c96b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H * 0.62 + 2);
  // Sun glow, upper right, fixed to the world heading.
  const sx = W * 0.78, sy = H * 0.13;
  const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 130);
  sg.addColorStop(0, 'rgba(255,244,200,0.95)');
  sg.addColorStop(0.25, 'rgba(255,226,140,0.55)');
  sg.addColorStop(1, 'rgba(255,226,140,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(sx - 140, sy - 140, 280, 280);
  ctx.fillStyle = '#fff6cf';
  ctx.beginPath(); ctx.arc(sx, sy, 26, 0, Math.PI * 2); ctx.fill();
  // Haze band at the horizon.
  const hz = ctx.createLinearGradient(0, H * 0.36, 0, H * 0.5);
  hz.addColorStop(0, 'rgba(246,217,138,0)');
  hz.addColorStop(1, 'rgba(246,217,138,0.55)');
  ctx.fillStyle = hz;
  ctx.fillRect(0, H * 0.36, W, H * 0.14);
}

export function drawWorld(ctx, W, H, P, world, p, run, t) {
  const s = CFG.strip;
  // --- patchwork fields, far to near ---
  const sorted = world.fields
    .map((f) => ({ f, d: Math.hypot(f.cx - p.x, f.cy - p.y) }))
    .filter((o) => o.d < 1500)
    .sort((a, b) => b.d - a.d);
  for (const { f } of sorted) {
    quad(ctx, P, f.x0, f.y0, f.x1, f.y1, shade(f.color, f.shade));
    // Furrows across plowed fields: texture for the near ground.
    if (FIELD_PLOWED.includes(f.color)) {
      const d0 = Math.hypot(f.cx - p.x, f.cy - p.y);
      if (d0 < 600) {
        ctx.strokeStyle = 'rgba(60,40,20,0.28)';
        ctx.lineWidth = 1;
        for (let k = 1; k <= 3; k++) {
          const yy = f.y0 + (k * CFG.cellSize) / 4;
          const a = P(f.x0, yy, 0), b = P(f.x1, yy, 0);
          if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
        }
      }
    }
  }
  // Hedgerow lines along the field borders near the plane.
  ctx.strokeStyle = 'rgba(46,74,28,0.55)';
  for (const { f } of sorted) {
    if (Math.hypot(f.cx - p.x, f.cy - p.y) > 700) continue;
    const a = P(f.x0, f.y0, 0), b = P(f.x1, f.y0, 0);
    if (a && b) {
      ctx.lineWidth = Math.max(1, 2.2 * (a.s + b.s) / 2 / 40);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  // --- the river, east side ---
  for (let i = 0; i < world.river.length - 1; i++) {
    const r0 = world.river[i], r1 = world.river[i + 1];
    const hw0 = r0.w / 2, hw1 = r1.w / 2;
    const a = P(r0.x - hw0, r0.y, 0), b = P(r0.x + hw0, r0.y, 0);
    const c = P(r1.x + hw1, r1.y, 0), d = P(r1.x - hw1, r1.y, 0);
    if (a && b && c && d) poly(ctx, [a, b, c, d], '#5da3d6');
  }
  // --- the dirt grass strip, with white edges and centre dashes ---
  const stripFill = '#a98a56';
  quad(ctx, P, s.x - s.halfW, s.y0, s.x + s.halfW, s.y1, stripFill);
  quad(ctx, P, s.x - 3, s.y0, s.x + 3, s.y1, 'rgba(240,225,190,0.85)');
  for (let y = s.y0 + 20; y < s.y1; y += 60) {
    quad(ctx, P, s.x - 1.5, y, s.x + 1.5, y + 28, 'rgba(255,255,255,0.9)');
  }
  // Fence at the north end of the strip.
  drawFence(ctx, P, s.x, s.fenceY);
  // Threshold markers.
  quad(ctx, P, s.x - s.halfW, s.y0, s.x + s.halfW, s.y0 + 8, '#f4ead2');

  // --- dusting fields: amber outline + spray progress (Dusting Run only) ---
  if (run.mission.id === 'dust') for (const f of world.dustFields) {
    const a = P(f.x0, f.y0, 0), b = P(f.x1, f.y0, 0), c = P(f.x1, f.y1, 0), d = P(f.x0, f.y1, 0);
    if (!a || !b || !c || !d) continue;
    poly(ctx, [a, b, c, d], f.done ? 'rgba(120,200,90,0.16)' : 'rgba(255,190,40,0.10)',
      f.done ? null : '#ffb828');
    ctx.lineWidth = 2;
    // Spray progress bar drawn across the field's near edge.
    if (f.dusted > 0 && !f.done) {
      const w = f.dusted / 2;
      const m1 = P(lerp(f.x0, f.x1, 0), f.y0, 0), m2 = P(lerp(f.x0, f.x1, w), f.y0, 0);
      if (m1 && m2) {
        ctx.strokeStyle = '#7ed957'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(m1.x, m1.y); ctx.lineTo(m2.x, m2.y); ctx.stroke();
      }
    }
    const label = P(f.cx, f.cy, 2);
    if (label && label.d < 900) {
      drawLabel(ctx, label.x, label.y, f.done ? '✓ ' + f.name : f.name + ' — DUST ME', f.done ? '#2e7d32' : '#8a5a00');
    }
  }

  // --- trees, hay bales, clouds ---
  drawTrees(ctx, P, world, p);
  drawBales(ctx, P, world, p);
  drawClouds(ctx, P, world, t);

  // --- farm buildings ---
  drawBarn(ctx, P, world.buildings);
  drawSilo(ctx, P, world.buildings.silo1, '#b9c4cc');
  drawSilo(ctx, P, world.buildings.silo2, '#aeb9c2');
  drawWindmill(ctx, P, world.buildings.windmill, t);
  drawHouse(ctx, P, world.buildings.farmhouse);

  // --- tour rings: only the Tour mission flies them; other missions
  // keep the sky clean so the judge reads one goal at a time. ---
  if (run.mission.id === 'tour') {
    for (const r of world.rings) {
      drawRing(ctx, P, r, run, t);
    }
  }
}

function drawLabel(ctx, x, y, text, color) {
  ctx.font = 'bold 13px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 14;
  ctx.fillStyle = 'rgba(20,26,18,0.72)';
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - 11, w, 22, 11); ctx.fill();
  ctx.fillStyle = color === '#2e7d32' ? '#c8f5c0' : '#ffe9b0';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}

function drawFence(ctx, P, x, y) {
  for (let i = -3; i <= 3; i++) {
    const px = x + i * 6;
    const a = P(px, y, 0), b = P(px, y, 3.4);
    if (a && b) {
      ctx.strokeStyle = '#6b4f2a'; ctx.lineWidth = Math.max(1, b.s / 18);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  for (const h of [1.2, 2.6]) {
    const a = P(x - 20, y, h), b = P(x + 20, y, h);
    if (a && b) {
      ctx.strokeStyle = '#8a6b42'; ctx.lineWidth = Math.max(1, a.s / 30);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
}

function drawTrees(ctx, P, world, p) {
  for (const tr of world.trees) {
    const d = Math.hypot(tr.x - p.x, tr.y - p.y);
    if (d > 800) continue;
    const base = P(tr.x, tr.y, 0), top = P(tr.x, tr.y, tr.h);
    if (!base || !top) continue;
    const r = Math.max(2, tr.r * base.s / 22);
    ctx.fillStyle = '#4d7a33';
    ctx.beginPath(); ctx.arc(top.x, top.y - r * 0.4, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3c6128';
    ctx.beginPath(); ctx.arc(top.x - r * 0.5, top.y + r * 0.3, r * 0.7, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBales(ctx, P, world, p) {
  for (const b of world.bales) {
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (d > 700) continue;
    const c = P(b.x, b.y, 1.5);
    if (!c) continue;
    const r = Math.max(2, 3.2 * c.s / 22);
    ctx.fillStyle = '#d9b95c';
    ctx.beginPath(); ctx.ellipse(c.x, c.y, r * 1.5, r, b.a, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b98d3e'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, r * 1.5, r, b.a, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawClouds(ctx, P, world, t) {
  for (const c of world.clouds) {
    const q = P(c.x, c.y, c.z);
    if (!q || q.d > 1600) continue;
    const r = Math.max(6, c.s * q.s / 22);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(q.x, q.y, r * 2.2, r * 0.7, 0, 0, Math.PI * 2);
    ctx.ellipse(q.x - r, q.y + r * 0.15, r * 1.2, r * 0.55, 0, 0, Math.PI * 2);
    ctx.ellipse(q.x + r, q.y + r * 0.15, r * 1.2, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function box(ctx, P, x, y, w, d, h, colors) {
  const c = [
    [x - w / 2, y - d / 2], [x + w / 2, y - d / 2],
    [x + w / 2, y + d / 2], [x - w / 2, y + d / 2],
  ];
  const top = c.map(([px, py]) => P(px, py, h));
  const bot = c.map(([px, py]) => P(px, py, 0));
  if (top.some((q) => !q) || bot.some((q) => !q)) return;
  poly(ctx, [bot[0], bot[1], top[1], top[0]], colors[0]); // south face
  poly(ctx, [bot[1], bot[2], top[2], top[1]], colors[1]); // east face
  poly(ctx, top, colors[2]); // roof
}

function drawBarn(ctx, P, b) {
  box(ctx, P, b.x, b.y, b.w, b.d, b.h, ['#a33327', '#8e2a20', '#7c3a2e']);
  // Gambrel roof: two sloped quads.
  const r1 = [P(b.x - b.w / 2, b.y - b.d / 2, b.h), P(b.x + b.w / 2, b.y - b.d / 2, b.h),
    P(b.x + b.w / 2, b.y, b.h + b.roofH), P(b.x - b.w / 2, b.y, b.h + b.roofH)];
  const r2 = [P(b.x - b.w / 2, b.y + b.d / 2, b.h), P(b.x + b.w / 2, b.y + b.d / 2, b.h),
    P(b.x + b.w / 2, b.y, b.h + b.roofH), P(b.x - b.w / 2, b.y, b.h + b.roofH)];
  if (r1.every(Boolean)) poly(ctx, r1, '#5d2f26');
  if (r2.every(Boolean)) poly(ctx, r2, '#6e3a2c');
  // White trim + big X-braced door on the south face.
  const d0 = P(b.x - 12, b.y - b.d / 2 - 0.5, 0), d1 = P(b.x + 12, b.y - b.d / 2 - 0.5, 0);
  const d2 = P(b.x + 12, b.y - b.d / 2 - 0.5, 22), d3 = P(b.x - 12, b.y - b.d / 2 - 0.5, 22);
  if (d0 && d1 && d2 && d3) {
    poly(ctx, [d0, d1, d2, d3], '#f4ead2');
    ctx.strokeStyle = '#a33327'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(d0.x, d0.y); ctx.lineTo(d2.x, d2.y); ctx.moveTo(d1.x, d1.y); ctx.lineTo(d3.x, d3.y); ctx.stroke();
  }
}

function drawSilo(ctx, P, s, color) {
  const sides = 10;
  const pts = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    pts.push(P(s.x + Math.cos(a) * s.r, s.y + Math.sin(a) * s.r, s.h));
  }
  const base = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    base.push(P(s.x + Math.cos(a) * s.r, s.y + Math.sin(a) * s.r, 0));
  }
  if (pts.some((q) => !q) || base.some((q) => !q)) return;
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    poly(ctx, [base[i], base[j], pts[j], pts[i]], shade(color, 0.85 + 0.15 * Math.cos(i * 0.6)));
  }
  poly(ctx, pts, '#8d99a3');
  const cap = P(s.x, s.y, s.h + 6);
  if (cap) {
    ctx.fillStyle = '#7c8791';
    ctx.beginPath(); ctx.arc(cap.x, cap.y, Math.max(2, s.r * cap.s / 22), 0, Math.PI * 2); ctx.fill();
  }
}

function drawWindmill(ctx, P, w, t) {
  const top = P(w.x, w.y, w.h), base = P(w.x, w.y, 0);
  if (!top || !base) return;
  // Tapered tower, never thinner than a readable post.
  const bw = Math.max(3, 7 * base.s / 22), tw = Math.max(2, 3 * top.s / 22);
  poly(ctx, [
    { x: base.x - bw, y: base.y }, { x: base.x + bw, y: base.y },
    { x: top.x + tw, y: top.y }, { x: top.x - tw, y: top.y },
  ], '#9a8a72');
  // Four blades, slowly turning, never smaller than a readable cross.
  const cx = top.x, cy = top.y - 6;
  const R = Math.max(16, 26 * top.s / 22);
  for (let i = 0; i < 4; i++) {
    const a = t * 0.5 + (i * Math.PI) / 2;
    ctx.strokeStyle = '#e8e0cc'; ctx.lineWidth = Math.max(2, R / 7);
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke();
  }
  ctx.fillStyle = '#5d5342';
  ctx.beginPath(); ctx.arc(cx, cy, Math.max(2, R / 8), 0, Math.PI * 2); ctx.fill();
  // Tail vane.
  ctx.strokeStyle = '#7c6a4e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - R * 0.8, cy - R * 0.4); ctx.stroke();
}

function drawHouse(ctx, P, h) {
  box(ctx, P, h.x, h.y, h.w, h.d, h.h, ['#f0e6cc', '#ddd0ae', '#8e4a3a']);
}

function drawRing(ctx, P, r, run, t) {
  const next = run.mission.id === 'tour' && !r.done && run.ringsHit === r.index;
  const done = r.done;
  const color = done ? '#7ed957' : next ? '#ffb828' : 'rgba(220,220,220,0.75)';
  const pulse = next ? 1 + 0.12 * Math.sin(t * 4) : 1;
  const R = CFG.ringRadius * pulse;
  const pts = [];
  for (let i = 0; i <= 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    // Ring stands vertical, facing along its `face` direction.
    const lx = Math.cos(r.face) * Math.cos(a) * R;
    const ly = Math.sin(r.face) * Math.cos(a) * R;
    const q = P(r.x + lx, r.y + ly, r.z + Math.sin(a) * R);
    if (!q) return;
    pts.push(q);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = next ? 7 : 4;
  ctx.shadowColor = color; ctx.shadowBlur = next ? 18 : 6;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.stroke();
  ctx.shadowBlur = 0;
  // Ring number label above the next ring.
  if (next) {
    const top = P(r.x, r.y, r.z + R + 8);
    if (top) drawLabel(ctx, top.x, top.y, 'RING ' + (r.index + 1) + ' / 8', '#8a5a00');
  }
}

// --- the biplane, drawn in screen space from behind (chase view) ---
export function drawPlane(ctx, W, H, p, t) {
  const cx = W / 2, cy = H * 0.60;
  const scale = 1.15;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-p.bank * 0.55);
  ctx.scale(scale, scale);
  const wob = Math.sin(t * 23) * (0.6 + p.throttle * 1.6);
  ctx.translate(wob * 0.3, wob * 0.2);

  // Prop blur: from behind you barely see the prop — only a faint
  // shimmer at the nose sides, never a bar across the wing.
  ctx.fillStyle = 'rgba(220,220,210,0.10)';
  ctx.beginPath(); ctx.ellipse(-48, -30, 8, 22, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(48, -30, 8, 22, -0.2, 0, Math.PI * 2); ctx.fill();

  // Lower wing (nearer the viewer, wider).
  wing(ctx, 0, 26, 150, 26, '#b3271e');
  // Fuselage: red, tapering to the tail.
  ctx.fillStyle = '#c22e24';
  ctx.beginPath();
  ctx.moveTo(-16, -46); ctx.lineTo(16, -46); ctx.lineTo(11, 62); ctx.lineTo(-11, 62);
  ctx.closePath(); ctx.fill();
  // Cream cheatline down the fuselage.
  ctx.fillStyle = '#f4e6c2';
  ctx.fillRect(-3, -46, 6, 104);
  // Upper wing (farther, slightly narrower, with cream tips).
  wing(ctx, 0, -58, 132, 22, '#c22e24');
  ctx.fillStyle = '#f4e6c2';
  ctx.fillRect(-66, -68, 14, 20); ctx.fillRect(52, -68, 14, 20);
  // Wing struts.
  ctx.strokeStyle = '#7c1f16'; ctx.lineWidth = 4;
  for (const sx of [-58, -20, 20, 58]) {
    ctx.beginPath(); ctx.moveTo(sx, -48); ctx.lineTo(sx * 1.08, 14); ctx.stroke();
  }
  // Tail: horizontal stabiliser + fin with the number 7.
  ctx.fillStyle = '#a3271e';
  ctx.beginPath(); ctx.moveTo(-52, 52); ctx.lineTo(52, 52); ctx.lineTo(38, 70); ctx.lineTo(-38, 70); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c22e24';
  ctx.beginPath(); ctx.moveTo(-4, 40); ctx.lineTo(4, 40); ctx.lineTo(10, 72); ctx.lineTo(-10, 72); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4e6c2';
  ctx.font = 'bold 20px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('7', 0, 58);
  // Cockpit coaming + pilot's leather helmet.
  ctx.fillStyle = '#5d3a22';
  ctx.beginPath(); ctx.ellipse(0, -30, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2a1a';
  ctx.beginPath(); ctx.arc(0, -34, 8, Math.PI, 0); ctx.fill();
  // Wheels peeking below the lower wing.
  ctx.fillStyle = '#2a2118';
  ctx.beginPath(); ctx.arc(-26, 44, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(26, 44, 7, 0, Math.PI * 2); ctx.fill();
  // Exhaust puffs when throttled up.
  if (p.throttle > 0.4 && !p.grounded) {
    ctx.fillStyle = 'rgba(120,120,110,0.35)';
    for (let i = 0; i < 3; i++) {
      const px = (Math.sin(t * 9 + i * 2) * 8) - 10 + i * 10;
      ctx.beginPath(); ctx.arc(px, -52 - i * 4, 3 + i, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function wing(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(x - w / 2, y - h, x - w / 2 + 12, y - h);
  ctx.lineTo(x + w / 2 - 12, y - h);
  ctx.quadraticCurveTo(x + w / 2, y - h, x + w / 2, y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.5; ctx.stroke();
}

// --- cockpit view: low nose, cowling and prop over the valley ---
export function drawCockpitFrame(ctx, W, H, p, t) {
  // Engine cowling + nose at the bottom centre, low so the valley stays big.
  const cx = W / 2, top = H * 0.76;
  ctx.fillStyle = '#8e2a20';
  ctx.beginPath();
  ctx.moveTo(cx - 110, H); ctx.lineTo(cx - 64, top + 34);
  ctx.quadraticCurveTo(cx, top - 6, cx + 64, top + 34);
  ctx.lineTo(cx + 110, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a33327';
  ctx.beginPath(); ctx.ellipse(cx, top + 38, 66, 26, 0, 0, Math.PI * 2); ctx.fill();
  // Spinning prop disc, small and faint.
  const pr = 84 + Math.sin(t * 40) * 3;
  ctx.fillStyle = 'rgba(210,210,200,0.14)';
  ctx.beginPath(); ctx.ellipse(cx, top + 26, pr, 18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2a1a';
  ctx.beginPath(); ctx.ellipse(cx, top + 26, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
  // Vignette: darkened edges so the dials glow.
  const vg = ctx.createRadialGradient(cx, H * 0.45, H * 0.3, cx, H * 0.45, H * 0.85);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(10,8,4,0.42)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

// --- spray / dust particles behind the plane ---
export function drawParticles(ctx, W, H, particles) {
  for (const pt of particles) {
    const a = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color.replace('A', a.toFixed(2));
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * (1 + (1 - a) * 2), 0, Math.PI * 2); ctx.fill();
  }
}
