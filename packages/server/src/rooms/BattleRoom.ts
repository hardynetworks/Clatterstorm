import { Room, updateLobby, type AuthContext, type Client } from '@colyseus/core';
import {
  Bot, CHECK_EVERY, COLORS, MAPS, MAX_PLAYERS, STEP, Sim, TOWERS, apply, botKit, check, cleanLoad, cleanOrder, cleanSettings, dump, levelOf, mapIndex, openTowers, summary, tallyGain, unlocked,
  type Load, type Order, type Settings, type Tally,
} from '@clatterstorm/rules';
import { randomInt, randomUUID } from 'node:crypto';
import { verifyPlayerToken, type Player } from '../auth.js';
import { config } from '../config.js';
import { outbox } from '../outbox.js';
import { progress } from '../progress.js';
import { seatRegistry } from '../registry.js';
import { reportToLauncher } from '../reports.js';
import { buildResult } from '../results.js';

const MAX_SPECTATORS = 24;
// A dropped player's seat waits 5 minutes (Game-Launcher docs/COUCH.md). The computer helps meanwhile.
const RECONNECT_SECONDS = 300;
const BOT_NAMES = ['Rivet', 'Socket', 'Gasket'], BOT_HEROES = ['odette', 'brick', 'vesper'];
/** Seconds between waves when auto start is on. */
const AUTO_GAP = 3;

interface Seat { id: string; name: string; color: string; load: Load; ready: boolean; sessionId: string | null; connected: boolean }
/** One place in the battle, in the engine's order. id is null while the computer has it. */
interface Crew { id: string | null; name: string; color: string; load: Load; bot: Bot; awayAt: number; left: boolean; since: { waves: number; kills: number; damage: number }; waves: number; /** Kills and damage already saved to the player's own record. */ saved: Tally }
interface ChatLine { at: number; id: string; name: string; text: string; spectator?: boolean; sys?: boolean }
type Status = 'waiting' | 'playing' | 'over';

export interface TableMeta {
  name: string; ladder: null; ranked: false; status: Status; players: number; seated: { name: string; bot: boolean; color?: string }[]; host: string; summary: string[]; round: number; mode: string; /** Someone can still take a computer's place. */ open: boolean;
}
export interface CreateOptions { settings?: Partial<Settings>; load?: Partial<Load> }
export interface JoinOptions { spectate?: boolean; load?: Partial<Load> }

export class BattleRoom extends Room {
  settings!: Settings;
  seats: Seat[] = [];
  hostId = '';
  status: Status = 'waiting';
  chat: ChatLine[] = [];
  spectators = new Map<string, Player & { load?: Partial<Load>; tv?: boolean }>();
  kicked = new Set<string>();
  sim: Sim | null = null;
  crew: Crew[] = [];
  battleNo = 0;
  speed = 1;
  auto = false;
  paused = false;
  /** Steps run, and orders accepted, in this battle. */
  n = 0;
  seq = 0;
  private opts: object = {};
  private orders: [number, number, Order][] = [];
  private checks: number[][] = [];
  private owed = 0;
  private lastRun = 0;
  private autoIn = 0;
  /** Machines already counted towards progress. */
  private crewKills = 0;
  private matchId = '';
  private startedAt = 0;
  private run: 'main' | 'endless' | 'done' = 'done';
  private lastMeta = '';
  private lastChat = new Map<string, number>();
  private lastSync = new Map<string, number>();

  onCreate(options: CreateOptions) {
    this.settings = cleanSettings(options?.settings); this.maxClients = MAX_PLAYERS + MAX_SPECTATORS;
    this.onMessage('do', (client, m: unknown) => this.order(client, m));
    this.onMessage('sync', client => this.sendState(client));
    this.onMessage('settings', (client, m: Partial<Settings>) => this.hostOnly(client, () => this.change(m)));
    this.onMessage('load', (client, m: Partial<Load>) => this.mine(client, s => { if (this.status === 'waiting') { s.load = cleanLoad(m, unlocked(progress.get(s.id))); this.push(); } }));
    this.onMessage('ready', (client, m: { ready?: boolean }) => this.mine(client, s => { s.ready = !!m?.ready; this.push(); }));
    this.onMessage('start', client => this.hostOnly(client, () => this.begin()));
    this.onMessage('lobby', client => this.hostOnly(client, () => this.toLobby()));
    this.onMessage('endless', client => this.hostOnly(client, () => this.endless()));
    this.onMessage('speed', (client, m: { x?: number }) => this.hostOnly(client, () => { if ([1, 2, 3].includes(m?.x as number)) { this.speed = m.x as number; this.push(); this.flush(); } }));
    this.onMessage('auto', (client, m: { on?: boolean }) => this.hostOnly(client, () => { this.auto = !!m?.on; this.autoIn = 0.5; this.push(); }));
    this.onMessage('pause', (client, m: { on?: boolean }) => this.hostOnly(client, () => { this.paused = !!m?.on; this.push(); this.flush(); }));
    this.onMessage('kick', (client, m: { playerId: string }) => this.hostOnly(client, () => this.kick(String(m?.playerId))));
    this.onMessage('chat', (client, m: { text: string }) => this.say(client, m?.text));
    this.onMessage('report', (client, m: { playerId: string; reason?: string }) => this.report(client, m));
    void this.publishMeta();
  }

  async onAuth(_client: Client, _options: unknown, context: AuthContext): Promise<Player> {
    const player = await verifyPlayerToken(context.token);
    if (this.kicked.has(player.id)) throw new Error('The host removed you from this lobby');
    return player;
  }

  onJoin(client: Client, options: JoinOptions, player: Player) {
    const old = this.seats.find(s => s.id === player.id);
    if (old) { old.sessionId = client.sessionId; old.connected = true; this.back(old); this.system(`${old.name} is back.`); }
    else if (options?.spectate || (this.status === 'waiting' ? this.seats.length >= MAX_PLAYERS : !this.free(player.id))) {
      if (this.spectators.size >= MAX_SPECTATORS) throw new Error('Too many people are watching');
      // Someone who came to play gets a seat as soon as there is one.
      this.spectators.set(client.sessionId, { ...player, tv: !!options?.spectate, load: options?.load });
    } else this.sit(client, player, options);
    client.send('chatHistory', this.chat.slice(-100)); client.send('progress', progress.get(player.id)); this.push();
  }

  /** A place in a running battle that a new person can take over from the computer: their own old one first. */
  private free(id: string) { return this.status === 'playing' ? this.crew.find(c => c.id === id && c.left) ?? this.crew.find(c => !c.id) ?? this.crew.find(c => c.left) : undefined; }

  private sit(client: Client, player: Player, o: { load?: Partial<Load> }) {
    let name = player.name, n = 2; while (this.seats.some(s => s.name === name)) name = `${player.name} ${n++}`;
    const load = cleanLoad(o?.load, unlocked(progress.get(player.id))), seat: Seat = { id: player.id, name, color: COLORS.find(c => !this.seats.some(s => s.color === c)) ?? COLORS[0], load, ready: false, sessionId: client.sessionId, connected: true }, c = this.free(player.id);
    this.seats.push(seat); if (!this.seats.some(s => s.id === this.hostId)) this.hostId = player.id;
    if (c && this.sim) {
      const i = this.crew.indexOf(c), was = c.name; if (c.id !== player.id) c.since = this.count(i); c.saved = this.tally(i);
      Object.assign(c, { id: player.id, name, awayAt: 0, left: false, waves: c.id === player.id ? c.waves : 0 }); seat.color = c.color; if (!this.sim.pl[i].hero) c.load = load; else c.load = { ...load, commander: c.load.commander };
      this.log(['who', i, name, c.load.commander]); this.kits(); this.system(was === name ? `${name} is back.` : `${name} takes over from ${was}.`);
    } else this.system(`${name} joined.`);
  }
  private count(i: number) { const p = this.sim!.pl[i]; return { waves: 0, kills: p.kills, damage: p.dealt }; }
  private tally(i: number) { return structuredClone(this.sim!.pl[i].tally); }
  /** Save what each player's towers did since last time. Work the computer did in an empty seat counts for nobody. */
  private bank() {
    if (!this.sim) return; const here = new Set(this.people().map(x => x.c));
    this.crew.forEach((c, i) => { const now = this.tally(i), gain = tallyGain(now, c.saved); c.saved = now; if (here.has(c) && Object.keys(gain).length) this.earn(c, () => progress.fought(c.id!, c.name, gain)); });
  }
  private back(s: Seat) { const c = this.crew.find(q => q.id === s.id); if (c) { c.awayAt = 0; c.left = false; } }

  async onLeave(client: Client, consented: boolean) {
    this.lastChat.delete(client.sessionId); this.lastSync.delete(client.sessionId);
    if (this.spectators.delete(client.sessionId)) return this.push();
    const seat = this.seatOf(client); if (!seat) return;
    seat.connected = false; seat.ready = false; const c = this.crew.find(q => q.id === seat.id), mid = () => this.status === 'playing';
    if (mid() && !consented) {
      if (c) c.awayAt = Date.now(); this.system(`${seat.name} lost connection. Their seat is saved.`); this.passHost(); this.push();
      try {
        const back = await this.allowReconnection(client, RECONNECT_SECONDS);
        if (seat.sessionId !== client.sessionId) return; // already back in another tab
        seat.sessionId = back.sessionId; seat.connected = true;
        if (!this.seats.includes(seat)) { const p = { id: seat.id, name: seat.name, load: seat.load }; this.spectators.set(back.sessionId, p); this.fillFree(); return this.push(); } // everyone went back to the lobby meanwhile
        this.back(seat); this.system(`${seat.name} is back.`); return this.push();
      } catch { if (seat.sessionId !== client.sessionId || seat.connected) return; }
    }
    if (!this.seats.includes(seat)) return;
    this.drop(seat, mid() ? 'left. The computer looks after their towers.' : 'left.');
  }
  private drop(seat: Seat, why: string) {
    this.bank(); this.seats = this.seats.filter(s => s !== seat); const c = this.crew.find(q => q.id === seat.id); if (c) { c.left = true; c.awayAt = 1; }
    this.system(`${seat.name} ${why}`); this.passHost(); if (!this.seats.length && this.status !== 'waiting') this.toLobby(); else { this.fillFree(); this.push(); }
  }
  /** People who came to play but found no seat get one as soon as one opens. */
  private fillFree() { for (const [sid, p] of [...this.spectators]) { const c = this.clients.find(x => x.sessionId === sid); if (!c || p.tv || this.seats.some(s => s.id === p.id) || !(this.status === 'waiting' ? this.seats.length < MAX_PLAYERS : this.free(p.id))) continue; this.spectators.delete(sid); this.sit(c, p, p); } }

  private passHost() { const h = this.seats.find(s => s.id === this.hostId); if (!h || !h.connected) this.hostId = this.seats.find(s => s.connected)?.id ?? h?.id ?? ''; if (this.paused && !this.seats.some(s => s.connected && s.id === h?.id)) this.paused = false; }
  onDispose() { this.closeRun('left'); seatRegistry.remove(this.roomId); }

  /* ---------------------------------------------------------------- lobby */

  private seatOf(client: Client) { return this.seats.find(s => s.sessionId === client.sessionId); }
  private mine(client: Client, fn: (s: Seat) => void) { const s = this.seatOf(client); if (s) fn(s); }
  private hostOnly(client: Client, fn: () => void) { if (this.seatOf(client)?.id !== this.hostId || !this.hostId) return client.send('error', 'Only the host can do that'); fn(); }
  /** Maps anyone at the table has earned. */
  private maps() { const s = new Set<string>(['skyport']); for (const p of this.seats) for (const id of unlocked(progress.get(p.id))) s.add(id); return MAPS.map(m => m.id).filter(id => s.has(id)); }
  /** The computer builds with a player's own towers in their place, and with as many as the furthest player has in its own. */
  private kits() { const n = Math.max(0, ...this.seats.map(s => progress.get(s.id).got.length)); this.crew.forEach((c, i) => { c.bot.only = c.id ? openTowers(progress.get(c.id)) : botKit(n, i); }); }

  private change(m: Partial<Settings>) {
    if (this.status !== 'waiting') return; const next = cleanSettings({ ...this.settings, ...(m && typeof m === 'object' ? m : {}) });
    if (!this.maps().includes(next.map)) next.map = this.settings.map; this.settings = next; this.push();
  }
  private kick(id: string) {
    const seat = this.seats.find(s => s.id === id); if (!seat || id === this.hostId) return;
    this.kicked.add(id); const c = this.clients.find(x => x.sessionId === seat.sessionId); seat.sessionId = null; seat.connected = false; this.drop(seat, 'was removed by the host.'); c?.leave(4001, 'The host removed you from this lobby');
  }
  private toLobby() {
    if (this.status === 'waiting') return; this.closeRun('ended'); this.status = 'waiting'; this.setSimulationInterval(undefined as unknown as () => void); this.sim = null; this.crew = []; this.paused = false;
    this.seats = this.seats.filter(s => s.connected); this.seats.forEach(s => { s.ready = false; }); this.passHost(); this.fillFree(); this.push();
  }

  /* ---------------------------------------------------------------- the battle */

  private begin() {
    if (!this.seats.length) return; if (this.status !== 'waiting') this.toLobby(); const s = this.settings; if (!this.maps().includes(s.map)) s.map = 'skyport';
    const people = this.seats, bots = Math.min(s.bots, MAX_PLAYERS - people.length), free = COLORS.filter(c => !people.some(p => p.color === c));
    const list = [...people.map(p => ({ id: p.id as string | null, name: p.name, color: p.color, load: p.load })), ...Array.from({ length: bots }, (_, i) => ({ id: null, name: BOT_NAMES[i], color: free[i], load: { commander: BOT_HEROES[i], skin: 'white' } }))];
    const o = { map: mapIndex(s.map), level: s.level, areas: s.areas, wallet: s.wallet, seed: randomInt(1, 1e9), players: list.map(p => ({ name: p.name, commander: p.load.commander })) };
    this.opts = o; const sim = this.sim = new Sim(o); this.crew = list.map((p, i) => ({ ...p, load: { ...p.load }, bot: new Bot(sim, i, m => this.take(m)), awayAt: 0, left: false, since: { waves: 0, kills: 0, damage: 0 }, waves: 0, saved: {} }));
    this.kits(); this.battleNo++; this.n = this.seq = 0; this.crewKills = 0; this.orders = []; this.checks = []; this.owed = 0; this.speed = 1; this.paused = false; this.autoIn = 0; this.matchId = randomUUID(); this.startedAt = Date.now(); this.run = 'main'; this.status = 'playing'; this.push();
    this.lastRun = performance.now(); this.setSimulationInterval(() => this.tick(), 50);
  }

  /** Carry out an order and pass it on to every page. Returns what went wrong, or null. */
  private take(m: Order) { const r = this.sim ? apply(this.sim, m) : 'No battle'; if (!r) this.log(m, true); return r; }
  private log(m: Order, done = false) { if (!done) apply(this.sim!, m); this.orders.push([++this.seq, this.n, m]); }

  private order(client: Client, raw: unknown) {
    const seat = this.seatOf(client), i = this.crew.findIndex(c => c.id === seat?.id); if (!seat || i < 0 || this.status !== 'playing') return;
    const m = cleanOrder(i, raw); if (!m) return; if (m[0] === 'place' && Object.hasOwn(TOWERS, m[2]) && !openTowers(progress.get(seat.id)).includes(m[2])) return client.send('no', 'Open that tower first'); const r = this.take(m); if (r) client.send('no', r); else this.flush();
  }

  private tick() {
    const now = performance.now(), ms = now - this.lastRun; this.lastRun = now; const sim = this.sim; if (!sim) return;
    if (this.paused || !this.seats.some(s => s.connected)) { this.owed = 0; return; }
    const rate = this.speed * config.speed; this.owed = Math.min(this.owed + (ms / 1000) * rate, 0.5 * rate); const real = STEP / this.speed;
    while (this.owed >= STEP) {
      this.owed -= STEP; sim.step(STEP); this.n++; const ev = sim.ev; sim.ev = []; if (this.n % CHECK_EVERY === 0) this.checks.push([this.n, ...check(sim)]);
      for (const e of ev) { if (e.k === 'clear') this.held(); else if (e.k === 'over') this.ended(e.won); } if (sim.over && this.status === 'over') break;
      const t = Date.now(); this.crew.forEach(c => { if (!c.id || (c.awayAt && t - c.awayAt > config.helpAfterMs)) c.bot.step(real); });
      if (this.auto && !sim.on && !sim.over && sim.wave && (this.autoIn -= real) <= 0) this.take(['wave', 0]);
    }
    this.flush();
  }

  private flush() {
    if (!this.sim) return; const m: Record<string, unknown> = { b: this.battleNo, n: this.n, s: this.speed, p: this.paused }; if (this.orders.length) { m.c = this.orders; this.orders = []; } if (this.checks.length) { m.k = this.checks; this.checks = []; } this.broadcast('t', m);
  }
  private sendState(client: Client) {
    if (!this.sim) return; const now = Date.now(); if (now - (this.lastSync.get(client.sessionId) ?? 0) < 300) return; this.lastSync.set(client.sessionId, now);
    this.flush(); client.send('sync', { b: this.battleNo, opts: this.opts, state: dump(this.sim), n: this.n, seq: this.seq, speed: this.speed, paused: this.paused });
  }

  private people() { return this.crew.map((c, i) => ({ c, p: this.sim!.pl[i] })).filter(x => x.c.id && !x.c.left && !(x.c.awayAt && Date.now() - x.c.awayAt > config.helpAfterMs)); }
  /** Everyone at the table helped scrap those machines, so everyone gets the crew's count. */
  private held() {
    const sim = this.sim!, k = sim.kills - this.crewKills; this.crewKills = sim.kills; this.autoIn = AUTO_GAP; this.bank();
    for (const { c } of this.people()) { c.waves++; this.earn(c, () => progress.held(c.id!, c.name, sim.wave, this.settings.level, k)); } this.kits(); void this.publishMeta();
  }
  /** Save progress and tell the player about anything new. */
  private earn(c: Crew, fn: () => void) {
    const was = unlocked(progress.get(c.id!)); try { fn(); } catch (err) { console.error('[progress] could not save', err); } const p = progress.get(c.id!), now = [...unlocked(p)].filter(id => !was.has(id)), seat = this.seats.find(s => s.id === c.id), client = this.clients.find(x => x.sessionId === seat?.sessionId);
    client?.send('progress', p); if (now.length) client?.send('earned', now);
  }

  private ended(won: boolean) {
    const s = this.settings, main = this.run === 'main', kills = this.sim!.kills - this.crewKills; this.status = 'over'; this.flush(); this.bank();
    if (main) for (const { c } of this.people()) this.earn(c, () => progress.ended(c.id!, c.name, { won, map: s.map, level: s.level, kills }));
    this.report1(won || !main, won ? 'won' : 'core lost'); this.push();
  }
  private report1(won: boolean, reason: string) {
    if (this.run === 'done' || !this.sim) return; const endless = this.run === 'endless', sim = this.sim; this.run = 'done';
    const crew = this.crew.map((c, i) => ({ id: c.id, name: c.name, left: c.left, waves: c.waves, kills: sim.pl[i].kills - c.since.kills, damage: sim.pl[i].dealt - c.since.damage }));
    void outbox.enqueue(buildResult({ matchId: this.matchId, game: config.gameId, settings: this.settings, startedAt: this.startedAt, sim, crew, endless, won, reason })).catch(err => console.error('[outbox] enqueue failed', err));
  }
  /** Leaving a battle before it ends records nothing with the launcher, except an endless run that got somewhere. */
  private closeRun(reason: string) { this.bank(); if (this.run === 'endless' && this.sim && this.crew.some(c => c.waves > 0)) this.report1(true, reason); this.run = 'done'; this.crewKills = 0; }

  private endless() {
    if (this.status !== 'over' || this.sim?.over !== 'won') return; if (this.take(['endless', 0])) return;
    this.matchId = randomUUID(); this.startedAt = Date.now(); this.run = 'endless'; this.crew.forEach((c, i) => { c.since = this.count(i); c.waves = 0; }); this.status = 'playing'; this.autoIn = AUTO_GAP; this.fillFree(); this.push(); this.flush();
  }

  /* ---------------------------------------------------------------- what pages see */

  private push() {
    if (this.status === 'waiting' && this.seats.length && !this.maps().includes(this.settings.map)) this.settings.map = 'skyport'; // whoever had that map open left
    const s = this.settings, info = {
      roomId: this.roomId, status: this.status, hostId: this.hostId, settings: s, summary: summary(s), maps: this.maps(), watching: this.spectators.size, speed: this.speed, auto: this.auto, paused: this.paused,
      seats: this.seats.map(p => ({ id: p.id, name: p.name, color: p.color, load: p.load, ready: p.ready, connected: p.connected, level: levelOf(progress.get(p.id).xp), host: p.id === this.hostId })),
      battle: this.sim ? { no: this.battleNo, crew: this.crew.map(c => ({ id: c.left ? null : c.id, name: c.name, color: c.color, load: c.load })) } : null,
    };
    for (const c of this.clients) { const seat = this.seatOf(c); c.send('table', { ...info, you: seat?.id ?? null, solo: this.clients.length === 1 && this.seats.length === 1 }); }
    // Everyone in the lobby can talk, from the moment they sit down.
    seatRegistry.set(this.roomId, this.seats.map(p => p.id)); void this.publishMeta();
  }

  private async publishMeta() {
    const s = this.settings, meta: TableMeta = {
      name: s.name, ladder: null, ranked: false, status: this.status, players: MAX_PLAYERS, seated: this.seats.map(p => ({ name: p.name, bot: false, color: p.color })), host: this.seats.find(p => p.id === this.hostId)?.name ?? '', summary: summary(s), round: this.sim?.wave ?? 0, mode: 'coop',
      open: this.status === 'waiting' ? this.seats.length < MAX_PLAYERS : this.status === 'playing' && this.crew.some(c => !c.id || c.left),
    };
    const key = JSON.stringify(meta); if (key === this.lastMeta) return; this.lastMeta = key;
    await this.setMetadata(meta); updateLobby(this); // setMetadata alone does not refresh the lobby list
  }

  /* ---------------------------------------------------------------- chat and safety */

  private line(l: ChatLine) { this.chat.push(l); if (this.chat.length > 300) this.chat.shift(); this.broadcast('chat', l); }
  private system(text: string) { this.line({ at: Date.now(), id: '', name: '', text, sys: true }); }
  private say(client: Client, raw: unknown) {
    const text = String(raw ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 300), now = Date.now(); if (!text) return;
    if (now - (this.lastChat.get(client.sessionId) ?? 0) < 700) return client.send('error', 'Slow down a little');
    this.lastChat.set(client.sessionId, now); const seat = this.seatOf(client), who = seat ?? this.spectators.get(client.sessionId); if (!who) return;
    this.line({ at: now, id: who.id, name: who.name, text, spectator: !seat || undefined });
  }
  private report(client: Client, m: { playerId: string; reason?: string }) {
    const from = this.seatOf(client) ?? this.spectators.get(client.sessionId); if (!from || !m?.playerId) return;
    const entry = { at: new Date().toISOString(), room: this.roomId, matchId: this.matchId, from: from.id, about: String(m.playerId), reason: String(m.reason ?? '').slice(0, 500), recentChat: this.chat.filter(c => c.id === m.playerId).slice(-20) };
    void reportToLauncher(entry).catch(err => console.error('[report]', err)); client.send('notice', 'Thanks. The report was sent to the family admins.');
  }
}
