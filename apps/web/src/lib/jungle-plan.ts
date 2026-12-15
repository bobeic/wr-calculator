import { z } from 'zod'
import { simulateJungle } from '@wr-calc/calc'
import type { CampId, JungleNumbers, JunglePlan, Timeline, TimelinePlay } from '@wr-calc/calc'
import { CURRENT_PATCH, jungleFacts, jungleNumbers, jungleValue } from '@wr-calc/data'
import type { QueryParams } from './url-state'

// The jungle gold planner's state (all of it in the URL) and what it computes from it.

export const CAMP_NAMES: Record<CampId, string> = {
  gromp: 'Gromp', blue: 'Blue', wolves: 'Wolves', raptors: 'Raptors', red: 'Red', krugs: 'Krugs', scuttle: 'Scuttle',
}
/** The owner's standard first clears (2026-12-14): Scuttle last. */
const ROUTES = {
  blue: ['gromp', 'blue', 'wolves', 'raptors', 'red', 'krugs', 'scuttle'],
  red: ['krugs', 'red', 'raptors', 'wolves', 'blue', 'gromp', 'scuttle'],
} as const satisfies Record<string, readonly CampId[]>
export const CAMP_IDS = ROUTES.blue

/** The numbers a visitor can change. Defaults come from the jungle data. */
export interface PlannerNumbers {
  camps: Record<CampId, { gold: number, respawn: number }>
  killGold: number
  assistShare: number
  firstBloodGold: number
  recallSeconds: number
  /** Extra time lost when a gank gets you killed: death timer plus the walk back. */
  deathSeconds: number
}

const chance = z.number().int().min(0).max(100)
/** A gank: when, how long, and your guess at how it goes (percent; "nothing happens" is what's left). */
const GankSchema = z.object({
  after: z.number().int().min(0).max(30),
  seconds: z.number().min(5).max(120),
  firstBlood: z.boolean(),
  kill: chance,
  assist: chance,
  die: chance,
}).strict().refine((g) => g.kill + g.assist + g.die <= 100)
export type Gank = z.infer<typeof GankSchema>
const InvadeSchema = z.object({ camp: z.enum(CAMP_IDS), at: z.number().min(0).max(600) }).strict()
const CampOverrideSchema = z.object({ gold: z.number().min(0).max(1000), respawn: z.number().min(10).max(600) }).partial().strict()
const OverridesSchema = z.object({
  camps: z.record(z.enum(CAMP_IDS), CampOverrideSchema),
  killGold: z.number().min(0).max(2000),
  assistShare: z.number().min(0).max(1),
  firstBloodGold: z.number().min(0).max(2000),
  recallSeconds: z.number().min(0).max(120),
  deathSeconds: z.number().min(0).max(120),
}).partial().strict()
export type Overrides = z.infer<typeof OverridesSchema>

export interface PlannerState {
  side: 'blue' | 'red'
  /** Game time the six camps are done. */
  sixDoneAt: number
  scuttleSeconds: number
  recall: boolean
  ganks: Gank[]
  invades: z.infer<typeof InvadeSchema>[]
  overrides: Overrides
}

export const END = 360 // the owner's horizon: the first 6 minutes, before objectives change the game.

/**
 * Owner's example: red side, Krugs, Red, Raptors, then a 30s gank mid for first blood; recall after the full clear.
 * The chances are only a starting point for the visitor's own guess.
 */
export const DEFAULT_GANK: Gank = { after: 3, seconds: 30, firstBlood: true, kill: 40, assist: 20, die: 10 }
export const DEFAULT_STATE: PlannerState = {
  side: 'red', sixDoneAt: 95, scuttleSeconds: 20, recall: true, ganks: [DEFAULT_GANK], invades: [], overrides: {},
}

export const BASE = jungleNumbers(CURRENT_PATCH)
const value = (key: string) => {
  const found = jungleValue(CURRENT_PATCH, key)
  if (found === null) throw new Error(`jungle planner needs '${key}'`)
  return found
}
export const DEFAULT_NUMBERS: PlannerNumbers = {
  camps: BASE.numbers.camps,
  killGold: BASE.numbers.killGold,
  assistShare: BASE.numbers.assistSoloShare,
  firstBloodGold: value('map.firstBlood.gold'),
  recallSeconds: value('map.recall.channel') + value('map.recall.walkToJungle'),
  // ponytail: placeholder, not in the jungle data yet: ~15s early death timer + the 15s walk. Owner to check.
  deathSeconds: 30,
}
const FIRST_SPAWN = Object.fromEntries(CAMP_IDS.map((camp) => [camp, value(`camp.${camp}.firstSpawn`)])) as Record<CampId, number>

/** Where each default number comes from, for the labels: "your estimate", "patch notes 7.3", "measured". */
export function sourceOf(key: string): string {
  const fact = jungleFacts(CURRENT_PATCH).get(key)
  const kind = fact?.sources[0]?.kind
  if (kind === 'estimate') return 'owner\'s estimate'
  if (kind === 'measured') return 'measured in game'
  if (kind === 'patch-notes') return `patch notes ${fact!.since}`
  return kind === 'guide-site' ? 'guide site' : 'no source'
}

export function numbersFor(overrides: Overrides): PlannerNumbers {
  return {
    camps: Object.fromEntries(CAMP_IDS.map((camp) =>
      [camp, { ...DEFAULT_NUMBERS.camps[camp], ...overrides.camps?.[camp] }])) as PlannerNumbers['camps'],
    killGold: overrides.killGold ?? DEFAULT_NUMBERS.killGold,
    assistShare: overrides.assistShare ?? DEFAULT_NUMBERS.assistShare,
    firstBloodGold: overrides.firstBloodGold ?? DEFAULT_NUMBERS.firstBloodGold,
    recallSeconds: overrides.recallSeconds ?? DEFAULT_NUMBERS.recallSeconds,
    deathSeconds: overrides.deathSeconds ?? DEFAULT_NUMBERS.deathSeconds,
  }
}

/** What a gank's outcomes are worth to you, and its expected gold: kill and assist weighted by their chances. */
export function gankOdds(numbers: PlannerNumbers, gank: Gank) {
  const killGold = gank.firstBlood ? numbers.firstBloodGold : numbers.killGold
  const assistGold = Math.round(killGold * numbers.assistShare)
  return { killGold, assistGold, expected: (gank.kill * killGold + gank.assist * assistGold) / 100 }
}

const gankLabel = (index: number) => `Gank ${index + 1}`

/** The plan with ganks `dies` going wrong (no gold, away longer) and the rest paying their gold given you live. */
function planFor(state: PlannerState, numbers: PlannerNumbers, skipGank?: number, dies = new Set<number>()): JunglePlan {
  const perCamp = Math.max(1, (state.sixDoneAt - FIRST_SPAWN.gromp) / 6)
  const plays: TimelinePlay[] = state.ganks.flatMap((gank, index) => index === skipGank ? [] : [{
    label: gankLabel(index), afterClears: gank.after,
    seconds: gank.seconds + (dies.has(index) ? numbers.deathSeconds : 0),
    gold: dies.has(index) || gank.die === 100 ? 0 : gankOdds(numbers, gank).expected * 100 / (100 - gank.die),
  }])
  // Ganks listed first, so a gank and the recall after the same camp go gank, then recall.
  if (state.recall) plays.push({ label: 'Recall', afterClears: 7, seconds: numbers.recallSeconds, gold: 0, routine: true })
  return {
    route: ROUTES[state.side],
    campSeconds: Object.fromEntries(CAMP_IDS.map((camp) => [camp, camp === 'scuttle' ? state.scuttleSeconds : perCamp])),
    firstSpawn: FIRST_SPAWN,
    start: Math.min(...Object.values(FIRST_SPAWN)),
    end: END,
    plays,
    enemyClears: state.invades,
  }
}

const engineNumbers = (numbers: PlannerNumbers): JungleNumbers => ({ ...BASE.numbers, camps: numbers.camps })
const campGold = (run: Timeline, at: number) =>
  run.events.filter((event) => event.at <= at && event.label in CAMP_NAMES).reduce((sum, event) => sum + event.gold, 0)

export interface Block { kind: 'camp' | 'gank' | 'recall' | 'wait', label: string, start: number, end: number }
/** expected: kill and assist gold times their chances; cost: expected camp gold lost by 6:00; enemy: expected gold you give away by dying. */
export interface GankResult { label: string, expected: number, cost: number, net: number, enemy: number }

export interface PlannerResult {
  /** The plan if no gank goes wrong, for the timeline and the steps. */
  plan: Timeline
  farm: Timeline
  planBlocks: Block[]
  farmBlocks: Block[]
  invades: { camp: CampId, at: number }[]
  ganks: GankResult[]
  /** plan: expected over every way the ganks can go. */
  byMinute: { minute: number, plan: number, farm: number }[]
}

/** Camps, plays and waits as spans of game time, for the timeline. */
function blocksOf(run: Timeline, plan: JunglePlan): Block[] {
  const blocks: Block[] = []
  let cursor = plan.start
  for (const event of run.events) {
    if (event.label.startsWith('enemy took')) continue
    const play = plan.plays?.find((p) => p.label === event.label)
    const seconds = play?.seconds ?? plan.campSeconds[event.label as CampId] ?? 0
    const start = event.at - seconds
    if (start - cursor > 0.5) blocks.push({ kind: 'wait', label: 'Waiting', start: cursor, end: start })
    blocks.push({ kind: play === undefined ? 'camp' : play.routine ? 'recall' : 'gank', label: event.label, start, end: event.at })
    cursor = event.at
  }
  if (END - cursor > 0.5) {
    const waiting = run.atEnd.doing.startsWith('waiting')
    blocks.push({ kind: waiting ? 'wait' : 'camp', label: waiting ? 'Waiting' : run.atEnd.doing.replace('clearing ', ''), start: cursor, end: END })
  }
  return blocks
}

type Weighted = { weight: number, run: Timeline }[]
const expected = (runs: Weighted, of: (run: Timeline) => number) => runs.reduce((sum, { weight, run }) => sum + weight * of(run), 0)

/** Every mix of ganks that go wrong (you die) or don't, with its chance. ponytail: 2^ganks runs, fine up to the 6 allowed. */
function outcomes(state: PlannerState, numbers: PlannerNumbers, skipGank?: number): Weighted {
  const engine = engineNumbers(numbers)
  const indexes = state.ganks.map((_, i) => i).filter((i) => i !== skipGank)
  const runs: Weighted = []
  for (let mask = 0; mask < 1 << indexes.length; mask++) {
    const dies = new Set(indexes.filter((_, bit) => (mask >> bit) & 1))
    const weight = indexes.reduce((w, i) => w * (dies.has(i) ? state.ganks[i].die : 100 - state.ganks[i].die) / 100, 1)
    if (weight > 0) runs.push({ weight, run: simulateJungle(engine, planFor(state, numbers, skipGank, dies)) })
  }
  return runs
}

export function analysePlan(state: PlannerState): PlannerResult {
  const numbers = numbersFor(state.overrides)
  const engine = engineNumbers(numbers)
  const planInput = planFor(state, numbers)
  const farmInput = { ...planInput, plays: planInput.plays!.filter((play) => play.routine), enemyClears: [] }
  const plan = simulateJungle(engine, planInput)
  const farm = simulateJungle(engine, farmInput)
  const all = outcomes(state, numbers)
  const campsWithAll = expected(all, (run) => campGold(run, END))
  // A gank's cost: the camp gold you'd expect by 6:00 without it, minus what you expect with it.
  const ganks = state.ganks.map((gank, index): GankResult => {
    const { killGold, expected: gold } = gankOdds(numbers, gank)
    const cost = Math.max(0, expected(outcomes(state, numbers, index), (run) => campGold(run, END)) - campsWithAll)
    return { label: gankLabel(index), expected: gold, cost, net: gold - cost, enemy: gank.die * killGold / 100 }
  })
  return {
    plan, farm, ganks,
    planBlocks: blocksOf(plan, planInput),
    farmBlocks: blocksOf(farm, farmInput),
    invades: state.invades.filter((invade) => plan.events.some((e) => e.label === `enemy took ${invade.camp}` && e.at === invade.at)),
    byMinute: [1, 2, 3, 4, 5, 6].map((minute) => ({
      minute, plan: Math.round(expected(all, (run) => run.goldAt(minute * 60))), farm: farm.goldAt(minute * 60),
    })),
  }
}

export const mmss = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

// URL: short keys, JSON for the lists; anything invalid falls back to the default.
export function encodePlanner(state: PlannerState): string {
  const params = new URLSearchParams()
  params.set('side', state.side)
  params.set('six', String(state.sixDoneAt))
  params.set('scut', String(state.scuttleSeconds))
  params.set('recall', state.recall ? '1' : '0')
  params.set('ganks', JSON.stringify(state.ganks))
  if (state.invades.length > 0) params.set('inv', JSON.stringify(state.invades))
  if (Object.keys(state.overrides).length > 0) params.set('nums', JSON.stringify(state.overrides))
  return params.toString()
}

const json = (raw: string | null): unknown => {
  if (raw === null) return undefined
  try { return JSON.parse(raw) } catch { return undefined }
}
const numberIn = (raw: string | null, min: number, max: number, fallback: number) => {
  const parsed = raw === null ? NaN : Number(raw)
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : fallback
}

export function decodePlanner(params: QueryParams): PlannerState {
  if (params.get('side') === null) return DEFAULT_STATE
  const ganks = z.array(GankSchema).max(6).safeParse(json(params.get('ganks')))
  const invades = z.array(InvadeSchema).max(10).safeParse(json(params.get('inv')))
  const overrides = OverridesSchema.safeParse(json(params.get('nums')))
  return {
    side: params.get('side') === 'blue' ? 'blue' : 'red',
    sixDoneAt: numberIn(params.get('six'), 60, 300, DEFAULT_STATE.sixDoneAt),
    scuttleSeconds: numberIn(params.get('scut'), 5, 90, DEFAULT_STATE.scuttleSeconds),
    recall: params.get('recall') !== '0',
    ganks: ganks.success ? ganks.data : [],
    invades: invades.success ? invades.data : [],
    overrides: overrides.success ? overrides.data : {},
  }
}
