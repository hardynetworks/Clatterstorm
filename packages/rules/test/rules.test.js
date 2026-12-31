import { describe, expect, it } from 'vitest';
import { Bot, EXTRAS, Follower, STEP, CHECK_EVERY, Sim, TOWERS, apply, check, cleanLoad, cleanOrder, cleanSettings, dump, freshProgress, load, unlocked } from '../src/index.js';

const crew = n => ['vesper', 'odette', 'brick', 'vesper'].slice(0, n).map((commander, i) => ({ name: `P${i}`, commander }));
/** A server in a box: runs bots, numbers their orders, and hands messages to followers. */
class Host {
  constructor(o) { this.o = o; this.sim = new Sim(o); this.n = 0; this.seq = 0; this.c = []; this.k = []; this.bots = this.sim.pl.map(p => new Bot(this.sim, p.i, m => this.act(m))); this.idle = 0; }
  act(m) { const r = apply(this.sim, m); if (!r) this.c.push([++this.seq, this.n, m]); return r; }
  step() { this.sim.step(STEP); this.n++; this.sim.ev = []; if (this.n % CHECK_EVERY === 0) this.k.push([this.n, ...check(this.sim)]); if (!this.sim.over) { this.bots.forEach(b => b.step(STEP)); if (!this.sim.on && (this.idle += STEP) > (this.sim.wave ? 6 : 20)) { this.idle = 0; this.act(['wave', 0]); } if (this.sim.surge >= 100) this.act(['surge', 0]); } }
  msg() { const m = { n: this.n, s: 1, p: false, c: this.c, k: this.k }; this.c = []; this.k = []; return JSON.parse(JSON.stringify(m)); }
  full() { return JSON.parse(JSON.stringify({ state: dump(this.sim), n: this.n, seq: this.seq, speed: 1, paused: false })); }
}

describe('the battle', () => {
  it('lets one branch go all the way and stops the other at two', () => { const s = new Sim({ players: crew(1) }); s.pl[0].credits = 1e6; expect(apply(s, ['place', 0, 'pulse', -12, 0.5])).toBeNull(); const id = s.towers[0].id; for (let i = 0; i < 4; i++) expect(apply(s, ['up', 0, id, 0])).toBeNull(); expect(apply(s, ['up', 0, id, 0])).toBe('Fully upgraded'); apply(s, ['up', 0, id, 1]); apply(s, ['up', 0, id, 1]); expect(apply(s, ['up', 0, id, 1])).toBe('Other branch chosen'); });
  it('keeps kinetic off plating and energy off prisms, and veils need a tower that sees them', () => { const s = new Sim({ players: crew(1) }); const h = s.spawn('husk', 0, 5), p = s.spawn('prism', 0, 5), v = s.spawn('veil', 0, 5); expect(s.hurt(h, 5, 'kinetic')).toBe(0); expect(s.hurt(h, 5, 'blast')).toBe(5); expect(s.hurt(p, 5, 'energy')).toBe(0); expect(s.hurt(p, 5, 'rail')).toBe(5); const t = { x: v.x, z: v.z, target: 'first', s: { kind: 'rail' }, seen: false }; s.foes = [v]; expect(s.pick(t, 5)).toBeNull(); expect(s.pick({ ...t, seen: true }, 5)).toBe(v); });
  it('sells for 75%, only to the owner, and gifts move credits', () => { const s = new Sim({ players: crew(2) }); const c = s.pl[0].credits; apply(s, ['place', 0, 'pulse', -12, 0.5]); expect(apply(s, ['sell', 1, s.towers[0].id])).toBe('Not your tower'); apply(s, ['sell', 0, s.towers[0].id]); expect(s.pl[0].credits).toBe(c - TOWERS.pulse.cost * 0.25); const d = s.pl[1].credits; expect(apply(s, ['gift', 0, 1, 100])).toBeNull(); expect(s.pl[1].credits).toBe(d + 100); });
  it('ends when the core falls, and can go on after a win', () => { const s = new Sim({ level: 'last', players: crew(1) }); s.start(); for (let i = 0; i < 60 * 90 && !s.over; i++) s.step(STEP); expect(s.over).toBe('lost'); const w = new Sim({ level: 'easy', players: crew(1) }); w.wave = 19; w.start(); w.queue = []; w.step(STEP); expect(w.over).toBe('won'); expect(apply(w, ['endless', 0])).toBeNull(); expect(w.start()).toBe(true); expect(w.wave).toBe(21); });
});

describe('keeping pages in step', () => {
  for (const o of [{ map: 0, level: 'easy', players: crew(3) }, { map: 2, level: 'normal', wallet: 'shared', players: crew(4) }]) it(`a page follows a whole game from orders alone (map ${o.map})`, () => {
    const h = new Host(o), f = new Follower(o, () => {}); f.sync(h.full()); const late = new Follower(o, () => {}); let bad = 0; f.ask = () => bad++; late.ask = () => bad++;
    for (let i = 0; i < 60 * 60 * 9 && !h.sim.over; i++) { h.step(); if (i === 12345) late.sync(h.full()); if (i % 3 === 0) { const m = h.msg(); f.feed(m); f.frame(3 / 60); if (late.ready) { late.feed(m); late.frame(3 / 60); } } f.sim.ev = []; late.sim.ev = []; }
    const m = h.msg(); for (const q of [f, late]) { q.feed(m); for (let i = 0; i < 200; i++) q.frame(0.05); } expect(h.sim.wave).toBeGreaterThan(5); expect(f.n).toBe(h.n); expect(check(f.sim)).toEqual(check(h.sim)); expect(check(late.sim)).toEqual(check(h.sim)); expect(bad).toBe(0);
  }, 60000);
  it('notices when it is wrong and puts itself right, keeping the same tower objects', () => {
    const o = { players: crew(2) }, h = new Host(o); let asks = 0; const f = new Follower(o, () => { asks++; }); f.sync(h.full()); for (let i = 0; i < 3000; i++) { h.step(); f.feed(h.msg()); f.frame(1 / 60); } expect(asks).toBe(0); const t = f.sim.towers[0]; expect(t).toBeTruthy(); f.sim.pl[0].credits += 500; for (let i = 0; i < 400; i++) { h.step(); f.feed(h.msg()); f.frame(1 / 60); } expect(asks).toBeGreaterThan(0); f.sync(h.full()); expect(f.sim.towers[0]).toBe(t); expect(check(f.sim)).toEqual(check(h.sim));
  });
  it('saves and loads every moving part', () => { const h = new Host({ map: 1, players: crew(4) }); for (let i = 0; i < 9000; i++) h.step(); const c = new Sim(h.o); load(c, dump(h.sim)); expect(dump(c)).toEqual(dump(h.sim)); });
});

describe('orders and settings', () => {
  it('throws out nonsense', () => { for (const m of [null, 'x', ['place', 0, 'pulse', NaN, 1], ['place', 'constructor', 1, 1], ['place', '__proto__', 1, 1], ['up', -1, 0], ['up', 1, 5], ['gift', 0], ['gift', 9], ['who', 'me'], ['endless'], ['aim', 1, 'moon']]) expect(cleanOrder(0, m)).toBeNull(); expect(cleanOrder(2, ['place', 'pulse', 1.23456, 2])).toEqual(['place', 2, 'pulse', 1.23, 2]); expect(cleanSettings({ map: 'nope', level: '__proto__', bots: 99 })).toMatchObject({ map: 'skyport', level: 'easy', bots: 0 }); });
  it('opens extras as they are earned', () => { const p = freshProgress(); expect([...unlocked(p)]).toEqual(['vesper', 'skyport', 'white']); expect(cleanLoad({ commander: 'brick', skin: 'gold' }, unlocked(p))).toEqual({ commander: 'vesper', skin: 'white' }); Object.assign(p, { waves: 200, kills: 9999, best: 60, won: { skyport: 3, glasshouse: 1 } }); expect(unlocked(p).size).toBe(EXTRAS.length + 3); });
});
