import { describe, expect, it } from 'vitest'
import { DEFAULT_STATE, analysePlan, decodePlanner, encodePlanner } from '../src/lib/jungle-plan'
import type { PlannerState } from '../src/lib/jungle-plan'

const params = (query: string) => new URLSearchParams(query)

describe('jungle planner', () => {
  it('the default (owner\'s red-side example) ends 6:00 ahead of farming, the gank\'s cost made up from waiting time', () => {
    const result = analysePlan(DEFAULT_STATE)
    const at6 = result.byMinute.at(-1)!
    expect(at6.plan - at6.farm).toBe(350)
    expect(result.ganks).toHaveLength(1)
    expect(result.ganks[0].gold).toBe(450)
    expect(result.ganks[0].cost).toBe(100)
    expect(result.ganks[0].breakEven).toBeCloseTo(100 / 450, 9)
  })

  it('a gank after the full clear with no recall costs nothing', () => {
    const state: PlannerState = { ...DEFAULT_STATE, side: 'blue', recall: false, ganks: [{ after: 7, seconds: 45, outcome: 'firstBlood' }] }
    const result = analysePlan(state)
    expect(result.ganks[0].cost).toBe(0)
    expect(result.byMinute.at(-1)!.plan - result.byMinute.at(-1)!.farm).toBe(450)
  })

  it('blocks cover the timeline without overlaps, and invades show on the plan', () => {
    const result = analysePlan({ ...DEFAULT_STATE, side: 'blue', ganks: [{ after: 7, seconds: 45, outcome: 'kill' }], invades: [{ camp: 'gromp', at: 150 }] })
    for (const blocks of [result.planBlocks, result.farmBlocks]) {
      blocks.slice(1).forEach((block, i) => expect(block.start).toBeGreaterThanOrEqual(blocks[i].end - 1e-9))
      expect(blocks.at(-1)!.end).toBe(360)
    }
    expect(result.invades).toEqual([{ camp: 'gromp', at: 150 }])
    expect(result.planBlocks.some((block) => block.kind === 'recall')).toBe(true)
  })

  it('round-trips through the URL and ignores junk', () => {
    const state: PlannerState = { ...DEFAULT_STATE, side: 'blue', sixDoneAt: 110, invades: [{ camp: 'raptors', at: 170 }], overrides: { killGold: 280, camps: { gromp: { gold: 90 } } } }
    expect(decodePlanner(params(encodePlanner(state)))).toEqual(state)
    expect(decodePlanner(params(''))).toEqual(DEFAULT_STATE)
    const junk = decodePlanner(params('side=blue&six=9999&ganks=nope&nums={"killGold":-5}'))
    expect(junk).toMatchObject({ side: 'blue', sixDoneAt: 95, ganks: [], overrides: {} })
  })
})
