// Lobby settings, and what players earn: XP, levels, points for towers, commanders, maps and tower looks.
import { COMMANDERS, HERO_LEVEL, LEVELS, MAPS, ORDER, STARTERS, TOP, levelOf } from './data.js';

export const MAX_PLAYERS = 4, COLORS = ['#c6ff3d', '#3fc3ff', '#ffb02e', '#ff6ad5'];
export const SKINS = {
  white: { name: 'Ceramic', W: '#eef1f3', G: '#c3cad0', S: '#aeb8c0' }, carbon: { name: 'Carbon', W: '#333b45', G: '#4b5560', S: '#8b96a1' }, reef: { name: 'Reef', W: '#7fd8d0', G: '#4fa8a8', S: '#b7c9cc' },
  sunset: { name: 'Sunset', W: '#ff9a5e', G: '#ffd3a8', S: '#c9b3a8' }, violet: { name: 'Night shift', W: '#7a68d8', G: '#4b3f96', S: '#b5add8' }, gold: { name: 'Gold', W: '#e9bd48', G: '#f6dfa0', S: '#dcae4c' },
};
const LV = Object.keys(LEVELS);
/** Tower looks, earned by playing. Commanders and maps open by level, and towers with points (see data.js). */
export const LOOKS = [
  { id: 'carbon', name: 'Carbon towers', text: 'Scrap 2,000 machines', of: 2000, have: p => p.kills },
  { id: 'reef', name: 'Reef towers', text: 'Hold 100 waves', of: 100, have: p => p.waves },
  { id: 'sunset', name: 'Sunset towers', text: 'Win on Veteran or harder', of: 1, have: p => +Object.values(p.won).some(v => v >= 2) },
  { id: 'violet', name: 'Night shift towers', text: 'Win on Elite or harder', of: 1, have: p => +Object.values(p.won).some(v => v >= 3) },
  { id: 'gold', name: 'Gold towers', text: 'Reach wave 45 in endless', of: 45, have: p => p.best },
];
/** waves held, machines the whole crew scrapped, best wave, the hardest win on each map (1 Recruit to 4 Last stand), XP, the towers opened with points,
 *  and what this player's own towers did: kills (own), damage (dmg) and both by kind of tower (tw: [kills, damage, times built, ultimates made]). */
export const freshProgress = () => ({ waves: 0, kills: 0, games: 0, wins: 0, best: 0, won: {}, xp: 0, got: [], kept: [], own: 0, dmg: 0, tw: {} });
/** What a tally ({ kind: [kills, damage, times built, ultimates made] }) gained since an earlier copy of it. Kinds with nothing new are left out. */
export function tallyGain(now, was = {}) { const o = {}; for (const k of Object.keys(now)) { const d = now[k].map((v, i) => v - (was[k]?.[i] ?? 0)); if (d.some(v => v > 0)) o[k] = d; } return o; }
/** Progress saved before XP existed: turn waves and wins into XP, and keep every commander and map that was already open. */
export function upgradeProgress(p) {
  if (!p || typeof p.xp === 'number') return { ...freshProgress(), ...p }; const kept = [];
  if (p.waves >= 10) kept.push('brick'); if (p.waves >= 30) kept.push('odette'); if (p.won?.skyport) kept.push('glasshouse'); if (p.won?.glasshouse) kept.push('ember');
  return { ...freshProgress(), ...p, xp: p.waves * 30 + p.wins * 300, kept };
}
export const levelRank = l => LV.indexOf(l) + 1;
/** Commanders, maps and tower looks this player can use. */
export function unlocked(p) {
  const l = levelOf(p.xp), s = new Set(['white', ...p.kept]); for (const h in HERO_LEVEL) if (HERO_LEVEL[h] <= l) s.add(h); for (const m of MAPS) if (m.lvl <= l) s.add(m.id); for (const e of LOOKS) if (e.have(p) >= e.of) s.add(e.id); return s;
}
export const starter = id => { const i = ORDER.indexOf(id); return i >= 0 && i < STARTERS; };
/** One point per level, from level 2 until there is one for every tower. */
export const points = p => Math.max(0, Math.min(levelOf(p.xp), TOP) - 1 - p.got.length);
export const openTowers = p => ORDER.filter(id => starter(id) || p.got.includes(id));
/** Why this tower can't be opened, or null. */
export function whyNot(p, id) { return !ORDER.includes(id) ? 'No such tower' : openTowers(p).includes(id) ? 'That tower is already open' : points(p) < 1 ? 'You need a point' : null; }
/** What a computer teammate builds with: the starters and n more, a different set for each seat. */
export function botKit(n, seat) { const a = ORDER.slice(STARTERS); return [...ORDER.slice(0, STARTERS), ...a.map((_, i) => a[(i * 3 + seat * 5) % a.length]).slice(0, n)]; }

const pick = (o, v, d) => (typeof v === 'string' && Object.hasOwn(o, v) ? v : d);
export function cleanLoad(l, open) { const c = pick(COMMANDERS, l?.commander, 'vesper'), s = pick(SKINS, l?.skin, 'white'); return { commander: !open || open.has(c) ? c : 'vesper', skin: !open || open.has(s) ? s : 'white' }; }
export function cleanSettings(s) {
  const name = String(s?.name ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 40) || 'Clatterstorm lobby', n = Math.round(Number(s?.bots));
  return { name, map: MAPS.some(m => m.id === s?.map) ? s.map : 'skyport', level: pick(LEVELS, s?.level, 'easy'), bots: n >= 0 && n <= 3 ? n : 0, wallet: s?.wallet === 'shared' ? 'shared' : 'own', areas: s?.areas === 'own' ? 'own' : 'any' };
}
export const mapIndex = id => Math.max(0, MAPS.findIndex(m => m.id === id));
export const summary = s => [MAPS[mapIndex(s.map)].name, LEVELS[s.level].name, `${LEVELS[s.level].waves} waves`];
