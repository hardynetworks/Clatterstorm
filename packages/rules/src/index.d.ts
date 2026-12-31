export interface Settings { name: string; map: string; level: string; bots: number; wallet: 'own' | 'shared'; areas: 'any' | 'own' }
export interface Load { commander: string; skin: string }
export interface Progress { waves: number; kills: number; games: number; wins: number; best: number; won: Record<string, number>; xp: number; got: string[]; kept: string[]; own: number; dmg: number; tw: Tally }
/** By kind of tower or commander: kills, damage, times built, ultimates made. */
export type Tally = Record<string, [number, number, number, number?]>;
export interface Ultimate { name: string; d: string; cost: number; hue: string; f(s: any): void; l: { n: string; d: string; f(s: any, k: number): void; v(s: any): string }[] }
export const ULT: Record<string, Ultimate>; export const BUFFS: number; export function buffCost(type: string, n: number): number; export function ultNumbers(type: string, ult?: boolean | number, buff?: number[]): any;
export function tallyGain(now: Tally, was?: Tally): Tally;
export interface PlayerState { i: number; name: string; commander: string; credits: number; dealt: number; kills: number; earned: number; spent: number; tally: Tally; hero: any }
export interface SimOptions { map?: number; level?: string; players?: { name: string; commander: string }[]; areas?: string; wallet?: string; endless?: boolean; seed?: number }
export type Order = [string, number, ...any[]];
export class Sim {
  constructor(o?: SimOptions);
  pl: PlayerState[]; core: number; coreMax: number; wave: number; on: boolean; over: null | 'won' | 'lost'; kills: number; endless: boolean; ev: any[]; towers: any[]; foes: any[]; shots: any[]; lv: { waves: number; name: string }; surge: number; [x: string]: any;
  step(dt: number): void; start(): boolean;
}
export class Bot { constructor(sim: Sim, p: number, act: (o: Order) => string | null); step(dt: number): void; n: number; only?: string[] }
export const TOWERS: Record<string, any>; export const ORDER: string[]; export const COMMANDERS: Record<string, any>; export const FOES: Record<string, any>;
export const LEVELS: Record<string, { name: string; waves: number; [x: string]: any }>; export const MAPS: { id: string; name: string; [x: string]: any }[];
export const STEP: number; export const CHECK_EVERY: number;
export function cleanOrder(p: number, m: unknown): Order | null;
export function apply(s: Sim, o: Order): string | null;
export function dump(s: Sim): any; export function load(s: Sim, d: any): Sim; export function check(s: Sim): number[]; export function agree(a: number[], b: number[]): boolean;
export class Follower { constructor(o: SimOptions, ask: () => void); sim: Sim; n: number; to: number; ready: boolean; syncs: number; speed: number; paused: boolean; sync(m: any): void; feed(m: any): void; frame(dt: number): void }
export const MAX_PLAYERS: number; export const COLORS: string[]; export const SKINS: Record<string, { name: string; W: string; G: string; S: string }>;
export const LOOKS: { id: string; name: string; text: string; of: number; have(p: Progress): number }[];
export function freshProgress(): Progress; export function levelRank(l: string): number; export function unlocked(p: Progress): Set<string>;
export function cleanLoad(l?: Partial<Load>, open?: Set<string>): Load; export function cleanSettings(s?: Partial<Settings>): Settings;
export function upgradeProgress(p?: Partial<Progress> | null): Progress; export function points(p: Progress): number; export function openTowers(p: Progress): string[]; export function starter(id: string): boolean; export function whyNot(p: Progress, id: string): string | null; export function botKit(n: number, seat: number): string[];
export const STARTERS: number; export const TOP: number; export const HERO_LEVEL: Record<string, number>; export function xpFor(level: number): number; export function levelOf(xp: number): number; export function waveXp(n: number, level: string): number; export function winXp(level: string): number;
export function mapIndex(id: string): number; export function summary(s: Settings): string[];
