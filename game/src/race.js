// Race rules: grid, countdown, driving + drift-boost, AI rivals, item boxes,
// items that spin exactly once, boost pads, the shell shortcut, laps, finish.
import {
  SEG_LEN, TOTAL_LAPS, MAX_SPEED, BOOST_SPEED, OFFROAD_SPEED, ACCEL, BRAKE,
  DECEL, CENTRIFUGAL, RACERS, itemWeights,
} from './config.js';
import { buildTrack, findSegment, wrapZ, loopDelta } from './track.js';

let rngState = 987654321;
function rnd() { rngState = (rngState * 1103515245 + 12345) % 2147483648; return rngState / 2147483648; }
export function seedRandom(seed) { rngState = seed >>> 0 || 1; }

function makeRacer(i) {
  // Two-column grid behind the line; the player starts last and must earn it.
  const row = Math.floor(i / 2), col = i % 2;
  return {
    id: i, ...RACERS[i], isPlayer: i === 0,
    total: -900 - row * 850, x: col === 0 ? -0.42 : 0.42,
    speed: 0, lap: 1, lapStart: 0, bestLap: null, finished: false, finishTime: null,
    item: null, boost: 0, shield: 0, star: 0, spin: 0, drift: 0, driftDir: 0,
    steerVis: 0, lane: col === 0 ? -0.42 : 0.42, laneTimer: 0, itemTimer: 0, wobble: rnd() * 9,
  };
}

export function createRace() {
  const track = buildTrack();
  const state = {
    track, mode: 'title', time: 0, raceTime: 0, countdown: 0, countShown: 4,
    racers: [], boxes: track.boxes.map((b) => ({ ...b })),
    peels: [], seekers: [], particles: [], message: '', messageUntil: 0,
    events: [], skyOffset: 0, hillOffset: 0, shake: 0, confetti: [],
  };
  resetRace(state);
  state.mode = 'title';
  return state;
}

export function resetRace(state) {
  state.racers = RACERS.map((_, i) => makeRacer(i));
  // Grid order: fastest AI on pole, player at the back (index stays identity).
  const gridOrder = [7, 2, 4, 1, 6, 3, 5, 0];
  gridOrder.forEach((racerId, slot) => {
    const r = state.racers[racerId];
    r.total = -900 - Math.floor(slot / 2) * 850 - (slot % 2) * 220;
    r.x = slot % 2 === 0 ? -0.42 : 0.42;
    r.lane = r.x;
  });
  for (const b of state.boxes) b.taken = 0;
  state.peels = []; state.seekers = []; state.particles = []; state.confetti = [];
  state.raceTime = 0; state.countdown = 3.6; state.countShown = 4;
  state.message = ''; state.shake = 0;
  state.mode = 'countdown';
}
export const player = (state) => state.racers[0];
export function standings(state) {
  return [...state.racers].sort((a, b) =>
    (b.finished - a.finished) || (a.finished && b.finished ? a.finishTime - b.finishTime : b.total - a.total));
}
export function positionOf(state, racer) { return standings(state).indexOf(racer) + 1; }
function say(state, text, secs = 2.2) { state.message = text; state.messageUntil = state.time + secs; }
function emit(state, name) { state.events.push(name); }

function grantItem(state, racer) {
  if (racer.item) return;
  const weights = itemWeights(positionOf(state, racer));
  let roll = rnd() * weights.reduce((s, w) => s + w[1], 0);
  for (const [item, w] of weights) { roll -= w; if (roll <= 0) { racer.item = item; break; } }
  racer.item ??= 'pepper';
  if (racer.isPlayer) { say(state, 'ITEM: ' + racer.item.toUpperCase() + ' — SPACE / CLICK to use'); emit(state, 'pickup'); }
}

function hitRacer(state, victim, attacker) {
  if (victim.star > 0 || victim.spin > 0 || victim.finished) return;
  if (victim.shield > 0) {
    victim.shield = 0;
    if (victim.isPlayer) { say(state, 'SHIELD BLOCKED THE HIT!'); emit(state, 'shield'); }
    return;
  }
  victim.spin = 1.15; victim.drift = 0;          // spins exactly once, then drives on
  victim.speed = Math.min(victim.speed, MAX_SPEED * 0.22);
  if (victim.isPlayer) { say(state, 'SPUN OUT!'); emit(state, 'spin'); state.shake = 0.5; }
  else if (attacker?.isPlayer) say(state, victim.name + ' SPUN OUT!');
}

export function useItem(state, racer) {
  if (!racer.item || racer.spin > 0) return;
  const item = racer.item; racer.item = null;
  if (item === 'pepper') { racer.boost = Math.max(racer.boost, 2.4); if (racer.isPlayer) emit(state, 'boost'); }
  if (item === 'shield') { racer.shield = 12; if (racer.isPlayer) emit(state, 'shield'); }
  if (item === 'starfruit') { racer.star = 5; racer.boost = Math.max(racer.boost, 5); if (racer.isPlayer) emit(state, 'boost'); }
  if (item === 'peel') {
    state.peels.push({ total: racer.total - 500, x: racer.x, owner: racer.id, age: 0 });
    if (racer.isPlayer) say(state, 'PEEL DROPPED BEHIND YOU');
  }
  if (item === 'sprocket') {
    const ahead = standings(state).filter((r) => r !== racer && r.total > racer.total && !r.finished)
      .sort((a, b) => a.total - b.total)[0];
    if (ahead) state.seekers.push({ total: racer.total + 300, x: racer.x, target: ahead.id, owner: racer.id });
    else if (racer.isPlayer) say(state, 'NO KART AHEAD — SPROCKET FIZZLES');
  }
}

function checkPickups(state, racer, dt) {
  const trackLen = state.track.trackLength;
  const z = wrapZ(racer.total, trackLen);
  for (const box of state.boxes) {
    if (box.taken > 0) continue;
    if (Math.abs(loopDelta(z, box.z, trackLen)) < SEG_LEN * 1.1 && Math.abs(racer.x - box.x) < 0.34) {
      if (!racer.item) { box.taken = 6; grantItem(state, racer); }
    }
  }
  for (const peel of state.peels) {
    if (peel.owner === racer.id && peel.age < 1.2) continue;
    if (Math.abs(racer.total - peel.total) < 260 && Math.abs(racer.x - peel.x) < 0.30) {
      peel.age = 999; hitRacer(state, racer, null);
    }
  }
  void dt;
}

function drivePlayer(state, input, dt) {
  const p = player(state);
  const seg = findSegment(state.track.segments, wrapZ(p.total, state.track.trackLength));
  const speedRatio = p.speed / MAX_SPEED;
  const steer = input.effectiveSteer();
  p.steerVis = steer;
  const dx = dt * 2.35 * Math.min(1, speedRatio + 0.12);
  // Drift: hold Shift/X/right-mouse while steering fast. Charge, release, boost.
  const wantDrift = input.drift && steer !== 0 && p.speed > MAX_SPEED * 0.45 && p.spin <= 0;
  if (wantDrift) {
    if (p.drift === 0) p.driftDir = steer;
    p.drift = Math.min(2.2, p.drift + dt);
    p.x += dx * steer * 1.55;
    spawnSparks(state, p);
  } else {
    if (p.drift > 0.55) { p.boost = Math.max(p.boost, p.drift > 1.4 ? 2.0 : 1.1); emit(state, 'boost'); say(state, p.drift > 1.4 ? 'ORANGE DRIFT BOOST!' : 'DRIFT BOOST!'); }
    p.drift = 0;
    p.x += dx * steer;
  }
  p.x -= dx * speedRatio * seg.curve * CENTRIFUGAL;
  const onShortcut = seg.shortcut && p.x > 1.0 && p.x < 1.85;
  const offroad = Math.abs(p.x) > 1 && !onShortcut;
  if (onShortcut && p.speed > MAX_SPEED * 0.5) say(state, 'SHELL SHORTCUT!', 1.2);
  const cap = p.boost > 0 ? BOOST_SPEED : offroad ? OFFROAD_SPEED : MAX_SPEED;
  if (input.throttle && p.spin <= 0) p.speed += ACCEL * dt * (p.boost > 0 ? 1.7 : 1);
  else if (input.brake) p.speed += BRAKE * dt;
  else p.speed += DECEL * dt;
  if (offroad && p.speed > OFFROAD_SPEED) p.speed += BRAKE * 0.55 * dt;
  p.speed = Math.max(0, Math.min(cap, p.speed));
  if (input.consumeItem()) useItem(state, p);
  p.x = Math.max(-2.4, Math.min(2.4, p.x));
}

function spawnSparks(state, racer) {
  for (let i = 0; i < 3; i++) {
    state.particles.push({
      total: racer.total - 200, x: racer.x + (rnd() - 0.5) * 0.3, life: 0.4,
      color: racer.drift > 1.4 ? '#ff8c42' : '#59c2ff', size: 5 + rnd() * 7,
    });
  }
}

function driveAI(state, racer, dt) {
  const p = player(state);
  const seg = findSegment(state.track.segments, wrapZ(racer.total, state.track.trackLength));
  const aheadSeg = findSegment(state.track.segments, wrapZ(racer.total + SEG_LEN * 14, state.track.trackLength));
  // Racing line: lean into the coming curve, wander a little, dodge peels.
  racer.laneTimer -= dt;
  if (racer.laneTimer <= 0) { racer.laneTimer = 1.6 + rnd() * 2.4; racer.lane = (rnd() * 2 - 1) * 0.62; }
  let targetX = racer.lane - aheadSeg.curve * 0.055;
  for (const peel of state.peels) {
    const d = peel.total - racer.total;
    if (d > 0 && d < 2600 && Math.abs(peel.x - racer.x) < 0.4) targetX = peel.x + (peel.x > 0 ? -0.75 : 0.75);
  }
  // A couple of rivals know the shell shortcut and take it on later laps.
  if (seg.shortcut && (racer.id === 2 || racer.id === 7) && racer.lap >= 2) targetX = 1.42;
  racer.x += Math.max(-dt * 1.5, Math.min(dt * 1.5, (targetX - racer.x) * dt * 2.2));
  racer.steerVis = Math.max(-1, Math.min(1, (targetX - racer.x) * 2));
  // Pace: skill, curve caution, gentle rubber-banding so comebacks stay possible.
  const gap = racer.total - p.total;
  const rubber = gap > 16000 ? 0.94 : gap < -16000 ? 1.05 : 1;
  const curveCap = MAX_SPEED * (1 - Math.min(0.34, Math.abs(aheadSeg.curve) * 0.045));
  const cap = (racer.boost > 0 ? BOOST_SPEED : Math.min(MAX_SPEED * racer.pace * rubber, curveCap + 900));
  if (racer.spin > 0) racer.speed = Math.max(900, racer.speed - 5000 * dt);
  else racer.speed = Math.min(cap, racer.speed + ACCEL * 0.82 * dt);
  if (Math.abs(racer.x) > 1.05 && !seg.shortcut) racer.speed = Math.min(racer.speed, OFFROAD_SPEED + 700);
  // AI item use: not instantly, not never.
  if (racer.item) {
    racer.itemTimer -= dt;
    if (racer.itemTimer <= 0) { useItem(state, racer); racer.itemTimer = 2 + rnd() * 3; }
  } else racer.itemTimer = 1.2 + rnd() * 2.5;
}

function moveRacer(state, racer, dt) {
  const before = racer.total;
  racer.total += racer.speed * dt;
  for (const key of ['boost', 'shield', 'star', 'spin']) racer[key] = Math.max(0, racer[key] - dt);
  const trackLen = state.track.trackLength;
  // Boost pads.
  const seg = findSegment(state.track.segments, wrapZ(racer.total, trackLen));
  if (seg.pad !== 0 && Math.abs(racer.x - seg.pad) < 0.38 && racer.speed > 1500) {
    if (racer.boost < 0.9) { racer.boost = 0.9; if (racer.isPlayer) { emit(state, 'boost'); say(state, 'BOOST PAD!', 1.1); } }
  }
  // Lap / finish crossing (total is continuous, so this is exact).
  const lapBefore = Math.floor(before / trackLen), lapAfter = Math.floor(racer.total / trackLen);
  if (lapAfter > lapBefore && racer.total > 0) {
    if (racer.lapStart > 0 || lapBefore >= 0) {
      const lapTime = state.raceTime - racer.lapStart;
      if (lapBefore >= 0 && lapTime > 5) racer.bestLap = racer.bestLap === null ? lapTime : Math.min(racer.bestLap, lapTime);
    }
    racer.lapStart = state.raceTime;
    racer.lap = Math.min(TOTAL_LAPS, lapAfter + 1);
    if (racer.isPlayer && lapAfter >= 1 && lapAfter < TOTAL_LAPS) {
      say(state, lapAfter === TOTAL_LAPS - 1 ? 'FINAL LAP!' : 'LAP ' + (lapAfter + 1) + ' / ' + TOTAL_LAPS);
      emit(state, 'beep');
    }
  }
  if (!racer.finished && racer.total >= TOTAL_LAPS * trackLen) {
    racer.finished = true; racer.finishTime = state.raceTime; racer.lap = TOTAL_LAPS;
    if (racer.isPlayer) {
      state.mode = 'finished';
      say(state, 'FINISH!', 4); emit(state, 'fanfare');
      for (let i = 0; i < 130; i++) state.confetti.push({
        x: rnd(), y: -rnd() * 0.4, vy: 0.12 + rnd() * 0.22, vx: (rnd() - 0.5) * 0.05,
        color: ['#ffb400', '#ef476f', '#06d6a0', '#118ab2', '#f15bb5'][i % 5], rot: rnd() * 6,
      });
    }
  }
  checkPickups(state, racer, dt);
}

function collideKarts(state) {
  const p = player(state);
  for (const other of state.racers) {
    if (other === p) continue;
    const d = other.total - p.total;
    if (Math.abs(d) < 340 && Math.abs(other.x - p.x) < 0.34) {
      if (p.star > 0) { hitRacer(state, other, p); continue; }
      if (other.star > 0) { hitRacer(state, p, other); continue; }
      const push = p.x < other.x ? -1 : 1;
      p.x += push * 0.035; other.x -= push * 0.035;
      if (d > 0) { p.speed = Math.min(p.speed, other.speed * 0.96); emit(state, 'bump'); }
      else other.speed = Math.min(other.speed, p.speed * 0.96);
    }
  }
}

export function updateRace(state, input, dt) {
  state.time += dt;
  state.events = [];
  for (const box of state.boxes) box.taken = Math.max(0, box.taken - dt);
  state.peels = state.peels.filter((peel) => (peel.age += dt) < 25);
  state.particles = state.particles.filter((pt) => (pt.life -= dt) > 0);
  for (const c of state.confetti) { c.y += c.vy * dt; c.x += c.vx * dt; c.rot += dt * 4; }
  state.shake = Math.max(0, state.shake - dt);
  if (state.mode === 'title' || state.mode === 'paused') return;
  if (state.mode === 'countdown') {
    state.countdown -= dt;
    const shown = Math.ceil(state.countdown - 0.6);
    if (shown !== state.countShown && shown >= 0) { state.countShown = shown; emit(state, shown === 0 ? 'go' : 'beep'); }
    // Revving on the grid: throttle held at GO earns a small launch boost.
    if (state.countdown <= 0.6 && input.throttle) player(state).boost = Math.max(player(state).boost, 0.8);
    if (state.countdown <= 0) { state.mode = 'racing'; say(state, 'GO! GO! GO!', 1.4); }
    return;
  }
  if (state.mode === 'racing') state.raceTime += dt;
  if (state.mode === 'racing' || state.mode === 'finished') {
    if (state.mode === 'racing') drivePlayer(state, input, dt);
    else { const p = player(state); p.speed = Math.max(0, p.speed - 900 * dt); p.total += p.speed * dt; }
    for (const racer of state.racers) if (!racer.isPlayer) { driveAI(state, racer, dt); moveRacer(state, racer, dt); }
    if (state.mode === 'racing') moveRacer(state, player(state), dt);
    collideKarts(state);
    // Seekers chase their target and spin it exactly once on arrival.
    state.seekers = state.seekers.filter((s) => {
      const target = state.racers[s.target];
      s.total += (MAX_SPEED * 1.35) * dt;
      s.x += (target.x - s.x) * Math.min(1, dt * 6);
      if (s.total >= target.total - 200) {
        hitRacer(state, target, state.racers[s.owner]);
        return false;
      }
      return s.total - player(state).total < 60000;
    });
  }
}
export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60), s = seconds - m * 60;
  return m + ':' + s.toFixed(1).padStart(4, '0');
}
