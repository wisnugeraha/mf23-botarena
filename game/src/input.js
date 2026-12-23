// Keyboard + mouse input. Arrows/WASD drive, Shift/Space-hold drifts,
// Space-tap or mouse-click uses the held item, mouse position can steer.
export function createInput(canvas, hooks) {
  const keys = new Set();
  const input = {
    steer: 0, throttle: false, brake: false, drift: false,
    mouseSteer: 0, mouseActiveUntil: 0, itemQueued: false,
    consumeItem() { const q = this.itemQueued; this.itemQueued = false; return q; },
  };
  const down = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ' || k === 'e' || k === 'enter') { input.itemQueued = true; hooks.onConfirm?.(); }
    if (k === 'p' || k === 'escape') hooks.onPause?.();
    if (k === 'r') hooks.onRestart?.();
    if (k === 'm') hooks.onMute?.();
    refresh();
  };
  const up = (e) => { keys.delete(e.key.toLowerCase()); refresh(); };
  function refresh() {
    const left = keys.has('arrowleft') || keys.has('a');
    const right = keys.has('arrowright') || keys.has('d');
    input.steer = (right ? 1 : 0) - (left ? 1 : 0);
    input.throttle = keys.has('arrowup') || keys.has('w');
    input.brake = keys.has('arrowdown') || keys.has('s');
    input.drift = keys.has('shift') || keys.has('x');
  }
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    const rel = ((e.clientX - r.left) / r.width) * 2 - 1; // -1..1 across the canvas
    input.mouseSteer = Math.max(-1, Math.min(1, rel * 1.6));
    input.mouseActiveUntil = performance.now() + 2500;
  });
  canvas.addEventListener('pointerdown', (e) => {
    hooks.onConfirm?.();
    if (e.button === 0) input.itemQueued = true;      // click: use item / start
    if (e.button === 2) input.drift = true;           // right-hold: drift
  });
  window.addEventListener('pointerup', (e) => { if (e.button === 2) refresh(); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  // Losing focus mid-hold must not leave a key stuck down on return.
  window.addEventListener('blur', () => { keys.clear(); input.mouseActiveUntil = 0; refresh(); });
  // Effective steering: keys win; otherwise a recently-moved mouse steers.
  input.effectiveSteer = () => input.steer !== 0 ? input.steer
    : (performance.now() < input.mouseActiveUntil ? input.mouseSteer : 0);
  return input;
}
