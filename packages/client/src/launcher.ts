import type { Progress } from '@clatterstorm/rules';
import { getToken } from './auth.js';
import { GAME_ID, LAUNCHER_API, SERVER_HTTP } from './config.js';

async function call<T>(base: string, path: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(base + path, { ...init, headers: { 'content-type': 'application/json', authorization: `Bearer ${getToken()}`, ...(init.headers ?? {}) } });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}
export interface BoardRow { id: string; name: string; wins: number; best: number; waves: number; kills: number }

/** Commander, tower look and camera layout follow the player to every device. */
export const loadPrefs = () => call<{ shared?: unknown; game?: Record<string, unknown> }>(LAUNCHER_API, `/v1/me/settings?game=${GAME_ID}`);
let timer = 0;
export function savePrefs(game: Record<string, unknown>) { clearTimeout(timer); timer = window.setTimeout(() => { call(LAUNCHER_API, `/v1/me/settings?game=${GAME_ID}`, { method: 'PUT', body: JSON.stringify({ game }) }).catch(() => {}); }, 1200); }
/** What you have earned, and the family board. Kept by the game server. */
export const loadProgress = () => call<{ me: Progress; board: BoardRow[] }>(SERVER_HTTP, '/api/progress');
