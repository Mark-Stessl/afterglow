import type { RoomId } from '../rooms';

/** Room height and depth (metres). Each room is open at the front, like a cut-away model. */
export const H = 4.5;
export const D = 5.4;
/** Rooms are modelled 5.4 m deep and squashed in depth when shown: from the front the furniture
 *  still reads right, and the back wall comes forward like in the reference. */
export const DEPTH = 0.62;

/** Width of each room, so the front opening has the proportions of the reference render. */
export const WIDTH: Record<RoomId, number> = { cinema: 5.1, games: 4.25, living: 4.5, reading: 4.35, trophies: 4.5 };

/** Room light colours as hex (three.js cannot read CSS variables). */
export const LIGHT: Record<RoomId, string> = {
  cinema: '#F5B544', games: '#57E1FF', living: '#E2876A', reading: '#FFD66B', trophies: '#5EEAD4',
};
