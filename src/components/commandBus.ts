/**
 * The small, always-loaded part of the command menu: the events that open it and that ask a room to start
 * "Add …". The menu itself (cmdk and its dialog) is a lazy chunk, loaded the first time it is opened.
 */
export const OPEN_EVENT = 'afterglow:command';
export const ADD_EVENT = 'afterglow:add';
export const openCommandMenu = () => window.dispatchEvent(new Event(OPEN_EVENT));
