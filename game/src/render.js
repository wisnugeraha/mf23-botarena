// Pseudo-3D renderer: sunset sky, projected road segments with rumble strips,
// lane paint, start-line checks, boost pads, shell shortcut, scenery sprites,
// item boxes, peels, seekers, rival karts and the player's kart.
import { VIEW, SEG_LEN, ROAD_W, CAM_H, PLAYER_Z, DRAW_DIST, FOG_DENSITY, MAX_SPEED } from './config.js';
import { findSegment, project, wrapZ } from './track.js';
import { drawKart, roundRect } from './kartSprite.js';
import { player } from './race.js';

const W = VIEW.width, H = VIEW.height;
const COLORS = {
  skyTop: '#2b2a6b', skyMid: '#b83a6e', skyLow: '#ff9e5e', sun: '#ffd97a',
  sea: '#1d6f8e', hillFar: '#5b3a7a', hillNear: '#3d2c5e',
  grass: ['#2e9e6b', '#2a915f'], rumble: ['#f4f1e8', '#e63950'],
  road: ['#4a4e69', '#454963'], lane: '#f7ead1', shortcut: ['#ff9fb2', '#ff8fab'],
  fog: '255,158,94',
};
function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}
function drawBackground(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, COLORS.skyTop); grad.addColorStop(0.55, COLORS.skyMid); grad.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // sun with banded sunset stripes
  const sunX = W * 0.72 - state.skyOffset * 12, sunY = H * 0.40;
  ctx.fillStyle = COLORS.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 74, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.skyMid;
  for (let i = 0; i < 3; i++) ctx.fillRect(sunX - 76, sunY + 16 + i * 20, 152, 5 + i * 2);
  // clouds
  ctx.fillStyle = 'rgba(255,214,190,0.75)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 263 - state.skyOffset * 30) % (W + 260) + W + 260) % (W + 260) - 130;
    const cy = 52 + (i % 3) * 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74, 17, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44, cy + 6, 52, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // sea strip, then two parallax hill ridges
  ctx.fillStyle = COLORS.sea; ctx.fillRect(0, H * 0.505, W, H * 0.055);
  ctx.fillStyle = 'rgba(255,217,122,0.5)';
  for (let i = 0; i < 26; i++) ctx.fillRect((i * 97 + (state.time * 22) % 97), H * 0.518 + (i % 3) * 9, 34, 3);
  ridge(ctx, H * 0.52, 66, state.hillOffset * 0.4, COLORS.hillFar);
  ridge(ctx, H * 0.555, 44, state.hillOffset, COLORS.hillNear);
}
function ridge(ctx, baseY, amp, offset, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, baseY);
  for (let x = 0; x <= W; x += 32) {
    const y = baseY - Math.abs(Math.sin((x + offset * 900) * 0.006)) * amp - Math.sin((x + offset * 900) * 0.017) * 12;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, baseY + 90); ctx.lineTo(0, baseY + 90); ctx.closePath(); ctx.fill();
}

function drawSegment(ctx, seg) {
  const p1 = seg.p1.screen, p2 = seg.p2.screen, c = seg.color;
  const r1 = p1.w / 7, r2 = p2.w / 7;
  ctx.fillStyle = COLORS.grass[c]; ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  // shell shortcut shoulder (right side)
  if (seg.shortcut) {
    polygon(ctx, p1.x + p1.w, p1.y, p1.x + p1.w * 1.85, p1.y, p2.x + p2.w * 1.85, p2.y, p2.x + p2.w, p2.y, COLORS.shortcut[c]);
    if (c === 0) polygon(ctx, p1.x + p1.w * 1.36, p1.y, p1.x + p1.w * 1.5, p1.y, p2.x + p2.w * 1.5, p2.y, p2.x + p2.w * 1.36, p2.y, '#ffffff');
  }
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, COLORS.rumble[c]);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, COLORS.rumble[c]);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, COLORS.road[c]);
  if (seg.startLine) {
    // checkered finish line across the road
    for (let i = 0; i < 10; i++) {
      const a = -1 + i * 0.2, b = a + 0.2;
      polygon(ctx, p1.x + p1.w * a, p1.y, p1.x + p1.w * b, p1.y, p2.x + p2.w * b, p2.y, p2.x + p2.w * a, p2.y,
        (i + seg.index) % 2 ? '#171a26' : '#f7f7f2');
    }
  } else if (c === 0) {
    for (const lane of [-0.36, 0.36]) {
      const l1 = p1.w * 0.025, l2 = p2.w * 0.025;
      polygon(ctx, p1.x + p1.w * lane - l1, p1.y, p1.x + p1.w * lane + l1, p1.y,
        p2.x + p2.w * lane + l2, p2.y, p2.x + p2.w * lane - l2, p2.y, COLORS.lane);
    }
  }
  if (seg.pad !== 0) {
    // glowing boost pad with chevrons
    const a = seg.pad - 0.30, b = seg.pad + 0.30;
    polygon(ctx, p1.x + p1.w * a, p1.y, p1.x + p1.w * b, p1.y, p2.x + p2.w * b, p2.y, p2.x + p2.w * a, p2.y, '#ffb400');
    polygon(ctx, p1.x + p1.w * (seg.pad - 0.14), p1.y, p1.x + p1.w * seg.pad, p1.y,
      p2.x + p2.w * seg.pad, p2.y, p2.x + p2.w * (seg.pad - 0.14), p2.y, '#fff3d6');
    polygon(ctx, p1.x + p1.w * seg.pad, p1.y, p1.x + p1.w * (seg.pad + 0.14), p1.y,
      p2.x + p2.w * (seg.pad + 0.14), p2.y, p2.x + p2.w * seg.pad, p2.y, '#fff3d6');
  }
  if (seg.fog > 0.01) {
    ctx.fillStyle = `rgba(${COLORS.fog},${Math.min(0.92, seg.fog)})`;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  }
}

// Scenery sprites, drawn at a projected ground point with a pixel height.
function drawScenery(ctx, type, x, groundY, h, text) {
  ctx.save(); ctx.translate(x, groundY);
  if (type === 'palm') {
    ctx.strokeStyle = '#7a4a2b'; ctx.lineWidth = Math.max(2, h * 0.07); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(h * 0.10, -h * 0.55, h * 0.22, -h * 0.92); ctx.stroke();
    ctx.strokeStyle = '#1f9d63'; ctx.lineWidth = Math.max(2, h * 0.055);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (0.08 + i * 0.17);
      ctx.beginPath(); ctx.moveTo(h * 0.22, -h * 0.92);
      ctx.quadraticCurveTo(h * 0.22 + Math.cos(a) * h * 0.42, -h * 0.92 - Math.sin(a) * h * 0.30,
        h * 0.22 + Math.cos(a) * h * 0.62, -h * 0.92 - Math.sin(a) * h * 0.18 + h * 0.16);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath(); ctx.arc(h * 0.17, -h * 0.88, h * 0.055, 0, Math.PI * 2); ctx.arc(h * 0.28, -h * 0.88, h * 0.055, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'pine') {
    ctx.fillStyle = '#6b4226'; ctx.fillRect(-h * 0.045, -h * 0.22, h * 0.09, h * 0.22);
    ctx.fillStyle = '#14684f';
    for (let i = 0; i < 3; i++) {
      const wdt = h * (0.62 - i * 0.15), y = -h * (0.18 + i * 0.26);
      ctx.beginPath(); ctx.moveTo(-wdt / 2, y); ctx.lineTo(wdt / 2, y); ctx.lineTo(0, y - h * 0.38); ctx.closePath(); ctx.fill();
    }
  } else if (type === 'rock') {
    ctx.fillStyle = '#8d8fa3';
    ctx.beginPath(); ctx.moveTo(-h * 0.42, 0); ctx.lineTo(-h * 0.22, -h * 0.5); ctx.lineTo(h * 0.12, -h * 0.66);
    ctx.lineTo(h * 0.44, -h * 0.2); ctx.lineTo(h * 0.40, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a9abc0';
    ctx.beginPath(); ctx.moveTo(-h * 0.22, -h * 0.5); ctx.lineTo(h * 0.12, -h * 0.66); ctx.lineTo(h * 0.1, 0); ctx.lineTo(-h * 0.1, 0); ctx.closePath(); ctx.fill();
  } else if (type === 'lamp') {
    ctx.strokeStyle = '#26324d'; ctx.lineWidth = Math.max(2, h * 0.045);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -h * 0.95); ctx.lineTo(h * 0.26, -h * 0.95); ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(h * 0.30, -h * 0.93, h * 0.085, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,233,168,0.25)';
    ctx.beginPath(); ctx.arc(h * 0.30, -h * 0.93, h * 0.20, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'house') {
    ctx.fillStyle = '#f7ead1'; ctx.fillRect(-h * 0.42, -h * 0.52, h * 0.84, h * 0.52);
    ctx.fillStyle = '#c75146';
    ctx.beginPath(); ctx.moveTo(-h * 0.52, -h * 0.52); ctx.lineTo(0, -h * 0.88); ctx.lineTo(h * 0.52, -h * 0.52); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd97a'; ctx.fillRect(-h * 0.26, -h * 0.38, h * 0.18, h * 0.18); ctx.fillRect(h * 0.10, -h * 0.38, h * 0.18, h * 0.18);
    ctx.fillStyle = '#5b3a29'; ctx.fillRect(-h * 0.07, -h * 0.30, h * 0.14, h * 0.30);
  } else if (type === 'cone') {
    ctx.fillStyle = '#f3722c';
    ctx.beginPath(); ctx.moveTo(-h * 0.20, 0); ctx.lineTo(0, -h * 0.62); ctx.lineTo(h * 0.20, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-h * 0.11, -h * 0.34, h * 0.22, h * 0.10);
  } else if (type === 'billboard' || type === 'sign') {
    const bw = h * (type === 'sign' ? 1.15 : 1.5), bh = h * 0.52;
    ctx.fillStyle = '#26324d'; ctx.fillRect(-h * 0.04, -h * 0.5, h * 0.08, h * 0.5);
    ctx.fillStyle = type === 'sign' ? '#ff8fab' : '#26324d';
    roundRect(ctx, -bw / 2, -h * 0.5 - bh, bw, bh, h * 0.06); ctx.fill();
    ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = Math.max(2, h * 0.03);
    roundRect(ctx, -bw / 2, -h * 0.5 - bh, bw, bh, h * 0.06); ctx.stroke();
    ctx.fillStyle = type === 'sign' ? '#4a1030' : '#ffd97a';
    ctx.font = `900 ${Math.max(8, h * 0.20)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text || 'SUNSET GP', 0, -h * 0.5 - bh / 2);
  } else if (type === 'grandstand') {
    const bw = h * 1.7;
    ctx.fillStyle = '#e8e3d5'; ctx.fillRect(-bw / 2, -h * 0.62, bw, h * 0.62);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 14; i++) {
      ctx.fillStyle = ['#ef476f', '#ffb400', '#06d6a0', '#118ab2', '#f7ead1'][(i * 7 + r * 3) % 5];
      ctx.beginPath(); ctx.arc(-bw / 2 + (i + 0.5) * bw / 14, -h * 0.52 + r * h * 0.13, h * 0.045, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#26324d';
    ctx.beginPath(); ctx.moveTo(-bw / 2 - h * 0.08, -h * 0.62); ctx.lineTo(0, -h * 0.92); ctx.lineTo(bw / 2 + h * 0.08, -h * 0.62); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawItemBox(ctx, x, groundY, size, time) {
  const bob = Math.sin(time * 3.2 + x * 0.01) * size * 0.08;
  const y = groundY - size * 0.72 + bob;
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(time * 2 + x) * 0.10);
  const grad = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
  grad.addColorStop(0, '#7bf1d3'); grad.addColorStop(0.5, '#39c2d7'); grad.addColorStop(1, '#7b61ff');
  ctx.fillStyle = grad;
  roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.18); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, size * 0.07);
  roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.18); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${size * 0.72}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, size * 0.04);
  ctx.restore();
}
function drawPeel(ctx, x, groundY, size) {
  ctx.save(); ctx.translate(x, groundY);
  ctx.fillStyle = '#ffd93b';
  for (const a of [-0.9, -0.3, 0.3, 0.9]) {
    ctx.save(); ctx.rotate(a);
    ctx.beginPath(); ctx.ellipse(0, -size * 0.28, size * 0.13, size * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#7a4a2b'; ctx.fillRect(-size * 0.05, -size * 0.22, size * 0.1, size * 0.22);
  ctx.restore();
}

// Screen position of anything at (total, x) relative to the projected segments.
function screenPos(state, total, x) {
  const trackLen = state.track.trackLength;
  const z = wrapZ(total, trackLen);
  const seg = findSegment(state.track.segments, z);
  const pct = (z % SEG_LEN) / SEG_LEN;
  const scale = seg.p1.screen.scale + (seg.p2.screen.scale - seg.p1.screen.scale) * pct;
  const sx = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * pct + (scale * x * ROAD_W * W) / 2;
  const sy = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * pct;
  return { x: sx, y: sy, scale, seg };
}

export function renderRace(ctx, state) {
  const p = player(state);
  const { segments, trackLength } = state.track;
  const position = wrapZ(p.total - PLAYER_Z, trackLength); // camera sits PLAYER_Z behind the kart
  const baseSeg = findSegment(segments, position);
  const basePct = (position % SEG_LEN) / SEG_LEN;
  const playerSeg = findSegment(segments, wrapZ(p.total, trackLength));
  const playerPct = (wrapZ(p.total, trackLength) % SEG_LEN) / SEG_LEN;
  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPct;
  // Parallax follows the curve the player is in.
  state.skyOffset += playerSeg.curve * (p.speed / MAX_SPEED) * 0.0022;
  state.hillOffset += playerSeg.curve * (p.speed / MAX_SPEED) * 0.0016;

  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * 14 * state.shake, (Math.random() - 0.5) * 10 * state.shake);
  drawBackground(ctx, state);

  let maxY = H, x = 0, dx = -(baseSeg.curve * basePct);
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = segments[(baseSeg.index + n) % segments.length];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = 1 - Math.exp(-FOG_DENSITY * Math.pow(n / DRAW_DIST, 3));
    seg.clip = maxY;
    const camZ = position - (seg.looped ? trackLength : 0);
    project(seg.p1, p.x * ROAD_W - x, playerY + CAM_H, camZ, W, H);
    project(seg.p2, p.x * ROAD_W - x - dx, playerY + CAM_H, camZ, W, H);
    x += dx; dx += seg.curve;
    if (seg.p1.camera.z <= CAM_H * 0.0 || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    drawSegment(ctx, seg);
    maxY = seg.p1.screen.y;
  }

  // Back-to-front: scenery, boxes, peels, seekers, rivals in each segment.
  for (let n = DRAW_DIST - 1; n >= 0; n--) {
    const seg = segments[(baseSeg.index + n) % segments.length];
    for (const spr of seg.sprites) {
      const scale = seg.p1.screen.scale;
      const sx = seg.p1.screen.x + (scale * spr.offset * ROAD_W * W) / 2;
      const sy = seg.p1.screen.y;
      const hgt = scale * W * (spr.type === 'grandstand' ? 560 : spr.type === 'billboard' ? 380 : 430);
      if (hgt < 4 || hgt > 470 || sy < seg.clip - hgt * 1.4) continue; // too close: would fill the screen
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, seg.clip); ctx.clip();
      drawScenery(ctx, spr.type, sx, sy, hgt, spr.text);
      ctx.restore();
    }
    for (const box of state.boxes) {
      if (box.taken > 0 || Math.floor(box.z / SEG_LEN) !== seg.index) continue;
      const pos = screenPos(state, box.z, box.x);
      const size = pos.scale * W * 190;
      if (size > 5) drawItemBox(ctx, pos.x, pos.y, Math.min(84, size), state.time);
    }
    for (const peel of state.peels) {
      if (Math.floor(wrapZ(peel.total, trackLength) / SEG_LEN) !== seg.index) continue;
      const pos = screenPos(state, peel.total, peel.x);
      const size = pos.scale * W * 190;
      if (size > 4) drawPeel(ctx, pos.x, pos.y, Math.min(90, size));
    }
    for (const racer of state.racers) {
      if (racer.isPlayer) continue;
      if (Math.floor(wrapZ(racer.total, trackLength) / SEG_LEN) !== seg.index) continue;
      const rel = racer.total - p.total;
      if (rel < -250 || rel > DRAW_DIST * SEG_LEN) continue;
      const pos = screenPos(state, racer.total, racer.x);
      const kw = pos.scale * W * 305;
      if (kw < 6) continue;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, Math.max(seg.clip, pos.y + 4)); ctx.clip();
      drawKart(ctx, pos.x, pos.y, Math.min(430, kw), racer, {
        steer: racer.steerVis, spin: racer.spin, boost: racer.boost > 0,
        shield: racer.shield > 0, star: racer.star > 0, time: state.time, number: racer.id + 1,
      });
      ctx.restore();
      if (kw > 46) { // name tag so rivals read at a glance
        ctx.fillStyle = 'rgba(23,26,38,0.72)';
        const label = racer.name;
        ctx.font = '800 15px system-ui, sans-serif';
        const tw = ctx.measureText(label).width + 16;
        roundRect(ctx, pos.x - tw / 2, pos.y - kw * 0.86 - 24, tw, 22, 11); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, pos.x, pos.y - kw * 0.86 - 12);
      }
    }
    for (const s of state.seekers) {
      if (Math.floor(wrapZ(s.total, trackLength) / SEG_LEN) !== seg.index) continue;
      const pos = screenPos(state, s.total, s.x);
      const size = Math.max(8, pos.scale * W * 170);
      ctx.save(); ctx.translate(pos.x, pos.y - size * 0.5); ctx.rotate(state.time * 14);
      ctx.fillStyle = '#c8cede';
      for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-size * 0.10, -size * 0.52, size * 0.20, size * 0.30); }
      ctx.beginPath(); ctx.arc(0, 0, size * 0.34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e63950'; ctx.beginPath(); ctx.arc(0, 0, size * 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  // Finish gantry over the line when it is in view.
  drawGantry(ctx, state);
  // Drift sparks behind the player.
  for (const pt of state.particles) {
    const pos = screenPos(state, pt.total, pt.x);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pos.x, pos.y - 6, pt.size, 0, Math.PI * 2); ctx.fill();
  }
  // Player kart: fixed chase view, bounce grows off-road, lean with steering.
  const bounce = Math.abs(p.x) > 1 ? Math.sin(state.time * 42) * 5 : Math.sin(state.time * 9) * 1.6 * (p.speed / MAX_SPEED);
  const playerScreenY = H - 26 + bounce;
  const speedStretch = 1 + (p.boost > 0 ? 0.05 : 0);
  drawKart(ctx, W / 2 - p.steerVis * 10, playerScreenY, 315 * speedStretch, p, {
    steer: p.steerVis, spin: p.spin, boost: p.boost > 0, drift: p.drift > 0,
    shield: p.shield > 0, star: p.star > 0, time: state.time, number: 1,
  });
  // Speed lines at boost.
  if (p.boost > 0 && p.speed > MAX_SPEED * 0.8) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + state.time * 2;
      const r1 = 330 + (i % 3) * 60;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1 * 0.62);
      ctx.lineTo(W / 2 + Math.cos(a) * (r1 + 90), H / 2 + Math.sin(a) * (r1 + 90) * 0.62);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawGantry(ctx, state) {
  const p = player(state);
  const rel = ((0 - wrapZ(p.total, state.track.trackLength)) % state.track.trackLength + state.track.trackLength) % state.track.trackLength;
  if (rel > DRAW_DIST * SEG_LEN * 0.92) return;
  const pos = screenPos(state, 0, 0);
  const seg = state.track.segments[0];
  const halfW = seg.p1.screen.w;
  if (halfW < 30 || pos.y < 0 || pos.y > H + 200) return;
  const topY = pos.y - halfW * 1.05;
  ctx.fillStyle = '#26324d';
  ctx.fillRect(pos.x - halfW * 1.18, topY, Math.max(4, halfW * 0.07), pos.y - topY);
  ctx.fillRect(pos.x + halfW * 1.11, topY, Math.max(4, halfW * 0.07), pos.y - topY);
  const bw = halfW * 2.36, bh = Math.max(18, halfW * 0.30);
  ctx.fillStyle = '#171a26';
  roundRect(ctx, pos.x - bw / 2, topY - bh * 0.4, bw, bh, 8); ctx.fill();
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 ? '#f7f7f2' : '#171a26';
    ctx.fillRect(pos.x - bw / 2 + (i * bw) / 16, topY - bh * 0.4, bw / 16, bh * 0.28);
  }
  ctx.fillStyle = '#ffd97a';
  ctx.font = `900 ${Math.max(11, bh * 0.52)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★ SUNSET GRAND PRIX ★', pos.x, topY + bh * 0.22);
}
