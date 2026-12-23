// Tiny synthesized sound: engine hum, countdown beeps, pickups, boosts, spins.
// No audio files, no network; starts only after a user gesture (browser rule).
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 60;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
  }
  function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  return {
    ensure,
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    get muted() { return muted; },
    engine(speedRatio, racing) {
      if (!ctx || !engine) return;
      engine.frequency.value = 55 + speedRatio * 165;
      engineGain.gain.value = muted || !racing ? 0 : 0.018 + speedRatio * 0.03;
    },
    beep(final) { tone(final ? 880 : 440, final ? 0.42 : 0.16, 'square', 0.12); },
    pickup() { tone(660, 0.09, 'sine', 0.16); tone(990, 0.14, 'sine', 0.16, null, 0.08); },
    boost() { tone(220, 0.45, 'sawtooth', 0.10, 880); },
    spin() { tone(720, 0.5, 'triangle', 0.16, 140); },
    bump() { tone(110, 0.12, 'square', 0.14, 70); },
    shield() { tone(520, 0.25, 'sine', 0.14, 780); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.16, null, i * 0.16)); },
  };
}
