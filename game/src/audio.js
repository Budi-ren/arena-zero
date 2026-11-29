// ARENA ZERO — synthesized sound effects (WebAudio, no audio files).
// Every sound is built from oscillators and filtered noise, so the game
// loads nothing over the network. The context starts on the first user
// gesture (browsers block audio before one); until then calls are no-ops.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const length = ctx.sampleRate * 0.5;
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  // Call from any keydown/click so the context is allowed to start.
  function resume() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function tone(freq, endFreq, duration, type, gain) {
    const c = ensure();
    if (!c || muted) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t + duration);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  function noise(duration, filterFreq, gain) {
    const c = ensure();
    if (!c || muted || !noiseBuffer) return;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter).connect(g).connect(c.destination);
    src.start(t);
    src.stop(t + duration + 0.02);
  }

  return {
    resume,
    setMuted(value) { muted = value; },
    isMuted() { return muted; },
    // A landed hit: a thump that drops in pitch, plus a noise snap.
    hit(kind) {
      if (kind === 'special') {
        tone(320, 60, 0.28, 'sawtooth', 0.25);
        noise(0.25, 900, 0.3);
      } else if (kind === 'heavy') {
        tone(220, 70, 0.2, 'square', 0.2);
        noise(0.16, 1200, 0.22);
      } else {
        tone(180, 90, 0.12, 'square', 0.16);
        noise(0.09, 1800, 0.16);
      }
    },
    // A blocked hit: a short metallic ping.
    block() {
      tone(1400, 900, 0.08, 'sine', 0.14);
      noise(0.05, 3200, 0.08);
    },
    // A KO: a low boom that falls away.
    ko() {
      tone(140, 30, 0.7, 'sine', 0.4);
      noise(0.6, 300, 0.35);
    },
    // A special attack: a rising sweep into a zap.
    special() {
      tone(200, 1400, 0.22, 'sawtooth', 0.16);
      noise(0.2, 2400, 0.18);
    },
    // The round starts: two rising notes.
    roundStart() {
      tone(440, 440, 0.09, 'square', 0.12);
      setTimeout(() => tone(660, 660, 0.14, 'square', 0.14), 90);
    },
    // A menu click.
    ui() {
      tone(880, 880, 0.06, 'sine', 0.1);
    },
    // The match is won: a short three-note fanfare.
    victory() {
      tone(523, 523, 0.12, 'square', 0.14);
      setTimeout(() => tone(659, 659, 0.12, 'square', 0.14), 120);
      setTimeout(() => tone(784, 784, 0.22, 'square', 0.16), 240);
    },
  };
}
