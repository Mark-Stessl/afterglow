/** Small shared UI pieces: buttons, chips, sheet, toasts, stars. */
import { startTransition, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Toaster as SonnerToaster, toast as sonner } from 'sonner';
import NumberFlow from '@number-flow/react';

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

const base = 'inline-flex min-h-11 cursor-pointer select-none items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40';
export const btn = {
  primary: `${base} key key-main bg-amber text-[#1a1206] hover:brightness-110`,
  secondary: `${base} key border border-line bg-raised text-text hover:border-muted`,
  ghost: `${base} tap text-muted transition-[background-color,color,transform] duration-150 hover:bg-raised hover:text-text active:scale-[0.95]`,
  danger: `${base} key border border-danger/50 bg-surface text-[#ff8a8d] hover:bg-danger/10`,
  small: 'min-h-9 px-3 text-[13px] pointer-coarse:min-h-11',
};
export const input = 'field min-h-12 w-full rounded-2xl px-4 text-base text-text placeholder:text-muted/70';

export function Chip({ on, onClick, children, count }: { on: boolean; onClick: () => void; children: ReactNode; count?: number }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      data-on={on || undefined}
      className={cn(
        'chip inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium pointer-coarse:min-h-11 pointer-coarse:px-4 transition-colors',
        on ? 'border-text bg-text text-ink' : 'border-line text-muted hover:border-muted hover:text-text',
      )}
    >
      {children}
      {count != null && <span className={cn('tabular-nums', on ? 'text-ink' : 'text-muted')}>{count}</span>}
    </button>
  );
}

/**
 * Drag a bottom sheet down by its top bar to close it (phones only). It follows the finger;
 * past 110 px or a quick flick it closes, otherwise it springs back.
 */
function useSwipeDown(ref: React.RefObject<HTMLElement | null>, onClose: () => void) {
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null);
  const set = (dy: number, animate: boolean) => {
    const d = ref.current;
    if (!d) return;
    d.style.transition = animate ? 'transform 220ms var(--ease-out-quint)' : 'none';
    d.style.transform = dy ? `translateY(${dy}px)` : '';
  };
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (!matchMedia('(max-width: 767px)').matches || (e.target as Element).closest('button')) return;
      drag.current = { y: e.clientY, t: performance.now(), dy: 0 };
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const g = drag.current;
      if (!g) return;
      g.dy = Math.max(0, e.clientY - g.y);
      set(g.dy, false);
    },
    onPointerUp: () => {
      const g = drag.current;
      drag.current = null;
      if (!g) return;
      const v = g.dy / Math.max(1, performance.now() - g.t);
      // closing: leave it where the finger let go, the exit animation carries on from there
      if (g.dy > 110 || (g.dy > 30 && v > 0.6)) onClose(); else set(0, true);
    },
  };
}

/**
 * Keeps the page behind an open sheet from scrolling. iPhone Safari ignores overflow: hidden for finger
 * scrolling, so the page is pinned in place (position: fixed at its scroll offset) and put back on close.
 * Counted, so two sheets on top of each other unlock only when both are closed.
 */
let locks = 0, savedY = 0;
function lockScroll() {
  if (locks++ > 0) return;
  savedY = window.scrollY;
  const b = document.body.style;
  b.position = 'fixed'; b.top = `-${savedY}px`; b.left = '0'; b.right = '0'; b.width = '100%';
}
function unlockScroll() {
  if (--locks > 0) return;
  locks = 0;
  const b = document.body.style;
  b.position = b.top = b.left = b.right = b.width = '';
  window.scrollTo(0, savedY);
}

/* Phones lay the keyboard over the page. --kb is how much of the bottom it covers, --vvh what is left to see,
   so windows can move up out of its way (index.css: .sheet). */
const view = typeof window === 'undefined' ? null : window.visualViewport;
if (view) {
  const fit = () => {
    const covered = window.innerHeight - view.height - view.offsetTop;
    const root = document.documentElement.style;
    root.setProperty('--kb', covered > 80 ? `${Math.round(covered)}px` : '0px');
    root.setProperty('--vvh', `${Math.round(view.height)}px`);
  };
  view.addEventListener('resize', fit);
  view.addEventListener('scroll', fit);
  fit();
}

/* where the last tap was: a window grows out of that spot and goes back into it */
let tapX = 0, tapY = 0;
if (typeof document !== 'undefined') document.addEventListener('pointerdown', e => { tapX = e.clientX; tapY = e.clientY; }, true);
function growFrom(el: HTMLElement) {
  el.style.transform = el.style.transition = '';
  const known = tapX || tapY;
  el.style.setProperty('--from-x', `${known ? (tapX - (el.offsetLeft + el.offsetWidth / 2)) * 0.7 : 0}px`);
  el.style.setProperty('--from-y', `${known ? (tapY - (el.offsetTop + el.offsetHeight / 2)) * 0.7 : 40}px`);
}

/** Keeps a window around for the length of its exit, showing what it showed last. */
function useLinger<T>(open: boolean, content: T) {
  const [shown, setShown] = useState(open);
  const last = useRef(content);
  if (open) last.current = content;
  if (open && !shown) setShown(true);
  useEffect(() => {
    if (open) return;
    const t = setTimeout(() => setShown(false), 240);
    return () => clearTimeout(t);
  }, [open]);
  return { shown, content: open ? content : last.current, closing: !open && shown };
}

/** Modal sheet: bottom sheet on phones, centred dialog on larger screens. */
export function Sheet({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const swipe = useSwipeDown(ref, onClose);
  const { shown, content, closing } = useLinger(open, { title, children });
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      growFrom(d);
      // showModal focuses the close button; move focus to the field the sheet asks for.
      d.querySelector<HTMLElement>("[data-autofocus]")?.focus({ preventScroll: true });
    } else if (open) d.style.transform = '';
    if (!shown && d.open) d.close();
  }, [open, shown]);
  useEffect(() => {
    if (!open) return;
    lockScroll();
    return unlockScroll;
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={e => { if (e.target === ref.current && open) onClose(); }}
      onCancel={e => { if (e.target === ref.current) { e.preventDefault(); onClose(); } }}
      onClick={e => { if (e.target === ref.current) onClose(); }}
      data-closing={closing || undefined}
      aria-label={content.title}
      className={cn(
        'sheet m-0 max-h-[88dvh] w-full max-w-none overflow-hidden border border-line bg-surface p-0 text-text backdrop:bg-black/60',
        'max-md:mt-auto max-md:rounded-t-2xl md:m-auto md:rounded-2xl',
        wide ? 'md:max-w-2xl' : 'md:max-w-lg',
      )}
    >
      {shown && (
        <div className="flex max-h-[88dvh] flex-col">
          <header {...swipe} onPointerCancel={swipe.onPointerUp}
            className="sheet-head relative flex items-center justify-between gap-3 px-5 py-3 max-md:touch-none max-md:pt-5">
            {/* grab handle (phones) */}
            <span aria-hidden="true" className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-line md:hidden" />
            <h2 className="m-0 text-lg font-semibold">{content.title}</h2>
            <button type="button" onClick={onClose} className={cn(btn.ghost, 'min-h-11 w-11 px-0!')} aria-label="Close">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </header>
          <div className="overflow-y-auto overflow-x-hidden overscroll-contain px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{content.children}</div>
        </div>
      )}
    </dialog>
  );
}

/**
 * Looks like a sheet but is not modal: it sits in the page, so messages with Undo stay clickable above it and
 * real sheets and questions can open on top. For windows you work in for a while (a trophy list).
 */
export function Panel({ open, onClose, title, room, children }: { open: boolean; onClose: () => void; title: string; room?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const swipe = useSwipeDown(ref, onClose);
  const close = useRef(onClose);
  close.current = onClose;
  const { shown, content, closing } = useLinger(open, children);
  useLayoutEffect(() => { if (open && ref.current) growFrom(ref.current); }, [open, shown]);
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    lockScroll();
    ref.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) close.current(); };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); unlockScroll(); before?.focus({ preventScroll: true }); };
  }, [open]);
  if (!shown) return null;
  return createPortal(
    <div data-room={room} data-closing={closing || undefined} className="panel-root fixed inset-0 z-40 flex items-end justify-center text-text md:items-center">
      <div aria-hidden="true" className="panel-veil absolute inset-0 bg-black/60" onClick={onClose} />
      <div ref={ref} role="dialog" aria-label={title} tabIndex={-1}
        className="panel relative flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-surface outline-none md:max-w-2xl md:rounded-2xl">
        <header {...swipe} onPointerCancel={swipe.onPointerUp} className="sheet-head relative flex items-center justify-between gap-3 px-5 py-3 max-md:touch-none max-md:pt-5">
          <span aria-hidden="true" className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-line md:hidden" />
          <h2 className="m-0 text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className={cn(btn.ghost, 'min-h-11 w-11 px-0!')} aria-label="Close">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <div className="overflow-y-auto overflow-x-hidden overscroll-contain px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{content}</div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * False while a page is still sliding in, true once it has arrived. What is off screen or only mood is built
 * afterwards, so the slide itself stays smooth on phones. Pass a key to start over (another item, same page).
 */
export function useSettled(key = '') {
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => startTransition(() => setDone(key)), 260);
    return () => clearTimeout(t);
  }, [key]);
  return done === key;
}

/* ---------- Toasts ---------- */
type ToastAction = { label: string; run: () => void };
/**
 * Toasts by Sonner (stacked, swipe to dismiss, enter and leave from the same edge). Same call as before:
 * toast(title, line under it, optional action such as Undo). Actions stay a little longer.
 */
const TOAST_ICONS: Record<string, string> = {
  Undo: 'M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6',
  Reload: 'M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5',
  '': 'm5 12.5 4.5 4.5L19 7.5',
};
export function toast(text: string, sub?: string, action?: ToastAction) {
  const life = action ? 6000 : 3500;
  sonner(text, {
    description: sub,
    duration: life,
    style: { '--life': `${life}ms` } as React.CSSProperties,
    icon: (
      <span className="toast-badge">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={TOAST_ICONS[action?.label || ''] || TOAST_ICONS['']} /></svg>
      </span>
    ),
    action: action ? { label: action.label, onClick: () => action.run() } : undefined,
  });
}

/* ---------- Sliding pill ---------- */
/**
 * A segmented track whose highlight slides to the chosen option (after RareUI's animated tabs, in plain CSS):
 * the pill is measured against the option marked `data-pill={key}` and moves with a strong ease-out.
 * The first placement does not animate, so a page never opens with the pill flying in.
 */
export function PillTrack({ active, color, label, className, as = 'div', cols, children }: {
  active: string; color: string; label: string; className?: string; as?: 'div' | 'nav'; cols?: number; children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const [pill, setPill] = useState<{ x: number; y: number; w: number; h: number; ready: boolean } | null>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    const el = box?.querySelector<HTMLElement>(`[data-pill="${CSS.escape(active)}"]`);
    if (!box || !el) { setPill(null); return; }
    const place = () => setPill(p => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight, ready: !!p }));
    place();
    const ro = new ResizeObserver(place);
    ro.observe(box);
    return () => ro.disconnect();
  }, [active]);
  const Tag = as;
  return (
    <Tag ref={ref as never} aria-label={label} role={as === 'div' ? 'group' : undefined} className={cn('relative isolate overflow-hidden rounded-2xl border border-line bg-surface p-1 [&_:focus-visible]:-outline-offset-2', cols ? 'grid w-full gap-1' : 'inline-flex', className)}
      style={cols ? { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` } : undefined}>
      {pill && (
        <span aria-hidden="true" className={cn('absolute left-0 top-0 -z-10 rounded-xl shadow-[inset_0_1px_0_#ffffff66,0_3px_8px_#0007]', pill.ready && 'transition-[transform,width,height] duration-[450ms] ease-[var(--ease-spring)]')}
          style={{ transform: `translate(${pill.x}px,${pill.y}px)`, width: pill.w, height: pill.h, background: color }} />
      )}
      {children}
    </Tag>
  );
}

/** Options that share the whole width equally, with the pill gliding to the chosen one. */
export function Segmented<T extends string>({ value, onChange, options, color, label, cols }: {
  value: T; onChange: (v: T) => void; options: readonly (readonly [T, ReactNode])[]; color: string; label: string; cols?: number;
}) {
  return (
    <PillTrack active={value} color={color} label={label} cols={cols || Math.min(options.length, 4)}>
      {options.map(([k, l]) => (
        <button key={k} type="button" data-pill={k} aria-pressed={k === value} onClick={() => onChange(k)}
          className={cn('tap min-h-11 cursor-pointer truncate rounded-xl px-1.5 text-[13px] font-semibold transition-[color,transform] duration-200 active:scale-95', k === value ? 'text-ink' : 'text-muted hover:text-text')}>{l}</button>
      ))}
    </PillTrack>
  );
}

/* ---------- Numbers ---------- */
/**
 * A number whose digits roll to the new value (NumberFlow) instead of jumping: for counters you change
 * (episodes, chapters) and stats that move (trophy level, points, percentages).
 */
export function Num({ value, suffix, className }: { value: number; suffix?: string; className?: string }) {
  return <NumberFlow value={value} suffix={suffix} className={className} format={{ useGrouping: true }} locales="en" />;
}

/* ---------- Confirm ---------- */
type Ask = { title: string; text?: string; ok: string; danger?: boolean; resolve: (yes: boolean) => void };
let asking: Ask | null = null;
const askSubs = new Set<() => void>();
/** In-app replacement for window.confirm: resolves true when the user agrees. */
export function ask(title: string, opts: { text?: string; ok?: string; danger?: boolean } = {}): Promise<boolean> {
  asking?.resolve(false);
  return new Promise(resolve => {
    asking = { title, text: opts.text, ok: opts.ok || 'OK', danger: opts.danger, resolve };
    askSubs.forEach(f => f());
  });
}
function Confirmer() {
  const a = useSyncExternalStore(cb => { askSubs.add(cb); return () => { askSubs.delete(cb); }; }, () => asking);
  const done = (yes: boolean) => { if (!a) return; asking = null; askSubs.forEach(f => f()); a.resolve(yes); };
  return (
    <Sheet open={!!a} onClose={() => done(false)} title={a?.title || ''}>
      {a && (
        <div>
          {a.text && <p className="m-0 text-[15px] text-muted">{a.text}</p>}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" className={btn.secondary} onClick={() => done(false)}>Cancel</button>
            <button type="button" data-autofocus className={a.danger ? btn.danger : btn.primary} onClick={() => done(true)}>{a.ok}</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

export function Toaster() {
  return (
    <>
      <Confirmer />
      <SonnerToaster theme="dark" position="bottom-center" gap={8} visibleToasts={3}
        offset={{ bottom: 96 }} mobileOffset={{ bottom: 'calc(92px + env(safe-area-inset-bottom))' }}
        toastOptions={{
          classNames: { toast: 'toasty', title: 'toasty-title', description: 'toasty-sub', actionButton: 'key toasty-key' },
        }} />
    </>
  );
}

export function Stars({ value, onChange }: { value: number; onChange?: (n: number) => void }) {
  // counts your taps, so the lit stars pop again each time (and not when a page merely opens)
  const [burst, setBurst] = useState(0);
  return (
    <div className="flex" role={onChange ? 'radiogroup' : undefined} aria-label="Rating">
      {[1, 2, 3, 4, 5].map(n => {
        const on = n <= value;
        const star = <svg key={on ? burst : 0} className={on && burst ? 'star-pop' : undefined} style={{ '--i': n - 1 } as React.CSSProperties} width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill={on ? 'var(--color-amber)' : 'none'} stroke={on ? 'var(--color-amber)' : 'var(--color-line)'} strokeWidth="1.6" strokeLinejoin="round" /></svg>;
        return onChange ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`}
            className="tap grid h-11 w-10 cursor-pointer place-items-center transition-transform duration-200 active:scale-75" onClick={() => { setBurst(b => b + 1); onChange(value === n ? 0 : n); }}>{star}</button>
        ) : <span key={n}>{star}</span>;
      })}
    </div>
  );
}

/**
 * A button you can tap or hold: a tap is one step; holding repeats after a short delay (0.45 s),
 * getting faster the longer you hold. Keyboard Enter/Space steps once.
 */
export function HoldButton({ onStep, disabled, className, children, label }: { onStep: () => void; disabled?: boolean; className?: string; children: ReactNode; label?: string }) {
  const timer = useRef<number | null>(null);
  const stop = () => { if (timer.current != null) { clearTimeout(timer.current); timer.current = null; } };
  useEffect(() => stop, []);
  useEffect(() => { if (disabled) stop(); }, [disabled]);
  const start = () => {
    onStep();
    let wait = 160;
    const tick = () => { onStep(); wait = Math.max(40, wait * 0.85); timer.current = window.setTimeout(tick, wait); };
    timer.current = window.setTimeout(tick, 450);
  };
  return (
    <button type="button" className={className} disabled={disabled} aria-label={label}
      onPointerDown={e => { if (e.button !== 0) return; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not capturable: still works without */ } start(); }}
      onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop} onContextMenu={e => e.preventDefault()}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onStep(); } }}>
      {children}
    </button>
  );
}

/**
 * The item a room features ("now playing / showing"): a random one when the room opens, then another random
 * one every `everyMs` while you look (never the same twice in a row; paused while the tab is hidden).
 * Dropped items are left out, ones with a cover are preferred. Show it with a crossfade (`.fade-swap`).
 */
export function useRandomPick<T extends { id: string; status: string; cover?: string }>(items: T[], everyMs = 9000): T | undefined {
  const pool = items.filter(i => i.status !== 'dropped');
  const withCover = pool.filter(i => i.cover);
  const from = withCover.length ? withCover : pool;
  const [id, setId] = useState<string | null>(null);
  const ids = from.map(i => i.id);
  const key = ids.join(',');
  const current = id && ids.includes(id) ? id : null;
  useEffect(() => {
    if (!ids.length) return;
    if (!current) setId(ids[Math.floor(Math.random() * ids.length)]);
    if (ids.length < 2) return;
    const t = window.setInterval(() => {
      if (document.hidden) return;
      setId(prev => {
        const others = ids.filter(x => x !== prev);
        return others[Math.floor(Math.random() * others.length)];
      });
    }, everyMs);
    return () => clearInterval(t);
  }, [key, everyMs, current]); // eslint-disable-line react-hooks/exhaustive-deps
  return from.find(i => i.id === (current || ids[0]));
}

/** Async button that shows a busy label while it runs. */
export function BusyButton({ onClick, children, className, busy: busyText = 'Working…' }: { onClick: () => Promise<unknown>; children: ReactNode; className?: string; busy?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className={className} disabled={busy} aria-busy={busy}
      onClick={async () => { setBusy(true); try { await onClick(); } finally { setBusy(false); } }}>
      {busy ? busyText : children}
    </button>
  );
}

export const Plus = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>;
export const Check = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
export const SearchIcon = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></svg>;

/** Back to the room or home: one key with the arrow and where it goes. */
export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <a href={to} className="key group inline-flex h-12 shrink-0 items-center gap-2 rounded-2xl border border-line bg-raised pl-2.5 pr-5 text-[15px] font-semibold text-text no-underline">
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-amber transition-transform duration-300 ease-[var(--ease-spring)] group-hover:-translate-x-0.5"><path d="M15 5l-7 7 7 7" /></svg>
      {children}
    </a>
  );
}

/**
 * Tap for one step, hold for the big step: the button fills from the left and after about a second runs
 * `onHold` (a +1 that finishes the whole season). Keyboard Enter/Space is a tap.
 */
export function PressHold({ onTap, onHold, className, children, label }: { onTap: () => void; onHold?: () => void; className?: string; children: ReactNode; label?: string }) {
  const fill = useRef<HTMLSpanElement>(null);
  // one press = one result: either a tap or a hold, never both (the click after a pointer press is ignored)
  const press = useRef<{ t0: number; raf: number; timer: number; done: boolean; holdable: boolean } | null>(null);
  const fromPointer = useRef(false);
  const HOLD = 900, WAIT = 180; // the fill starts only after a short moment, so taps never flash it
  const setFill = (k: number, animate = false) => {
    const el = fill.current; if (!el) return;
    el.style.transition = animate ? 'transform .2s ease-out' : 'none';
    el.style.transform = `scaleX(${k})`;
  };
  const down = () => {
    fromPointer.current = true;
    const r = { t0: performance.now(), raf: 0, timer: 0, done: false, holdable: !!onHold };
    press.current = r;
    if (!onHold) return;
    const hold = onHold;
    // a timer decides (animation frames can pause); the frames only draw the fill
    r.timer = window.setTimeout(() => { if (press.current !== r) return; r.done = true; cancelAnimationFrame(r.raf); setFill(0, true); hold(); }, WAIT + HOLD);
    const step = () => {
      if (press.current !== r || r.done) return;
      setFill(Math.min(1, Math.max(0, (performance.now() - r.t0 - WAIT) / HOLD)));
      r.raf = requestAnimationFrame(step);
    };
    r.raf = requestAnimationFrame(step);
  };
  const up = (tap: boolean) => {
    const r = press.current;
    press.current = null;
    if (!r) return;
    cancelAnimationFrame(r.raf); clearTimeout(r.timer);
    setFill(0, true);
    if (tap && !r.done && (!r.holdable || performance.now() - r.t0 < WAIT + 120)) onTap();
  };
  return (
    <button type="button" className={cn('relative overflow-hidden', className)} aria-label={label}
      onPointerDown={e => { if (e.button !== 0) return; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* fine without */ } down(); }}
      onPointerUp={() => up(true)} onPointerCancel={() => up(false)} onContextMenu={e => e.preventDefault()}
      onClick={() => { if (fromPointer.current) { fromPointer.current = false; return; } onTap(); }}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(); } }}>
      <span ref={fill} aria-hidden="true" className="pointer-events-none absolute inset-0 origin-left scale-x-0 bg-white/40" />
      <span className="relative inline-flex items-center gap-2">{children}</span>
    </button>
  );
}
