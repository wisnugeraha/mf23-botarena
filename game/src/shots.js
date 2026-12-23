// Screenshot scenes (?shot=grid|drift|shortcut|finish): each stages the real
// race state — same track, karts, items and HUD a player sees — so the frame
// is an honest render of the game's own code, frozen for the camera.
import { MAX_SPEED, TOTAL_LAPS } from './config.js';
import { player, standings } from './race.js';

function place(state, racer, total, x, speed = MAX_SPEED * 0.92) {
  racer.total = total; racer.x = x; racer.lane = x; racer.speed = speed;
  racer.lap = Math.min(TOTAL_LAPS, Math.max(1, Math.floor(total / state.track.trackLength) + 1));
}
export function stageShot(state, name) {
  const p = player(state);
  const trackLen = state.track.trackLength;
  state.time = 12.4;
  if (name === 'drift') {
    // Lap 2, mid-drift with orange charge, a sprocket victim spinning ahead.
    const base = trackLen + trackLen * 0.30;
    place(state, p, base, -0.25); p.drift = 1.65; p.driftDir = 1; p.steerVis = 1;
    p.item = 'pepper'; p.boost = 0.6; p.bestLap = 31.4; state.raceTime = 48.2;
    const lanes = [-0.6, 0.15, 0.62, -0.35, 0.45, -0.05, 0.75];
    const offsets = [-5600, 1900, 4300, -3400, 6800, -1700, 9200]; // player mid-pack, 5th
    state.racers.slice(1).forEach((r, i) => place(state, r, base + offsets[i], lanes[i]));
    state.racers[2].spin = 0.7;                       // NOVA, freshly sprocketed ahead
    state.seekers.push({ total: base + 1100, x: 0.05, target: 2, owner: 0 });
    for (let i = 0; i < 26; i++) state.particles.push({
      total: base - 150 - i * 18, x: p.x + (i % 5 - 2) * 0.09, life: 0.4,
      color: i % 2 ? '#ff8c42' : '#ffd93b', size: 6 + (i % 4) * 2,
    });
    state.message = 'NOVA SPUN OUT!'; state.messageUntil = state.time + 9;
    state.mode = 'racing';
  } else if (name === 'shortcut') {
    // Final lap on the pink shell lane, shield up, rivals on the road beside.
    const base = trackLen * 2 + state.track.shortcutStart + 5200;
    place(state, p, base, 1.42); p.shield = 8; p.item = 'starfruit'; p.boost = 1.2;
    p.bestLap = 30.8; state.raceTime = 83.6;
    const lanes = [-0.55, 0.1, 0.6, -0.3, 0.4, -0.65, 0.2];
    const offsets = [-7200, 2400, 4700, -5200, 7100, -3300, -1500]; // shortcut lifts player to 4th
    state.racers.slice(1).forEach((r, i) => place(state, r, base + offsets[i], lanes[i]));
    state.message = 'SHELL SHORTCUT!'; state.messageUntil = state.time + 9;
    state.mode = 'racing';
  } else if (name === 'finish') {
    // Crossing the checkered line first: confetti, results, rivals behind.
    const base = TOTAL_LAPS * trackLen + 500;
    place(state, p, base, 0.05, MAX_SPEED * 0.7);
    p.finished = true; p.finishTime = 96.4; p.bestLap = 30.8; p.boost = 0.8;
    state.raceTime = 96.4;
    const lanes = [-0.55, 0.45, -0.15, 0.65, -0.7, 0.25, -0.4];
    state.racers.slice(1).forEach((r, i) => place(state, r, base - 2400 - i * 2100, lanes[i]));
    state.racers[7].finished = true; state.racers[7].finishTime = 98.1;
    state.racers[2].finished = true; state.racers[2].finishTime = 99.7;
    for (let i = 0; i < 130; i++) state.confetti.push({
      x: (i * 37 % 100) / 100, y: ((i * 53) % 70) / 100, vy: 0.15, vx: 0,
      color: ['#ffb400', '#ef476f', '#06d6a0', '#118ab2', '#f15bb5'][i % 5], rot: i * 0.7,
    });
    state.mode = 'finished';
  } else {
    // grid (cover): eight karts on the start grid under the gantry, item
    // boxes up the straight, lap counter and standings on the HUD.
    state.mode = 'countdown'; state.countdown = 2.6; state.raceTime = 0;
    // Nudge the whole grid a touch closer to the line so the gantry frames it.
    for (const r of state.racers) { r.total -= 450; r.speed = 0; }
    p.item = null;
    state.message = ''; state.messageUntil = 0;
  }
  void standings;
  return state;
}
