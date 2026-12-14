import type { CampId, JungleNumbers } from './gold-model'

// A jungler's game, second by second: follow the route, wait at a camp that isn't up yet, and step away for plays
// (ganks, recalls). Run once with the plays and once without, and the difference is what the plays really cost or
// earned by each minute, catch-up included: delayed camps are still taken, just later.

export interface TimelinePlay {
  label: string
  /** The play starts once this many camps have been cleared in total. */
  afterClears: number
  /** Seconds from leaving the jungle until you're back at your next camp. */
  seconds: number
  /** Your expected gold from it (0 for a recall). */
  gold: number
  /** Part of your routine (a recall): kept in the pure-farm line too, so it isn't counted as the play's cost. */
  routine?: boolean
}

export interface JunglePlan {
  /** Your camps, in the order you'd take them when several are up (the first clear's order). */
  route: readonly CampId[]
  /** Seconds from reaching a camp until reaching the next one: the clear plus the walk. */
  campSeconds: Partial<Record<CampId, number>>
  /** Game time each camp first spawns. */
  firstSpawn: Partial<Record<CampId, number>>
  /** Game time you're at your first camp. */
  start: number
  /** Game time the simulation ends. */
  end: number
  plays?: readonly TimelinePlay[]
  /** Invades: the enemy takes the camp at that time if it's up (its gold is theirs, its respawn starts then). */
  enemyClears?: readonly { camp: CampId, at: number }[]
}

export interface TimelineEvent { at: number, label: string, gold: number, total: number }

export interface Timeline {
  events: TimelineEvent[]
  /** Seconds spent waiting at camps that weren't up yet. */
  waited: number
  /** Gold the enemy took from your camps. */
  enemyGold: number
  /** Where you are at the end, and when each camp is (or was) up. */
  atEnd: { doing: string, upAt: Record<CampId, number> }
  /** Total gold (camps and plays, no passive gold) at a game time. */
  goldAt: (seconds: number) => number
}

export function simulateJungle(numbers: JungleNumbers, plan: JunglePlan): Timeline {
  const upAt = new Map<CampId, number>(plan.route.map((camp) => [camp, plan.firstSpawn[camp] ?? plan.start]))
  const plays = [...(plan.plays ?? [])].sort((a, b) => a.afterClears - b.afterClears)
  const events: TimelineEvent[] = []
  let t = plan.start
  let total = 0
  let clears = 0
  let waited = 0
  let enemyGold = 0
  const invades = [...(plan.enemyClears ?? [])].sort((a, b) => a.at - b.at)
  // Invades up to a time: a camp that's up then is theirs.
  const invadeUntil = (time: number) => {
    while (invades.length > 0 && invades[0].at <= time) {
      const { camp, at } = invades.shift()!
      if (!upAt.has(camp) || upAt.get(camp)! > at) continue
      upAt.set(camp, at + numbers.camps[camp].respawn)
      enemyGold += numbers.camps[camp].gold
      events.push({ at, label: `enemy took ${camp}`, gold: 0, total })
    }
  }
  // Next camp: the one up soonest, ties in route order. From the owner's first clear (Gromp, Blue, Wolves, Raptors,
  // Red, Krugs) that gives his second: Gromp, Wolves, Raptors, Blue, then Krugs and Red.
  // ponytail: ignores walking distance between camps (it's inside campSeconds) and assumes you know about invades.
  const nextCamp = () => plan.route.reduce((best, camp) => upAt.get(camp)! < upAt.get(best)! ? camp : best)
  let doing = ''
  while (t < plan.end) {
    const play = plays[0]
    if (play !== undefined && play.afterClears <= clears) {
      plays.shift()
      t += play.seconds
      total += play.gold
      events.push({ at: t, label: play.label, gold: play.gold, total })
      doing = t > plan.end ? `away: ${play.label}` : `back from: ${play.label}`
      continue
    }
    const arrive = t
    invadeUntil(arrive)
    const camp = nextCamp()
    const seconds = plan.campSeconds[camp]
    if (seconds === undefined) throw new Error(`no clear time for ${camp}`)
    const start = Math.max(t, upAt.get(camp)!)
    waited += Math.min(start, plan.end) - arrive
    if (start >= plan.end) { doing = `waiting for ${camp}`; break }
    // ponytail: the gold lands, and the respawn starts, when you leave the camp; the kill is a few seconds earlier.
    t = start + seconds
    if (t > plan.end) { doing = `clearing ${camp}`; break }
    doing = `just took ${camp}`
    upAt.set(camp, t + numbers.camps[camp].respawn)
    total += numbers.camps[camp].gold
    clears += 1
    events.push({ at: t, label: camp, gold: numbers.camps[camp].gold, total })
  }
  invadeUntil(plan.end)
  // Invades are logged when you next reach a camp, so put events in time order before the running totals.
  events.sort((a, b) => a.at - b.at)
  let running = 0
  for (const event of events) event.total = running += event.gold
  const goldAt = (seconds: number) => events.filter((event) => event.at <= seconds).at(-1)?.total ?? 0
  return { events, waited, enemyGold, goldAt, atEnd: { doing, upAt: Object.fromEntries(upAt) as Record<CampId, number> } }
}

export interface MinuteComparison { minute: number, farm: number, withPlays: number, difference: number }

/** Gold by minute with the plan's plays and invades against undisturbed farming (routine recalls only, no invades). */
export function compareWithFarming(numbers: JungleNumbers, plan: JunglePlan): MinuteComparison[] {
  const farm = simulateJungle(numbers, { ...plan, plays: (plan.plays ?? []).filter((play) => play.routine), enemyClears: [] })
  const withPlays = simulateJungle(numbers, plan)
  const rows: MinuteComparison[] = []
  for (let minute = Math.ceil(plan.start / 60); minute * 60 <= plan.end; minute += 1) {
    const f = farm.goldAt(minute * 60)
    const p = withPlays.goldAt(minute * 60)
    rows.push({ minute, farm: f, withPlays: p, difference: p - f })
  }
  return rows
}
