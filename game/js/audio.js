// audio.js — synthesized sound only (WebAudio): stone rumble, granite click,
// sweeping swish, and soft chimes. No audio files, nothing to download.

let ctx = null;
let rumble = null;

function ensureContext() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    ctx = new AudioCtor();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function noiseBuffer(context, seconds) {
  const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// Low rolling rumble while a stone travels; call setRumble(0) to stop.
export function setRumble(intensity) {
  const context = ensureContext();
  if (!context) return;
  if (intensity <= 0.01) {
    if (rumble) {
      rumble.gain.gain.linearRampToValueAtTime(0, context.currentTime + 0.25);
      const old = rumble;
      setTimeout(() => old.source.stop(), 300);
      rumble = null;
    }
    return;
  }
  if (!rumble) {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(context, 2);
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 320;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(context.destination);
    source.start();
    rumble = { source, gain, filter };
  }
  rumble.gain.gain.linearRampToValueAtTime(0.05 * intensity, context.currentTime + 0.1);
  rumble.filter.frequency.value = 220 + 420 * intensity;
}

// Granite-on-granite click; strength 0..1.
export function playClick(strength) {
  const context = ensureContext();
  if (!context) return;
  const t = context.currentTime;
  const osc = context.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(1900 + strength * 900, t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.12 + strength * 0.25, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  osc.connect(gain).connect(context.destination);
  osc.start(t);
  osc.stop(t + 0.14);
}

// Brush swish while sweeping.
export function playSwish() {
  const context = ensureContext();
  if (!context) return;
  const t = context.currentTime;
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context, 0.35);
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(900, t);
  filter.frequency.linearRampToValueAtTime(1600, t + 0.3);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.06, t + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
  source.connect(filter).connect(gain).connect(context.destination);
  source.start(t);
}

// Gentle two-note chime for scoring / match end.
export function playChime(happy = true) {
  const context = ensureContext();
  if (!context) return;
  const notes = happy ? [659.25, 987.77] : [392, 329.63];
  notes.forEach((freq, i) => {
    const t = context.currentTime + i * 0.16;
    const osc = context.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.14, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    osc.connect(gain).connect(context.destination);
    osc.start(t);
    osc.stop(t + 0.75);
  });
}

export function unlockAudio() {
  ensureContext();
}
