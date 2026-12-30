// Aurora Curling — synthesized sound with WebAudio, no audio assets.
// Slide rumble, stone clacks scaled by impact, and broom swishes.

let audio = null, soundOn = true;

export function ensureAudio() {
  if (!audio) {
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no audio */ }
  }
  if (audio && audio.state === "suspended") audio.resume();
}

export function toggleSound() {
  soundOn = !soundOn;
  return soundOn;
}

function tone(freq, dur, gain, type) {
  if (!soundOn || !audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type || "sine"; o.frequency.value = freq;
  g.gain.setValueAtTime(gain, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
  o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
}

function noiseBurst(dur, gain, freq) {
  if (!soundOn || !audio) return;
  const len = Math.floor(audio.sampleRate * dur);
  const buf = audio.createBuffer(1, len, audio.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audio.createBufferSource(); src.buffer = buf;
  const f = audio.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq;
  const g = audio.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(audio.destination); src.start();
}

export const playSlide = () => { ensureAudio(); noiseBurst(0.5, 0.05, 900); };
export const playClack = (v) => {
  tone(180 + v * 2, 0.09, Math.min(0.25, 0.05 + v / 600), "triangle");
  noiseBurst(0.06, 0.12, 2600);
};
export const playSweep = () => noiseBurst(0.16, 0.035, 3400);
