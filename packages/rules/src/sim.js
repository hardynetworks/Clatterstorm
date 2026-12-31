// The rules engine. No drawing in here: the server runs it, and every page runs the same thing a moment behind.
import { TOWERS, COMMANDERS, FOES, LEVELS, MAPS, SELL, wave, toughness, waveBonus } from './data.js';

export const ROAD = 1.15; // half the road width
const D2 = (a, b, c, d) => (a - c) ** 2 + (b - d) ** 2;

// Smooth road through the map points, with a lookup by distance travelled.
export class Path {
  constructor(pts) {
    const P = this.p = [], n = pts.length, at = i => pts[Math.max(0, Math.min(n - 1, i))];
    for (let i = 0; i < n - 1; i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; for (let k = 0; k < 40; k++) { const t = k / 40, f = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); P.push([f(0), f(1)]); } }
    P.push(at(n - 1)); this.d = [0]; for (let i = 1; i < P.length; i++) this.d.push(this.d[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); this.len = this.d[P.length - 1];
    this.even = []; const N = Math.ceil(this.len / 0.25); let j = 0; for (let i = 0; i <= N; i++) { const s = this.len * i / N; while (j < P.length - 2 && this.d[j + 1] < s) j++; const k = (s - this.d[j]) / (this.d[j + 1] - this.d[j] || 1); this.even.push([P[j][0] + (P[j + 1][0] - P[j][0]) * k, P[j][1] + (P[j + 1][1] - P[j][1]) * k]); } this.step = this.len / N;
  }
  at(s, o = {}) { const E = this.even, q = Math.max(0, Math.min(E.length - 1.001, s / this.step)), i = q | 0, k = q - i, a = E[i], b = E[i + 1]; o.x = a[0] + (b[0] - a[0]) * k; o.z = a[1] + (b[1] - a[1]) * k; o.a = Math.atan2(b[0] - a[0], b[1] - a[1]); return o; }
  near(x, z) { let m = 1e9; for (const p of this.even) { const d = D2(p[0], p[1], x, z); if (d < m) m = d; } return Math.sqrt(m); }
}

export class Sim {
  // players: [{name, commander, bot}]; areas: 'any' | 'own'; wallet: 'own' | 'shared'
  constructor({ map = 0, level = 'normal', players = [{ name: 'You', commander: 'vesper' }], areas = 'any', wallet = 'own', endless = false, seed = 5 } = {}) {
    Object.assign(this, { map: MAPS[map], lv: LEVELS[level], level, areas, wallet, endless, seed }); this.paths = this.map.paths.map(p => new Path(p));
    const n = players.length, start = Math.round(this.lv.credits * (this.map.id === 'ember' ? 1.3 : 1) * (n === 1 ? 1 : wallet === 'shared' ? 1.6 : 1.6 / n)); this.pl = players.map((p, i) => ({ ...p, i, credits: wallet === 'shared' && i ? 0 : start, dealt: 0, kills: 0, earned: 0, spent: 0, hero: null }));
    this.core = this.coreMax = this.lv.core; this.wave = 0; this.on = false; this.queue = []; this.foes = []; this.towers = []; this.shots = []; this.time = 0; this.id = 1; this.ev = []; this.surge = 0; this.surgeT = 0; this.over = null; this.block = null; this.auto = false; this.kills = 0; this.blackout = 0;
  }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
  bank(p) { return this.pl[this.wallet === 'shared' ? 0 : p]; }
  pay(p, n) { const b = this.bank(p); b.credits += n; this.pl[p].earned += n; }
  share(n) { if (this.wallet === 'shared') { this.pay(0, n); return; } for (const p of this.pl) this.pay(p.i, n / this.pl.length); }

  /* ------------------------------------------------ building */
  def(type) { return TOWERS[type] || COMMANDERS[type]; }
  price(p, type) { let c = this.def(type).cost * this.lv.price; return Math.round(c / 5) * 5; }
  zone(x) { return Math.min(this.pl.length - 1, Math.max(0, Math.floor((x + 22) / 44 * this.pl.length))); }
  why(p, type, x, z) { // null when the spot is fine, or the reason it isn't
    const r = this.def(type).size; if (Math.abs(x) > 21.2 - r * 0.5 || Math.abs(z) > 13.2 - r * 0.5) return 'Off the deck'; for (const q of this.paths) if (q.near(x, z) < ROAD + r * 0.82) return 'Too close to the road';
    for (const b of this.map.blocks) if (D2(b[0], b[1], x, z) < (b[2] + r * 0.8) ** 2) return 'Something is in the way'; const e = this.paths[0].even.at(-1); if (D2(e[0], e[1], x, z) < (2.2 + r) ** 2) return 'Too close to the core';
    for (const d of this.map.decks) { const q = Math.sqrt(D2(d[0], d[1], x, z)); if (Math.abs(q - d[2]) < r * 0.7) return 'On the edge of high ground'; } for (const t of this.towers) if (D2(t.x, t.z, x, z) < (t.size + r) ** 2 * 0.92) return 'Too close to another tower';
    if (this.areas === 'own' && this.zone(x) !== p) return `That is ${this.pl[this.zone(x)].name}’s side`; return null;
  }
  place(p, type, x, z) {
    const hero = !!COMMANDERS[type], P = this.pl[p]; if (hero && P.hero) return 'Your commander is already out'; const w = this.why(p, type, x, z); if (w) return w; const c = this.price(p, type), b = this.bank(p); if (b.credits < c) return 'Not enough credits'; b.credits -= c; P.spent += c;
    const t = { id: this.id++, p, type, hero, x, z, spent: c, lv: [0, 0], target: this.def(type).target || 'first', cd: 0.2, a: 0, dealt: 0, kills: 0, high: this.map.decks.some(d => D2(d[0], d[1], x, z) < d[2] ** 2), size: this.def(type).size, rank: hero ? 1 : 0, xp: 0, rush: 0, birds: [] }; this.stat(t); if (hero) { P.hero = t; t.ab = [0, 0]; } this.towers.push(t); this.links(); this.ev.push({ k: 'place', t }); return t;
  }
  stat(t) { // numbers after upgrades
    const s = t.s = { shots: 1, chain: 0, pierce: 1, splash: 0, boss: 1, haste: 0, plus: 0, far: 0, income: 0, heal: 0, tap: 0, drones: 0, ...this.def(t.type) }; if (!t.hero) for (let b = 0; b < 2; b++) for (let i = 0; i < t.lv[b]; i++) s.branches[b][1][i].f(s); else { const k = t.rank - 1; s.dmg = Math.round(s.dmg * (1 + k * 0.42 + k * k * 0.05)); s.rate *= 0.965 ** k; s.range += k * 0.09; if (s.chain) s.chain += k >> 1; } if (t.high) s.range *= 1.2;
    while (t.birds.length < s.drones) t.birds.push({ x: t.x, z: t.z, cd: t.birds.length * 0.2, a: t.birds.length * 2.4, tgt: 0 });
  }
  links() { for (const t of this.towers) { t.haste = 0; t.plus = 0; t.far = 0; t.seen = !!t.s.sees; } for (const r of this.towers) if (r.s.support) for (const t of this.towers) if (t !== r && !t.s.support && D2(r.x, r.z, t.x, t.z) < r.s.range ** 2) { t.haste = Math.max(t.haste, r.s.haste); t.plus = Math.max(t.plus, r.s.plus); t.far = Math.max(t.far, r.s.far); if (r.s.gives) t.seen = true; } }
  range(t) { return t.s.range * (1 + (t.far || 0)); }
  next(t, b) { // the next upgrade on a branch, or why there isn't one
    if (t.hero) return { why: 'Levels up on its own' }; const n = t.lv[b], o = t.lv[1 - b]; if (n >= 4) return { why: 'Fully upgraded' }; if (n >= 2 && o > 2) return { why: 'Other branch chosen' }; const u = this.def(t.type).branches[b][1][n]; return { ...u, step: n + 1, cost: Math.round(u.c * this.lv.price / 5) * 5 }; }
  upgrade(p, id, b) { const t = this.towers.find(q => q.id === id); if (!t || t.p !== p) return 'Not your tower'; const u = this.next(t, b); if (u.why) return u.why; const k = this.bank(p); if (k.credits < u.cost) return 'Not enough credits'; k.credits -= u.cost; t.spent += u.cost; this.pl[p].spent += u.cost; t.lv[b]++; this.stat(t); this.links(); this.ev.push({ k: 'upgrade', t, b, big: t.lv[b] >= 3 }); return null; }
  sell(p, id) { const i = this.towers.findIndex(q => q.id === id), t = this.towers[i]; if (!t || t.p !== p) return 'Not your tower'; const v = Math.floor(t.spent * SELL); this.bank(p).credits += v; this.towers.splice(i, 1); if (t.hero) this.pl[p].hero = null; this.links(); this.ev.push({ k: 'sell', t, v }); return null; }
  gift(a, b, n) { if (this.wallet === 'shared' || this.pl[a].credits < n) return false; this.pl[a].credits -= n; this.pl[b].credits += n; this.ev.push({ k: 'gift', a, b, n }); return true; }

  /* ------------------------------------------------ waves */
  start() { if (this.on || this.over) return false; this.wave++; this.on = true; this.waveT = 0; const g = wave(this.wave, this.lv.waves); this.queue = []; g.forEach(([f, n, gap, at = 0]) => { for (let i = 0; i < n; i++) this.queue.push({ f, at: at + i * gap, path: this.paths.length > 1 ? (f === 'mauler' || f === 'matriarch' ? this.wave + i : i) % this.paths.length : 0 }); }); this.queue.sort((a, b) => a.at - b.at); this.ev.push({ k: 'wave', n: this.wave, boss: g.some(q => FOES[q[0]].boss) }); return true; }
  spawn(f, path, d = 0) { const F = FOES[f], hp = F.hp * this.lv.hp * toughness(this.wave) * (F.boss ? 1 + (this.pl.length - 1) * 0.12 : 1), e = { id: this.id++, f, F, path, d, hp, max: hp, sp: F.speed * this.lv.speed, off: F.boss ? 0 : (this.rnd() - 0.5) * 1.1, slow: 0, slowT: 0, stun: 0, burn: 0, burnT: 0, brit: 0, plated: !!F.plated, hit: 0, x: 0, z: 0, a: 0, by: 0 }; this.pose(e); this.foes.push(e); return e; }
  pose(e) { this.paths[e.path].at(e.d, e); e.x += Math.cos(e.a) * e.off; e.z -= Math.sin(e.a) * e.off; }

  /* ------------------------------------------------ fighting */
  can(kind, e) { return !((kind === 'kinetic' && e.plated) || (kind === 'energy' && e.F.prism)); }
  hurt(e, dmg, kind, t) {
    if (e.hp <= 0) return 0; if (!this.can(kind, e)) { this.ev.push({ k: 'clank', x: e.x, z: e.z, s: e.F.size }); return 0; } let d = dmg + (e.slowT > 0 ? e.brit : 0); if (e.F.boss && t) d *= t.s.boss || 1; const real = Math.min(e.hp, d); e.hp -= d; e.hit = 0.12; if (t) { t.dealt += real; this.pl[t.p].dealt += real; e.by = t.p; } if (e.hp <= 0) this.die(e, t); return real; }
  die(e, t) { this.kills++; if (t) { t.kills++; this.pl[t.p].kills++; } this.share(e.F.pay * (this.wave > 30 ? 0.4 : this.wave > 20 ? 0.7 : 1)); if (this.surgeT <= 0) this.surge = Math.min(100, this.surge + 0.16 + e.F.pay * 0.006); this.ev.push({ k: 'die', e }); (e.F.kids || []).forEach((f, i) => { const c = this.spawn(f, e.path, Math.max(0, e.d - i * 0.35 + 0.4)); c.stun = 0.12 * i; }); }
  splash(x, z, r, dmg, kind, t, o = {}) { let n = 0; for (const e of [...this.foes]) if (e.hp > 0 && D2(e.x, e.z, x, z) < (r + e.F.size * 0.5) ** 2) { const v = this.hurt(e, dmg, kind, t); if (v || this.can(kind, e)) { n++; if (o.stun) this.hold(e, o.stun); if (o.burn) { e.burn = Math.max(e.burn, o.burn); e.burnT = 3; e.burnBy = t; } } } return n; }
  hold(e, s) { e.stun = Math.max(e.stun, e.F.boss ? s * 0.35 : s); }
  pick(t, r, x = t.x, z = t.z, skip) { let best = null, bv = -1e9; const k = t.target; for (const e of this.foes) { if (e.hp <= 0 || e.d < 1 || (e.F.veiled && !t.seen) || !this.can(t.s.kind, e) || skip?.has(e)) continue; const q = D2(e.x, e.z, x, z); if (q > (r + e.F.size * 0.4) ** 2) continue; const left = this.paths[e.path].len - e.d, v = k === 'first' ? -left : k === 'last' ? left : k === 'close' ? -q : e.max * 1000 - left; if (v > bv) { bv = v; best = e; } } return best; }
  fire(t, dt) {
    const s = t.s; if (!s.dmg) return; t.cd -= dt * (1 + (t.haste || 0)) * (this.surgeT > 0 ? 2 : 1) * (t.rush > 0 ? 2 : 1); t.rush -= dt; const R = this.range(t), dmg = s.dmg + (t.plus || 0);
    if (s.drones) { t.birds.forEach((b, i) => { b.a += dt * 1.5; let e = this.foes.find(q => q.id === b.tgt && q.hp > 0); if (!e || D2(e.x, e.z, t.x, t.z) > R * R * 1.3) { e = this.pick(t, R); b.tgt = e ? e.id : 0; } const c = e || t, rad = e ? 1.5 : 1.7, gx = c.x + Math.cos(b.a + i * 1.3) * rad, gz = c.z + Math.sin(b.a + i * 1.3) * rad, dx = gx - b.x, dz = gz - b.z, l = Math.hypot(dx, dz), m = Math.min(l, dt * 13); if (l > 0.01) { b.x += dx / l * m; b.z += dz / l * m; } b.h = e ? Math.atan2(e.x - b.x, e.z - b.z) : Math.atan2(dx, dz); b.cd -= dt * (1 + (t.haste || 0)) * (this.surgeT > 0 ? 2 : 1) * (t.rush > 0 ? 2 : 1); if (e && b.cd <= 0 && D2(b.x, b.z, e.x, e.z) < 9) { b.cd = s.rate; this.shots.push({ id: this.id++, kind: s.splash ? 'missile' : 'bolt', x: b.x, y: 2.6, z: b.z, e, sp: 22, t, dmg, pierce: 1, hit: new Set(), life: 1, vx: 0, vz: 0, home: 1 }); this.ev.push({ k: 'pew', t, bird: b }); } }); return; }
    if (t.cd > 0) return; const e = this.pick(t, R); if (!e) { t.cd = 0; return; } t.cd = s.rate; t.a = Math.atan2(e.x - t.x, e.z - t.z); t.fired = this.time;
    if (s.aura) { this.ev.push({ k: 'frost', t, r: R }); for (const q of [...this.foes]) if (q.hp > 0 && (!q.F.veiled || t.seen) && D2(q.x, q.z, t.x, t.z) < R * R) { q.slow = Math.max(q.slowT > 0 ? q.slow : 0, s.slow * (q.F.boss ? 0.5 : 1)); q.slowT = s.slowT; q.brit = Math.max(q.brit, s.brittle || 0); if (s.strip && !q.F.boss) q.plated = false; if (s.freeze) this.hold(q, s.freeze); this.hurt(q, dmg, 'cold', t); } return; }
    if (s.slam) { this.ev.push({ k: 'slam', t, x: e.x, z: e.z, r: s.splash }); this.splash(e.x, e.z, s.splash, dmg, s.kind, t, { stun: 0.15 }); return; }
    if (s.chain) { const seen = new Set(), pts = [[t.x, t.z]]; let c = e; for (let i = 0; c && i < s.chain; i++) { seen.add(c); pts.push([c.x, c.z]); const { x, z } = c; this.hurt(c, dmg, s.kind, t); if (s.stun) this.hold(c, s.stun); c = this.pick({ ...t, target: 'close' }, 2.7, x, z, seen); } this.ev.push({ k: 'arc', t, pts }); return; }
    if (s.beam) { this.ev.push({ k: 'beam', t, x: e.x, z: e.z, s: e.F.size }); const l = [e]; if (s.line) { const dx = e.x - t.x, dz = e.z - t.z, L = Math.hypot(dx, dz) || 1; for (const q of this.foes) { if (q === e || l.length >= s.line || q.hp <= 0 || (q.F.veiled && !t.seen)) continue; const u = ((q.x - t.x) * dx + (q.z - t.z) * dz) / L; if (u > 0 && Math.abs((q.x - t.x) * dz - (q.z - t.z) * dx) / L < 0.7) l.push(q); } } for (const q of l) this.hurt(q, dmg, s.kind, t); return; }
    if (s.lob) { const T = 0.55 + Math.hypot(e.x - t.x, e.z - t.z) * 0.06, g = this.paths[e.path].at(Math.min(this.paths[e.path].len, e.d + (e.stun > 0 ? 0 : e.sp * (e.slowT > 0 ? 1 - e.slow : 1) * T))); this.shots.push({ id: this.id++, kind: 'shell', x0: t.x, z0: t.z, x: t.x, y: 1.2, z: t.z, gx: g.x, gz: g.z, T, L: T, t, dmg }); this.ev.push({ k: 'boom', t }); return; }
    const T = Math.hypot(e.x - t.x, e.z - t.z) / s.speed, g = this.paths[e.path].at(e.d + (e.stun > 0 ? 0 : e.sp * (e.slowT > 0 ? 1 - e.slow : 1) * T)), a = Math.atan2(g.x + Math.cos(g.a) * e.off - t.x, g.z - Math.sin(g.a) * e.off - t.z); t.a = a; for (let i = 0; i < s.shots; i++) { const q = a + (i - (s.shots - 1) / 2) * 0.09; this.shots.push({ id: this.id++, kind: s.splash ? 'comet' : 'bolt', x: t.x + Math.sin(q) * 0.6, y: t.high ? 1.9 : 1.05, z: t.z + Math.cos(q) * 0.6, vx: Math.sin(q) * s.speed, vz: Math.cos(q) * s.speed, t, dmg, pierce: s.pierce, hit: new Set(), life: (R + 2) / s.speed }); } this.ev.push({ k: 'pew', t });
  }
  fly(s, dt) {
    if (s.kind === 'shell') { s.L -= dt; const k = 1 - Math.max(0, s.L / s.T); s.x = s.x0 + (s.gx - s.x0) * k; s.z = s.z0 + (s.gz - s.z0) * k; s.y = 1.2 * (1 - k) + Math.sin(k * Math.PI) * 5.5 + 0.1; if (s.L > 0) return true; const q = s.t.s; this.splash(s.gx, s.gz, q.splash, s.dmg, 'blast', s.t, { stun: q.stun, burn: q.burn }); this.ev.push({ k: 'blast', x: s.gx, z: s.gz, r: q.splash, t: s.t }); if (q.cluster) for (let i = 0; i < q.cluster; i++) { const a = i / q.cluster * 6.28 + 0.6, x = s.gx + Math.cos(a) * 1.7, z = s.gz + Math.sin(a) * 1.7; this.splash(x, z, q.splash * 0.65, s.dmg * 0.6, 'blast', s.t, { burn: q.burn }); this.ev.push({ k: 'blast', x, z, r: q.splash * 0.65, t: s.t, at: 0.08 + i * 0.05 }); } return false; }
    s.life -= dt; if (s.life < 0) return false; if (s.home) { if (s.e.hp <= 0) return false; const dx = s.e.x - s.x, dz = s.e.z - s.z, l = Math.hypot(dx, dz) || 1; s.vx = dx / l * s.sp; s.vz = dz / l * s.sp; s.y += (0.5 - s.y) * Math.min(1, dt * 8); } s.x += s.vx * dt; s.z += s.vz * dt;
    for (const e of this.foes) { if (e.hp <= 0 || s.hit.has(e) || (e.F.veiled && !s.t.seen) || D2(e.x, e.z, s.x, s.z) > (e.F.size * 0.8 + 0.28) ** 2) continue; s.hit.add(e); const q = s.t.s; if (q.splash) { this.splash(e.x, e.z, q.splash, s.dmg, q.kind, s.t); this.ev.push({ k: 'blast', x: e.x, z: e.z, r: q.splash, t: s.t, small: 1 }); } else { this.hurt(e, s.dmg, q.kind, s.t); this.ev.push({ k: 'spark', x: s.x, y: s.y, z: s.z, p: s.t.p }); if (!this.can(q.kind, e)) return false; } if (--s.pierce <= 0) return false; } return true;
  }

  /* ------------------------------------------------ powers */
  ability(p, n) {
    const t = this.pl[p].hero; if (!t || this.over) return 'Place your commander first'; const A = COMMANDERS[t.type].ab[n]; if (t.rank < A.lv) return `Unlocks at level ${A.lv}`; if (t.ab[n] > 0) return 'Still charging'; if (!this.on && A.n !== 'Supply drop') return 'Use it during a wave'; t.ab[n] = A.cd; const live = this.foes.filter(e => e.hp > 0);
    if (A.n === 'Blackout') { live.forEach(e => this.hold(e, 3)); this.blackout = 3; } else if (A.n === 'Skybolt') { const e = live.sort((a, b) => b.hp - a.hp)[0]; if (e) { this.ev.push({ k: 'skybolt', x: e.x, z: e.z }); this.hurt(e, 160 + t.rank * t.rank * 14, 'rail', t); this.splash(e.x, e.z, 2.4, 20 + t.rank * 6, 'rail', t, { stun: 1 }); } }
    else if (A.n === 'Big shove') live.forEach(e => { if (D2(e.x, e.z, t.x, t.z) < 36) { e.push = e.F.boss ? 2 : 8; this.hold(e, 0.5); } }); else if (A.n === 'Barricade') this.block = { t: 8 }; else if (A.n === 'Rush job') this.towers.forEach(q => { if (D2(q.x, q.z, t.x, t.z) < 49) q.rush = 9; }); else if (A.n === 'Supply drop') { const v = 250 + t.rank * 60; this.pay(p, v); this.ev.push({ k: 'crate', t, v }); }
    this.ev.push({ k: 'ability', p, n, t, name: A.n }); return null;
  }
  surgeUp(p) { if (this.surge < 100) return 'Surge is still charging'; if (!this.on) return 'Use it during a wave'; this.surge = 0; this.surgeT = 7; this.ev.push({ k: 'surge', p }); return null; }

  /* ------------------------------------------------ clock */
  step(dt) {
    if (this.over && this.over !== 'won') return; this.time += dt; this.surgeT -= dt; this.blackout -= dt; if (this.block && (this.block.t -= dt) <= 0) this.block = null; if (this.on) { this.waveT += dt; while (this.queue.length && this.queue[0].at <= this.waveT) { const q = this.queue.shift(); this.spawn(q.f, q.path); } }
    for (const e of this.foes) { e.hit -= dt; if (e.burnT > 0) { e.burnT -= dt; this.hurt(e, e.burn * dt, 'blast', e.burnBy); if (e.hp <= 0) continue; } if (e.slowT > 0 && (e.slowT -= dt) <= 0) { e.slow = 0; e.brit = 0; } if (e.push > 0) { const m = Math.min(e.push, dt * 16); e.push -= m; e.d = Math.max(0, e.d - m); this.pose(e); continue; } if (e.stun > 0) { e.stun -= dt; continue; }
      const L = this.paths[e.path].len; if (this.block && e.d > L - 4.5 && e.d < L - 3.6) continue; e.d += e.sp * (e.slowT > 0 ? 1 - e.slow : 1) * dt; this.pose(e); if (e.F.mends) { e.mt = (e.mt || 0) + dt; if (e.mt > 1) { e.mt = 0; let n = 0; for (const q of this.foes) if (q !== e && q.hp > 0 && q.hp < q.max && D2(q.x, q.z, e.x, e.z) < 7) { q.hp = Math.min(q.max, q.hp + e.F.mends * toughness(this.wave)); n++; } if (n) this.ev.push({ k: 'mend', x: e.x, z: e.z }); } }
      if (e.d >= L) { e.hp = 0; e.gone = 1; this.core -= e.F.leak; this.ev.push({ k: 'leak', e, n: e.F.leak }); if (this.core <= 0 && !this.over) { this.core = 0; this.over = 'lost'; this.on = false; this.ev.push({ k: 'over', won: false }); return; } } }
    for (const t of this.towers) { this.fire(t, dt); if (t.hero) for (let i = 0; i < 2; i++) t.ab[i] = Math.max(0, t.ab[i] - dt); } this.shots = this.shots.filter(s => this.fly(s, dt)); this.foes = this.foes.filter(e => e.hp > 0);
    if (this.on && !this.queue.length && !this.foes.length) this.done();
  }
  done() {
    this.on = false; const b = waveBonus(this.wave); this.share(this.pl.length > 1 && this.wallet === 'own' ? b * 1.25 : b); let inc = 0; for (const t of this.towers) { if (t.s.income) { this.pay(t.p, t.s.income); inc += t.s.income; this.ev.push({ k: 'income', t, v: t.s.income }); } if (t.s.heal) this.core = Math.min(this.coreMax, this.core + t.s.heal); if (t.s.tap) this.surge = Math.min(100, this.surge + t.s.tap); if (t.hero) { t.xp += 10 + this.wave * 4; while (t.rank < 20 && t.xp >= t.rank * t.rank * 7 + 12) { t.rank++; this.stat(t); this.links(); this.ev.push({ k: 'rank', t }); } } }
    this.ev.push({ k: 'clear', n: this.wave, b, inc }); if (this.wave >= this.lv.waves && !this.endless && !this.over) { this.over = 'won'; this.ev.push({ k: 'over', won: true }); }
  }
  goEndless() { this.endless = true; this.over = null; }
}

// Computer teammate: looks for a spot that covers a lot of road, then builds and upgrades with what it can afford.
const WANT = { early: ['pulse', 'arc', 'pulse', 'cryo', 'mortar'], late: ['lance', 'relay', 'kestrel', 'mortar', 'arc', 'dynamo', 'pulse', 'cryo'] };
export class Bot {
  // act gets the same orders a person sends (see net.js) and says what went wrong, or null
  constructor(sim, p, act) { this.s = sim; this.p = p; this.act = act; this.n = 0; this.t = 1 + p * 0.8; this.r = p * 37 + 11; }
  rnd() { this.r = (this.r * 9301 + 49297) % 233280; return this.r / 233280; }
  spot(type) { const s = this.s, R = Math.min(7, s.def(type).range || 4); let best = null, bv = -1; for (let i = 0; i < 90; i++) { const x = (this.rnd() - 0.5) * 41, z = (this.rnd() - 0.5) * 25; if (s.why(this.p, type, x, z)) continue; let v = this.rnd() * 6; for (const q of s.paths) for (let k = 8; k < q.even.length; k += 4) if (D2(q.even[k][0], q.even[k][1], x, z) < R * R) v++; if (s.map.decks.some(d => D2(d[0], d[1], x, z) < d[2] ** 2)) v *= 1.25; if (type === 'relay') { v = 0; for (const t of s.towers) if (D2(t.x, t.z, x, z) < R * R) v += 4; } if (type === 'dynamo') v = 30 - v; if (v > bv) { bv = v; best = [x, z]; } } return best; }
  step(dt) { const h = this.s.pl[this.p].hero; if (h && this.s.on && h.ab[0] <= 0 && this.s.foes.length > 12 && this.rnd() < dt * 0.05) this.act(['ab', this.p, 0]); this.t -= dt; if (this.t > 0 || this.s.over) return; this.t = 1.6 + this.rnd() * 2.2; const s = this.s, P = s.pl[this.p], cash = s.bank(this.p).credits, mine = s.towers.filter(t => t.p === this.p && !t.hero);
    if (!P.hero && mine.length >= 2) { const c = P.commander; if (cash >= s.price(this.p, c)) { const q = this.spot(c); if (q) this.act(['place', this.p, c, ...q]); } return; } const guns = mine.filter(t => t.s.dmg);
    if (mine.length >= 3 && this.rnd() < 0.72) { const t = guns.sort((a, b) => a.spent - b.spent)[(this.rnd() * Math.min(4, guns.length)) | 0]; if (t) { const b = t.id % 2, main = s.next(t, b), side = s.next(t, 1 - b), u = t.lv[1 - b] < 2 && t.lv[b] >= 1 && t.lv[1 - b] < t.lv[b] ? [side, 1 - b] : [main, b]; if (!u[0].why && cash >= u[0].cost) { this.act(['up', this.p, t.id, u[1]]); return; } if (!u[0].why && u[0].cost > 800 && this.rnd() < 0.7) return; } }
    if (mine.length > 13) return; const veil = !guns.some(t => t.seen), type = this.n < 5 ? WANT.early[(this.n + this.p) % 5] : veil && this.rnd() < 0.5 ? 'pulse' : WANT.late[(this.n + this.p * 3) % 8]; if (cash >= s.price(this.p, type)) { const q = this.spot(type); if (q && !this.act(['place', this.p, type, ...q])) this.n++; }
  }
}
