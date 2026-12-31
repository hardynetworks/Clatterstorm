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
  saw: { name: 'Buzz Disc', role: 'Blades that bounce from enemy to enemy.', cost: 320, range: 5, rate: 1.1, dmg: 3, kind: 'kinetic', bounce: 4, speed: 17, size: 0.88, branches: [
    ['Bounce', [up('Springy steel', 'Bounces 3 more times', 160, t => t.bounce += 3), up('Second launcher', 'Throws two blades', 360, t => t.shots = 2), up('Endless spin', 'Bounces 10 more times', 1300, t => { t.bounce += 10; t.dmg += 2; }), up('Blade carnival', 'Five blades at once', 5400, t => { t.shots = 5; t.dmg += 8; })]],
    ['Edge', [up('Sharp teeth', '+2 damage', 170, t => t.dmg += 2), up('Long throw', 'More range', 260, t => t.range += 1.2), up('Diamond teeth', 'Cuts plating, +6 damage', 1250, t => { t.kind = 'rail'; t.dmg += 6; }), up('Mega disc', 'One huge blade, +45 damage', 5600, t => { t.dmg += 45; t.boss = 2; })]]] },
  flame: { name: 'Ember Jet', role: 'Short, fierce fire. Burns whole crowds.', cost: 380, range: 3.6, rate: 0.16, dmg: 1, kind: 'blast', cone: 0.42, burn: 3, size: 0.85, branches: [
    ['Heat', [up('Blue flame', '+1 damage', 240, t => t.dmg += 1), up('Sticky fuel', 'Fire burns much hotter', 420, t => t.burn = 9), up('White heat', '+4 damage', 1700, t => t.dmg += 4), up('Dragon heart', '+18 damage, burns for 60 a second', 6400, t => { t.dmg += 18; t.burn = 60; })]],
    ['Spread', [up('Long nozzle', 'More range', 200, t => t.range += 0.8), up('Wide nozzle', 'Wider flame', 320, t => t.cone = 0.7), up('Smoke lights', 'Sees veiled enemies, more range', 1200, t => { t.sees = 1; t.range += 0.9; }), up('Ring of fire', 'Burns all the way around', 5200, t => { t.cone = 3.2; t.dmg += 7; })]]] },
  tar: { name: 'Slick Thrower', role: 'Lobs sticky puddles that slow the road.', cost: 280, range: 6.5, rate: 3.4, dmg: 1, kind: 'cold', glob: 1, pool: { r: 1.5, t: 5, slow: 0.45, dot: 0 }, size: 0.9, branches: [
    ['Stick', [up('Bigger puddles', 'Puddles cover more road', 180, t => t.pool.r += 0.5), up('Thick mix', 'Slows by 60%', 340, t => t.pool.slow = 0.6), up('Glue trap', 'Slows by 80%, lasts longer', 1400, t => { t.pool.slow = 0.8; t.pool.t = 8; }), up('Quicksand', 'Huge puddles, slows by 90%', 4800, t => { t.pool.slow = 0.9; t.pool.r += 1; })]],
    ['Acid', [up('Sour mix', 'Puddles sting for 3 a second', 220, t => t.pool.dot = 3), up('Quick pump', 'Throws 40% faster', 360, t => t.rate *= 0.62), up('Acid bath', 'Melts plating, 18 a second', 1600, t => { t.pool.dot = 18; t.pool.strip = 1; }), up('Toxic flood', '110 damage a second', 6200, t => { t.pool.dot = 110; t.pool.r += 0.5; })]]] },
  mine: { name: 'Burr Layer', role: 'Drops mines on the road, even before a wave.', cost: 420, range: 4.6, rate: 2.6, dmg: 9, kind: 'blast', mine: 1, cap: 12, splash: 1.1, size: 0.9, branches: [
    ['Supply', [up('Faster belt', 'Drops mines 40% faster', 240, t => t.rate *= 0.62), up('Deep pockets', 'Keeps 24 mines on the road', 320, t => t.cap = 24), up('Twin belts', 'Two mines at a time', 1500, t => { t.double = 1; t.cap = 36; }), up('Carpet layer', 'Three times as fast', 5200, t => { t.rate *= 0.33; t.cap = 60; })]],
    ['Charge', [up('Hot core', '+9 damage', 260, t => t.dmg += 9), up('Wide burst', 'Bigger blasts', 380, t => t.splash += 0.6), up('Shock mines', 'Stuns, +30 damage', 1800, t => { t.stun = 0.6; t.dmg += 30; }), up('Sun mines', '+220 damage', 6800, t => { t.dmg += 220; t.splash += 0.6; })]]] },
  echo: { name: 'Echo Drum', role: 'Sound waves that hit everything and unmask veils.', cost: 500, range: 4.2, rate: 1.9, dmg: 3, kind: 'rail', wave: 1, sees: 1, size: 0.95, branches: [
    ['Volume', [up('Louder', '+2 damage', 260, t => t.dmg += 2), up('Stadium set', 'More range', 380, t => t.range += 1.1), up('Bass drop', 'Stuns, +8 damage', 1700, t => { t.stun = 0.25; t.dmg += 8; }), up('Final chorus', '+55 damage', 6600, t => { t.dmg += 55; t.range += 1; })]],
    ['Rhythm', [up('Up tempo', 'Beats 30% faster', 240, t => t.rate *= 0.74), up('Long echo', 'Unmasked veils stay visible', 320, t => t.unmask = 1), up('Push beat', 'Every beat shoves enemies back', 1900, t => t.shove = 0.5), up('Double time', 'Beats twice as fast', 6000, t => { t.rate *= 0.5; t.dmg += 9; t.shove = 0.6; })]]] },
  magnet: { name: 'Tug Crane', role: 'Grabs the strongest and drags them back.', cost: 480, range: 5.6, rate: 4.6, dmg: 6, kind: 'rail', tug: 5, grab: 1, size: 0.95, target: 'strong', branches: [
    ['Pull', [up('Heavy coil', 'Drags them further', 260, t => t.tug += 3), up('Wide field', 'Grabs 3 at once', 480, t => t.grab = 3), up('Hard yank', 'Grabs 6, much further', 2100, t => { t.grab = 6; t.tug += 5; }), up('Back to the gate', 'Drags 10 almost to the start', 7200, t => { t.grab = 10; t.tug = 40; })]],
    ['Crush', [up('Bent metal', '+16 damage', 280, t => t.dmg += 16), up('Quick reset', 'Pulls 35% sooner', 420, t => t.rate *= 0.66), up('Peel', 'Rips off plating, +60 damage', 1900, t => { t.strip = 1; t.dmg += 60; }), up('Car crusher', '+420 damage', 7000, t => t.dmg += 420)]]] },
  scrap: { name: 'Salvage Yard', role: 'Enemies scrapped nearby pay extra.', cost: 640, range: 5, rate: 9, dmg: 0, kind: 'none', salvage: 0.3, size: 1, branches: [
    ['Haul', [up('Big magnets', 'Pays 50% extra', 380, t => t.salvage = 0.5), up('Long arms', 'More range', 420, t => t.range += 1.3), up('Smelter', 'Pays double', 2200, t => t.salvage = 1), up('Gold rush', 'Pays triple', 8200, t => { t.salvage = 2; t.range += 1; })]],
    ['Trade', [up('Steady buyers', '+40 credits a wave', 320, t => t.income += 40), up('Core plating', 'Repairs the core by 1 a wave', 360, t => t.heal = 1), up('Bulk deals', '+260 credits a wave', 2300, t => t.income += 260), up('Black market', '+1,000 credits a wave', 8600, t => t.income += 1000)]]] },
  helio: { name: 'Helio Dish', role: 'A sun beam that gets hotter the longer it holds.', cost: 620, range: 6.4, rate: 0.12, dmg: 0.7, kind: 'energy', ramp: 4, size: 1, target: 'strong', branches: [
    ['Focus', [up('Polished mirror', 'Heats up to 7 times', 340, t => t.ramp = 7), up('Tight lens', 'Double damage', 560, t => t.dmg *= 2), up('Noon', 'Heats up to 16 times', 2400, t => t.ramp = 16), up('Supernova', 'Six times the damage', 8200, t => t.dmg *= 6)]],
    ['Split', [up('Tall mount', 'More range', 260, t => t.range += 1.4), up('Second beam', 'Burns 2 enemies at once', 640, t => t.beams = 2), up('White light', 'Now hurts prism, 3 beams', 2300, t => { t.kind = 'rail'; t.beams = 3; }), up('Sunburst', '8 beams, double damage', 7600, t => { t.beams = 8; t.dmg *= 2; })]]] },
  nano: { name: 'Nanite Hive', role: 'Tiny eaters that jump to the next enemy.', cost: 580, range: 5.4, rate: 1.5, dmg: 1, kind: 'rail', nano: 4, nanoT: 5, jump: 2, size: 0.92, target: 'fresh', branches: [
    ['Swarm', [up('Hungry', 'Eats 8 a second', 300, t => t.nano = 8), up('Spread out', 'Jumps to 4 when one falls', 480, t => t.jump = 4), up('Frenzy', 'Eats 26 a second', 2100, t => t.nano = 26), up('Grey tide', 'Eats 130 a second, jumps to 8', 7800, t => { t.nano = 130; t.jump = 8; })]],
    ['Breed', [up('Fast hatch', 'Launches 40% faster', 280, t => t.rate *= 0.62), up('Sixth sense', 'Sees veiled enemies, more range', 420, t => { t.sees = 1; t.range += 1; }), up('Plate eaters', 'Eats plating, lasts longer', 1700, t => { t.strip = 1; t.nanoT = 9; t.nano += 5; }), up('Twin queens', 'Launches at 4 at once', 6600, t => { t.multi = 4; t.nano += 22; })]]] },
  silo: { name: 'Hail Rack', role: 'Salvos of missiles that never miss.', cost: 920, range: 11, rate: 3.4, dmg: 7, kind: 'blast', salvo: 4, splash: 0.9, size: 1.1, branches: [
    ['Barrage', [up('Six pack', 'Fires 6 missiles', 480, t => t.salvo = 6), up('Hot swap', 'Fires 30% faster', 640, t => t.rate *= 0.72), up('Full rack', 'Fires 12 missiles', 2900, t => { t.salvo = 12; t.dmg += 4; }), up('Hailstorm', 'Fires 24 missiles', 9400, t => { t.salvo = 24; t.dmg += 16; })]],
    ['Warhead', [up('Big charge', '+8 damage', 440, t => t.dmg += 8), up('Seeker eyes', 'Sees veiled enemies', 460, t => t.sees = 1), up('Bunker heads', '+45 damage, bigger blasts', 3000, t => { t.dmg += 45; t.splash += 0.5; }), up('Doorbell', '+260 damage, triple to bosses', 9800, t => { t.dmg += 260; t.boss = 3; })]]] },
  well: { name: 'Gravity Well', role: 'Opens a hole that swallows a stretch of road.', cost: 1500, range: 7, rate: 11, dmg: 3, kind: 'rail', well: { r: 2.6, t: 2.6, dot: 8 }, size: 1.05, branches: [
    ['Pull', [up('Heavier', 'Holds them longer', 700, t => t.well.t += 1), up('Wider', 'Reaches further', 900, t => t.well.r += 0.9), up('Deep hole', 'Opens 35% sooner', 3600, t => { t.rate *= 0.65; t.well.t += 0.6; }), up('Event horizon', 'Holds for 8 seconds', 11000, t => { t.well.t = 8; t.well.r += 1; })]],
    ['Crush', [up('Pressure', '30 damage a second', 700, t => t.well.dot = 30), up('Long reach', 'More range', 700, t => t.range += 2.4), up('Collapse', '160 damage a second', 4000, t => t.well.dot = 160), up('Dead star', '1,100 damage a second', 12500, t => t.well.dot = 1100)]]] },
  orbit: { name: 'Orbital Uplink', role: 'Calls a beam from space that walks the road.', cost: 2400, range: 99, rate: 13, dmg: 30, kind: 'rail', orbit: { r: 1.5, t: 3, v: 5 }, sees: 1, size: 1.1, branches: [
    ['Beam', [up('Warm up', '+20 damage', 1200, t => t.dmg += 20), up('Wide beam', 'Beam is 50% wider', 1500, t => t.orbit.r += 0.75), up('Red line', '+130 damage', 6000, t => t.dmg += 130), up('Judgement', '+900 damage', 18000, t => { t.dmg += 900; t.orbit.r += 0.5; })]],
    ['Uplink', [up('Clear sky', 'Fires 25% sooner', 1100, t => t.rate *= 0.75), up('Longer pass', 'Beam lasts 2 seconds more', 1500, t => t.orbit.t += 2), up('Second satellite', 'Two beams at once', 6500, t => t.sats = 2), up('Full network', 'Four beams, fires twice as often', 17000, t => { t.sats = 4; t.rate *= 0.5; })]]] },
};
// The road to unlocks. Everyone starts with three basic towers; each level after that gives a point that opens any one tower.
export const ORDER = ['pulse', 'cryo', 'mortar', 'arc', 'saw', 'dynamo', 'flame', 'relay', 'tar', 'lance', 'mine', 'echo', 'kestrel', 'magnet', 'scrap', 'helio', 'nano', 'silo', 'well', 'orbit'];
export const STARTERS = 3, TOP = ORDER.length - STARTERS + 1; // the level that gives the last point
export const GROUPS = { guns: 'Guns', area: 'Area', control: 'Control', support: 'Support' };
const GR = { guns: 'pulse saw lance kestrel silo helio', area: 'mortar arc flame mine echo nano orbit', control: 'cryo tar magnet well', support: 'relay dynamo scrap' };
export const groupOf = id => Object.keys(GR).find(g => GR[g].split(' ').includes(id));
export const HERO_LEVEL = { vesper: 1, brick: 3, odette: 8 };
export const xpFor = l => l <= 1 ? 0 : Math.round((l - 1) * (260 + (l - 2) * 130) / 10) * 10; // XP needed in all to be level l
export const levelOf = xp => { let l = 1; while (l < 40 && xp >= xpFor(l + 1)) l++; return l; };
export const LEVEL_XP = { easy: 1, normal: 1.4, hard: 1.9, last: 2.2 };
export const waveXp = (n, level) => Math.round((10 + n * 2) * LEVEL_XP[level]), winXp = level => Math.round(300 * LEVEL_XP[level]);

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
// tunnels: [path, from, to] in steps along the road where nothing can be targeted.
const M = (id, name, tag, lvl, theme, about, paths, decks, blocks, tunnels) => ({ id, name, tag, lvl, theme, about, paths, decks, blocks, tunnels });
export const MAPS = [
  M('skyport', 'Skyport Nine', 'Easy', 1, 'sky', 'One long road over the landing decks. A good first map.',
    [[[-25, -8], [-16, -8], [-10, -7], [-8, -1], [-12, 5], [-8, 10], [-1, 9], [1, 3], [-1, -4], [3, -9.5], [10, -9], [12, -3], [8, 2], [10, 8], [16, 8.5], [19, 4]]], [[-15, -2, 1.7], [4.6, -3.4, 1.9], [4.5, 6.6, 1.7]], [[-17.5, 10.5, 2.3], [17.5, -9.5, 2.4], [-3.6, -10.6, 1.6]]),
  M('canyon', 'Copper Canyon', 'Easy', 1, 'canyon', 'A wide desert loop with plenty of room to build.',
    [[[-25, 6], [-17, 7], [-13, 2], [-15, -5], [-9, -9.5], [-2, -7], [0, -1], [-4, 4], [-1, 9.5], [7, 10], [12, 6], [9, 0], [11, -7], [17, -8.5], [19, -3]]], [[-8.6, -2.6, 1.9], [5.2, 4.6, 1.8], [4.6, -7.4, 1.7]], [[-19.5, -10, 2.2], [17.6, 9.8, 2.4], [-9, 10.4, 1.8]]),
  M('pier', 'Tidepool Pier', 'Easy', 1, 'beach', 'A boardwalk by the sea. Two long straights, two tight bends.',
    [[[-25, -9], [-14, -9.5], [0, -9], [12, -9.5], [17, -5], [12, -1], [0, -0.5], [-11, -1], [-16, 3.5], [-11, 8], [0, 8], [11, 8.5], [18, 7]]], [[-4, -5, 1.6], [6, 4, 1.7]], [[-18.5, -4.4, 1.7], [-18.8, 10.8, 2], [18.6, 1.6, 1.6]]),
  M('farm', 'Windmill Fields', 'Easy', 2, 'farm', 'Sunny farmland. The road circles the big barn.',
    [[[-25, 0], [-17, 0], [-12, -4], [-8, -9.5], [0, -10], [7, -7.5], [8.5, 0], [4, 6], [-3, 7.5], [-9, 4.5], [-15, 8], [-11, 11.4], [0, 11.6], [11, 10.8], [16, 5], [19, 0]]], [[-15, -8.4, 1.8], [13, -5, 1.9]], [[0, -1.5, 3.4], [18.4, -10.4, 2], [-19.6, 5, 1.6]]),
  M('frost', 'Frostline Station', 'Easy', 3, 'snow', 'A research base in the snow with long sight lines.',
    [[[-8, -17], [-9, -9], [-16, -5], [-17, 3], [-10, 7], [-3, 3], [-2, -4], [4, -9], [11, -7], [12, 0], [6, 5], [7, 10.5], [14, 10.5], [19, 7]]], [[-10.6, 0.6, 1.9], [5, -1.8, 2]], [[-17.4, -10.6, 2.3], [18.4, -8.8, 2.2], [-3.4, 10.4, 2]]),
  M('lantern', 'Lantern Terraces', 'Medium', 4, 'lantern', 'Tea terraces at dusk. The road folds back on itself.',
    [[[25, -10], [14, -10], [0, -10.4], [-13, -10], [-18, -6], [-13, -3.6], [0, -4], [11, -3.6], [15.5, 0.8], [11, 4.4], [-1, 4], [-12, 4.4], [-16, 8], [-11, 11], [0, 10.8], [9, 11], [15, 9]]], [[-2, 0.1, 1.7], [-18.6, 1, 1.6]], [[19.4, -4.6, 1.7], [19.2, 4.4, 1.7], [5, 7.6, 1.2]]),
  M('neon', 'Neon Crossing', 'Hard', 5, 'neon', 'A rainy street corner. Two roads cross in the middle.',
    [[[-25, -6], [-14, -6.5], [-7, -3], [0, 0.4], [7, 5], [13, 8.5], [18, 4], [19, 0]], [[-25, 7], [-15, 7.5], [-7, 4.4], [0, 0.4], [6, -5], [12, -8.5], [18, -4.6], [19, 0]]], [[-1, -6.6, 1.9], [0, 7.6, 1.9], [11.6, 0, 2]], [[-17.4, 0.4, 2.3], [-10.6, -11, 1.8], [-9, 11.2, 1.8], [19.2, 11, 1.6]]),
  M('ruins', 'Moss Ruins', 'Medium', 6, 'jungle', 'An old temple. Enemies vanish while they pass under it.',
    [[[-25, 9], [-17, 9.6], [-13, 4], [-16, -3], [-10, -8], [-3, -6], [0, 0], [4, 6], [11, 8], [15, 3], [11, -3], [14, -9], [19, -6]]], [[-9.4, 0.2, 1.8], [5.6, 0.6, 1.8], [-5.6, 8.6, 1.8]], [[4.4, -9.4, 2.4], [-19.4, -9.6, 1.9], [18.6, 9.6, 2]], [[0, 0.44, 0.54]]),
  M('lunar', 'Lunar Relay', 'Medium', 7, 'moon', 'Low ground between craters. The road runs around the rim.',
    [[[-25, -3], [-17, -4], [-13, -10], [-5, -11], [0, -6], [-4, 0], [-11, 2], [-13, 8], [-6, 11], [2, 9], [5, 3], [8, -4], [14, -7], [18, -2], [15, 4], [17, 9.4]]], [[-8.2, -6, 1.8], [-3.2, 5.4, 1.8], [12, -1, 1.9]], [[7.4, -10.6, 2.2], [9.8, 8.6, 2.4], [-19.4, 7.6, 2.2]]),
  M('glasshouse', 'The Glasshouse', 'Medium', 8, 'dome', 'A garden dome at night. The road crosses itself, so one spot can cover it twice.',
    [[[-25, 8], [-15, 8], [-9, 4], [-3, -3], [3, -9], [10, -10], [15, -5], [12, 1], [4, 2], [-4, 2.5], [-13, -1], [-15, -8], [-8, -11], [-2, -8.5], [3, -2], [7, 7], [14, 9.5], [19, 6]]], [[-8.6, -5.2, 1.8], [8.6, -4.4, 1.8]], [[-2.5, 9, 2.8], [18, -10, 2.2], [-19.5, 1.5, 1.6]]),
  M('coral', 'Coral Dome', 'Medium', 9, 'coral', 'Under the sea. A long S through the reef.',
    [[[-12, -17], [-13, -9], [-18, -3], [-14, 4], [-7, 3], [-5, -5], [1, -10], [8, -8], [8, -1], [2, 4], [4, 10.6], [12, 10], [15, 3], [18.6, -3]]], [[-10, -2.4, 1.8], [3, -4, 1.8], [9.4, 5, 1.7]], [[-7, 9.6, 2.5], [15.4, -9.6, 2.3], [-19.4, 10, 1.8]]),
  M('salt', 'Mirror Flats', 'Hard', 10, 'salt', 'A shallow salt lake at sunrise. One short, straight run.',
    [[[-25, 2], [-16, 2], [-9, -4], [-1, -4.4], [4, 2], [11, 4], [19, 0]]], [[-3, 1.4, 1.9], [10, -2.6, 1.9]], [[-14, -9.6, 2.2], [6, 10, 2.4], [17.6, -9.6, 1.9]]),
  M('hollow', 'Mushroom Hollow', 'Hard', 11, 'cave', 'A glowing cave with two tunnels to hide in.',
    [[[-25, -8], [-16, -9], [-9, -6], [-7, 1], [-13, 5], [-10, 10], [-2, 9.6], [2, 3], [1, -5], [7, -10], [14, -7], [13, 0], [9, 5], [14, 9.6], [19, 6]]], [[-2.6, -1.4, 1.9], [6.4, 0.2, 1.7]], [[-17.4, 0, 2], [18.6, -10, 2], [4.4, 10.6, 1.9]], [[0, 0.17, 0.25], [0, 0.6, 0.69]]),
  M('scrap', 'Scrapyard Nine', 'Hard', 12, 'scrap', 'Where the machines are born. Two gates, one core.',
    [[[-25, -9], [-15, -9], [-10, -4.4], [-3, -6], [3, -10], [10, -8], [11, -2], [16, 0], [19.4, 0.6]], [[-9, 17], [-10, 10], [-16, 6], [-13, 1], [-6, 2], [-1, 7], [6, 9], [11, 5], [15, 3], [19.4, 0.6]]], [[-0.4, -0.8, 2], [-17.6, -3.6, 1.7]], [[4.4, 2.6, 2], [18.4, -8.6, 2.2], [17.6, 10, 2.2]]),
  M('rift', 'Crystal Rift', 'Hard', 13, 'rift', 'Two roads weave around each other between giant crystals.',
    [[[-25, -7], [-16, -7], [-9, -2], [-4, 5], [3, 7], [9, 2], [13, -5], [18.6, -7]], [[-25, 8], [-17, 8], [-10, 4], [-5, -4], [2, -8.6], [9, -8], [14, -9.6], [18.6, -7]]], [[1.6, -0.6, 2.1], [-16.4, 0.4, 1.8]], [[14.6, 7.6, 2.8], [-9.4, 10.6, 1.9], [-11, -10.8, 1.8]]),
  M('ember', 'Ember Works', 'Hard', 14, 'ember', 'Two roads through a foundry. Both end at the same core.',
    [[[-25, -9], [-14, -9.5], [-9, -5], [-13, -1], [-6, 1], [-2, -4], [2, -9.5], [10, -9], [12, -3.5], [17, -1], [19.5, 0]], [[-25, 9], [-17, 9.5], [-12, 5.5], [-5, 6], [-3, 10.5], [4, 10], [5, 4], [10, 2.5], [13, 7], [18, 5], [19.5, 0]]], [[1.5, 0.4, 1.9], [-17.6, 1.6, 1.6]], [[-6.5, -10.8, 1.8], [18, -9.5, 2.4], [10, 11, 1.7]]),
  M('ring', 'Solar Ring', 'Expert', 15, 'orbit', 'A space station. Two roads spiral in on a core in the middle.',
    [[[-25, -9], [-10, -11], [3, -10.5], [13, -7], [15, 0], [10, 5.5], [3, 4.5], [0, 0]], [[25, 9], [10, 11], [-3, 10.5], [-13, 7], [-15, 0], [-10, -5.5], [-3, -4.5], [0, 0]]], [[8, -1.4, 2], [-8, 1.4, 2]], [[19.4, -9.6, 2.2], [-19.4, 9.6, 2.2]]),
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
  const k = Math.min(n - 30, 40), g = [ /* from wave 70 on the crowd stops growing and only health goes up */ ['mauler', 7 + k, Math.max(0.8, 2.6 - k * 0.08)], ['hauler', 10 + k * 2, Math.max(0.4, 1.4 - k * 0.05), 2], [['prism', 'veil', 'brood', 'husk'][k % 4], 50 + k * 5, 0.15, 4], ['weaver', 8 + k, 1.4, 3]];
  if (n % 10 === 0) g.push(['matriarch', Math.ceil(k / 10), 12, 6]); return g;
}
const EXTRA = 0.25, base = n => n <= 20 ? 1 : n <= 30 ? 1 + (n - 20) * 0.05 : n <= 60 ? 1.5 * 1.09 ** (n - 30) : 19.9 * (1 + (n - 60) * 0.05 + (n - 60) ** 2 * 0.0006); // steep to wave 60, then steady, because credits and buffs can't double every eight waves
// Endless waves get a quarter more health on top. It eases in from wave 40 to 60, so normal games stay as they were.
export const toughness = n => base(n) * (1 + EXTRA * Math.max(0, Math.min(1, (n - 40) / 20)));
// Overdrive: in endless waves the last machines can't be held in place for good. It starts this long after the last one has rolled in.
export const OVER = { from: 40, after: 40, ramp: 30, speed: 1.5 }, lastIn = (n, total) => Math.max(...wave(n, total).map(([, k, gap, at = 0]) => at + (k - 1) * gap));
export const waveBonus = n => 90 + n * 9;
// Two-road maps where one player has to cover both roads start with a bit more money.
const PURSE = { neon: 1.35, scrap: 1.35, ember: 1.2, rift: 1.2 }; for (const m of MAPS) if (PURSE[m.id]) m.purse = PURSE[m.id];
// The same maps have the shortest looks at a boss, so bosses there have less health.
export const BOSS = { neon: 0.6, scrap: 0.55, ember: 0.7, rift: 0.65 }; for (const m of MAPS) if (BOSS[m.id]) m.boss = BOSS[m.id];
