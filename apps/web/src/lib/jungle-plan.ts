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

export const OUTCOMES = {
  firstBlood: 'First blood',
  kill: 'You get the kill',
  assist: 'You get the assist',
} as const
export type Outcome = keyof typeof OUTCOMES

/** The numbers a visitor can change. Defaults come from the jungle data. */
export interface PlannerNumbers {
  camps: Record<CampId, { gold: number, respawn: number }>
  killGold: number
  assistShare: number
  firstBloodGold: number
  recallSeconds: number
}

const GankSchema = z.object({
  after: z.number().int().min(0).max(30),
  seconds: z.number().min(5).max(120),
  outcome: z.enum(['firstBlood', 'kill', 'assist']),
}).strict()
const InvadeSchema = z.object({ camp: z.enum(CAMP_IDS), at: z.number().min(0).max(600) }).strict()
const CampOverrideSchema = z.object({ gold: z.number().min(0).max(1000), respawn: z.number().min(10).max(600) }).partial().strict()
const OverridesSchema = z.object({
  camps: z.record(z.enum(CAMP_IDS), CampOverrideSchema),
  killGold: z.number().min(0).max(2000),
  assistShare: z.number().min(0).max(1),
  firstBloodGold: z.number().min(0).max(2000),
  recallSeconds: z.number().min(0).max(120),
}).partial().strict()
export type Overrides = z.infer<typeof OverridesSchema>

export interface PlannerState {
  side: 'blue' | 'red'
  /** Game time the six camps are done. */
  sixDoneAt: number
  scuttleSeconds: number
  recall: boolean
  ganks: z.infer<typeof GankSchema>[]
  invades: z.infer<typeof InvadeSchema>[]
  overrides: Overrides
}

export const END = 360 // the owner's horizon: the first 6 minutes, before objectives change the game.

/** Owner's example: red side, Krugs, Red, Raptors, then a 30s first-blood gank mid; recall after the full clear. */
export const DEFAULT_STATE: PlannerState = {
  side: 'red', sixDoneAt: 95, scuttleSeconds: 20, recall: true,
  ganks: [{ after: 3, seconds: 30, outcome: 'firstBlood' }], invades: [], overrides: {},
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
  }
}

export function outcomeGold(numbers: PlannerNumbers, outcome: Outcome): number {
  if (outcome === 'firstBlood') return numbers.firstBloodGold
  return outcome === 'kill' ? numbers.killGold : Math.round(numbers.killGold * numbers.assistShare)
}

const gankLabel = (index: number) => `Gank ${index + 1}`

function planFor(state: PlannerState, numbers: PlannerNumbers, skipGank?: number): JunglePlan {
  const perCamp = Math.max(1, (state.sixDoneAt - FIRST_SPAWN.gromp) / 6)
  const plays: TimelinePlay[] = state.ganks.flatMap((gank, index) => index === skipGank ? [] : [{
    label: gankLabel(index), afterClears: gank.after, seconds: gank.seconds, gold: outcomeGold(numbers, gank.outcome),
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
export interface GankResult { label: string, gold: number, cost: number, breakEven: number }

export interface PlannerResult {
  plan: Timeline
  farm: Timeline
  planBlocks: Block[]
  farmBlocks: Block[]
  invades: { camp: CampId, at: number }[]
  ganks: GankResult[]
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

export function analysePlan(state: PlannerState): PlannerResult {
  const numbers = numbersFor(state.overrides)
  const engine = engineNumbers(numbers)
  const planInput = planFor(state, numbers)
  const farmInput = { ...planInput, plays: planInput.plays!.filter((play) => play.routine), enemyClears: [] }
  const plan = simulateJungle(engine, planInput)
  const farm = simulateJungle(engine, farmInput)
  // A gank's cost: the camp gold you'd have had by 6:00 without it, minus what you have with it.
  const ganks = state.ganks.map((gank, index): GankResult => {
    const without = simulateJungle(engine, planFor(state, numbers, index))
    const gold = outcomeGold(numbers, gank.outcome)
    const cost = Math.max(0, campGold(without, END) - campGold(plan, END))
    return { label: gankLabel(index), gold, cost, breakEven: gold === 0 ? Infinity : cost / gold }
  })
  return {
    plan, farm, ganks,
    planBlocks: blocksOf(plan, planInput),
    farmBlocks: blocksOf(farm, farmInput),
    invades: state.invades.filter((invade) => plan.events.some((e) => e.label === `enemy took ${invade.camp}` && e.at === invade.at)),
    byMinute: [1, 2, 3, 4, 5, 6].map((minute) => ({ minute, plan: plan.goldAt(minute * 60), farm: farm.goldAt(minute * 60) })),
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
