// Verdant Hollow — all sounds are synthesized with WebAudio oscillators, so the
// game ships no audio files and plays fully offline. Nothing here loads a file.
let ctx = null;
let muted = false;

function audioContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** One short tone: frequency in Hz, seconds long, wave shape, gain 0..1. */
export function tone(freq, seconds, type = 'sine', gain = 0.12, when = 0) {
  if (muted) return;
  const ac = audioContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t0 = ac.currentTime + when;
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.05);
}

export const sfx = {
  plant() { tone(520, 0.09, 'triangle', 0.12); tone(780, 0.12, 'triangle', 0.08, 0.06); },
  water() { tone(880, 0.08, 'sine', 0.07); tone(660, 0.1, 'sine', 0.07, 0.07); tone(520, 0.14, 'sine', 0.06, 0.14); },
  harvest() { tone(523, 0.1, 'triangle', 0.12); tone(659, 0.1, 'triangle', 0.12, 0.08); tone(784, 0.16, 'triangle', 0.12, 0.16); },
  coin() { tone(988, 0.07, 'square', 0.05); tone(1319, 0.14, 'square', 0.05, 0.06); },
  error() { tone(160, 0.18, 'sawtooth', 0.07); },
  pest() { tone(220, 0.12, 'sawtooth', 0.06); tone(185, 0.16, 'sawtooth', 0.06, 0.1); },
  day() { tone(392, 0.12, 'triangle', 0.1); tone(523, 0.12, 'triangle', 0.1, 0.1); tone(659, 0.2, 'triangle', 0.1, 0.2); },
  quest() { tone(659, 0.1, 'triangle', 0.11); tone(880, 0.1, 'triangle', 0.11, 0.09); tone(1047, 0.22, 'triangle', 0.11, 0.18); },
  gameover() { tone(392, 0.25, 'triangle', 0.1); tone(330, 0.25, 'triangle', 0.1, 0.22); tone(262, 0.45, 'triangle', 0.1, 0.44); },
};

export function isMuted() { return muted; }
export function toggleMute() { muted = !muted; return muted; }
