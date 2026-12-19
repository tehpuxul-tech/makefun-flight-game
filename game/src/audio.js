// All sound is synthesized with WebAudio — no audio files. Engine hum tracks speed;
// chimes for rings/stars, a thud for storm/bird strikes, a little fanfare at the finish.
export function createAudio() {
  let ctx = null, master = null, engineOsc = null, engineGain = null, engineFilter = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ctx.destination);
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 70;
    const sub = ctx.createOscillator(); sub.type = 'triangle'; sub.frequency.value = 35;
    engineFilter = ctx.createBiquadFilter(); engineFilter.type = 'lowpass'; engineFilter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(engineFilter); sub.connect(engineFilter);
    engineFilter.connect(engineGain); engineGain.connect(master);
    engineOsc.start(); sub.start();
    return true;
  }

  function tone(freq, t0, dur, type = 'sine', vol = 0.22, slideTo = null) {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function noise(t0, dur, vol, freq) {
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(master); src.start(t0);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.9;
      return muted;
    },
    engine(speedRatio, flying) {
      if (!ctx) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(58 + speedRatio * 95, t, 0.08);
      engineFilter.frequency.setTargetAtTime(320 + speedRatio * 900, t, 0.08);
      engineGain.gain.setTargetAtTime(flying ? 0.045 + speedRatio * 0.05 : 0, t, 0.12);
    },
    ring(perfect) {
      if (!ensure()) return; const t = ctx.currentTime;
      [880, 1174.7, 1568].forEach((f, i) => tone(f, t + i * 0.07, 0.34, 'sine', 0.2));
      if (perfect) tone(2093, t + 0.22, 0.45, 'sine', 0.22);
    },
    star() { if (!ensure()) return; const t = ctx.currentTime; tone(1568, t, 0.18, 'triangle', 0.2, 2349); },
    miss() { if (!ensure()) return; const t = ctx.currentTime; tone(330, t, 0.3, 'sine', 0.16, 196); },
    hit() { if (!ensure()) return; const t = ctx.currentTime; noise(t, 0.35, 0.5, 700); tone(90, t, 0.35, 'sine', 0.4, 45); },
    click() { if (!ensure()) return; tone(660, ctx.currentTime, 0.08, 'triangle', 0.15); },
    count(final) { if (!ensure()) return; tone(final ? 1046 : 587, ctx.currentTime, final ? 0.4 : 0.15, 'square', 0.08); },
    fanfare() {
      if (!ensure()) return; const t = ctx.currentTime;
      [523.3, 659.3, 784, 1046.5, 784, 1046.5].forEach((f, i) => tone(f, t + i * 0.14, 0.42, 'triangle', 0.22));
    },
    gameOver() {
      if (!ensure()) return; const t = ctx.currentTime;
      [392, 329.6, 261.6, 196].forEach((f, i) => tone(f, t + i * 0.2, 0.45, 'triangle', 0.2));
    },
  };
}
