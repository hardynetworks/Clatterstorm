import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Follower, check } from '@clatterstorm/rules';
import { Client, type Room } from 'colyseus.js';
import { createServer } from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { config } from '../src/config.js';

let port = 0, dir = '', shutdown: () => Promise<void>;
const hits: any[] = [], wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const until = async (f: () => unknown, ms = 15000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('Timed out: ' + f); await wait(20); } };

beforeAll(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'clatter-'));
  const fake = createServer((req, res) => { let b = ''; req.on('data', c => (b += c)); req.on('end', () => { hits.push({ url: req.url, headers: req.headers, body: JSON.parse(b || '{}') }); res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"ratings":[]}'); }); });
  await new Promise<void>(r => fake.listen(0, r));
  Object.assign(config, { devAuth: true, dataDir: dir, helpAfterMs: 300 }); Object.assign(config.launcher, { apiUrl: `http://127.0.0.1:${(fake.address() as any).port}`, resultSecret: 'test-secret' });
  const ob = await import('../src/outbox.js'); Object.assign((ob.outbox as any).opts, { dataDir: dir, apiUrl: config.launcher.apiUrl, secret: 'test-secret' }); (ob.outbox as any).dir = path.join(dir, 'outbox'); await ob.outbox.start(200);
  const { gameServer } = (await import('../src/app.js')).createApp(); port = 30000 + Math.floor(Math.random() * 20000); await gameServer.listen(port);
  shutdown = async () => { ob.outbox.stop(); await gameServer.gracefullyShutdown(false); fake.close(); };
});
afterAll(async () => { await shutdown?.(); });

const client = (name: string) => { const c = new Client(`ws://127.0.0.1:${port}`); c.auth.token = `dev:${name}`; return c; };
interface Seen { room: Room; t: any; f: Follower | null; no: string[]; errors: string[]; p: any; earned: string[]; stop: () => void }
/** A page without a picture: follows the battle the way the real one does. */
function watch(room: Room): Seen {
  let last = performance.now(), no = 0; const s: Seen = { room, t: null, f: null, no: [], errors: [], p: null, earned: [], stop: () => clearInterval(tm) };
  const tm = setInterval(() => { const now = performance.now(); if (s.f) { s.f.frame((now - last) / 1000); s.f.sim.ev = []; } last = now; }, 16);
  room.onMessage('table', (t: any) => { s.t = t; if (t.battle && t.battle.no !== no) { no = t.battle.no; s.f = null; room.send('sync'); } });
  room.onMessage('sync', (m: any) => { s.f ??= new Follower(m.opts, () => room.send('sync')); s.f.sync(m); }); room.onMessage('t', (m: any) => { if (s.f && m.b === no) s.f.feed({ ...m }); });
  room.onMessage('no', (m: string) => s.no.push(m)); room.onMessage('error', (e: string) => s.errors.push(e)); room.onMessage('progress', (p: any) => (s.p = p)); room.onMessage('earned', (l: string[]) => s.earned.push(...l)); for (const n of ['chat', 'chatHistory', 'notice']) room.onMessage(n, () => {}); return s;
}
const roomOf = async (id: string) => (await import('@colyseus/core')).matchMaker.getLocalRoomById(id) as any;
/** Give the crew enough credits to win without trying. */
const rich = async (id: string) => { const r = await roomOf(id); for (const p of r.sim.pl) p.credits += 400000; };

describe('battle room', () => {
  it('needs a sign-in', async () => { await expect(new Client(`ws://127.0.0.1:${port}`).create('table', {})).rejects.toBeTruthy(); });

  it('two people build together, and both pages show the same battle as the server', async () => {
    config.speed = 1; const a = watch(await client('Ana').create('table', { settings: { name: 'Night one', map: 'ember' } })), b = watch(await client('Ben').joinById(a.room.roomId, { load: { commander: 'odette' } })), c = watch(await client('Cy').joinById(a.room.roomId, { spectate: true }));
    await until(() => a.t?.seats.length === 2 && c.t); expect(a.t.settings.map).toBe('skyport'); expect(a.t.seats[1].load.commander).toBe('vesper'); expect(c.t.you).toBeNull(); // not earned yet
    b.room.send('start'); await until(() => b.errors.length); expect(b.errors[0]).toBe('Only the host can do that'); a.room.send('start'); await until(() => a.f?.ready && b.f?.ready && c.f?.ready);
    a.room.send('do', ['place', 'pulse', -12, 0.5]); b.room.send('do', ['place', 'cryo', -4.5, 6]); c.room.send('do', ['place', 'pulse', 5, 0]); await until(() => c.f!.sim.towers.length === 2); expect(c.f!.sim.towers.map(t => t.p)).toEqual([0, 1]);
    b.room.send('do', ['sell', a.f!.sim.towers[0].id]); b.room.send('do', ['place', 'lance', 0, 0]); await until(() => b.no.length === 2); expect(b.no).toEqual(['Not your tower', 'Open that tower first']);
    b.room.send('do', ['wave']); a.room.send('speed', { x: 3 }); await until(() => a.f!.sim.wave === 1 && a.f!.n > 900); expect(a.f!.speed).toBe(3);
    a.room.send('pause', { on: true }); await until(() => a.t.paused); await wait(700); const srv = (await roomOf(a.room.roomId)).sim; for (const s of [a, b, c]) { expect(check(s.f!.sim)).toEqual(check(srv)); expect(s.f!.syncs).toBe(1); }
    [a, b, c].forEach(s => s.stop()); await c.room.leave(); await b.room.leave(); await until(() => a.t.seats.length === 1); expect(a.t.battle.crew[1].id).toBeNull(); await a.room.leave(); expect(hits).toHaveLength(0);
  }, 30000);

  it('a newcomer takes over a computer teammate, a dropped player comes back to their seat', async () => {
    config.speed = 1; const a = watch(await client('Dee').create('table', { settings: { bots: 1 } })); await until(() => a.t); a.room.send('start'); await until(() => a.f?.ready); expect(a.t.battle.crew[1]).toMatchObject({ id: null, name: 'Rivet' });
    const b = watch(await client('Eli').joinById(a.room.roomId)); await until(() => b.t?.you && b.f?.ready); expect(b.t.battle.crew[1]).toMatchObject({ id: 'dev-eli', name: 'Eli' }); expect(b.f!.sim.pl[1].name).toBe('Eli'); b.room.send('do', ['place', 'pulse', -12, 0.5]); await until(() => a.f!.sim.towers.some(t => t.p === 1));
    const late = watch(await client('Fay').joinById(a.room.roomId)); await until(() => late.t); expect(late.t.you).toBeNull();
    const tok = b.room.reconnectionToken; (b.room.connection as any).transport.ws.terminate?.(); (b.room.connection as any).close?.(4010); b.stop(); await until(() => a.t.seats.find((s: any) => s.name === 'Eli')?.connected === false);
    const back = watch(await client('Eli').reconnect(tok)); await until(() => back.t?.you === 'dev-eli' && back.f?.ready); expect(back.f!.sim.towers.some(t => t.p === 1)).toBe(true);
    await back.room.leave(); await until(() => late.t.you === 'dev-fay'); expect(late.t.battle.crew[1].name).toBe('Fay'); a.room.send('lobby'); await until(() => late.t.status === 'waiting' && late.t.seats.length === 2);
    a.room.send('kick', { playerId: 'dev-fay' }); await until(() => a.t.seats.length === 1); await expect(client('Fay').joinById(a.room.roomId)).rejects.toBeTruthy(); [a, back, late].forEach(s => s.stop()); await a.room.leave();
  }, 30000);

  it('a win is saved, opens extras, reaches the launcher once, and can go on into endless', async () => {
    config.speed = 1; hits.length = 0; const a = watch(await client('Gus').create('table', { settings: { level: 'easy', bots: 3 } })); await until(() => a.t); a.room.send('start'); await until(() => a.f?.ready); a.stop(); const r = await roomOf(a.room.roomId); await rich(a.room.roomId);
    r.crew.forEach((c: any) => { c.awayAt = 1; }); config.speed = 30; await wait(1500); r.crew[0].awayAt = 0; a.room.send('auto', { on: true }); await wait(300); a.room.send('do', ['wave']);
    await until(() => { for (const p of r.sim?.pl ?? []) p.credits += 500; return a.t.status === 'over'; }, 50000); expect(r.sim.over).toBe('won'); expect(a.p).toMatchObject({ wins: 1, waves: 20, best: 20, won: { skyport: 1 } }); expect(a.earned).toEqual(expect.arrayContaining(['brick', 'farm', 'frost'])); expect(a.p).toMatchObject({ xp: 920, got: [] }); const mine = r.sim.pl[0], rec = (await import('../src/progress.js')).progress; expect(a.p.tw).toEqual(rec.get('dev-gus').tw); expect(a.p.own).toBeLessThanOrEqual(mine.kills); expect(Object.values(a.p.tw as Record<string, number[]>).reduce((n, v) => n + v[0], 0)).toBe(a.p.own); expect(rec.board().find(q => q.id === 'dev-gus')).toMatchObject({ own: a.p.own, dmg: a.p.dmg });
    await until(() => hits.length); await wait(300); expect(hits).toHaveLength(1); const m = hits[0].body; expect(m).toMatchObject({ ranked: false, ladder: null, rounds: 20 }); expect(m.seats).toHaveLength(4); expect(m.seats[0]).toMatchObject({ playerId: 'dev-gus', place: 1, finalCash: 20 }); expect(m.seats[0].stats).toMatchObject({ coresSaved: 1, wavesHeld: 20, bestWave: 20 }); expect(m.seats[1].bot).toBe(true); expect(hits[0].headers['x-game-signature']).toMatch(/^t=\d+,v1=[0-9a-f]{64}$/);
    a.room.send('endless'); await until(() => a.t.status === 'playing'); await until(() => a.p.best > 20, 20000); a.room.send('lobby'); await until(() => a.t.status === 'waiting'); await until(() => hits.length === 2); expect(hits[1].body.seats[0].stats).toMatchObject({ endless: 1, coresSaved: 0 }); expect(hits[1].body.matchId).not.toBe(m.matchId);
    a.room.send('settings', { map: 'frost' }); await until(() => a.t.settings.map === 'frost'); expect(a.t.maps).not.toContain('ring'); await a.room.leave(); config.speed = 1;
    const store = (await import('../src/progress.js')).progress; store.forget(); const j = await (await fetch(`http://127.0.0.1:${port}/api/progress`, { headers: { authorization: 'Bearer dev:Gus' } })).json(); expect(j.me.wins).toBe(1); expect(j.board[0]).toMatchObject({ name: 'Gus', wins: 1 });
  }, 90000);

  it('a point opens any tower, once, and it can be built in the battle already running', async () => {
    const store = (await import('../src/progress.js')).progress; store.held('dev-kim', 'Kim', 200, 'easy', 0); const open = async (tower: unknown, who = 'Kim') => { const r = await fetch(`http://127.0.0.1:${port}/api/open`, { method: 'POST', headers: { authorization: `Bearer dev:${who}`, 'content-type': 'application/json' }, body: JSON.stringify({ tower }) }); return { status: r.status, body: await r.json() }; };
    config.speed = 1; const a = watch(await client('Kim').create('table', {})); await until(() => a.t); expect(a.t.seats[0].level).toBe(2); a.room.send('start'); await until(() => a.f?.ready); a.room.send('do', ['place', 'saw', -12, 0.5]); await until(() => a.no.length); expect(a.no[0]).toBe('Open that tower first');
    expect(await open('saw', 'Lee')).toMatchObject({ status: 409, body: { error: 'You need a point' } }); expect(await open('nope')).toMatchObject({ status: 409 }); expect(await open('saw')).toMatchObject({ status: 200, body: { me: { got: ['saw'] } } }); expect(await open('orbit')).toMatchObject({ status: 409, body: { error: 'You need a point' } });
    a.room.send('do', ['place', 'saw', -12, 0.5]); await until(() => a.f!.sim.towers.length === 1); store.forget(); expect(store.get('dev-kim').got).toEqual(['saw']); a.stop(); await a.room.leave();
  }, 20000);

  it('kills and damage go to the player whose towers did them, and nothing the computer did counts', async () => {
    const store = (await import('../src/progress.js')).progress; config.speed = 1; const a = watch(await client('Moe').create('table', { settings: { bots: 1 } })); await until(() => a.t); a.room.send('start'); await until(() => a.f?.ready); a.stop(); const r = await roomOf(a.room.roomId), s = r.sim;
    s.pl[1].tally = { mortar: [50, 900, 3, 1] }; s.pl[0].tally = { pulse: [7, 120, 2] }; const b = watch(await client('Ned').joinById(a.room.roomId)); await until(() => b.t?.you); s.pl[1].tally = { mortar: [54, 1000, 3, 2], cryo: [0, 8, 1] };
    await b.room.leave(); await until(() => a.t.seats.length === 1); expect(store.get('dev-ned')).toMatchObject({ own: 4, dmg: 108, tw: { mortar: [4, 100, 0, 1], cryo: [0, 8, 1, 0] } }); s.pl[1].tally = { mortar: [90, 2000, 9] };
    a.room.send('lobby'); await until(() => a.t.status === 'waiting'); expect(store.get('dev-moe')).toMatchObject({ own: 7, dmg: 120, tw: { pulse: [7, 120, 2, 0] } }); expect(store.get('dev-ned').own).toBe(4); b.stop(); await a.room.leave();
  }, 20000);

  it('a loss is a loss for everyone', async () => {
    hits.length = 0; config.speed = 1; const a = watch(await client('Hal').create('table', { settings: { level: 'last' } })), b = watch(await client('Ivy').joinById(a.room.roomId)); await until(() => a.t?.seats.length === 2); a.room.send('start'); await until(() => a.t.status === 'playing'); config.speed = 20; a.room.send('do', ['wave']); await until(() => a.t.status === 'over', 20000); await until(() => hits.length);
    expect(hits[0].body.seats.map((s: any) => s.place)).toEqual([2, 2]); expect(hits[0].body.seats[0].stats).toMatchObject({ won: 0, bestWave: 0 }); expect(a.p).toMatchObject({ games: 1, wins: 0 }); [a, b].forEach(s => s.stop()); await a.room.leave(); await b.room.leave(); config.speed = 1;
  }, 40000);

  it('strangers cannot get into the voice room', async () => { const r = await fetch(`http://127.0.0.1:${port}/api/voice-token`, { method: 'POST', headers: { authorization: 'Bearer dev:Zed', 'content-type': 'application/json' }, body: JSON.stringify({ room: 'table:nope' }) }); expect([403, 503]).toContain(r.status); });
});
