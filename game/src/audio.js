// Tiny synthesised sound effects — no audio files, no network.
let ctx = null;
let muted = false;

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0, freq = 1200) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(c.destination);
  src.start(t0);
}

export const sfx = {
  get muted() { return muted; },
  toggleMute() { muted = !muted; return muted; },
  click() { tone(660, 0.06, 'triangle', 0.06); },
  draw() { noise(0.08, 0.05, 0, 2400); },
  play() { tone(420, 0.12, 'triangle', 0.1, 720); noise(0.06, 0.04, 0, 3000); },
  hit() { noise(0.14, 0.16, 0, 700); tone(150, 0.16, 'sawtooth', 0.08, 60); },
  block() { tone(240, 0.14, 'square', 0.05, 180); noise(0.08, 0.06, 0, 1600); },
  hurt() { tone(200, 0.22, 'sawtooth', 0.1, 80); },
  poison() { tone(520, 0.2, 'sine', 0.07, 240); },
  gold() { tone(1180, 0.09, 'sine', 0.07); tone(1560, 0.14, 'sine', 0.07, null, 0.07); },
  reward() { [523, 659, 784].forEach((f, i) => tone(f, 0.18, 'triangle', 0.09, null, i * 0.09)); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.1, null, i * 0.14)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'sine', 0.1, null, i * 0.17)); },
  boss() { tone(98, 0.7, 'sawtooth', 0.12, 65); tone(147, 0.7, 'sawtooth', 0.07, 98, 0.1); },
};
