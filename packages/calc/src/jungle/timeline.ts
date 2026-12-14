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
}

export interface JunglePlan {
  /** Camps in clear order; after the last, back to the first. */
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
}

export interface TimelineEvent { at: number, label: string, gold: number, total: number }

export interface Timeline {
  events: TimelineEvent[]
  /** Seconds spent waiting at camps that weren't up yet. */
  waited: number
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
  let next = 0
  // ponytail: a fixed route order; a smarter jungler might skip a camp that's far from up. Add a greedy order if the
  // lessons need it.
  while (t < plan.end) {
    const play = plays[0]
    if (play !== undefined && play.afterClears <= clears) {
      plays.shift()
      t += play.seconds
      total += play.gold
      events.push({ at: t, label: play.label, gold: play.gold, total })
      continue
    }
    const camp = plan.route[next % plan.route.length]
    const arrive = t
    t = Math.max(t, upAt.get(camp)!)
    waited += t - arrive
    const seconds = plan.campSeconds[camp]
    if (seconds === undefined) throw new Error(`no clear time for ${camp}`)
    // ponytail: the gold lands, and the respawn starts, when you leave the camp; the kill is a few seconds earlier.
    t += seconds
    if (t > plan.end) break
    upAt.set(camp, t + numbers.camps[camp].respawn)
    total += numbers.camps[camp].gold
    clears += 1
    next += 1
    events.push({ at: t, label: camp, gold: numbers.camps[camp].gold, total })
  }
  const goldAt = (seconds: number) => events.filter((event) => event.at <= seconds).at(-1)?.total ?? 0
  return { events, waited, goldAt }
}

export interface MinuteComparison { minute: number, farm: number, withPlays: number, difference: number }

/** Gold by minute with the plan's plays against the same plan with none. */
export function compareWithFarming(numbers: JungleNumbers, plan: JunglePlan): MinuteComparison[] {
  const farm = simulateJungle(numbers, { ...plan, plays: [] })
  const withPlays = simulateJungle(numbers, plan)
  const rows: MinuteComparison[] = []
  for (let minute = Math.ceil(plan.start / 60); minute * 60 <= plan.end; minute += 1) {
    const f = farm.goldAt(minute * 60)
    const p = withPlays.goldAt(minute * 60)
    rows.push({ minute, farm: f, withPlays: p, difference: p - f })
  }
  return rows
}
