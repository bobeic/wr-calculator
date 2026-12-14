// The jungle gold model: the best play is the one worth the most gold to the jungler. Every number comes in as an
// input (defaults: `jungleNumbers(patch)` in @wr-calc/data); the rules (respawns start on the kill, plate decay, the
// lane gold cut) are fixed here. Each answer carries its working, for the lessons to show.

export type CampId = 'blue' | 'red' | 'gromp' | 'krugs' | 'raptors' | 'wolves' | 'scuttle'

export interface JungleNumbers {
  camps: Record<CampId, { gold: number, respawn: number }>
  killGold: number
  /** Share of the kill gold for a lone assister. */
  assistSoloShare: number
  /** Share of the kill gold split between 2+ assisters. */
  assistSharedShare: number
  outerPlateGold: number
  innerPlateGold: number
  plateDecayStart: number
  plateDecayInterval: number
  plateDecayStep: number
  plateGoldMin: number
  heraldChargeGold: number
  laneGoldRatio: number
  laneGoldCut: number
  laneGoldEndsAt: number
}

export interface Step { label: string, formula: string, value: number }
export interface Worked { value: number, steps: Step[] }

const r1 = (n: number) => String(Math.round(n * 10) / 10)
const mmss = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`
const sum = (steps: Step[]) => steps.reduce((total, step) => total + step.value, 0)

/** Gold per minute from clearing `route` on cooldown: every camp taken the moment it respawns. */
export function farmWage(numbers: JungleNumbers, route: readonly CampId[]): Worked {
  // ponytail: assumes the route's clear and walking time fit inside the respawns, so camps, not you, set the pace.
  const steps = route.map((camp): Step => {
    const { gold, respawn } = numbers.camps[camp]
    return { label: camp, formula: `${gold} gold every ${mmss(respawn)} = ${gold} × 60 ÷ ${respawn}`, value: gold * 60 / respawn }
  })
  const value = sum(steps)
  return { value, steps: [...steps, { label: 'wage', formula: `${steps.map((s) => r1(s.value)).join(' + ')} = ${r1(value)} gold per minute`, value }] }
}

export interface CampTimer { camp: CampId, /** Seconds until it's up; 0 if it's up now. */ upIn: number }

/**
 * Farm gold lost by being away `seconds`: a respawn only starts on the kill, so each camp that is up (or comes up)
 * while you're away is taken late, and every later clear of it slides back by the same delay.
 */
export function campDelayCost(numbers: JungleNumbers, seconds: number, camps: readonly CampTimer[]): Worked {
  // ponytail: a quick upper bound. It prices the delay at the camp's on-cooldown rate (gold ÷ respawn) and assumes
  // you never catch up; a jungler who'd have waited for respawns anyway does. simulateJungle gives the real figure.
  const steps = camps.map(({ camp, upIn }): Step => {
    const { gold, respawn } = numbers.camps[camp]
    const delay = Math.max(0, seconds - upIn)
    return delay === 0
      ? { label: camp, formula: `back before it's up (${seconds}s away, up in ${upIn}s): nothing lost`, value: 0 }
      : { label: camp, formula: `${r1(delay)}s late × ${gold} gold ÷ ${respawn}s respawn`, value: delay * gold / respawn }
  })
  const value = sum(steps)
  return { value, steps: [...steps, { label: 'cost', formula: `${steps.map((s) => r1(s.value)).join(' + ')} = ${r1(value)} gold`, value }] }
}

/** Your gold from a kill: all of it, or your assist share (one assister, or an even split of the shared pool). */
export function killGoldToMe(numbers: JungleNumbers, role: 'kill' | 'assist', assisters = 1): Worked {
  if (role === 'kill') return { value: numbers.killGold, steps: [{ label: 'kill', formula: `${numbers.killGold} gold`, value: numbers.killGold }] }
  const value = assisters <= 1 ? numbers.killGold * numbers.assistSoloShare : numbers.killGold * numbers.assistSharedShare / assisters
  const formula = assisters <= 1
    ? `${numbers.killGold} × ${numbers.assistSoloShare * 100}% (only assister)`
    : `${numbers.killGold} × ${numbers.assistSharedShare * 100}% ÷ ${assisters} assisters`
  return { value, steps: [{ label: 'assist', formula: `${formula} = ${r1(value)} gold`, value }] }
}

/** Gold for one plate at a game time. Outer plates lose gold every interval from the decay start, down to a floor. */
export function plateGold(numbers: JungleNumbers, turret: 'outer' | 'inner', atSeconds: number): Worked {
  if (turret === 'inner') return { value: numbers.innerPlateGold, steps: [{ label: 'inner plate', formula: `${numbers.innerPlateGold} gold (no decay)`, value: numbers.innerPlateGold }] }
  // ponytail: the first drop lands at the decay start itself ("starting at 5:00"); on the sheet to check.
  const drops = atSeconds < numbers.plateDecayStart ? 0 : Math.floor((atSeconds - numbers.plateDecayStart) / numbers.plateDecayInterval) + 1
  const value = Math.max(numbers.plateGoldMin, numbers.outerPlateGold - drops * numbers.plateDecayStep)
  return { value, steps: [{
    label: 'outer plate',
    formula: `${numbers.outerPlateGold} − ${drops} drops × ${numbers.plateDecayStep} at ${mmss(atSeconds)}, floor ${numbers.plateGoldMin} = ${value} gold`,
    value,
  }] }
}

/** Gold from a summoned Herald: its charge, plus the plates it's expected to break. */
export function heraldGold(numbers: JungleNumbers, atSeconds: number, plates: number, turret: 'outer' | 'inner' = 'outer'): Worked {
  const plate = plateGold(numbers, turret, atSeconds)
  const value = numbers.heraldChargeGold + plates * plate.value
  return { value, steps: [...plate.steps, { label: 'herald', formula: `${numbers.heraldChargeGold} charge + ${plates} × ${plate.value} plates = ${value} gold`, value }] }
}

/** Share of lane gold a jungler keeps: the cut applies before its end time while lane gold is over the ratio of monster gold. */
export function laneGoldKept(numbers: JungleNumbers, atSeconds: number, laneGold: number, monsterGold: number): Worked {
  const cut = atSeconds < numbers.laneGoldEndsAt && laneGold > numbers.laneGoldRatio * monsterGold
  const value = cut ? numbers.laneGoldCut : 1
  const formula = cut
    ? `${laneGold} lane gold > ${numbers.laneGoldRatio * 100}% of ${monsterGold} monster gold before ${mmss(numbers.laneGoldEndsAt)}: keep ${value * 100}%`
    : `no cut: keep 100%`
  return { value, steps: [{ label: 'lane gold', formula, value }] }
}

export interface PlayGain { label: string, gold: number, /** Only happens if teammates follow up. */ needsTeam?: boolean }

export interface Play {
  /** Seconds away from your camps, there and back. */
  seconds: number
  camps: readonly CampTimer[]
  /** Your gold if it works. */
  gains: readonly PlayGain[]
  /** Chance teammates follow up, for gains that need them. Default 0.5. */
  followUpChance?: number
  /** Your extra loss if it fails (death gold, more camps lost). Default 0. */
  failCost?: number
  /** Your team's total gold if it works (information only). Default: your gold. */
  teamGold?: number
  /** The enemy team's gold change if it works: negative when they lose some, positive when they gain (a Dragon you give up). */
  enemyGold?: number
}

export interface PlayScore {
  ownGold: number
  cost: number
  /** The success chance the play needs to be worth it; above 1 means never. */
  breakEvenChance: number
  /** Our gain minus the enemy's: information only, never the score. */
  teamSwing: number
  /** The play loses the team gold overall even if it works: don't recommend it. */
  losesTeamGold: boolean
  steps: Step[]
}

/** Scores a play by your own gold: break-even chance = (cost + fail cost) ÷ (gold if it works + fail cost). */
export function scorePlay(numbers: JungleNumbers, play: Play): PlayScore {
  const followUp = play.followUpChance ?? 0.5
  const failCost = play.failCost ?? 0
  const gainSteps = play.gains.map((gain): Step => gain.needsTeam
    ? { label: gain.label, formula: `${r1(gain.gold)} × ${followUp * 100}% follow-up chance`, value: gain.gold * followUp }
    : { label: gain.label, formula: `${r1(gain.gold)} gold`, value: gain.gold })
  const ownGold = sum(gainSteps)
  const delay = campDelayCost(numbers, play.seconds, play.camps)
  const cost = delay.value
  const breakEvenChance = ownGold + failCost === 0 ? Infinity : (cost + failCost) / (ownGold + failCost)
  const teamSwing = (play.teamGold ?? play.gains.reduce((total, gain) => total + gain.gold, 0)) - (play.enemyGold ?? 0)
  return {
    ownGold, cost, breakEvenChance, teamSwing, losesTeamGold: teamSwing < 0,
    steps: [
      ...gainSteps,
      { label: 'gold if it works', formula: `${gainSteps.map((s) => r1(s.value)).join(' + ') || '0'} = ${r1(ownGold)} gold`, value: ownGold },
      ...delay.steps,
      {
        label: 'break-even',
        formula: failCost === 0
          ? `${r1(cost)} cost ÷ ${r1(ownGold)} gold = ${r1(breakEvenChance * 100)}% chance needed`
          : `(${r1(cost)} cost + ${r1(failCost)} if it fails) ÷ (${r1(ownGold)} + ${r1(failCost)}) = ${r1(breakEvenChance * 100)}% chance needed`,
        value: breakEvenChance,
      },
      { label: 'team swing', formula: `our team ${r1(teamSwing)} gold against the enemy (information only)`, value: teamSwing },
    ],
  }
}
