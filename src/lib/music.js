// Original, generated background music (no audio files, no copyrighted tracks).
// A soft music-box lullaby over warm pads, played with the Web Audio API.
let ctx = null, master = null, wet = null, timer = null, nextTime = 0, step = 0, playing = false;

// Cmaj7 – Am7 – Fmaj7 – G6 … gentle and romantic
const CHORDS = [
  [48, 55, 59, 64, 67], // C
  [45, 52, 55, 60, 64], // Am
  [41, 48, 53, 57, 64], // F
  [43, 50, 55, 59, 62], // G
  [48, 55, 60, 64, 71], // C(maj7)
  [45, 52, 57, 60, 67], // Am
  [41, 48, 55, 57, 65], // Fmaj7
  [43, 50, 53, 59, 65], // G7
];
const PENTA = [72, 74, 76, 79, 81, 84];
const BEAT = 60 / 66; // 66 bpm
const hz = n => 440 * Math.pow(2, (n - 69) / 12);

function impulse(seconds = 3.2) {
  const len = ctx.sampleRate * seconds, buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  return buf;
}

function bell(note, t, vol = 0.22) {
  const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
  o1.type = 'sine'; o2.type = 'triangle';
  o1.frequency.value = hz(note); o2.frequency.value = hz(note) * 2.001;
  const g2 = ctx.createGain(); g2.gain.value = 0.12;
  o1.connect(g); o2.connect(g2).connect(g);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
  g.connect(master); g.connect(wet);
  o1.start(t); o2.start(t); o1.stop(t + 2.5); o2.stop(t + 2.5);
}

function pad(notes, t, dur) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = 900;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.05, t + 1.6);
  g.gain.setValueAtTime(0.05, t + dur - 1.2);
  g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.8);
  f.connect(g); g.connect(master); g.connect(wet);
  notes.slice(0, 3).forEach((n, i) => {
    for (const det of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = 'triangle'; o.frequency.value = hz(n); o.detune.value = det + i;
      o.connect(f); o.start(t); o.stop(t + dur + 1);
    }
  });
}

function schedule() {
  while (nextTime < ctx.currentTime + 0.6) {
    const bar = Math.floor(step / 8), chord = CHORDS[bar % CHORDS.length], inBar = step % 8;
    if (inBar === 0) {
      pad(chord, nextTime, BEAT * 8);
      bell(chord[0] - 12 + 24, nextTime, 0.1);
    }
    // arpeggio on most eighth-notes, leaving gentle gaps
    const pattern = [1, 2, 3, 4, 3, 2, 4, 3];
    if (inBar !== 5 || Math.random() < 0.5) bell(chord[pattern[inBar]] + 12, nextTime, 0.13 + Math.random() * 0.05);
    // a soft melody note now and then
    if ((inBar === 0 || inBar === 4) && Math.random() < 0.55) bell(PENTA[Math.floor(Math.random() * PENTA.length)], nextTime + BEAT * 0.25, 0.09);
    nextTime += BEAT / 2;
    step++;
  }
}

export async function startMusic() {
  if (playing) return;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.0001;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp).connect(ctx.destination);
      const rev = ctx.createConvolver(); rev.buffer = impulse();
      wet = ctx.createGain(); wet.gain.value = 0.45;
      wet.connect(rev).connect(comp);
    }
    await ctx.resume();
    playing = true;
    nextTime = ctx.currentTime + 0.1;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 2.5);
    timer = setInterval(schedule, 150);
    schedule();
  } catch { playing = false; }
}

export function stopMusic() {
  if (!ctx || !playing) return;
  playing = false;
  clearInterval(timer);
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), ctx.currentTime);
  master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.2);
  setTimeout(() => { if (!playing) ctx.suspend(); }, 1400);
}

export const isPlaying = () => playing;
