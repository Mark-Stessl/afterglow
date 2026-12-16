/**
 * Small sounds, on unless switched off in Settings: a soft wooden click on keys, a tick on +1 and the steppers, a ding for a trophy,
 * a chime for a platinum. Made with Web Audio on the spot (no files to load). They only ever play right after
 * a tap, which is when phones allow sound.
 */
const KEY = 'afterglow.sounds';
let ctx: AudioContext | null = null;

export const soundsOn = () => localStorage.getItem(KEY) !== '0';
export const setSounds = (on: boolean) => { localStorage.setItem(KEY, on ? '1' : '0'); };

function audio(): AudioContext | null {
  if (!soundsOn()) return null;
  try {
    ctx ||= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

/** One soft tone: a sine with a quick attack and a smooth fade. */
function tone(a: AudioContext, freq: number, at: number, length: number, gain: number, type: OscillatorType = 'sine', glideTo?: number) {
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, at + length * 0.6);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  o.connect(g).connect(a.destination);
  o.start(at); o.stop(at + length + 0.02);
}

/** The click of a key (the same recipe as the UI click in Tabletop): two short bursts of filtered noise. */
let noise: AudioBuffer | null = null;
export function clack() {
  const a = audio(); if (!a) return;
  if (!noise) {
    noise = a.createBuffer(1, Math.round(a.sampleRate * 0.05), a.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = a.currentTime;
  for (const [freq, decay, gain] of [[1500, 0.012, 0.4], [600, 0.018, 0.26]]) {
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.002 + decay * 3);
    src.connect(f).connect(g).connect(a.destination);
    src.start(t);
  }
}
// one listener for every key in the app
if (typeof document !== 'undefined') {
  let touch = false;
  const press = (e: Event) => {
    if (!(e.target as Element).closest?.('.key:not(:disabled), .chip, .fame-chip, .tap')) return;
    clack();
    navigator.vibrate?.(8);
  };
  document.addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; if (!touch) press(e); }, { passive: true });
  document.addEventListener('click', e => { if (touch) press(e); }, { capture: true, passive: true });
}

/** +1 and the steppers: a short, soft "tock". */
export function tick() {
  const a = audio(); if (!a) return;
  tone(a, 880, a.currentTime, 0.07, 0.07, 'sine', 620);
}

/** One trophy ticked off. */
export function ding() {
  const a = audio(); if (!a) return;
  const t = a.currentTime;
  tone(a, 1318.5, t, 0.35, 0.05);
  tone(a, 2637, t, 0.18, 0.012);
}

/** Platinum: a rising four-note chime. */
export function chime() {
  const a = audio(); if (!a) return;
  const t = a.currentTime;
  [1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
    tone(a, f, t + i * 0.09, 0.9 - i * 0.1, 0.06);
    tone(a, f * 2, t + i * 0.09, 0.3, 0.01, 'triangle');
  });
}
