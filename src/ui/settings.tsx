/**
 * Settings building blocks: groups of rows, each with a coloured icon, a name, a short line and its state
 * on the right. A row opens in place when tapped (one at a time per page); on/off things are a Switch.
 */
import { createContext, useContext, useId, useState, type ReactNode } from 'react';
import { cn } from './kit';

const Open = createContext<{ open: string | null; set: (id: string | null) => void }>({ open: null, set: () => {} });

/** Wrap a page of settings: only one row is open at a time inside it. */
export function SettingsScope({ children, initial = null }: { children: ReactNode; initial?: string | null }) {
  const [open, set] = useState<string | null>(initial);
  return <Open.Provider value={{ open, set }}>{children}</Open.Provider>;
}

export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="m-0 mb-2 ml-1.5 font-mono text-[12px] font-semibold uppercase tracking-[0.16em] text-muted">{title}</h2>
      <div className="overflow-hidden rounded-[18px] bg-surface shadow-[inset_0_0_0_1px_var(--color-line)] [&>*+*]:border-t [&>*+*]:border-line">{children}</div>
    </section>
  );
}

const sv = (d: ReactNode) => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
export const ICONS = {
  sync: sv(<><path d="M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3" /><path d="M18 3v4h-4M6 21v-4h4" /></>),
  bell: sv(<><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20a2 2 0 0 0 4 0" /></>),
  server: sv(<><rect x="4" y="4" width="16" height="7" rx="2" /><rect x="4" y="13" width="16" height="7" rx="2" /><path d="M8 7.5h.01M8 16.5h.01" /></>),
  people: sv(<><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0" /><path d="M15.5 5.2a3 3 0 0 1 0 5.6M17.5 14.2a5.5 5.5 0 0 1 3 4.8" /></>),
  ps: sv(<><path d="M9 20V5l6 2c2 .7 2 4-1 4.5" /><path d="M4 16l5 2M15 14l5 1.5-5 2" /></>),
  steam: sv(<><circle cx="15" cy="9" r="4" /><circle cx="8" cy="16" r="3" /><path d="M11 14l1.5-1.5" /></>),
  film: sv(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4" /></>),
  list: sv(<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />),
  down: sv(<path d="M12 4v11M7 10l5 5 5-5M5 20h14" />),
  up: sv(<path d="M12 20V9M7 14l5-5 5 5M5 4h14" />),
  sound: sv(<><path d="M4 9.5v5h4l5 4v-13l-5 4z" /><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11" /></>),
};

/** A real on/off switch with a knob that snaps across. */
export function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled}
      onClick={e => { e.stopPropagation(); onChange(!on); }}
      className={cn('relative h-[30px] w-[50px] shrink-0 cursor-pointer rounded-full before:absolute before:-inset-y-[7px] before:-inset-x-1 shadow-[inset_0_1px_2px_#0008] transition-colors duration-200 disabled:cursor-wait disabled:opacity-60',
        on ? 'bg-[#4ade80]' : 'bg-[#2f2e3a]')}>
      <span aria-hidden="true" className={cn('absolute left-[3px] top-[3px] h-6 w-6 rounded-full bg-[#f4f2f8] shadow-[0_2px_5px_#0007] transition-transform duration-300 ease-[cubic-bezier(.3,1.5,.5,1)] motion-reduce:transition-none',
        on && 'translate-x-5')} />
    </button>
  );
}

/**
 * One setting. With children it opens in place when tapped (and closes the others); with `onAction` it is a
 * plain action (a download); `right` replaces the state and chevron (a Switch).
 */
export function SettingRow({ id, icon, color, title, sub, state, dot, right, onAction, children }: {
  id: string; icon: ReactNode; color: string; title: string; sub?: ReactNode; state?: ReactNode; dot?: 'on' | 'off' | 'warn';
  right?: ReactNode; onAction?: () => void; children?: ReactNode;
}) {
  const ctx = useContext(Open);
  const bodyId = useId();
  const open = !!children && ctx.open === id;
  const toggle = () => { if (onAction) onAction(); else if (children) ctx.set(open ? null : id); };
  return (
    <div>
      <div role="button" tabIndex={0} aria-expanded={children ? open : undefined} aria-controls={children ? bodyId : undefined}
        onClick={toggle} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } }}
        className="flex min-h-[60px] cursor-pointer select-none items-center gap-3 px-3.5 py-3 transition-colors hover:bg-white/[0.025] focus-visible:outline-offset-[-2px]">
        <span aria-hidden="true" className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[10px] text-[#0b0b10]"
          style={{ background: color, boxShadow: `inset 0 1px 0 #fff6, 0 4px 12px color-mix(in oklab, ${color} 35%, transparent)` }}>{icon}</span>
        <span className="min-w-0 flex-1">
          <b className="block text-[15px] font-semibold text-text">{title}</b>
          {sub && <small className="block truncate text-[12.5px] text-muted">{sub}</small>}
        </span>
        {right ?? (
          <>
            {state != null && (
              <span className="flex items-center gap-1.5 whitespace-nowrap text-[12.5px] text-muted">
                {dot && <i aria-hidden="true" className={cn('h-2 w-2 rounded-full', dot === 'on' ? 'bg-[#4ade80] shadow-[0_0_10px_#4ade80]' : dot === 'warn' ? 'bg-amber shadow-[0_0_10px_var(--color-amber)]' : 'bg-[#5a5868]')} />}
                {state}
              </span>
            )}
            {(children || onAction) && <span aria-hidden="true" className={cn('text-lg text-[#8a8798] transition-transform duration-300 ease-[cubic-bezier(.23,1,.32,1)]', open && 'rotate-90')}>›</span>}
          </>
        )}
      </div>
      {children && (
        <div id={bodyId} className={cn('grid bg-black/20 transition-[grid-template-rows] duration-300 ease-[cubic-bezier(.23,1,.32,1)] motion-reduce:transition-none', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
          <div className="overflow-hidden" inert={!open}>
            <div className="px-4 pb-4 pt-1 text-[13.5px] text-muted sm:pl-[60px]">{children}</div>
          </div>
        </div>
      )}
    </div>
  );
}
