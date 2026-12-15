import type { JungleFact, JungleSource } from '@wr-calc/schema'

// Jungle numbers since the 7.3 jungle overhaul. Nothing here is checked in game yet: the measurement sheet
// (`pnpm --filter @wr-calc/data jungle-sheet`) lists every value to check and every blank to measure.
// Official notes read 2026-12-14; quotes are the notes' own words.

const notes = (patch: string, date: string, quote: string): JungleSource => ({
  kind: 'patch-notes',
  url: `https://wildrift.leagueoflegends.com/en-us/news/game-updates/wild-rift-patch-notes-${patch.replace('.', '-')}/`,
  date,
  quote,
})
const n73 = (quote: string) => notes('7.3', '2026-09-21', quote)
const n73a = (quote: string) => notes('7.3a', '2026-09-29', quote)
const n73f = (quote: string) => notes('7.3f', '2026-11-11', quote)
const n73h = (quote: string) => notes('7.3h', '2026-12-09', quote)

// The owner's own in-game readings, given in chat.
const owner = (quote: string): JungleSource => ({ kind: 'measured', date: '2026-12-14', quote: `Owner, in game on 7.3h: ${quote}` })

type Unit = JungleFact['unit']
const known = (key: string, since: string, label: string, value: number, unit: Unit, source: JungleSource,
  note?: string): JungleFact =>
  ({ key, since, label, value, unit, sources: [source], verifiedInGame: false, ...(note === undefined ? {} : { note }) })
// The owner's rough recollection: used until measured, so it stays on the sheet.
const estimate = (key: string, label: string, value: number, unit: Unit, quote: string, note?: string): JungleFact =>
  ({ key, since: '7.3', label, value, unit, verifiedInGame: false, ...(note === undefined ? {} : { note }),
    sources: [{ kind: 'estimate', date: '2026-12-14', quote: `Owner, from memory: ${quote}` }] })
const fromOwner = (key: string, label: string, value: number, unit: Unit, quote: string, note?: string): JungleFact =>
  ({ key, since: '7.3', label, value, unit, sources: [owner(quote)], verifiedInGame: true, ...(note === undefined ? {} : { note }) })
const measure = (key: string, label: string, unit: Unit, note?: string): JungleFact =>
  ({ key, since: '7.3', label, value: null, unit, sources: [], verifiedInGame: false, ...(note === undefined ? {} : { note }) })

// Searched 2026-12-14: no source covers respawns since the 7.3 overhaul, and they disagree.
const RESPAWN_NOTE = 'No reliable source. wildriftmeta\'s 2026 pathing guide says 2:30 for every camp; 2020-21 guides say 1:30 for small camps, 2:30 for buffs and 2:00 for the Scuttler.'

const CAMPS = [
  ['blue', 'Blue Sentinel'], ['red', 'Red Brambleback'], ['gromp', 'Gromp'], ['krugs', 'Krugs'],
  ['raptors', 'Raptors'], ['wolves', 'Murk Wolves'], ['scuttle', 'Rift Scuttler'],
] as const

const campFacts: JungleFact[] = CAMPS.flatMap(([id, name]) => [
  id === 'scuttle'
    ? estimate('camp.scuttle.gold', 'Rift Scuttler: gold (without the stack bonus)', 85, 'gold', 'Scuttle is 85 gold flat.')
    : estimate(`camp.${id}.gold`, `${name}: gold (whole camp, without the stack bonus)`, 100, 'gold',
      'assume all camps are 100 gold flat except Scuttle.',
      '7.3 notes: "[Removed] Monster gold scaling", so one number should hold all game.'),
  measure(`camp.${id}.xp`, `${name}: XP (whole camp)`, 'xp'),
  id === 'scuttle'
    ? fromOwner('camp.scuttle.firstSpawn', 'Rift Scuttler: first spawn', 95, 'seconds', 'Scuttle spawns at 1:35.',
      'Riot\'s 7.3 notes say "The first spawn has been moved to 1: 30."')
    : estimate(`camp.${id}.firstSpawn`, `${name}: first spawn`, 20, 'seconds', 'the camps start spawning at 00:20.'),
  id === 'scuttle'
    ? estimate('camp.scuttle.respawn', 'Rift Scuttler: respawn after it dies', 120, 'seconds', 'Scuttle takes 2 minutes to respawn.', RESPAWN_NOTE)
    : id === 'blue' || id === 'red'
      ? estimate(`camp.${id}.respawn`, `${name}: respawn after the camp is cleared`, 145, 'seconds',
        'maybe 2:25 for Blue and Red.', RESPAWN_NOTE)
      : estimate(`camp.${id}.respawn`, `${name}: respawn after the camp is cleared`, 110, 'seconds',
        'I believe it is 1:50 for regular camps.', RESPAWN_NOTE),
])

const EPICS = [['dragon', 'Elemental Dragon'], ['elder', 'Elder Dragon'], ['herald', 'Rift Herald'], ['baron', 'Baron Nashor']] as const

const META_GUIDE = 'wildriftmeta.com\'s objective guide (2026-12-02, 7.3g) says Dragon and Herald "around the 4-minute mark" and Baron "unlocks at 10:00".'
const firstSpawn: Record<(typeof EPICS)[number][0], JungleFact> = {
  dragon: fromOwner('epic.dragon.firstSpawn', 'Elemental Dragon: first spawn', 360, 'seconds', 'Dragon spawns at 6:00.', META_GUIDE),
  elder: fromOwner('epic.elder.firstSpawn', 'Elder Dragon: first spawn', 1080, 'seconds', 'Elder spawns at 18:00.'),
  herald: fromOwner('epic.herald.firstSpawn', 'Rift Herald: first spawn', 360, 'seconds', 'Herald spawns at 6:00.', META_GUIDE),
  baron: fromOwner('epic.baron.firstSpawn', 'Baron Nashor: first spawn', 660, 'seconds', 'First Baron spawns at 11:00.', META_GUIDE),
}

const epicFacts: JungleFact[] = [
  ...EPICS.flatMap(([id, name]) => [
    firstSpawn[id],
    measure(`epic.${id}.respawn`, `${name}: respawn`, 'seconds'),
    measure(`epic.${id}.goldKiller`, `${name}: gold to the champion who kills it`, 'gold'),
    measure(`epic.${id}.goldTeammate`, `${name}: gold to each teammate`, 'gold'),
    measure(`epic.${id}.xp`, `${name}: XP to the killer`, 'xp'),
  ]),
  measure('epic.herald.buffDuration', 'Rift Herald: how long the eye can be used after the kill', 'seconds'),
  measure('epic.baron.buffDuration', 'Hand of Baron: duration', 'seconds'),
  measure('epic.elder.buffDuration', 'Elder Dragon buff: duration', 'seconds'),
  known('epic.herald.chargeGold', '7.3', 'Summoned Rift Herald: gold when it charges a turret', 50, 'gold',
    n73('Gold granted when the Summoned Rift Herald charges: 200 → 50')),
]

const mapFacts: JungleFact[] = [
  estimate('map.kill.gold', 'Champion kill: gold (no bounty on either side)', 300, 'gold',
    'kills are 300 by default, which changes with bounty.'),
  estimate('map.assist.soloShare', 'Assist with one assister: share of the kill gold', 0.33, 'ratio',
    'either 30% or 33% of the kill gold if only one person assists.', 'Owner unsure: 30% or 33%.'),
  estimate('map.assist.sharedShare', 'Assists with 2+ assisters: share of the kill gold, split between them', 0.5, 'ratio',
    '50% of the kill gold split among everyone who got an assist.'),
  estimate('map.recall.channel', 'Recall: channel time', 6, 'seconds', 'the recall takes 6 seconds.'),
  estimate('map.recall.walkToJungle', 'Recall: walk from base to your first camp', 15, 'seconds', 'the walking is like 15 seconds.'),
  estimate('map.death.earlyTimer', 'Death timer in the first 6 minutes', 12, 'seconds', 'probably around 10-15 seconds.', 'Midpoint of the owner\'s 10-15s.'),
  estimate('map.passiveGoldPerSecond', 'Passive gold per second', 3, 'gold', 'passive gold is like 3 per second.',
    'Note when it starts.'),
  estimate('map.firstBlood.gold', 'First blood: total gold for the kill', 450, 'gold', 'first blood is 450 gold.'),
  measure('minion.wave.goldAt2min', 'One full wave at 2:00 (3 melee + 3 caster): gold', 'gold'),
  measure('minion.wave.goldAt8min', 'One cannon wave at 8:00: gold', 'gold'),
  measure('minion.wave.goldAt14min', 'One cannon wave at 14:00: gold', 'gold'),
  known('turret.plates', '7.3', 'Plates per turret (all turrets)', 5, 'count',
    n73('A turret loses 1 plate whenever its Health falls below 90%, 75%, 55%, 30%, and 0%.')),
  known('turret.outer.plateGold', '7.3', 'Outer turret: gold per plate (before decay)', 140, 'gold',
    n73('Outer turret: 140 Gold per plate, 700 Gold total')),
  known('turret.inner.plateGold', '7.3', 'Inner and inhibitor turrets: gold per plate', 120, 'gold',
    n73('Inner and inhibitor turrets: 120 Gold per plate, 600 Gold total')),
  known('turret.outer.plateDecayStart', '7.3', 'Outer plate gold starts to decay at', 300, 'seconds',
    n73('Starting at 5:00, outer turret Armor, Magic Resistance, and turret plate Gold rewards begin to decay, up to 4 times.')),
  known('turret.outer.plateDecayStep', '7.3', 'Outer plate gold lost every 30 seconds', 10, 'gold',
    n73('Turret plate Gold: -10 every 30 seconds, down to a minimum of 100 Gold'),
    '4 steps of 10 from 140 reaches the 100 floor at 6:30.'),
  known('turret.outer.plateDecayInterval', '7.3', 'Outer plate gold: seconds between drops', 30, 'seconds',
    n73('Turret plate Gold: -10 every 30 seconds, down to a minimum of 100 Gold')),
  known('turret.outer.plateGoldMin', '7.3', 'Outer plate gold floor', 100, 'gold',
    n73('Turret plate Gold: -10 every 30 seconds, down to a minimum of 100 Gold')),
  known('turret.destroyGold', '7.3', 'Gold for destroying a turret (other than plates and bounties)', 0, 'gold',
    n73('[Removed] Gold granted for destroying turrets')),
  known('turret.firstTurretBonus', '7.3', 'First turret of the game: bonus gold', 150, 'gold', n73('First turret: 150 bonus Gold')),
  known('turret.outer.globalGold', '7.3', 'Outer turret destroyed: gold to each player on the team', 50, 'gold',
    n73('Global bounty for destroying an outer turret: 50 Gold per player')),
  known('turret.inner.globalGold', '7.3', 'Inner or inhibitor turret destroyed: gold to each player', 25, 'gold',
    n73('Global bounty for destroying an inner or inhibitor turret: 25 Gold per player')),
  known('bounty.farmGoldPerBountyGold', '7.3h', 'Bounty: farm gold (minions, monsters, Smite) per 1 bounty gold', 30, 'gold',
    n73h('Gold from minions, monsters, support items, Smite, and similar sources needed to add 1 gold to the bounty: 25 → 30')),
  known('bounty.killGoldPerBountyGold', '7.3h', 'Bounty: kill and assist gold per 1 bounty gold', 4, 'gold',
    n73h('Gold from kills and assists needed to add 1 gold to the bounty: 3.5 → 4')),
]

const STACK_GOLD_NOTE = '7.3f\'s notes say "40 → 30", but no patch notes record the change from 45 to 40.'

const stackAndSmiteFacts: JungleFact[] = [
  known('stack.interval', '7.3', 'Eco-system Protection: seconds per stack', 20, 'seconds',
    n73('Champions with Smite gain 1 stack every 20 seconds.')),
  known('stack.max', '7.3', 'Eco-system Protection: most stacks stored', 3, 'count',
    n73('Consuming 1 stack when clearing a monster camp grants an additional 45 gold, stacking up to 3 times.')),
  known('stack.gold', '7.3', 'Gold for spending a stack on a camp', 45, 'gold',
    n73('Consuming 1 stack when clearing a monster camp grants an additional 45 gold, stacking up to 3 times.')),
  known('stack.gold', '7.3f', 'Gold for spending a stack on a camp (Conservation)', 30, 'gold',
    n73f('Gold granted by Conservation: 40 → 30'), STACK_GOLD_NOTE),
  known('stack.goldBehind', '7.3', 'Gold per stack when behind (catch-up)', 70, 'gold',
    n73('Catch-up mechanic: … consuming 1 stack grants 70 gold.')),
  known('stack.goldBehind', '7.3f', 'Gold per stack when behind (catch-up)', 55, 'gold',
    n73f('Gold granted by Conservation (when behind): 65 → 55'), '7.3f\'s notes say "65 → 55"; no notes record 70 → 65.'),
  known('stack.catchUpTeamRatio', '7.3', 'Catch-up applies when team gold is below this share of the enemy\'s', 0.9, 'ratio',
    n73('when your team\'s total gold is below 90% of the enemy team\'s total gold and your own gold is less than or equal to 95% of your team\'s average gold')),
  known('stack.catchUpSelfRatio', '7.3', '… and your gold is at most this share of your team\'s average', 0.95, 'ratio',
    n73('your own gold is less than or equal to 95% of your team\'s average gold')),
  known('smite.damage', '7.3', 'Smite: damage before upgrades', 600, 'damage', n73('Initial damage: 600 true damage')),
  known('smite.upgrade1Stacks', '7.3', 'Smite: stacks spent for the first upgrade', 8, 'count', n73('Consume 8 total stacks.')),
  known('smite.upgrade1Damage', '7.3', 'Smite: damage after the first upgrade', 1000, 'damage', n73('Upgrade to 1000 true damage.')),
  known('smite.upgrade2Stacks', '7.3', 'Smite: stacks spent (in total) for the second upgrade', 20, 'count', n73('Consume 20 total stacks.')),
  known('smite.upgrade2Damage', '7.3', 'Smite: damage after the second upgrade', 1400, 'damage', n73('Upgrade to 1400 true damage.')),
  known('smite.upgradedStackInterval', '7.3', 'After the second upgrade: seconds per stack', 30, 'seconds',
    n73('Afterward, gain 1 Eco-system Protection stack every 30 seconds.')),
  known('smite.upgradedCampGold', '7.3', 'After the second upgrade: bonus gold per camp', 20, 'gold',
    n73('Gain an additional 20 bonus gold from each jungle camp.'),
    'Listed after the 1400 upgrade; check it only starts then.'),
  known('smite.upgradedMoveSpeed', '7.3', 'After the second upgrade: move speed in jungle and river', 0.05, 'ratio',
    n73('Gain 5% bonus Movement Speed in the jungle and river, increased to 10% while out of combat.')),
  known('smite.upgradedMoveSpeedOutOfCombat', '7.3', '… out of combat', 0.1, 'ratio',
    n73('Gain 5% bonus Movement Speed in the jungle and river, increased to 10% while out of combat.')),
  known('smite.burnMin', '7.3', 'Smite burn on monsters, base per second at level 1', 30, 'damage',
    n73('Champions with Smite deal 30-225 (Scale with Level) + 10% Bonus Attack Damage + …'),
    '7.3a\'s notes give the old value as 30 - 198, not 30-225.'),
  known('smite.burnMax', '7.3', 'Smite burn on monsters, base per second at level 15', 225, 'damage',
    n73('Champions with Smite deal 30-225 (Scale with Level) + 10% Bonus Attack Damage + …'),
    '7.3a\'s notes give the old value as 30 - 198, not 30-225.'),
  known('smite.burnMin', '7.3a', 'Smite burn on monsters, base per second at level 1', 22, 'damage',
    n73a('Smite\'s Damage to Jungle monsters per second: 30 - 198 (Based on level) → 22 - 162 (Based on level)')),
  known('smite.burnMax', '7.3a', 'Smite burn on monsters, base per second at level 15', 162, 'damage',
    n73a('Smite\'s Damage to Jungle monsters per second: 30 - 198 (Based on level) → 22 - 162 (Based on level)')),
  known('smite.burnMin', '7.3f', 'Smite burn on monsters, base per second at level 1', 18, 'damage',
    n73f('Burn Base Damage: 22 - 162 → 18 - 158')),
  known('smite.burnMax', '7.3f', 'Smite burn on monsters, base per second at level 15', 158, 'damage',
    n73f('Burn Base Damage: 22 - 162 → 18 - 158')),
]

const PENALTY_XP = 'Champions with Smite gain 30% - 100% of lane experience, increasing over time once per minute and reaching 100% at 15 minutes.'
const PENALTY_GOLD = 'If a jungler gains more than 40% as much gold from lanes as from monsters, gold and experience gained from lanes are reduced by 50%. This effect stacks with the previous rule and is removed at 12 minutes.'
const PENALTY_MONSTER = 'Champions without Smite gain only 50% - 80% experience from monsters, increasing over time once per minute and reaching 80% at 12 minutes.'

const penaltyFacts: JungleFact[] = [
  known('penalty.laneXpStart', '7.3', 'Smite user: share of lane XP at the start', 0.3, 'ratio', n73(PENALTY_XP)),
  known('penalty.laneXpFullAt', '7.3', 'Smite user: full lane XP from', 900, 'seconds', n73(PENALTY_XP)),
  known('penalty.laneGoldRatio', '7.3', 'Smite user: lane gold above this share of monster gold triggers the cut', 0.4, 'ratio', n73(PENALTY_GOLD)),
  known('penalty.laneGoldCut', '7.3', 'Smite user: lane gold and XP kept while the cut applies', 0.5, 'ratio', n73(PENALTY_GOLD)),
  known('penalty.laneGoldEndsAt', '7.3', 'Smite user: the cut ends at', 720, 'seconds', n73(PENALTY_GOLD)),
  known('penalty.monsterXpStart', '7.3', 'Laner without Smite: share of monster XP at the start', 0.5, 'ratio', n73(PENALTY_MONSTER)),
  known('penalty.monsterXpMax', '7.3', 'Laner without Smite: share of monster XP at most', 0.8, 'ratio', n73(PENALTY_MONSTER)),
  known('penalty.monsterXpMaxAt', '7.3', 'Laner without Smite: the most reached at', 720, 'seconds', n73(PENALTY_MONSTER)),
  known('monster.damageToSmiteUser', '7.3', 'Non-epic monsters\' damage to Smite users', 0.5, 'ratio',
    n73('[New] Non-epic monsters deal 50% damage to champions with Smite.')),
  known('monster.largeKillHealMin', '7.3', 'Large monster kill: heal at monster level 1', 100, 'hp',
    n73('[New] Killing a large monster restores 100–260 Health to the killer (scales with monster level, reaching the maximum at level 9).')),
  known('monster.largeKillHealMax', '7.3', 'Large monster kill: heal at monster level 9+', 260, 'hp',
    n73('[New] Killing a large monster restores 100–260 Health to the killer (scales with monster level, reaching the maximum at level 9).')),
]

/** Every jungle fact for every patch, in no particular order; `jungleFacts(patch)` picks the ones live on a patch. */
export const JUNGLE_FACTS: readonly JungleFact[] = [
  ...campFacts, ...epicFacts, ...mapFacts, ...stackAndSmiteFacts, ...penaltyFacts,
]
