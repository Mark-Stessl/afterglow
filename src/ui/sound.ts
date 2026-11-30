/**
 * Small sounds, off unless switched on in Settings: a soft tick on +1 and the steppers, a ding for a trophy,
 * a chime for a platinum. Made with Web Audio on the spot (no files to load). They only ever play right after
 * a tap, which is when phones allow sound.
 */
const KEY = 'afterglow.sounds';
let ctx: AudioContext | null = null;

export const soundsOn = () => localStorage.getItem(KEY) === '1';
export const setSounds = (on: boolean) => { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); };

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
