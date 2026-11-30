/**
 * Phone gestures for the home-screen app, which has no browser back gesture of its own: drag from the
 * left edge to go up one level (item → its room, room → home). A round arrow follows the finger and
 * fills when letting go will go back. In a browser tab the browser's own edge swipe does this already,
 * so it only runs standalone.
 */
let started = false;
export function startEdgeBack(up: () => string | null) {
  if (started) return;
  started = true;
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone;
  if (!standalone || !matchMedia('(pointer: coarse)').matches) return;
  const EDGE = 24, GO = 90;
  let x0 = 0, y0 = 0, dx = 0, tracking = false, decided = false, target: string | null = null;
  const knob = document.createElement('div');
  knob.className = 'edge-back';
  knob.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
  document.body.appendChild(knob);
  const place = (y: number) => {
    const p = Math.min(1, dx / GO);
    knob.style.transform = `translate(${Math.min(dx, GO + 20) * 0.6 - 44}px, ${y - 22}px) scale(${0.7 + p * 0.3})`;
    knob.style.opacity = String(Math.min(1, dx / 30));
    knob.classList.toggle('is-ready', p >= 1);
  };
  const reset = () => { tracking = false; knob.style.transition = 'opacity .2s, transform .2s'; knob.style.opacity = '0'; };
  addEventListener('touchstart', e => {
    const t = e.touches[0];
    if (e.touches.length !== 1 || t.clientX > EDGE || document.querySelector('dialog[open]')) return;
    target = up();
    if (!target) return;
    x0 = t.clientX; y0 = t.clientY; dx = 0; tracking = true; decided = false;
    knob.style.transition = 'none';
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (!tracking) return;
    const t = e.touches[0];
    dx = Math.max(0, t.clientX - x0);
    const dy = Math.abs(t.clientY - y0);
    if (!decided && (dx > 10 || dy > 10)) { decided = true; if (dy > dx) { reset(); return; } }
    if (decided) { if (e.cancelable) e.preventDefault(); place(t.clientY); }
  }, { passive: false });
  addEventListener('touchend', () => {
    if (!tracking) return;
    const go = dx >= GO && target;
    reset();
    if (go) location.hash = target!;
  });
  addEventListener('touchcancel', reset);
}
