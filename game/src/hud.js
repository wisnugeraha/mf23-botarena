// HUD and screens: lap counter, position, speed, held item, drift meter,
// minimap with every kart, live standings, title, countdown and results.
import { VIEW, TOTAL_LAPS, MAX_SPEED, BOOST_SPEED, ITEMS, FONT } from './config.js';
import { player, standings, positionOf, formatTime } from './race.js';
import { roundRect } from './kartSprite.js';

const W = VIEW.width, H = VIEW.height;
function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(23,26,38,${alpha})`;
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,0.55)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
}
function text(ctx, str, x, y, size, color = '#ffffff', align = 'left', weight = 800) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][n] || 'th');

// Stylised loop of the coast circuit for the minimap (progress -> point).
const MAP_POINTS = [];
for (let i = 0; i <= 60; i++) {
  const t = (i / 60) * Math.PI * 2;
  MAP_POINTS.push([
    0.5 + Math.cos(t) * 0.36 + Math.sin(t * 3) * 0.055,
    0.52 + Math.sin(t) * 0.34 + Math.cos(t * 2) * 0.05,
  ]);
}
function mapPoint(progress) {
  const f = ((progress % 1) + 1) % 1;
  const idx = f * 60, i = Math.floor(idx), frac = idx - i;
  const a = MAP_POINTS[i], b = MAP_POINTS[i + 1];
  return [a[0] + (b[0] - a[0]) * frac, a[1] + (b[1] - a[1]) * frac];
}
function drawMinimap(ctx, state, x, y, w, h) {
  panel(ctx, x, y, w, h, 0.66);
  ctx.strokeStyle = '#f7ead1'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  MAP_POINTS.forEach(([mx, my], i) => {
    const px = x + mx * w, py = y + my * h;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#4a4e69'; ctx.lineWidth = 4; ctx.stroke();
  // finish tick
  const [fx, fy] = mapPoint(0);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x + fx * w - 3, y + fy * h - 9, 6, 18);
  for (const racer of state.racers) {
    const [mx, my] = mapPoint(racer.total / state.track.trackLength);
    ctx.fillStyle = racer.paint;
    ctx.strokeStyle = racer.isPlayer ? '#ffffff' : '#171a26';
    ctx.lineWidth = racer.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(x + mx * w, y + my * h, racer.isPlayer ? 8 : 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  text(ctx, 'SUNSET COAST', x + w / 2, y + 16, 13, '#ffd97a', 'center', 900);
}

export function drawHUD(ctx, state, bestTime) {
  const p = player(state);
  const pos = positionOf(state, p);
  // Lap counter + race clock (top-left): the numbers the bounty asks to see.
  panel(ctx, 22, 20, 252, 104);
  text(ctx, 'LAP ' + p.lap + ' / ' + TOTAL_LAPS, 42, 52, 40, '#ffffff', 'left', 900);
  text(ctx, 'TIME ' + formatTime(state.raceTime) + '   BEST LAP ' + formatTime(p.bestLap), 42, 94, 17, '#ffd97a');
  // Position (top-right, huge).
  panel(ctx, W - 232, 20, 210, 104);
  text(ctx, ordinal(pos), W - 127, 58, 58, pos === 1 ? '#ffd93b' : '#ffffff', 'center', 900);
  text(ctx, 'OF 8 RACERS', W - 127, 102, 16, '#c8cede', 'center');
  // Standings strip (left).
  panel(ctx, 22, 140, 196, 8 * 27 + 18, 0.62);
  standings(state).forEach((racer, i) => {
    const y = 140 + 24 + i * 27;
    ctx.fillStyle = racer.paint;
    ctx.beginPath(); ctx.arc(46, y, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, (i + 1) + '  ' + racer.name, 64, y, 18, racer.isPlayer ? '#ffd93b' : '#eef1f5', 'left', racer.isPlayer ? 900 : 700);
    if (racer.finished) text(ctx, '🏁', 196, y, 16, '#ffffff', 'center');
  });
  drawMinimap(ctx, state, W - 252, 140, 230, 196);
  // Held item slot (bottom-left).
  panel(ctx, 22, H - 138, 196, 116);
  text(ctx, 'ITEM', 40, H - 116, 15, '#c8cede', 'left', 900);
  if (p.item) {
    const item = ITEMS[p.item];
    text(ctx, item.icon, 56, H - 72, 44, '#ffffff', 'center');
    text(ctx, item.label, 138, H - 84, 14, '#ffd97a', 'center', 900);
    text(ctx, item.blurb, 138, H - 60, 12, '#c8cede', 'center', 600);
    text(ctx, 'SPACE / CLICK', 138, H - 38, 12, '#8b93a7', 'center', 700);
  } else {
    text(ctx, '?', 120, H - 76, 46, '#5b6378', 'center', 900);
    text(ctx, 'grab a ? box', 120, H - 40, 14, '#8b93a7', 'center', 600);
  }
  if (p.shield > 0) text(ctx, '🫧 SHIELD UP', 120, H - 152, 17, '#8cdcff', 'center', 900);
  if (p.star > 0) text(ctx, '⭐ STARFRUIT!', 120, H - 152, 17, '#ffd93b', 'center', 900);
  // Speedometer (bottom-right).
  const kmh = Math.round((p.speed / BOOST_SPEED) * 168);
  panel(ctx, W - 232, H - 138, 210, 116);
  text(ctx, String(kmh), W - 150, H - 82, 56, p.boost > 0 ? '#ffd93b' : '#ffffff', 'center', 900);
  text(ctx, 'km/h', W - 66, H - 66, 18, '#c8cede', 'center');
  ctx.fillStyle = '#333a52'; roundRect(ctx, W - 212, H - 44, 170, 12, 6); ctx.fill();
  ctx.fillStyle = p.boost > 0 ? '#ffb400' : '#06d6a0';
  roundRect(ctx, W - 212, H - 44, 170 * Math.min(1, p.speed / BOOST_SPEED), 12, 6); ctx.fill();
  // Drift charge meter above the player kart.
  if (p.drift > 0) {
    const wdt = 240, frac = Math.min(1, p.drift / 1.4);
    panel(ctx, W / 2 - wdt / 2, H - 196, wdt, 34, 0.7);
    ctx.fillStyle = p.drift > 1.4 ? '#ff8c42' : '#59c2ff';
    roundRect(ctx, W / 2 - wdt / 2 + 8, H - 186, (wdt - 16) * frac, 14, 7); ctx.fill();
    text(ctx, p.drift > 1.4 ? 'ORANGE BOOST READY!' : 'DRIFTING…', W / 2, H - 212, 17, '#ffffff', 'center', 900);
  }
  // Centre message + controls hint.
  if (state.message && state.time < state.messageUntil) {
    ctx.font = `900 40px ${FONT}`;
    const tw = ctx.measureText(state.message).width + 56;
    panel(ctx, W / 2 - tw / 2, 128, tw, 62, 0.82);
    text(ctx, state.message, W / 2, 160, 40, '#ffd97a', 'center', 900);
  }
  if (bestTime) text(ctx, 'BEST RACE ' + formatTime(bestTime), W / 2, 34, 16, 'rgba(255,255,255,0.85)', 'center', 700);
  text(ctx, '↑ drive · ←→ / mouse steer · SHIFT drift · SPACE item · P pause · R restart · M mute',
    W / 2, H - 14, 15, 'rgba(255,255,255,0.88)', 'center', 600);
  void MAX_SPEED;
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(23,20,48,0.42)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'SUNSET KART', W / 2, 150, 96, '#ffd93b', 'center', 900);
  text(ctx, 'G R A N D   P R I X', W / 2, 222, 44, '#ffffff', 'center', 900);
  text(ctx, '8 karts · 3 laps · items, drifts and one shell shortcut', W / 2, 272, 24, '#ffe3ec', 'center', 700);
  panel(ctx, W / 2 - 330, 316, 660, 196, 0.85);
  const lines = [
    '↑ / W  drive        ↓ / S  brake        ← → / A D / mouse  steer',
    'SHIFT (hold, steering)  drift — release for a boost',
    'SPACE / click  use item from a ? box',
    '🌶 turbo pepper   🫧 bubble shield   🍌 slick peel',
    '⚙ seeker sprocket   ⭐ starfruit surge',
    'Find the pink SHELL SHORTCUT. Finish 1st!',
  ];
  lines.forEach((line, i) => text(ctx, line, W / 2, 352 + i * 27, 20, i === 5 ? '#ff9fb2' : '#eef1f5', 'center', 700));
  const pulse = 1 + Math.sin(state.time * 4) * 0.03;
  ctx.save(); ctx.translate(W / 2, 580); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e63950'; roundRect(ctx, -190, -36, 380, 72, 36); ctx.fill();
  text(ctx, '▶  CLICK OR PRESS ENTER', 0, 2, 27, '#ffffff', 'center', 900);
  ctx.restore();
}
export function drawCountdown(ctx, state) {
  const n = Math.ceil(state.countdown - 0.6);
  const label = state.countdown <= 0.6 ? 'GO!' : String(Math.max(1, n));
  const frac = 1 - ((state.countdown - 0.6) % 1);
  ctx.save(); ctx.translate(W / 2, 208); ctx.scale(1.25 - frac * 0.25, 1.25 - frac * 0.25);
  ctx.globalAlpha = 0.35 + frac * 0.65;
  text(ctx, label, 0, 0, label === 'GO!' ? 130 : 160, label === 'GO!' ? '#06d6a0' : '#ffd93b', 'center', 900);
  ctx.restore();
  text(ctx, 'hold ↑ for a launch boost!', W / 2, 420, 24, '#ffffff', 'center', 800);
}
export function drawResults(ctx, state, bestTime) {
  const p = player(state);
  const pos = positionOf(state, p);
  for (const c of state.confetti) {
    ctx.save(); ctx.translate(c.x * W, c.y * H); ctx.rotate(c.rot);
    ctx.fillStyle = c.color; ctx.fillRect(-6, -3, 12, 6); ctx.restore();
  }
  panel(ctx, W / 2 - 310, 96, 620, 520, 0.90);
  text(ctx, pos === 1 ? '🏆 1st PLACE — YOU WIN!' : ordinal(pos) + ' PLACE', W / 2, 156, 52,
    pos === 1 ? '#ffd93b' : '#ffffff', 'center', 900);
  text(ctx, 'SUNSET COAST · 3 LAPS · ' + formatTime(p.finishTime) +
    (bestTime ? ' · BEST ' + formatTime(bestTime) : ''), W / 2, 202, 20, '#ffd97a', 'center', 800);
  standings(state).forEach((racer, i) => {
    const y = 252 + i * 38;
    if (racer.isPlayer) { ctx.fillStyle = 'rgba(255,180,0,0.20)'; roundRect(ctx, W / 2 - 280, y - 17, 560, 34, 10); ctx.fill(); }
    ctx.fillStyle = racer.paint;
    ctx.beginPath(); ctx.arc(W / 2 - 240, y, 11, 0, Math.PI * 2); ctx.fill();
    text(ctx, ordinal(i + 1), W / 2 - 196, y, 22, '#c8cede', 'center', 900);
    text(ctx, racer.name, W / 2 - 150, y, 24, racer.isPlayer ? '#ffd93b' : '#ffffff', 'left', 900);
    text(ctx, racer.finished ? formatTime(racer.finishTime) : 'lap ' + racer.lap + ' · still racing',
      W / 2 + 260, y, 20, '#c8cede', 'right', 700);
  });
  text(ctx, 'ENTER / CLICK — race again', W / 2, 578, 24, '#06d6a0', 'center', 900);
}
export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(23,20,48,0.55)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', W / 2, 320, 76, '#ffffff', 'center', 900);
  text(ctx, 'P / ESC to resume · R to restart', W / 2, 386, 24, '#ffd97a', 'center', 700);
}
