import { describe, expect, it } from 'vitest'
import { DEFAULT_GANK, DEFAULT_STATE, analysePlan, decodePlanner, encodePlanner } from '../src/lib/jungle-plan'
import type { Gank, PlannerState } from '../src/lib/jungle-plan'

const params = (query: string) => new URLSearchParams(query)
const sure: Gank = { ...DEFAULT_GANK, kill: 100, assist: 0, die: 0 }
const at6 = (state: PlannerState) => { const row = analysePlan(state).byMinute.at(-1)!; return row.plan - row.farm }

describe('jungle planner', () => {
  it('a sure first blood after 3 camps (owner\'s red-side example) ends 6:00 +350, the cost made up from waiting', () => {
    const result = analysePlan({ ...DEFAULT_STATE, ganks: [sure] })
    expect(at6({ ...DEFAULT_STATE, ganks: [sure] })).toBe(350)
    expect(result.ganks[0]).toMatchObject({ expected: 450, cost: 100, net: 350, enemy: 0 })
  })

  it('expected gold weighs kill, assist and nothing; a gank after the full clear with no recall costs nothing', () => {
    const gank: Gank = { after: 7, seconds: 45, firstBlood: true, kill: 40, assist: 20, die: 0 }
    const result = analysePlan({ ...DEFAULT_STATE, side: 'blue', recall: false, ganks: [gank] })
    expect(result.ganks[0].expected).toBeCloseTo(0.4 * 450 + 0.2 * 149, 9)
    expect(result.ganks[0].cost).toBe(0)
  })

  it('dying costs time and hands the enemy the kill; a 50% death is halfway between always and never', () => {
    const state = (die: number): PlannerState => ({ ...DEFAULT_STATE, ganks: [{ ...DEFAULT_GANK, kill: 0, assist: 0, die }] })
    const never = at6(state(0)), always = at6(state(100)), half = at6(state(50))
    expect(always).toBeLessThan(never)
    expect(half).toBe(Math.round((never + always) / 2))
    expect(analysePlan(state(100)).ganks[0].enemy).toBe(450)
  })

  it('blocks cover the timeline without overlaps, and invades show on the plan', () => {
    const result = analysePlan({ ...DEFAULT_STATE, side: 'blue', ganks: [{ ...sure, after: 7, seconds: 45 }], invades: [{ camp: 'gromp', at: 150 }] })
    for (const blocks of [result.planBlocks, result.farmBlocks]) {
      blocks.slice(1).forEach((block, i) => expect(block.start).toBeGreaterThanOrEqual(blocks[i].end - 1e-9))
      expect(blocks.at(-1)!.end).toBe(360)
    }
    expect(result.invades).toEqual([{ camp: 'gromp', at: 150 }])
    expect(result.planBlocks.some((block) => block.kind === 'recall')).toBe(true)
  })

  it('round-trips through the URL and ignores junk', () => {
    const state: PlannerState = { ...DEFAULT_STATE, side: 'blue', sixDoneAt: 110, invades: [{ camp: 'raptors', at: 170 }], overrides: { killGold: 280, deathSeconds: 25, camps: { gromp: { gold: 90 } } } }
    expect(decodePlanner(params(encodePlanner(state)))).toEqual(state)
    expect(decodePlanner(params(''))).toEqual(DEFAULT_STATE)
    const junk = decodePlanner(params('side=blue&six=9999&ganks=nope&nums={"killGold":-5}'))
    expect(junk).toMatchObject({ side: 'blue', sixDoneAt: 95, ganks: [], overrides: {} })
    const tooLikely = decodePlanner(params(`side=red&ganks=${JSON.stringify([{ ...DEFAULT_GANK, kill: 80, assist: 30 }])}`))
    expect(tooLikely.ganks).toEqual([])
  })
})
