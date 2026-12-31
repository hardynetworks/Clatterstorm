// Lobby settings, and what players earn: commanders, maps and tower looks. Every tower is open from the start.
import { COMMANDERS, LEVELS, MAPS } from './data.js';

export const MAX_PLAYERS = 4, COLORS = ['#c6ff3d', '#3fc3ff', '#ffb02e', '#ff6ad5'];
export const SKINS = {
  white: { name: 'Ceramic', W: '#eef1f3', G: '#c3cad0', S: '#aeb8c0' }, carbon: { name: 'Carbon', W: '#333b45', G: '#4b5560', S: '#8b96a1' }, reef: { name: 'Reef', W: '#7fd8d0', G: '#4fa8a8', S: '#b7c9cc' },
  sunset: { name: 'Sunset', W: '#ff9a5e', G: '#ffd3a8', S: '#c9b3a8' }, violet: { name: 'Night shift', W: '#7a68d8', G: '#4b3f96', S: '#b5add8' }, gold: { name: 'Gold', W: '#e9bd48', G: '#f6dfa0', S: '#dcae4c' },
};
const LV = Object.keys(LEVELS);
/** Everything a player can earn, in the order they are likely to earn it. */
export const EXTRAS = [
  { id: 'brick', kind: 'hero', name: COMMANDERS.brick.name, text: 'Hold 10 waves', of: 10, have: p => p.waves },
  { id: 'glasshouse', kind: 'map', name: 'The Glasshouse', text: 'Win on Skyport Nine', of: 1, have: p => +!!p.won.skyport },
  { id: 'odette', kind: 'hero', name: COMMANDERS.odette.name, text: 'Hold 30 waves', of: 30, have: p => p.waves },
  { id: 'carbon', kind: 'skin', name: 'Carbon towers', text: 'Scrap 2,000 machines', of: 2000, have: p => p.kills },
  { id: 'ember', kind: 'map', name: 'Ember Works', text: 'Win in The Glasshouse', of: 1, have: p => +!!p.won.glasshouse },
  { id: 'reef', kind: 'skin', name: 'Reef towers', text: 'Hold 100 waves', of: 100, have: p => p.waves },
  { id: 'sunset', kind: 'skin', name: 'Sunset towers', text: 'Win on Veteran or harder', of: 1, have: p => +Object.values(p.won).some(v => v >= 2) },
  { id: 'violet', kind: 'skin', name: 'Night shift towers', text: 'Win on Elite or harder', of: 1, have: p => +Object.values(p.won).some(v => v >= 3) },
  { id: 'gold', kind: 'skin', name: 'Gold towers', text: 'Reach wave 45 in endless', of: 45, have: p => p.best },
];
/** waves held, machines scrapped, best wave, and the hardest win on each map (1 Recruit to 4 Last stand). */
export const freshProgress = () => ({ waves: 0, kills: 0, games: 0, wins: 0, best: 0, won: {} });
export const levelRank = l => LV.indexOf(l) + 1;
export function unlocked(p) { const s = new Set(['vesper', 'skyport', 'white']); for (const e of EXTRAS) if (e.have(p) >= e.of) s.add(e.id); return s; }

const pick = (o, v, d) => (typeof v === 'string' && Object.hasOwn(o, v) ? v : d);
export function cleanLoad(l, open) { const c = pick(COMMANDERS, l?.commander, 'vesper'), s = pick(SKINS, l?.skin, 'white'); return { commander: !open || open.has(c) ? c : 'vesper', skin: !open || open.has(s) ? s : 'white' }; }
export function cleanSettings(s) {
  const name = String(s?.name ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 40) || 'Clatterstorm lobby', n = Math.round(Number(s?.bots));
  return { name, map: MAPS.some(m => m.id === s?.map) ? s.map : 'skyport', level: pick(LEVELS, s?.level, 'easy'), bots: n >= 0 && n <= 3 ? n : 0, wallet: s?.wallet === 'shared' ? 'shared' : 'own', areas: s?.areas === 'own' ? 'own' : 'any' };
}
export const mapIndex = id => Math.max(0, MAPS.findIndex(m => m.id === id));
export const summary = s => [MAPS[mapIndex(s.map)].name, LEVELS[s.level].name, `${LEVELS[s.level].waves} waves`];
