import type { ItemType } from './data/types';

export type RoomId = 'trophies' | 'cinema' | 'games' | 'living' | 'reading';

export interface Room {
  id: RoomId;
  name: string;
  /** What the room holds, shown under the name. */
  holds: string;
  /** CSS colour of the room light (a theme token). */
  light: string;
  /** Item types that live in this room (none: the trophy room shows trophies). */
  types: ItemType[];
}

/** Left to right, the order the building is drawn in. */
export const ROOMS: Room[] = [
  { id: 'cinema', name: 'Cinema', holds: 'Movies', light: 'var(--color-room-cinema)', types: ['movie'] },
  { id: 'games', name: 'Game room', holds: 'Games', light: 'var(--color-room-games)', types: ['game'] },
  { id: 'living', name: 'Living room', holds: 'Series and anime', light: 'var(--color-room-living)', types: ['series', 'anime'] },
  { id: 'reading', name: 'Bookshelf', holds: 'Manga', light: 'var(--color-room-reading)', types: ['manga'] },
  { id: 'trophies', name: 'Trophy room', holds: 'Trophies, stats, calendar', light: 'var(--color-room-trophies)', types: [] },
];

/** Line icons (24×24 stroke paths) for the room bar and the search menu. */
export const ROOM_ICONS: Record<RoomId, string> = {
  cinema: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 5v14M17 5v14M3 12h4M17 12h4',
  games: 'M7 8h10a4 4 0 0 1 4 4v1a4 4 0 0 1-7 2.6h-4A4 4 0 0 1 3 13v-1a4 4 0 0 1 4-4ZM8 10.5v3M6.5 12h3M16 11.5h.01M18 13h.01',
  living: 'M6 6h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3ZM8 2l4 4 4-4',
  reading: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5ZM4 20.5A2.5 2.5 0 0 0 6.5 21H20',
  trophies: 'M8 4h8v5a4 4 0 0 1-8 0ZM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8 21h8M9.5 17h5',
};

export const roomById = (id: string) => ROOMS.find(r => r.id === id);
