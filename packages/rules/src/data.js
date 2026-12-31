// Every rule number in the game lives here: towers, upgrades, commanders, enemies, maps, waves.

// Damage kinds. Plated enemies shrug off kinetic. Prism enemies shrug off energy. Rail, blast and cold hurt both.
export const KINDS = { kinetic: 'Kinetic', energy: 'Energy', blast: 'Blast', cold: 'Cold', rail: 'Rail', none: 'Support' };

// Two upgrade branches with four steps each. One branch can go all the way, the other stops at step two.
const up = (n, d, c, f) => ({ n, d, c, f });
export const TOWERS = {
  pulse: { name: 'Pulse Turret', role: 'Fast bolts. Cheap and good early.', cost: 200, range: 5.2, rate: 0.62, dmg: 2, kind: 'kinetic', pierce: 1, speed: 26, size: 0.85, key: '1', branches: [
    ['Rapid', [up('Quick coils', 'Shoots 35% faster', 120, t => t.rate *= 0.74), up('Twin barrels', 'Fires two bolts at once', 260, t => t.shots = 2), up('Overclock', 'Shoots about twice as fast', 900, t => { t.rate *= 0.52; t.dmg += 1; }), up('Storm cannon', 'A nonstop stream of heavy bolts', 4200, t => { t.rate *= 0.5; t.dmg += 5; t.shots = 3; })]],
    ['Punch', [up('Hard light', 'Each bolt goes through 2 more', 110, t => t.pierce += 2), up('Night optics', 'Sees veiled enemies, more range', 220, t => { t.sees = 1; t.range += 0.8; }), up('Breach rounds', 'Cracks plated shells, +5 damage', 950, t => { t.kind = 'rail'; t.dmg += 5; }), up('Comet driver', 'Huge bolts that burst on impact', 4600, t => { t.splash = 1.5; t.dmg += 22; t.pierce += 2; })]]] },
  arc: { name: 'Arc Coil', role: 'Lightning that jumps between enemies.', cost: 340, range: 4.3, rate: 1.05, dmg: 3, kind: 'energy', chain: 3, size: 0.9, key: '2', branches: [
    ['Reach', [up('Longer jump', 'Jumps to 2 more enemies', 180, t => t.chain += 2), up('Tall mast', 'More range', 260, t => t.range += 1.1), up('Static lock', 'Stuns for a moment', 1100, t => { t.stun = 0.3; t.dmg += 3; }), up('Thunderhead', 'Lightning floods the whole area', 5200, t => { t.chain += 14; t.dmg += 12; t.range += 1; t.stun = 0.45; })]],
    ['Load', [up('Fat capacitors', '+2 damage', 200, t => t.dmg += 2), up('Fast charge', 'Strikes 40% faster', 340, t => t.rate *= 0.7), up('Phase shift', 'Now hurts prism enemies, +6 damage', 1250, t => { t.kind = 'rail'; t.dmg += 6; }), up('World breaker', 'Triple damage to bosses', 5600, t => { t.dmg += 38; t.boss = 3; })]]] },
  cryo: { name: 'Cryo Vent', role: 'Slows everything close by.', cost: 300, range: 3.5, rate: 1.3, dmg: 1, kind: 'cold', aura: 1, slow: 0.35, slowT: 1.6, size: 0.9, key: '3', branches: [
    ['Deep freeze', [up('Wide vent', 'More range', 150, t => t.range += 0.7), up('Bitter cold', 'Slows by half', 320, t => t.slow = 0.5), up('Flash freeze', 'Freezes solid for a moment', 1300, t => { t.freeze = 0.55; t.dmg += 2; }), up('Absolute zero', 'Long freeze across a wide area', 5000, t => { t.freeze = 1; t.range += 1.4; t.dmg += 9; })]],
    ['Brittle', [up('Frost cracks', 'Cold enemies take +1 from every hit', 200, t => t.brittle = 1), up('Shell splitter', 'Cold strips plating', 380, t => t.strip = 1), up('Deep cracks', 'Cold enemies take +3 from every hit', 1500, t => t.brittle = 3), up('Shatterfield', 'Cold enemies take +10 from every hit', 5800, t => { t.brittle = 10; t.dmg += 6; })]]] },
  mortar: { name: 'Anvil Mortar', role: 'Slow, heavy shells. Breaks plating.', cost: 460, range: 8.5, rate: 2.3, dmg: 6, kind: 'blast', splash: 1.7, lob: 1, size: 1.05, key: '4', branches: [
    ['Big shells', [up('Wide blast', 'Bigger explosion', 220, t => t.splash += 0.55), up('Dense core', '+6 damage', 420, t => t.dmg += 6), up('Cluster shell', 'Each shell drops 4 more blasts', 1700, t => t.cluster = 4), up('Groundbreaker', 'One shell clears the street', 6400, t => { t.splash += 1.3; t.dmg += 60; t.stun = 0.5; })]],
    ['Fast crew', [up('Auto loader', 'Fires 30% faster', 260, t => t.rate *= 0.77), up('Hot shells', 'Sets enemies on fire', 380, t => t.burn = 3), up('Slag rounds', 'Much hotter fire', 1500, t => { t.burn = 14; t.rate *= 0.85; }), up('Iron rain', 'Fires three times as fast', 6200, t => { t.rate *= 0.33; t.dmg += 8; })]]] },
  lance: { name: 'Rail Lance', role: 'Hits one target anywhere on the map.', cost: 520, range: 99, rate: 2.7, dmg: 16, kind: 'rail', beam: 1, size: 0.95, key: '5', target: 'strong', branches: [
    ['Heavy', [up('Long rails', '+14 damage', 300, t => t.dmg += 14), up('Deep scan', 'Sees veiled enemies', 300, t => t.sees = 1), up('Core driller', '+75 damage', 2100, t => t.dmg += 75), up('Titan killer', '+320 damage, double to bosses', 7800, t => { t.dmg += 320; t.boss = 2; })]],
    ['Cycle', [up('Quick bolt', 'Fires 40% faster', 280, t => t.rate *= 0.7), up('Punch through', 'Hits up to 4 in a line', 420, t => t.line = 4), up('Hair trigger', 'Fires twice as fast', 2000, t => t.rate *= 0.5), up('Auto rail', 'Fires like a machine gun', 7000, t => { t.rate *= 0.32; t.dmg += 14; })]]] },
  kestrel: { name: 'Kestrel Bay', role: 'Drones that chase enemies down.', cost: 680, range: 10, rate: 0.55, dmg: 2, kind: 'kinetic', drones: 2, size: 1.1, key: '6', branches: [
    ['Wing', [up('Third drone', 'One more drone', 320, t => t.drones += 1), up('Fourth drone', 'One more drone', 420, t => t.drones += 1), up('Plasma guns', '+5 damage, cracks plating', 2000, t => { t.dmg += 5; t.kind = 'rail'; }), up('Hunter pack', 'Eight drones, +8 damage', 7600, t => { t.drones = 8; t.dmg += 8; })]],
    ['Payload', [up('Eager pilots', 'Drones fire 30% faster', 300, t => t.rate *= 0.77), up('Spotlights', 'Sees veiled enemies', 340, t => t.sees = 1), up('Micro missiles', 'Shots explode', 2200, t => { t.splash = 1.1; t.kind = 'blast'; t.dmg += 3; }), up('Bomb run', 'Heavy bombs, +26 damage', 7400, t => { t.splash = 1.9; t.dmg += 26; })]]] },
  relay: { name: 'Relay Tower', role: 'Makes towers near it better.', cost: 420, range: 4, rate: 9, dmg: 0, kind: 'none', support: 1, haste: 0.12, size: 0.85, key: '7', branches: [
    ['Signal', [up('Wide signal', 'More range', 220, t => t.range += 0.9), up('Shared scan', 'Towers in range see veiled enemies', 480, t => t.gives = 1), up('Smart rounds', 'Towers in range get +2 damage', 1800, t => t.plus = 2), up('Command net', 'Towers in range get +8 damage', 6200, t => { t.plus = 8; t.range += 1; })]],
    ['Tempo', [up('Tight timing', 'Speed boost goes to 20%', 280, t => t.haste = 0.2), up('Long lens', 'Towers in range reach 12% further', 420, t => t.far = 0.12), up('Drum line', 'Speed boost goes to 35%', 1900, t => t.haste = 0.35), up('Hot wire', 'Speed boost goes to 70%', 6800, t => t.haste = 0.7)]]] },
  dynamo: { name: 'Dynamo', role: 'Earns credits after every wave.', cost: 750, range: 0, rate: 9, dmg: 0, kind: 'none', income: 95, size: 1, key: '8', branches: [
    ['Output', [up('Second turbine', '+55 credits a wave', 420, t => t.income += 55), up('Clean bearings', '+80 credits a wave', 600, t => t.income += 80), up('Fusion cell', '+320 credits a wave', 2400, t => t.income += 320), up('Star heart', '+1,300 credits a wave', 9000, t => t.income += 1300)]],
    ['Core link', [up('Patch kit', 'Repairs the core by 1 a wave', 260, t => t.heal = 1), up('Surge tap', 'Fills the Surge meter by 6% a wave', 420, t => t.tap = 6), up('Field medic', 'Repairs the core by 4 a wave', 1500, t => t.heal = 4), up('Second wind', 'Repairs 10, fills Surge by 25%', 5200, t => { t.heal = 10; t.tap = 25; })]]] },
};
export const ORDER = Object.keys(TOWERS);

// One commander each. They level up on their own as waves pass.
export const COMMANDERS = {
  vesper: { name: 'Vesper Kane', title: 'Storm pilot', cost: 480, range: 5.6, rate: 0.95, dmg: 4, kind: 'energy', chain: 3, sees: 1, size: 0.6, about: 'Throws chain lightning. Good at stopping rushes.', ab: [{ n: 'Blackout', d: 'Stuns every enemy on the map for 3 seconds', cd: 42, lv: 3 }, { n: 'Skybolt', d: 'One giant strike on the toughest enemy', cd: 65, lv: 9 }] },
  brick: { name: 'BR-1K “Brick”', title: 'Loader robot', cost: 540, range: 3.4, rate: 1.4, dmg: 7, kind: 'blast', splash: 1.8, slam: 1, size: 0.8, about: 'Slams the road. Best right beside a corner.', ab: [{ n: 'Big shove', d: 'Throws nearby enemies back down the road', cd: 38, lv: 3 }, { n: 'Barricade', d: 'Blocks the road in front of the core for 8 seconds', cd: 80, lv: 9 }] },
  odette: { name: 'Odette Quill', title: 'Field engineer', cost: 460, range: 6.2, rate: 0.7, dmg: 3, kind: 'kinetic', pierce: 2, speed: 28, sees: 1, size: 0.6, about: 'Helps your other towers and brings in credits.', ab: [{ n: 'Rush job', d: 'Towers near her fire twice as fast for 9 seconds', cd: 45, lv: 3 }, { n: 'Supply drop', d: 'Calls in a crate of credits', cd: 90, lv: 9 }] },
};

// The Clatter: scrap machines that build themselves. leak = core damage if it gets through.
export const FOES = {
  skitter: { name: 'Skitter', hp: 4, speed: 2.4, leak: 1, pay: 6, size: 0.42, info: 'Weak alone. Never alone.' },
  dart: { name: 'Dart', hp: 6, speed: 4.4, leak: 1, pay: 8, size: 0.42, info: 'Very fast.' },
  husk: { name: 'Husk', hp: 15, speed: 1.75, leak: 2, pay: 13, size: 0.58, plated: 1, info: 'Plated. Kinetic shots bounce off.' },
  prism: { name: 'Prism', hp: 16, speed: 2.2, leak: 2, pay: 13, size: 0.52, prism: 1, info: 'Crystal. Energy passes right through.' },
  veil: { name: 'Veil', hp: 12, speed: 2.6, leak: 2, pay: 13, size: 0.5, veiled: 1, info: 'Nearly invisible. Needs a tower that can see it.' },
  brood: { name: 'Brood', hp: 34, speed: 1.9, leak: 4, pay: 16, size: 0.72, kids: ['skitter', 'skitter', 'skitter'], info: 'Breaks open into three Skitters.' },
  weaver: { name: 'Weaver', hp: 60, speed: 1.9, leak: 4, pay: 26, size: 0.66, mends: 5, info: 'Repairs everything around it. Kill it first.' },
  hauler: { name: 'Hauler', hp: 300, speed: 1.15, leak: 14, pay: 60, size: 1.15, plated: 1, kids: ['husk', 'husk', 'dart', 'dart', 'dart'], info: 'A plated carrier full of Husks and Darts.' },
  mauler: { name: 'Mauler', hp: 2100, speed: 0.85, leak: 45, pay: 320, size: 1.8, boss: 1, kids: ['hauler', 'brood', 'brood'], info: 'Boss. Half as long in ice and stuns.' },
  matriarch: { name: 'The Matriarch', hp: 15000, speed: 0.62, leak: 999, pay: 1500, size: 2.6, boss: 1, plated: 1, mends: 8, kids: ['mauler', 'hauler', 'hauler'], info: 'Final boss. If she reaches the core, it is over.' },
};

export const LEVELS = {
  easy: { name: 'Recruit', waves: 20, core: 200, credits: 900, hp: 0.85, speed: 0.92, price: 0.9, info: '20 waves, 200 core health, cheaper towers' },
  normal: { name: 'Veteran', waves: 30, core: 125, credits: 750, hp: 1, speed: 1, price: 1, info: '30 waves, 125 core health' },
  hard: { name: 'Elite', waves: 40, core: 75, credits: 700, hp: 1.2, speed: 1.08, price: 1.08, info: '40 waves, 75 core health, tougher machines' },
  last: { name: 'Last stand', waves: 40, core: 1, credits: 700, hp: 1.2, speed: 1.08, price: 1.08, info: '40 waves. One leak and it is over.' },
};
export const SELL = 0.75;
export const TARGETS = { first: 'First', last: 'Last', close: 'Closest', strong: 'Strongest' };

// Maps are 44 by 28. paths: road points. decks: high ground [x, z, radius], +20% range. blocks: scenery you can't build on.
export const MAPS = [
  { id: 'skyport', name: 'Skyport Nine', tag: 'Easy', theme: 'sky', about: 'One long road over the landing decks. A good first map.',
    paths: [[[-25, -8], [-16, -8], [-10, -7], [-8, -1], [-12, 5], [-8, 10], [-1, 9], [1, 3], [-1, -4], [3, -9.5], [10, -9], [12, -3], [8, 2], [10, 8], [16, 8.5], [19, 4]]],
    decks: [[-15, -2, 1.7], [4.6, -3.4, 1.9], [4.5, 6.6, 1.7]], blocks: [[-17.5, 10.5, 2.3], [17.5, -9.5, 2.4], [-3.6, -10.6, 1.6]] },
  { id: 'glasshouse', name: 'The Glasshouse', tag: 'Medium', theme: 'dome', about: 'A garden dome at night. The road crosses itself, so one spot can cover it twice.',
    paths: [[[-25, 8], [-15, 8], [-9, 4], [-3, -3], [3, -9], [10, -10], [15, -5], [12, 1], [4, 2], [-4, 2.5], [-13, -1], [-15, -8], [-8, -11], [-2, -8.5], [3, -2], [7, 7], [14, 9.5], [19, 6]]],
    decks: [[-8.6, -5.2, 1.8], [8.6, -4.4, 1.8]], blocks: [[-2.5, 9, 2.8], [18, -10, 2.2], [-19.5, 1.5, 1.6]] },
  { id: 'ember', name: 'Ember Works', tag: 'Hard', theme: 'ember', about: 'Two roads through a foundry. Both end at the same core.',
    paths: [[[-25, -9], [-14, -9.5], [-9, -5], [-13, -1], [-6, 1], [-2, -4], [2, -9.5], [10, -9], [12, -3.5], [17, -1], [19.5, 0]], [[-25, 9], [-17, 9.5], [-12, 5.5], [-5, 6], [-3, 10.5], [4, 10], [5, 4], [10, 2.5], [13, 7], [18, 5], [19.5, 0]]],
    decks: [[1.5, 0.4, 1.9], [-17.6, 1.6, 1.6]], blocks: [[-6.5, -10.8, 1.8], [18, -9.5, 2.4], [10, 11, 1.7]] },
];

// Waves: [enemy, how many, seconds between, start delay]
const W = [
  [['skitter', 14, 0.75]], [['skitter', 24, 0.55]], [['skitter', 14, 0.5], ['dart', 7, 0.7, 5]], [['dart', 20, 0.5]], [['husk', 8, 1.1], ['skitter', 18, 0.45, 3]],
  [['prism', 9, 0.9], ['dart', 10, 0.5, 4]], [['husk', 10, 0.8], ['prism', 8, 0.8, 5]], [['veil', 9, 0.9], ['skitter', 26, 0.3, 2]], [['brood', 9, 1.1], ['dart', 16, 0.4, 5]], [['mauler', 1, 1], ['skitter', 30, 0.35, 2]],
  [['husk', 20, 0.5], ['weaver', 2, 4, 2]], [['veil', 16, 0.5], ['prism', 14, 0.5, 4]], [['dart', 50, 0.22]], [['hauler', 2, 6], ['brood', 10, 0.8, 3]], [['weaver', 6, 1.4], ['husk', 24, 0.4, 1]],
  [['hauler', 4, 3.5], ['veil', 18, 0.45, 4]], [['prism', 40, 0.3], ['weaver', 4, 2.5, 2]], [['brood', 30, 0.42]], [['hauler', 7, 2.3], ['dart', 40, 0.25, 3]], [['mauler', 3, 7], ['weaver', 6, 2, 3]],
  [['veil', 44, 0.25], ['husk', 30, 0.3, 4]], [['hauler', 11, 1.6]], [['brood', 44, 0.3], ['weaver', 8, 1.5, 2]], [['mauler', 4, 5], ['hauler', 5, 3, 6]], [['prism', 60, 0.18], ['hauler', 8, 2, 2]],
  [['hauler', 18, 1.1], ['weaver', 10, 1.4, 2]], [['mauler', 6, 3.6], ['veil', 40, 0.25, 4]], [['dart', 120, 0.1], ['brood', 40, 0.3, 3]], [['mauler', 9, 2.6], ['weaver', 12, 1.3, 2]], [['matriarch', 1, 1], ['hauler', 12, 2, 4]],
];
export function wave(n, total) { // n starts at 1
  if (n === total && n < 30) return [['mauler', 5, 4], ['hauler', 6, 2, 3], ['weaver', 5, 2, 4]];
  if (n <= 30) return W[n - 1];
  const k = n - 30, g = [['mauler', 7 + k, Math.max(0.8, 2.6 - k * 0.08)], ['hauler', 10 + k * 2, Math.max(0.4, 1.4 - k * 0.05), 2], [['prism', 'veil', 'brood', 'husk'][k % 4], 50 + k * 5, 0.15, 4], ['weaver', 8 + k, 1.4, 3]];
  if (k % 10 === 0) g.push(['matriarch', Math.ceil(k / 10), 12, 6]); return g;
}
export const toughness = n => n <= 20 ? 1 : n <= 30 ? 1 + (n - 20) * 0.05 : 1.5 * 1.09 ** (n - 30);
export const waveBonus = n => 90 + n * 9;
