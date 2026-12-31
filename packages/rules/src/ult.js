// Ultimate towers: one for each kind. Two towers of the same kind, each with a different path at step 4, fuse into one.
// After that, credits buy buffs in three lanes.
import { TOWERS } from './data.js';

export const BUFFS = 10; // levels in each lane
const pct = v => `${Math.round(v * 100)}%`, n1 = v => v >= 100 ? Math.round(v).toLocaleString('en-US') : String(+v.toFixed(1)), sec = v => `${v < 1 ? v.toFixed(2) : v.toFixed(1)} s`;
// A lane: name, what one level adds, how to apply n levels, how to show the number.
const lane = (n, d, f, v) => ({ n, d, f, v });
const power = (name = 'Damage') => lane(name, '+25%', (s, k) => { s.dmg *= 1 + 0.25 * k; }, s => n1(s.dmg)),
  speed = (name = 'Speed') => lane(name, '10% faster', (s, k) => { s.rate /= 1 + 0.1 * k; }, s => `${n1(1 / s.rate)} a second`),
  slow = name => lane(name, '10% sooner', (s, k) => { s.rate /= 1 + 0.1 * k; }, s => `every ${sec(s.rate)}`),
  reach = lane('Range', '+5%', (s, k) => { s.range *= 1 + 0.05 * k; }, s => n1(s.range)),
  blast = lane('Blast size', '+6%', (s, k) => { s.splash *= 1 + 0.06 * k; }, s => n1(s.splash));

// name, one line, price in credits (reachable from about wave 20), glow color, what changes on top of both finished paths, the three buff lanes
export const ULT = {
  pulse: { name: 'Sunstorm Battery', d: 'Seven bursting bolts at once, from one end of its range to the other.', cost: 9000, hue: '#5aa8ff', f: s => { s.shots = 7; s.splash = 2.1; s.dmg *= 3; s.pierce += 4; s.range += 1.5; }, l: [power(), speed(), reach] },
  cryo: { name: 'Winter Throne', d: 'Everything near it freezes, and frozen machines crack at a touch.', cost: 10500, hue: '#a5f2ff', f: s => { s.range += 3; s.dmg *= 5; s.slow = 0.7; s.brittle = 30; }, l: [power('Frost damage'), lane('Cracks', '+6 to every hit', (s, k) => { s.brittle += 6 * k; }, s => `+${n1(s.brittle)}`), reach] },
  mortar: { name: 'World Hammer', d: 'One shell breaks into ten. The road is on fire before they land.', cost: 12000, hue: '#ffa04a', f: s => { s.cluster = 10; s.dmg *= 2.6; s.splash += 0.6; s.burn = 60; s.range += 2; }, l: [power(), speed(), blast] },
  arc: { name: 'Storm Crown', d: 'Lightning runs through forty machines before it stops.', cost: 10000, hue: '#c39bff', f: s => { s.chain = 40; s.dmg *= 2.6; s.stun = 0.6; s.range += 2; }, l: [power(), speed(), reach] },
  saw: { name: 'Blade Cyclone', d: 'Nine giant blades that hardly ever run out of bounces.', cost: 10500, hue: '#ffe05a', f: s => { s.shots = 9; s.bounce = 45; s.dmg *= 2.2; s.range += 1.5; }, l: [power(), speed(), reach] },
  dynamo: { name: 'Pocket Star', d: 'Prints credits, mends the core and fills the Surge every wave.', cost: 14500, hue: '#ffd94a', f: s => { s.income *= 3; s.heal = 25; s.tap = 60; }, l: [lane('Income', '+20%', (s, k) => { s.income = Math.round(s.income * (1 + 0.2 * k)); }, s => `+${n1(s.income)} a wave`), lane('Repairs', '+5 core a wave', (s, k) => { s.heal += 5 * k; }, s => `+${s.heal} a wave`), lane('Surge', '+4% a wave', (s, k) => { s.tap += 4 * k; }, s => `+${s.tap}% a wave`)] },
  flame: { name: 'Phoenix Core', d: 'A ring of white fire. Whatever leaves it keeps burning.', cost: 11000, hue: '#ff6a3a', f: s => { s.cone = 3.2; s.dmg *= 3; s.burn = 260; s.range += 2.2; }, l: [power('Flame'), lane('Burn', '+25%', (s, k) => { s.burn = Math.round(s.burn * (1 + 0.25 * k)); }, s => `${n1(s.burn)} a second`), reach] },
  relay: { name: 'Overmind Spire', d: 'Every tower near it fires more than twice as fast and hits harder.', cost: 12000, hue: '#6affea', f: s => { s.haste = 1.2; s.plus = 25; s.far = 0.25; s.gives = 1; s.range += 2; }, l: [lane('Speed boost', '+8%', (s, k) => { s.haste += 0.08 * k; }, s => `+${pct(s.haste)}`), lane('Damage boost', '+5 a hit', (s, k) => { s.plus += 5 * k; }, s => `+${n1(s.plus)}`), reach] },
  tar: { name: 'Black Lagoon', d: 'Drowns the road in boiling acid. Machines barely crawl out.', cost: 9500, hue: '#b8ff4a', f: s => { s.pool.r += 0.9; s.pool.dot *= 3.5; s.pool.slow = 0.93; s.pool.t = 10; s.rate *= 0.7; s.range += 2; }, l: [lane('Acid', '+25%', (s, k) => { s.pool.dot *= 1 + 0.25 * k; }, s => `${n1(s.pool.dot)} a second`), lane('Puddle size', '+6%', (s, k) => { s.pool.r *= 1 + 0.06 * k; }, s => n1(s.pool.r)), slow('Throws')] },
  lance: { name: 'Horizon Splitter', d: 'One shot goes through everything in its way, across the whole map.', cost: 15000, hue: '#ff5a6a', f: s => { s.line = 99; s.dmg *= 2.8; s.boss = 3; s.sees = 1; }, l: [power(), speed(), lane('Against bosses', '+0.5 times', (s, k) => { s.boss += 0.5 * k; }, s => `${n1(s.boss)} times`)] },
  mine: { name: 'Star Minefield', d: 'Covers the road with small suns and never stops laying more.', cost: 11000, hue: '#ff7ac4', f: s => { s.cap = 90; s.rate *= 0.6; s.dmg *= 2.6; s.splash += 0.5; s.range += 2; }, l: [power(), slow('Lays'), blast] },
  echo: { name: 'Resonance Cathedral', d: 'Each beat stuns, shoves and shakes apart everything in reach.', cost: 12000, hue: '#ffa6cc', f: s => { s.dmg *= 3; s.stun = 0.35; s.shove = 0.8; s.range += 2.5; }, l: [power('Volume'), speed('Beats'), reach] },
  kestrel: { name: 'Sky Armada', d: 'Fourteen bombers and nowhere to hide.', cost: 13500, hue: '#6a8cff', f: s => { s.drones = 14; s.dmg *= 2.2; s.splash = 2.1; s.range += 4; s.sees = 1; }, l: [power('Bombs'), speed(), blast] },
  magnet: { name: 'Titan’s Grip', d: 'Grabs thirty machines, crushes them and throws them back to the gate.', cost: 13000, hue: '#ff6a6a', f: s => { s.grab = 30; s.dmg *= 2.4; s.tug = 60; s.range += 2; }, l: [power('Crush'), slow('Grabs'), reach] },
  scrap: { name: 'Golden Foundry', d: 'Machines scrapped nearby pay six times as much.', cost: 13500, hue: '#ffc45a', f: s => { s.salvage = 5; s.income *= 3; s.heal = 8; s.range += 3; }, l: [lane('Extra pay', '+50%', (s, k) => { s.salvage += 0.5 * k; }, s => `+${pct(s.salvage)}`), lane('Income', '+20%', (s, k) => { s.income = Math.round(s.income * (1 + 0.2 * k)); }, s => `+${n1(s.income)} a wave`), reach] },
  helio: { name: 'Second Sunrise', d: 'Sixteen beams that keep getting hotter.', cost: 14500, hue: '#fff0a0', f: s => { s.beams = 16; s.ramp = 26; s.dmg *= 2; s.range += 2; }, l: [power('Heat'), lane('Hottest', '+3 times', (s, k) => { s.ramp += 3 * k; }, s => `${n1(s.ramp)} times`), reach] },
  nano: { name: 'Endless Swarm', d: 'Eats a whole wave from the inside and jumps to the next one.', cost: 13500, hue: '#7affc0', f: s => { s.nano *= 3.5; s.jump = 20; s.multi = 10; s.nanoT = 14; s.range += 2; }, l: [lane('Bite', '+25%', (s, k) => { s.nano = Math.round(s.nano * (1 + 0.25 * k)); }, s => `${n1(s.nano)} a second`), speed('Launches'), reach] },
  silo: { name: 'Doomsday Rack', d: 'Sixty missiles in one breath. They all find something.', cost: 17000, hue: '#d4e86a', f: s => { s.salvo = 60; s.dmg *= 1.8; s.splash += 0.5; s.range += 3; }, l: [power('Warheads'), slow('Reloads'), blast] },
  well: { name: 'Black Hole', d: 'Swallows half the road and gives nothing back.', cost: 19000, hue: '#c79bff', f: s => { s.well.r += 1.3; s.well.dot *= 2.6; s.well.t = 9; s.rate *= 0.8; s.range += 2; }, l: [lane('Crush', '+25%', (s, k) => { s.well.dot *= 1 + 0.25 * k; }, s => `${n1(s.well.dot)} a second`), lane('Size', '+5%', (s, k) => { s.well.r *= 1 + 0.05 * k; }, s => n1(s.well.r)), slow('Opens')] },
  orbit: { name: 'Judgement Ring', d: 'Six beams from space walk the road together.', cost: 24000, hue: '#7aeeff', f: s => { s.sats = 6; s.dmg *= 2.2; s.orbit.r += 0.6; s.orbit.t += 2; }, l: [power('Beam'), lane('Width', '+6%', (s, k) => { s.orbit.r *= 1 + 0.06 * k; }, s => n1(s.orbit.r)), slow('Fires')] },
};
/** What the next level in a lane costs, before the difficulty's price change. */
export const buffCost = (type, n) => ULT[type].cost * 0.08 * 1.28 ** n;
/** A tower's numbers with both paths finished, and as an ultimate with buffs. */
export function ultNumbers(type, ult, buff = [0, 0, 0]) {
  const s = { shots: 1, chain: 0, pierce: 1, splash: 0, boss: 1, haste: 0, plus: 0, far: 0, income: 0, heal: 0, tap: 0, drones: 0, salvage: 0, beams: 1, ...TOWERS[type] }; for (const k of ['pool', 'well', 'orbit']) if (s[k]) s[k] = { ...s[k] };
  for (const [, u] of s.branches) for (const q of u) q.f(s); if (ult) { ULT[type].f(s); ULT[type].l.forEach((l, i) => l.f(s, buff[i])); } return s;
}
