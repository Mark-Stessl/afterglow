/**
 * A small line drawing for an empty room, in the room's light (currentColor): an empty cinema, a bare
 * neon shelf, a TV without signal, a shelf with one book leaning on its bookend.
 */
import type { ReactNode } from 'react';
import type { RoomId } from '../rooms';

const art: Partial<Record<RoomId, ReactNode>> = {
  cinema: (
    <>
      <rect x="34" y="10" width="112" height="46" rx="3" opacity=".9" />
      <path d="M40 16h100v34H40z" fill="currentColor" fillOpacity=".08" stroke="none" />
      <path d="M90 56v6" opacity=".5" />
      {[0, 1].map(row => (
        <g key={row} opacity={row ? 0.45 : 0.75}>
          {[0, 1, 2, 3, 4, 5].map(i => {
            const x = 30 + row * 6 + i * 21;
            const y = 72 + row * 14;
            return <path key={i} d={`M${x} ${y + 10}v-6a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v6`} />;
          })}
        </g>
      ))}
      <g transform="rotate(-12 150 84)" opacity=".9">
        <path d="M134 78h34v14h-34z" strokeDasharray="0" />
        <path d="M156 78v14" strokeDasharray="2 2" />
      </g>
    </>
  ),
  games: (
    <>
      <path d="M20 76h140" strokeWidth="2.5" style={{ filter: 'drop-shadow(0 0 4px currentColor)' }} />
      <path d="M26 80h128" opacity=".35" />
      <path d="M38 52v24M142 52v24" opacity=".4" />
      <g transform="translate(64 30)">
        <path d="M14 8h24c8 0 12 6 13 14l2 10c1 6-6 9-10 4l-6-6H15l-6 6c-4 5-11 2-10-4l2-10C2 14 6 8 14 8z" />
        <path d="M12 16v8M8 20h8" />
        <circle cx="38" cy="17" r="1.6" fill="currentColor" />
        <circle cx="43" cy="22" r="1.6" fill="currentColor" />
      </g>
      <path d="M40 98l100 0" opacity=".2" strokeDasharray="3 6" />
    </>
  ),
  living: (
    <>
      <rect x="44" y="12" width="92" height="56" rx="5" />
      <g opacity=".5">
        {['#d9d9d9', '#e8e05a', '#5ee0e0', '#5ee05e', '#e05ee0', '#e05a5a', '#5a5ae8'].map((c, i) => (
          <rect key={c} x={50 + i * 11.4} y="18" width="11.4" height="30" fill={c} fillOpacity=".55" stroke="none" />
        ))}
      </g>
      <text x="90" y="61" textAnchor="middle" fontSize="8" fill="currentColor" stroke="none" fontFamily="ui-monospace, monospace" letterSpacing="1.5">NO SIGNAL</text>
      <path d="M84 68l-4 8M96 68l4 8" opacity=".6" />
      <path d="M30 78h120v14H30z" opacity=".7" />
      <path d="M90 78v14M36 92v4M144 92v4" opacity=".5" />
    </>
  ),
  reading: (
    <>
      <path d="M18 84h144" strokeWidth="2.5" />
      <path d="M22 88h136" opacity=".35" />
      <path d="M40 84V56h6v28" opacity=".8" />
      <path d="M40 60h-6" opacity=".8" />
      <g transform="rotate(-18 66 84)">
        <rect x="56" y="38" width="14" height="46" rx="1.5" />
        <path d="M59 46h8M59 76h8" opacity=".6" />
        <path d="M66 38v-0.5l0 10" stroke="#c8323a" strokeWidth="2" />
      </g>
      <path d="M96 84V66h20v18" opacity=".25" strokeDasharray="3 3" />
      <path d="M124 84V60h14v24" opacity=".2" strokeDasharray="3 3" />
    </>
  ),
};

export function EmptyArt({ room }: { room: RoomId }) {
  const a = art[room];
  if (!a) return null;
  return (
    <svg viewBox="0 0 180 104" width="180" height="104" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" className="mx-auto mb-4 block max-w-[60%]">{a}</svg>
  );
}
