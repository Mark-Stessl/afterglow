/**
 * Guests on your server: friends who get their own library, sync, Steam and notifications there, without
 * ever seeing yours. The owner adds them; the key is made here and only its hash goes to the server, so the
 * key exists only in the invitation the owner sends on.
 */
import { genKey, sha256 } from './sync';
import { workerFetch } from './worker';

export type Role = 'owner' | 'guest' | 'open';
export interface AiAllowance { used: number; limit: number; remaining: number; runs: number; full: boolean; resetAt: string }
export interface Me { role: Role; name: string | null; guests: number; ai: AiAllowance }
export interface Guest { id: string; name: string; createdAt: string; aiUsed: number }

/** The server allows the owner plus this many guests. */
export const MAX_GUESTS = 5;

/** Who this device's key is on the server ('open' = nobody has claimed it yet). */
export const me = () => workerFetch<Me>('/me');

/** Owner only: the guests and each person's daily AI share. */
export const listGuests = () => workerFetch<{ share: number; guests: Guest[] }>('/guests');

/** Owner only: invite a friend. Returns their new key: show it once, it is not stored anywhere here. */
export async function addGuest(name: string): Promise<{ id: string; key: string; share: number }> {
  const key = genKey();
  const r = await workerFetch<{ ok: true; id: string; share: number }>('/guests', { method: 'POST', body: { keyHash: await sha256(key), name: name.trim() } });
  return { id: r.id, key, share: r.share };
}

/** Owner only: remove a guest. The server deletes their data too. */
export const removeGuest = (id: string) => workerFetch<{ ok: true }>('/guests/remove', { method: 'POST', body: { id } });
