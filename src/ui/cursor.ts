/**
 * The mouse pointer as a small light that leaves an afterglow, in the colour of the room under it.
 * Only with a real mouse (phones have no pointer) and not with reduced motion; over text fields the
 * normal text cursor stays. The loop runs only while something moves.
 * It lives in the browser's top layer, so it stays visible over sheets (<dialog>).
 */
import { ROOMS } from '../rooms';

const TAIL = 16;
const TEXT = 'textarea, [contenteditable="true"], input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]):not([type=file]):not([type=color])';

export function startGlowCursor() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const root = document.documentElement;
  const layer = document.createElement('div');
  layer.className = 'glow-layer';
  layer.setAttribute('popover', 'manual');
  layer.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  const dot = document.createElement('i');
  layer.append(canvas, dot);
  document.body.append(layer);
  const ctx = canvas.getContext('2d')!;

  const resolve = (c: string) => (c.startsWith('var(') ? getComputedStyle(root).getPropertyValue(c.slice(4, -1)).trim() : c);
  let color = resolve('var(--color-amber)');
  let mx = 0, my = 0, x = 0, y = 0, raf = 0, shown = false;
  let tail: { x: number; y: number }[] = [];

  /** Back on top of everything: called again when a dialog opens above it. */
  const lift = () => { try { layer.hidePopover(); layer.showPopover(); } catch { /* no popover support: z-index has to do */ } };

  const size = () => {
    const d = devicePixelRatio || 1;
    canvas.width = innerWidth * d; canvas.height = innerHeight * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
  };

  const hide = () => {
    shown = false; tail = [];
    cancelAnimationFrame(raf); raf = 0;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    layer.classList.remove('on');
    root.classList.remove('glow-cursor');
  };

  const frame = () => {
    x += (mx - x) * .35; y += (my - y) * .35;
    tail.push({ x, y }); if (tail.length > TAIL) tail.shift();
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.lineCap = 'round'; ctx.strokeStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 12;
    for (let i = 1; i < tail.length; i++) {
      const a = i / tail.length;
      ctx.globalAlpha = a * .75; ctx.lineWidth = a * 7;
      ctx.beginPath(); ctx.moveTo(tail[i - 1].x, tail[i - 1].y); ctx.lineTo(tail[i].x, tail[i].y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const resting = Math.abs(mx - x) + Math.abs(my - y) < .3 && Math.hypot(tail[0].x - x, tail[0].y - y) < .6;
    if (resting) ctx.clearRect(0, 0, innerWidth, innerHeight);
    raf = resting ? 0 : requestAnimationFrame(frame);
  };

  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return hide();
    const target = e.target as Element;
    if (target.closest?.(TEXT)) return hide();
    mx = e.clientX; my = e.clientY;
    // a link to a room wears that room's colour, everything else the colour of the room it is in
    const linked = target.closest?.('a[href^="#/"]')?.getAttribute('href')?.split('/')[1];
    const inside = target.closest?.<HTMLElement>('[data-room]')?.dataset.room;
    const room = ROOMS.find(r => r.id === linked) || ROOMS.find(r => r.id === inside);
    color = resolve(room?.light || 'var(--color-amber)');
    layer.style.setProperty('--glow', color);
    // the translate property, not transform: the press scale would multiply a translate() and throw the dot aside
    dot.style.translate = `${mx}px ${my}px`;
    if (!shown) {
      shown = true; x = mx; y = my;
      layer.classList.add('on');
      root.classList.add('glow-cursor');
      lift();
    }
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const press = (e: PointerEvent) => { if (e.pointerType !== 'mouse') hide(); else layer.classList.add('down'); };
  const release = () => layer.classList.remove('down');

  const dialogs = new MutationObserver(list => { if (shown && list.some(m => (m.target as Element).matches('dialog[open]'))) lift(); });
  dialogs.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });

  size();
  addEventListener('resize', size);
  addEventListener('pointermove', move, { passive: true });
  addEventListener('pointerdown', press, { passive: true });
  addEventListener('pointerup', release, { passive: true });
  addEventListener('pointercancel', release, { passive: true });
  addEventListener('dragstart', hide);
  addEventListener('blur', hide);
  root.addEventListener('pointerleave', hide);
  return () => {
    hide(); dialogs.disconnect(); layer.remove();
    removeEventListener('resize', size); removeEventListener('pointermove', move); removeEventListener('pointerdown', press);
    removeEventListener('pointerup', release); removeEventListener('pointercancel', release); removeEventListener('dragstart', hide); removeEventListener('blur', hide);
    root.removeEventListener('pointerleave', hide);
  };
}
