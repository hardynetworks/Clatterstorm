import type { Progress, Tally } from '@clatterstorm/rules';
import { getToken } from './auth.js';
import { GAME_ID, LAUNCHER_API, SERVER_HTTP } from './config.js';

async function call<T>(base: string, path: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(base + path, { ...init, headers: { 'content-type': 'application/json', authorization: `Bearer ${getToken()}`, ...(init.headers ?? {}) } });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}
export interface BoardRow { id: string; name: string; level: number; wins: number; best: number; waves: number; own: number; dmg: number; tw: Tally }

/** Commander, tower look and camera layout follow the player to every device. */
export const loadPrefs = () => call<{ shared?: unknown; game?: Record<string, unknown> }>(LAUNCHER_API, `/v1/me/settings?game=${GAME_ID}`);
let timer = 0;
export function savePrefs(game: Record<string, unknown>) { clearTimeout(timer); timer = window.setTimeout(() => { call(LAUNCHER_API, `/v1/me/settings?game=${GAME_ID}`, { method: 'PUT', body: JSON.stringify({ game }) }).catch(() => {}); }, 1200); }
/** What you have earned, and the family board. Kept by the game server. */
export const loadProgress = () => call<{ me: Progress; board: BoardRow[] }>(SERVER_HTTP, '/api/progress');
/** Spend a point on a tower. */
export async function openTower(tower: string): Promise<{ me: Progress; error?: string }> { const r = await fetch(SERVER_HTTP + '/api/open', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${getToken()}` }, body: JSON.stringify({ tower }) }); if (!r.ok && r.status !== 409) throw new Error(`open: ${r.status}`); return r.json(); }
