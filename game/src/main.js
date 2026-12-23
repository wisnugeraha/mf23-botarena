// Sunset Kart Grand Prix — boot, game loop, mode switches, sound wiring.
// Static files only: no network, no library, everything drawn on one canvas.
import { VIEW, BEST_KEY, MAX_SPEED } from './config.js';
import { createRace, resetRace, updateRace, player, seedRandom } from './race.js';
import { renderRace } from './render.js';
import { drawHUD, drawTitle, drawCountdown, drawResults, drawPaused } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width; canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
if (params.has('seed')) seedRandom(Number(params.get('seed')) || 1);

const state = createRace();
const audio = createAudio();
let bestTime = null;
try { const v = Number(localStorage.getItem(BEST_KEY)); if (v > 0) bestTime = v; } catch { /* private mode */ }

function startRace() {
  audio.ensure();
  resetRace(state);
  status.textContent = 'Race starting. Three laps, eight karts.';
}
const input = createInput(canvas, {
  onConfirm() {
    audio.ensure();
    if (state.mode === 'title' || state.mode === 'finished') startRace();
  },
  onPause() {
    if (state.mode === 'racing' || state.mode === 'countdown') { state.pausedFrom = state.mode; state.mode = 'paused'; }
    else if (state.mode === 'paused') state.mode = state.pausedFrom || 'racing';
  },
  onRestart() { if (state.mode !== 'title') startRace(); },
  onMute() { status.textContent = audio.toggleMute() ? 'Sound off.' : 'Sound on.'; },
});

function draw() {
  renderRace(ctx, state);
  if (state.mode === 'title') { drawTitle(ctx, state); }
  else if (state.mode === 'countdown') { drawHUD(ctx, state, bestTime); drawCountdown(ctx, state); }
  else if (state.mode === 'finished') { drawHUD(ctx, state, bestTime); drawResults(ctx, state, bestTime); }
  else { drawHUD(ctx, state, bestTime); if (state.mode === 'paused') drawPaused(ctx); }
}
function handleEvents() {
  for (const event of state.events) {
    if (event === 'beep') audio.beep(false);
    else if (event === 'go') audio.beep(true);
    else if (audio[event]) audio[event]();
  }
  const p = player(state);
  if (state.mode === 'finished' && p.finishTime && (bestTime === null || p.finishTime < bestTime)) {
    bestTime = p.finishTime;
    try { localStorage.setItem(BEST_KEY, String(bestTime)); } catch { /* ignore */ }
    status.textContent = 'Finished in ' + p.finishTime.toFixed(1) + ' seconds. New best time.';
  }
  audio.engine(Math.min(1, p.speed / MAX_SPEED), state.mode === 'racing' || state.mode === 'countdown');
}

// Screenshot mode: stage one honest scene and freeze it for the camera.
const shot = params.get('shot');
if (shot) {
  stageShot(state, shot);
  draw();
  window.__shotReady = true;
} else {
  let last = performance.now(), accumulator = 0;
  const STEP = 1 / 60;
  function frame(now) {
    accumulator += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (accumulator >= STEP) { updateRace(state, input, STEP); accumulator -= STEP; }
    handleEvents();
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
window.__gameState = state; // handy for local play-testing in devtools
