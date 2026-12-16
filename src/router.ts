import { useSyncExternalStore } from 'react';

/** Tiny hash router: GitHub Pages serves one index.html, so routes live after the #. */
const read = () => window.location.hash.replace(/^#\/?/, '');

/* Page to page: only the new page fades and slides in (forward from the right, back from the left). No View
   Transitions on purpose: they photograph the whole page and hold back taps meanwhile, far too slow on a phone
   with a big library. Room to room keeps its own slide (App.tsx). */
const depth = (p: string) => (!p ? 0 : p.startsWith('item/') ? 2 : 1);
let last = typeof window === 'undefined' ? '' : read();
const subscribe = (cb: () => void) => {
  const on = () => {
    const from = last, to = read();
    last = to;
    cb();
    const rooms = depth(from) === 1 && depth(to) === 1 && from !== 'data' && to !== 'data';
    if (rooms || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (to.startsWith('item/')) window.scrollTo(0, 0);
    const dir = depth(to) < depth(from) ? -1 : 1;
    requestAnimationFrame(() => document.querySelector('main')?.animate(
      [{ opacity: 0, transform: `translateX(${dir * 28}px)` }, { opacity: 1, transform: 'none' }],
      { duration: 220, easing: 'cubic-bezier(.23, 1, .32, 1)' },
    ));
  };
  window.addEventListener('hashchange', on);
  return () => window.removeEventListener('hashchange', on);
};

/** Current path without the leading "#/", split into parts. "" means the overview. */
export function useRoute(): string[] {
  const path = useSyncExternalStore(subscribe, read, () => '');
  return path ? path.split('/') : [];
}

export const href = (...parts: string[]) => '#/' + parts.join('/');
