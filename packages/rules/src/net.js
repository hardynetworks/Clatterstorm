// Keeping every page in step with the server.
// The server runs the battle. Each order it accepts gets a number and the step it happened on, and goes to every page.
// Pages run the same engine a moment behind and apply the same orders on the same steps, so almost nothing is sent.
// A small check goes out with it. A page that disagrees (or just arrived) asks for the whole state and loads it.
import { TOWERS, COMMANDERS, FOES } from './data.js';
import { Sim } from './sim.js';

export const STEP = 1 / 60, CHECK_EVERY = 120;
const num = (v, m) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= m, int = (v, m) => Number.isInteger(v) && v >= 0 && v <= m, TG = ['first', 'last', 'close', 'strong'];

/** An order from a page, made safe, with the seat it came from filled in. Null when it makes no sense. */
export function cleanOrder(p, m) {
  if (!Array.isArray(m)) return null; const [k, a, b, c] = m;
  if (k === 'place') return typeof a === 'string' && (Object.hasOwn(TOWERS, a) || Object.hasOwn(COMMANDERS, a)) && num(b, 30) && num(c, 30) ? [k, p, a, Math.round(b * 100) / 100, Math.round(c * 100) / 100] : null;
  if (k === 'up') return int(a, 1e9) && int(b, 1) ? [k, p, a, b] : null; if (k === 'buff') return int(a, 1e9) && int(b, 2) ? [k, p, a, b] : null; if (k === 'sell' || k === 'fuse') return int(a, 1e9) ? [k, p, a] : null; if (k === 'aim') return int(a, 1e9) && TG.includes(b) ? [k, p, a, b] : null;
  if (k === 'ab') return int(a, 1) ? [k, p, a] : null; if (k === 'surge' || k === 'wave') return [k, p]; if (k === 'gift') return int(a, 3) && a !== p ? [k, p, a, 100] : null; return null;
}
/** Carry out an order. Returns what went wrong, or null. */
export function apply(s, [k, p, a, b, c]) {
  if (k === 'place') { if (Object.hasOwn(COMMANDERS, a) && s.pl[p].commander !== a) return 'That is not your commander'; const r = s.place(p, a, b, c); return typeof r === 'string' ? r : null; }
  if (k === 'up') return s.upgrade(p, a, b); if (k === 'sell') return s.sell(p, a); if (k === 'fuse') return s.fuse(p, a); if (k === 'buff') return s.buff(p, a, b);
  if (k === 'aim') { const t = s.towers.find(q => q.id === a); if (!t || t.p !== p) return 'Not your tower'; t.target = b; return null; }
  if (k === 'ab') return s.ability(p, a); if (k === 'surge') return s.surgeUp(p); if (k === 'gift') return s.pl[a] && s.gift(p, a, b) ? null : 'Not enough credits';
  if (k === 'wave') return s.start() ? null : 'The wave is already on'; if (k === 'endless') { if (s.over !== 'won') return 'Win first'; s.goEndless(); return null; }
  if (k === 'who') { s.pl[p].name = a; if (b && !s.pl[p].hero) s.pl[p].commander = b; return null; }
  return 'Unknown order';
}

/* ------------------------------------------------ the whole state, as plain data */
const TOP = ['core', 'wave', 'on', 'waveT', 'queue', 'time', 'id', 'surge', 'surgeT', 'over', 'block', 'kills', 'blackout', 'endless', 'seed'];
// spots (where a mine layer can reach) is worked out again when needed.
const T = ({ s: _s, spots: _p, spotR: _r, ...t }) => t, F = ({ F: _f, burnBy, nanoBy, va: _v, ...e }) => ({ ...e, burnBy: burnBy?.id || 0, nanoBy: nanoBy?.id || 0 }), B = ({ by, ...q }) => ({ ...q, by: by.id });
export function dump(s) {
  const gone = new Map(), keep = t => { if (t && !s.towers.includes(t)) gone.set(t.id, T(t)); return t?.id || 0; }; s.shots.forEach(q => keep(q.t)); s.foes.forEach(e => { keep(e.burnBy); keep(e.nanoBy); }); s.pools.forEach(q => keep(q.by)); s.mines.forEach(q => keep(q.by));
  const o = { pl: s.pl.map(p => ({ ...p, hero: p.hero?.id || 0 })), foes: s.foes.map(F), towers: s.towers.map(T), pools: s.pools.map(B), mines: s.mines.map(B), shots: s.shots.map(q => ({ ...q, t: q.t.id, e: q.e ? (q.e.hp > 0 ? q.e.id : -1) : 0, hit: q.hit ? [...q.hit].filter(e => s.foes.includes(e)).map(e => e.id) : 0 })) }; for (const k of TOP) o[k] = s[k] ?? null; o.gone = [...gone.values()];
  return JSON.parse(JSON.stringify(o));
}
/** Load a dump into a battle with the same settings. Towers and machines that were already there stay the same objects. */
export function load(s, o) {
  o = JSON.parse(JSON.stringify(o)); for (const k of TOP) s[k] = o[k]; const ot = new Map(s.towers.map(t => [t.id, t])), oe = new Map(s.foes.map(e => [e.id, e]));
  const mk = d => { const t = ot.get(d.id) || {}; Object.assign(t, d); delete t.spots; s.stat(t); return t; }; s.towers = o.towers.map(mk); const all = new Map([...s.towers, ...o.gone.map(mk)].map(t => [t.id, t]));
  s.foes = o.foes.map(d => { const e = oe.get(d.id) || {}; Object.assign(e, d); e.F = FOES[e.f]; e.burnBy = all.get(d.burnBy); e.nanoBy = all.get(d.nanoBy); return e; }); for (const k of ['pools', 'mines']) s[k] = o[k].map(q => ({ ...q, by: all.get(q.by) })); const fs = new Map(s.foes.map(e => [e.id, e])), dead = { id: -1, hp: 0 };
  s.pl.forEach((p, i) => Object.assign(p, o.pl[i], { hero: all.get(o.pl[i].hero) || null })); s.shots = o.shots.map(q => { const r = { ...q, t: all.get(q.t) }; if (q.e) r.e = fs.get(q.e) || dead; else delete r.e; if (q.hit) r.hit = new Set(q.hit.map(i => fs.get(i)).filter(Boolean)); else delete r.hit; return r; }); s.links(); s.ev = []; return s;
}
export const check = s => { let h = 0, d = 0, c = 0, t = 0; for (const e of s.foes) { h += e.hp; d += e.d; } for (const p of s.pl) c += p.credits; for (const q of s.towers) t += q.id + q.lv[0] * 7 + q.lv[1] * 13 + (q.ult ? 1000 + q.buff[0] * 17 + q.buff[1] * 190 + q.buff[2] * 2300 : 0); return [s.seed, s.core, s.wave, s.foes.length, s.shots.length + s.pools.length * 1e4 + s.mines.length * 1e6, t, h, d, c].map(v => Math.round(v * 100) / 100); };
export const agree = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= (i < 6 ? 0 : 0.5 + Math.abs(b[i]) * 1e-4));

/** The page's side: plays the server's battle back smoothly, a moment behind. */
export class Follower {
  constructor(opts, ask) { this.sim = new Sim(opts); this.ask = ask; this.n = 0; this.to = 0; this.speed = 1; this.paused = false; this.seq = 0; this.q = []; this.ck = []; this.ready = false; this.acc = 0; this.asked = 0; this.syncs = 0; }
  sync(m) { load(this.sim, m.state); this.n = m.n; this.seq = m.seq; this.to = Math.max(this.to, m.n); this.q = this.q.filter(c => c[0] > m.seq); this.ck = this.ck.filter(c => c[0] > m.n); this.speed = m.speed; this.paused = m.paused; this.ready = true; this.asked = 0; this.acc = 0; this.syncs++; }
  feed(m) { this.to = Math.max(this.to, m.n); this.speed = m.s; this.paused = m.p; if (m.c) for (const c of m.c) if (c[0] > this.seq) this.q.push(c); if (m.k) this.ck.push(...m.k.filter(c => !this.ready || c[0] > this.n)); }
  want(now = Date.now()) { if (now - this.asked > 2000) { this.asked = now; this.ask(); } }
  orders() { while (this.q.length && this.q[0][1] <= this.n) { const [seq, , o] = this.q.shift(); this.seq = seq; if (apply(this.sim, o)) this.want(); } }
  /** Move on by dt seconds of real time. */
  frame(dt) {
    if (!this.ready) { this.want(); return; } this.orders(); const rate = 60 * this.speed, lag = this.to - this.n, spare = rate * 0.1; if (lag > rate * 5) { this.want(); if (lag > rate * 15) return; }
    const f = 1 + Math.max(-0.4, Math.min(3, (lag - spare) / rate * 1.5)); this.acc = Math.min(this.acc + dt * rate * f, 90); while (this.acc >= 1 && this.n < this.to) { this.acc--; this.sim.step(STEP); this.n++; while (this.ck.length && this.ck[0][0] <= this.n) { const [at, ...v] = this.ck.shift(); if (at === this.n && !agree(check(this.sim), v)) this.want(); } this.orders(); } if (this.n >= this.to) { this.acc = Math.min(this.acc, 1); }
  }
}
