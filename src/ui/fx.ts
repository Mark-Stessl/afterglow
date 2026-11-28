/**
 * Small effects that make actions feel good, picked from Magic UI and Aceternity and rebuilt here without
 * their dependencies:
 *  - burst(): confetti, sparks and stars from a point (Magic UI Confetti / Cool Mode). One shared canvas,
 *    only alive while particles fly.
 *  - [data-tilt]: a cover leans toward the pointer with a glare on it (Aceternity 3D Card / Glare Card).
 *  - [data-spot]: a panel's border lights up near the pointer (Magic UI Magic Card / Aceternity Glowing Effect).
 *  - Cover morph: opening an item grows its cover into the detail page, Back shrinks it home
 *    (Aceternity Expandable Card, done with the browser's View Transitions).
 * Everything is off with reduced motion; tilt and spotlight only for a real mouse.
 */

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- particles ---------- */

type Kind = 'confetti' | 'spark' | 'star';
interface P { x: number; y: number; vx: number; vy: number; g: number; drag: number; size: number; color: string; rot: number; vr: number; life: number; max: number; kind: Kind }
let canvas: HTMLCanvasElement | null = null, ctx: CanvasRenderingContext2D | null = null, raf = 0;
const parts: P[] = [];

function ensure() {
  if (canvas) return;
  canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:80';
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);
  document.body.appendChild(canvas);
}

function star(c: CanvasRenderingContext2D, r: number) {
  c.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, rr = i % 2 ? r * 0.38 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  c.closePath(); c.fill();
}

function frame() {
  if (!ctx || !canvas) return;
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.vx *= p.drag; p.vy = p.vy * p.drag + p.g; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life++;
    const t = p.life / p.max;
    if (t >= 1 || p.y > innerHeight + 40) { parts.splice(i, 1); continue; }
    ctx.save();
    ctx.globalAlpha = p.kind === 'confetti' ? Math.min(1, (1 - t) * 3) : 1 - t;
    ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (p.kind === 'confetti') { ctx.scale(1, Math.cos(p.life * 0.18)); ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); }
    else if (p.kind === 'star') { ctx.shadowColor = p.color; ctx.shadowBlur = 8; star(ctx, p.size); }
    else { ctx.shadowColor = p.color; ctx.shadowBlur = 6; ctx.beginPath(); ctx.arc(0, 0, p.size * (1 - t * 0.6), 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  if (parts.length) raf = requestAnimationFrame(frame);
  else { canvas.remove(); canvas = null; ctx = null; raf = 0; }
}

const at = (from: Element | { x: number; y: number }) => {
  if ('getBoundingClientRect' in from) { const r = from.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  return from;
};

/**
 * Particles out of an element (or a point). confetti: a celebration that falls; spark: a quick pop for
 * small wins (+1, a trophy); star: for ratings.
 */
export function burst(from: Element | { x: number; y: number }, opts: { kind?: Kind; colors?: string[]; count?: number; power?: number; up?: boolean } = {}) {
  if (reduce()) return;
  const { kind = 'spark', colors = ['#f5b54a', '#ffe3a3', '#ffffff'], count = kind === 'confetti' ? 70 : 14, power = kind === 'confetti' ? 11 : 4.2, up = kind === 'confetti' } = opts;
  ensure();
  const o = at(from);
  for (let i = 0; i < count; i++) {
    const a = up ? -Math.PI / 2 + (Math.random() - 0.5) * 1.9 : Math.random() * Math.PI * 2;
    const v = power * (0.45 + Math.random() * 0.75);
    parts.push({
      x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      g: kind === 'confetti' ? 0.22 : 0.05, drag: kind === 'confetti' ? 0.975 : 0.92,
      size: kind === 'confetti' ? 7 + Math.random() * 5 : kind === 'star' ? 4 + Math.random() * 3 : 1.6 + Math.random() * 1.8,
      color: colors[i % colors.length], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
      life: 0, max: kind === 'confetti' ? 110 + Math.random() * 50 : 32 + Math.random() * 16, kind,
    });
  }
  if (!raf) raf = requestAnimationFrame(frame);
}

/** A bigger moment (finished something, a platinum): confetti from both lower corners and the point. */
export function celebrate(from?: Element, colors = ['#f5b54a', '#5eead4', '#f472b6', '#ffffff', '#a78bfa']) {
  if (reduce()) return;
  if (from) burst(from, { kind: 'confetti', colors, count: 50 });
  burst({ x: innerWidth * 0.1, y: innerHeight }, { kind: 'confetti', colors, count: 45, power: 16 });
  burst({ x: innerWidth * 0.9, y: innerHeight }, { kind: 'confetti', colors, count: 45, power: 16 });
}

/* ---------- pointer effects and the cover morph ---------- */

let started = false;
export function startFx() {
  if (started) return;
  started = true;

  // tilt + glare, spotlight: one pointer listener for the whole app, one write per frame
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  let tilted: HTMLElement | null = null, pending: PointerEvent | null = null;
  const untilt = () => { if (tilted) { tilted.classList.remove('tilting'); tilted.style.removeProperty('--rx'); tilted.style.removeProperty('--ry'); tilted.style.setProperty('--glare', '0'); tilted = null; } };
  const apply = () => {
    const e = pending; pending = null;
    if (!e) return;
    const t = e.target as Element | null;
    const tilt = t?.closest?.('[data-tilt]') as HTMLElement | null;
    if (tilt !== tilted) untilt();
    if (tilt) {
      const r = tilt.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      tilt.classList.add('tilting');
      tilt.style.setProperty('--ry', `${(px - 0.5) * 14}deg`);
      tilt.style.setProperty('--rx', `${(0.5 - py) * 12}deg`);
      tilt.style.setProperty('--gx', `${px * 100}%`);
      tilt.style.setProperty('--gy', `${py * 100}%`);
      tilt.style.setProperty('--glare', '1');
      tilted = tilt;
    }
    const spot = t?.closest?.('[data-spot]') as HTMLElement | null;
    if (spot) { const r = spot.getBoundingClientRect(); spot.style.setProperty('--mx', `${e.clientX - r.left}px`); spot.style.setProperty('--my', `${e.clientY - r.top}px`); }
  };
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || !fine.matches || reduce()) return;
    if (!pending) requestAnimationFrame(apply);
    pending = e;
  }, { passive: true });
  document.addEventListener('pointerleave', untilt);
  window.addEventListener('blur', untilt);

  // the cover morph between a list and an item (Chrome, Edge, Safari 18+; elsewhere links just work)
  type VT = { finished: Promise<void> };
  const doc = document as Document & { startViewTransition?: (cb: () => Promise<void>) => VT };
  if (!doc.startViewTransition) return;
  const rendered = () => new Promise<void>(res => {
    let done = false;
    const go = () => { if (done) return; done = true; removeEventListener('hashchange', go); requestAnimationFrame(() => requestAnimationFrame(() => res())); };
    addEventListener('hashchange', go);
    setTimeout(go, 400);
  });
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || reduce()) return;
    const a = (e.target as Element).closest?.('a[href^="#/"]') as HTMLAnchorElement | null;
    if (!a || a.target) return;
    const to = a.getAttribute('href')!;
    if (to === location.hash) return;
    const opening = /^#\/item\//.test(to);
    const closing = /^#\/item\/(.+)$/.exec(location.hash)?.[1];
    if (!opening && !closing) return; // only the moments around an item get the morph
    e.preventDefault();
    const own = opening ? (a.querySelector('[data-vt-cover]') as HTMLElement | null) : null;
    if (own) own.style.viewTransitionName = 'hero';
    let back: HTMLElement | null = null;
    const vt = doc.startViewTransition!(async () => {
      if (own) own.style.viewTransitionName = '';
      location.hash = to;
      await rendered();
      if (closing) {
        back = document.querySelector(`[data-vt-card="${CSS.escape(decodeURIComponent(closing))}"] [data-vt-cover]`);
        if (back) back.style.viewTransitionName = 'hero';
      }
    });
    vt.finished.finally(() => { if (back) back.style.viewTransitionName = ''; });
  });
}
