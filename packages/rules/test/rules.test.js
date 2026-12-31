import { describe, expect, it } from 'vitest';
import { Bot, Follower, STEP, CHECK_EVERY, LOOKS, MAPS, ORDER, Path, ROAD, STARTERS, Sim, TOP, TOWERS, apply, botKit, check, cleanLoad, cleanOrder, cleanSettings, dump, freshProgress, levelOf, load, mapIndex, openTowers, points, unlocked, tallyGain, toughness, ULT, ultNumbers, upgradeProgress, wave, whyNot, xpFor } from '../src/index.js';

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
  it('counts kills and damage by kind of tower, also after the tower is sold', () => {
    const h = new Host({ level: 'easy', players: crew(3) }); for (let i = 0; i < 60 * 150; i++) h.step(); const s = h.sim, p = s.pl[0], t = s.towers.find(q => q.p === 0), before = JSON.stringify(p.tally); s.sell(0, t.id); expect(JSON.stringify(p.tally)).toBe(before); expect(s.kills).toBeGreaterThan(20);
    for (const q of s.pl) { const l = Object.values(q.tally); expect(l.reduce((n, v) => n + v[0], 0)).toBe(q.kills); expect(l.reduce((n, v) => n + v[1], 0)).toBeCloseTo(q.dealt, 3); }
    expect(tallyGain({ pulse: [5, 60, 2], cryo: [0, 3, 1] }, { pulse: [2, 10, 2], cryo: [0, 3, 1] })).toEqual({ pulse: [3, 50, 0] });
  });
  it('ends when the core falls, and can go on after a win', () => { const s = new Sim({ level: 'last', players: crew(1) }); s.start(); for (let i = 0; i < 60 * 90 && !s.over; i++) s.step(STEP); expect(s.over).toBe('lost'); const w = new Sim({ level: 'easy', players: crew(1) }); w.wave = 19; w.start(); w.queue = []; w.step(STEP); expect(w.over).toBe('won'); expect(apply(w, ['endless', 0])).toBeNull(); expect(w.start()).toBe(true); expect(w.wave).toBe(21); });
});

describe('keeping pages in step', () => {
  for (const o of [{ map: 0, level: 'easy', players: crew(3) }, { map: mapIndex('ember'), level: 'normal', wallet: 'shared', players: crew(4) }, { map: mapIndex('hollow'), level: 'easy', players: crew(4), kit: ['mine', 'nano', 'tar', 'well', 'silo'] }, { map: mapIndex('ring'), level: 'easy', players: crew(4), kit: ['orbit', 'helio', 'magnet', 'echo', 'kestrel', 'saw'] }]) it(`a page follows a whole game from orders alone (map ${o.map})`, () => {
    const h = new Host(o), all = o.kit; if (all) { h.sim.pl.forEach(p => { p.credits += 9000; }); h.bots.forEach(b => { b.only = all.concat('pulse'); b.n = 5; }); } const f = new Follower(o, () => {}); f.sync(h.full()); const late = new Follower(o, () => {}); let bad = 0; f.ask = () => bad++; late.ask = () => bad++;
    for (let i = 0; i < 60 * 60 * 9 && !h.sim.over; i++) { h.step(); if (i === 12345) late.sync(h.full()); if (i % 3 === 0) { const m = h.msg(); f.feed(m); f.frame(3 / 60); if (late.ready) { late.feed(m); late.frame(3 / 60); } } f.sim.ev = []; late.sim.ev = []; }
    const m = h.msg(); for (const q of [f, late]) { q.feed(m); for (let i = 0; i < 200; i++) q.frame(0.05); } expect(h.sim.wave).toBeGreaterThan(5); expect(f.n).toBe(h.n); expect(check(f.sim)).toEqual(check(h.sim)); expect(check(late.sim)).toEqual(check(h.sim)); expect(bad).toBe(0);
  }, 60000);
  it('notices when it is wrong and puts itself right, keeping the same tower objects', () => {
    const o = { players: crew(2) }, h = new Host(o); let asks = 0; const f = new Follower(o, () => { asks++; }); f.sync(h.full()); for (let i = 0; i < 3000; i++) { h.step(); f.feed(h.msg()); f.frame(1 / 60); } expect(asks).toBe(0); const t = f.sim.towers[0]; expect(t).toBeTruthy(); f.sim.pl[0].credits += 500; for (let i = 0; i < 400; i++) { h.step(); f.feed(h.msg()); f.frame(1 / 60); } expect(asks).toBeGreaterThan(0); f.sync(h.full()); expect(f.sim.towers[0]).toBe(t); expect(check(f.sim)).toEqual(check(h.sim));
  });
  it('saves and loads every moving part', () => {
    const h = new Host({ map: mapIndex('glasshouse'), players: crew(4) }); h.sim.pl.forEach(p => { p.credits = 1e5; }); h.bots.forEach((b, i) => { b.only = ['pulse', ...ORDER.slice(3 + i * 4, 8 + i * 4)]; }); const saw = { pools: 0, mines: 0, nano: 0 };
    for (let i = 0; i < 9000; i++) { h.step(); saw.pools += h.sim.pools.length; saw.mines += h.sim.mines.length; if (i % 500 === 0) { const c = new Sim(h.o); load(c, dump(h.sim)); expect(dump(c)).toEqual(dump(h.sim)); saw.nano += h.sim.foes.filter(e => e.nanoBy).length; for (let k = 0; k < 40; k++) { c.step(STEP); } } }
    expect(saw.pools).toBeGreaterThan(0); expect(saw.mines).toBeGreaterThan(0); const t = h.sim.towers.find(q => h.sim.mines.some(m => m.by === q)); if (t) { apply(h.sim, ['sell', t.p, t.id]); const c = new Sim(h.o); load(c, dump(h.sim)); expect(dump(c)).toEqual(dump(h.sim)); }
  });
});

describe('orders and settings', () => {
  it('throws out nonsense', () => { for (const m of [null, 'x', ['place', 0, 'pulse', NaN, 1], ['place', 'constructor', 1, 1], ['place', '__proto__', 1, 1], ['up', -1, 0], ['up', 1, 5], ['gift', 0], ['gift', 9], ['who', 'me'], ['endless'], ['aim', 1, 'moon']]) expect(cleanOrder(0, m)).toBeNull(); expect(cleanOrder(2, ['place', 'pulse', 1.23456, 2])).toEqual(['place', 2, 'pulse', 1.23, 2]); expect(cleanSettings({ map: 'nope', level: '__proto__', bots: 99 })).toMatchObject({ map: 'skyport', level: 'easy', bots: 0 }); });
  it('starts with three towers and opens any other with a point', () => {
    const p = freshProgress(); expect(openTowers(p)).toEqual(['pulse', 'cryo', 'mortar']); expect(points(p)).toBe(0); expect(whyNot(p, 'orbit')).toBe('You need a point'); expect([...unlocked(p)].sort()).toEqual(['canyon', 'pier', 'skyport', 'vesper', 'white']);
    p.xp = xpFor(2); expect(points(p)).toBe(1); expect(whyNot(p, 'orbit')).toBeNull(); p.got.push('orbit'); expect(openTowers(p)).toContain('orbit'); expect(points(p)).toBe(0); expect(whyNot(p, 'pulse')).toBe('That tower is already open'); expect(whyNot(p, '__proto__')).toBe('No such tower'); expect(unlocked(p).has('farm')).toBe(true); expect(unlocked(p).has('orbit')).toBe(false);
    p.xp = xpFor(40); expect(points(p)).toBe(ORDER.length - STARTERS - 1); expect(TOP).toBe(18); expect(levelOf(xpFor(7) - 1)).toBe(6);
  });
  it('opens commanders and maps by level, and looks as they are earned', () => { const p = freshProgress(); expect(cleanLoad({ commander: 'brick', skin: 'gold' }, unlocked(p))).toEqual({ commander: 'vesper', skin: 'white' }); Object.assign(p, { xp: 1e6, waves: 200, kills: 9999, best: 60, won: { skyport: 3 } }); expect(unlocked(p).size).toBe(MAPS.length + 3 + LOOKS.length + 1); });
  it('keeps what players had before levels existed', () => { const p = upgradeProgress({ waves: 35, kills: 5, games: 2, wins: 1, best: 20, won: { skyport: 1 } }); expect(p.xp).toBe(1350); expect(points(p)).toBeGreaterThan(0); for (const id of ['brick', 'odette', 'glasshouse']) expect(unlocked(p).has(id)).toBe(true); expect(upgradeProgress(p)).toEqual(p); expect(upgradeProgress(null)).toEqual(freshProgress()); });
  it('gives each computer teammate a different set of towers', () => { expect(botKit(0, 1)).toEqual(ORDER.slice(0, 3)); expect(new Set(botKit(17, 2)).size).toBe(20); expect(botKit(5, 1)).not.toEqual(botKit(5, 2)); });
  it('has 17 maps whose roads fit, with high ground clear of the road', () => { expect(MAPS.length).toBe(17); expect(new Set(MAPS.map(m => m.id)).size).toBe(17); for (const m of MAPS) { const ends = m.paths.map(q => q.at(-1).join()); expect(new Set(ends).size, m.id).toBe(1); for (const q of m.paths) for (const d of m.decks) expect(new Path(q).near(d[0], d[1]), m.id).toBeGreaterThan(ROAD); } });
});

describe('late endless waves', () => {
  it('get harder without running away', () => {
    for (let n = 2; n <= 400; n++) expect(toughness(n), `wave ${n}`).toBeGreaterThanOrEqual(toughness(n - 1)); expect(toughness(150)).toBeLessThan(300); expect(toughness(40)).toBeCloseTo(1.5 * 1.09 ** 10); expect(toughness(60)).toBeCloseTo(1.25 * 1.5 * 1.09 ** 30); expect(Math.abs(toughness(61) / toughness(60) - 1)).toBeLessThan(0.1);
    const size = n => wave(n, 30).filter(q => q[0] !== 'matriarch').reduce((a, q) => a + q[1], 0); expect(size(150)).toBe(size(70)); expect(size(70)).toBeGreaterThan(size(50));
  });
  it('always end: overdrive beats a wall of ice, tar and magnets', () => {
    const s = new Sim({ level: 'normal', endless: true, seed: 3 }); s.pl[0].credits = 1e9; let k = 0; for (let x = -16; x <= 16; x += 2) for (let z = -8; z <= 8; z += 2) { const id = ['cryo', 'tar', 'magnet', 'echo'][k % 4]; if (k < 24 && !s.why(0, id, x, z)) { const t = s.place(0, id, x, z); t.lv = k % 2 ? [4, 2] : [2, 4]; s.stat(t); k++; } }
    s.wave = 149; s.start(); let T = 0, seen = 0; while (s.on && T < 400) { s.step(1 / 30); T += 1 / 30; seen += s.ev.filter(e => e.k === 'overdrive').length; s.ev.length = 0; } expect(s.on).toBe(false); expect(T).toBeLessThan(300); expect(seen).toBe(1);
  }, 60000);
  it('leaves normal games alone', () => { const s = new Sim({ level: 'hard' }); s.wave = 39; s.start(); s.waveT = 500; expect(s.overdrive()).toBe(0); });
});

describe('ultimate towers', () => {
  /** Two towers of one kind side by side, a different path finished on each. */
  const pair = (id, o = {}) => { const s = new Sim({ level: 'normal', endless: true, seed: 3, ...o }); s.pl.forEach(p => { p.credits = 1e9; }); const l = []; for (let x = -18; x <= 18 && l.length < 3; x += 2) for (let z = -11; z <= 11 && l.length < 3; z += 2) if (!s.why(0, id, x, z)) l.push(s.place(0, id, x, z)); for (let i = 0; i < 4; i++) { expect(s.upgrade(0, l[0].id, 0)).toBeNull(); expect(s.upgrade(0, l[1].id, 1)).toBeNull(); } return [s, ...l]; };
  it('has one for every tower, and every buff makes it better', () => { expect(Object.keys(ULT).sort()).toEqual([...ORDER].sort()); for (const id of ORDER) for (let i = 0; i < 3; i++) { const b = [0, 0, 0]; b[i] = 1; expect(ULT[id].l[i].v(ultNumbers(id, 1, b)), `${id} ${i}`).not.toBe(ULT[id].l[i].v(ultNumbers(id, 1))); } });
  for (const id of ORDER) it(`fuses two ${id} towers, buffs the result and fights`, () => {
    const [s, a, b, c] = pair(id); expect(s.upgrade(0, a.id, 1) === null && s.upgrade(0, a.id, 1) === null && s.upgrade(0, a.id, 1)).toBe('Other branch chosen'); expect(s.fuse(0, c.id)).toBe('Finish both paths first'); a.kills = 5; b.kills = 7; const u = s.ultimate(a), k = s.pl[0].credits; s.pl[0].credits = u.cost - 1; expect(s.fuse(0, a.id)).toBe('Not enough credits'); s.pl[0].credits = k;
    expect(s.fuse(0, a.id)).toBeNull(); expect(k - s.pl[0].credits).toBe(u.cost); expect(s.towers).toEqual([a, c]); expect(a.kills).toBe(12); expect(s.pl[0].tally[id][3]).toBe(1); expect(s.fuse(0, a.id)).toBe('Finish both paths first'); expect(s.upgrade(0, a.id, 0)).toBeTruthy(); expect(s.ultimate(c).has).toBe(true); expect(s.buff(0, c.id, 0)).toBe('Not your tower');
    for (let i = 0; i < 3; i++) { for (let j = 0; j < 10; j++) expect(s.buff(0, a.id, i)).toBeNull(); expect(s.buff(0, a.id, i)).toBe('Fully buffed'); } s.wave = 30; s.start(); for (let i = 0; i < 900; i++) { s.step(1 / 30); s.ev.length = 0; if (i === 400) { const q = new Sim({ level: 'normal', endless: true, seed: 3 }); load(q, dump(s)); expect(check(q)).toEqual(check(s)); expect(dump(q)).toEqual(dump(s)); } } expect(Number.isFinite(s.core) && Number.isFinite(a.dealt)).toBe(true);
  });
  it('takes the orders from its owner only, and refuses nonsense', () => { const [s, a] = pair('pulse', { players: crew(2) }); expect(apply(s, ['fuse', 1, a.id])).toBe('Not your tower'); expect(apply(s, cleanOrder(0, ['fuse', a.id]))).toBeNull(); expect(apply(s, ['buff', 1, a.id, 0])).toBe('Not your tower'); expect(apply(s, cleanOrder(0, ['buff', a.id, 2]))).toBeNull(); expect(a.buff).toEqual([0, 0, 1]); for (const m of [['fuse'], ['fuse', 'x'], ['buff', 1, 3], ['buff', 1, -1], ['buff', 1]]) expect(cleanOrder(0, m)).toBeNull(); });
  it('keeps shots and fires of the tower that was used up', () => { const [s, a, b] = pair('flame'); s.wave = 20; s.start(); let hit = 0; for (let i = 0; i < 1500 && !hit; i++) { s.step(1 / 30); hit = s.foes.some(e => e.burnBy === b); } if (hit) { s.fuse(0, a.id); expect(s.foes.some(e => e.burnBy === b)).toBe(false); expect(s.foes.some(e => e.burnBy === a)).toBe(true); } expect(hit).toBeTruthy(); });
  it('stays in sync while computer players fuse and buff', () => {
    const o = { players: crew(2), level: 'normal', endless: true }, h = new Host(o); h.sim.pl.forEach(p => { p.credits = 6e4; }); h.sim.core = h.sim.coreMax = 1e6; h.sim.wave = 23; let bad = 0; const f = new Follower(o, () => { bad++; }); f.sync(h.full()); let ults = 0, buffs = 0;
    for (let i = 0; i < 60 * 60 * 5; i++) { h.step(); if (i % 3 === 0) { f.feed(h.msg()); f.frame(3 / 60); } for (const e of f.sim.ev) { if (e.k === 'fuse') ults++; if (e.k === 'buff') buffs++; } f.sim.ev = []; } expect(ults).toBeGreaterThan(0); expect(buffs).toBeGreaterThan(0); expect(bad).toBe(0);
  }, 60000);
});
