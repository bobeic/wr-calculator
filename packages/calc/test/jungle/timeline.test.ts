import { describe, expect, it } from 'vitest'
import { compareWithFarming, simulateJungle } from '../../src/jungle/timeline'
import type { JunglePlan } from '../../src/jungle/timeline'
import type { CampId, JungleNumbers } from '../../src/jungle/gold-model'

// The owner's estimates (2026-12-14) and route: Gromp, Blue, Wolves, Raptors, Red, Krugs, then Scuttle; six camps
// done by ~1:40 and Scuttle by ~2:00. Camp first spawns aren't known yet: 0:25 is assumed here.
const N: JungleNumbers = {
  camps: {
    blue: { gold: 100, respawn: 145 }, red: { gold: 100, respawn: 145 },
    gromp: { gold: 100, respawn: 110 }, krugs: { gold: 100, respawn: 110 },
    raptors: { gold: 100, respawn: 110 }, wolves: { gold: 100, respawn: 110 },
    scuttle: { gold: 85, respawn: 120 },
  },
  killGold: 300, assistSoloShare: 0.33, assistSharedShare: 0.5,
  outerPlateGold: 140, innerPlateGold: 120, plateDecayStart: 300, plateDecayInterval: 30, plateDecayStep: 10, plateGoldMin: 100,
  heraldChargeGold: 50, laneGoldRatio: 0.4, laneGoldCut: 0.5, laneGoldEndsAt: 720,
}
const ROUTE: CampId[] = ['gromp', 'blue', 'wolves', 'raptors', 'red', 'krugs', 'scuttle']
const each = (seconds: number, scuttle: number) =>
  Object.fromEntries(ROUTE.map((camp) => [camp, camp === 'scuttle' ? scuttle : seconds])) as Record<CampId, number>
const PLAN: JunglePlan = {
  route: ROUTE, start: 25, end: 600,
  campSeconds: each(12.5, 20),
  firstSpawn: { ...each(25, 95) },
}
const FIRST_BLOOD = { label: 'gank mid, first blood', afterClears: 3, seconds: 30, gold: 450 }

describe('simulateJungle', () => {
  it('clears the first route on time and waits for camps that are respawning', () => {
    const run = simulateJungle(N, PLAN)
    expect(run.events.slice(0, 7).map((e) => [e.label, e.at])).toEqual([
      ['gromp', 37.5], ['blue', 50], ['wolves', 62.5], ['raptors', 75], ['red', 87.5], ['krugs', 100], ['scuttle', 120],
    ])
    expect(run.goldAt(120)).toBe(685)
    // Back at Gromp at 2:00, but it's up at 37.5 + 110 = 147.5.
    expect(run.events[7]).toMatchObject({ label: 'gromp', at: 160 })
    expect(run.waited).toBeGreaterThan(0)
  })
})

describe('compareWithFarming', () => {
  it('3 camps into a first-blood gank: a camp or two late at times, never a camp lost for good', () => {
    const rows = compareWithFarming(N, { ...PLAN, end: 1500, plays: [FIRST_BLOOD] })
    expect(rows.find((r) => r.minute === 2)!.difference).toBe(450 - 100 - 85) // Krugs and Scuttle not taken yet
    const later = rows.filter((r) => r.minute >= 2).map((r) => r.difference)
    expect(Math.max(...later)).toBe(450)
    expect(Math.min(...later)).toBeGreaterThanOrEqual(250) // at worst two small camps behind
    expect(rows.at(-1)!.difference).toBe(450)
  })

  it('a slow clearer with no time to spare really loses camps to the same gank', () => {
    const slow = { ...PLAN, campSeconds: each(25, 30) }
    const rows = compareWithFarming(N, { ...slow, plays: [FIRST_BLOOD] })
    expect(simulateJungle(N, slow).waited).toBe(0)
    expect(rows.at(-1)!.difference).toBeLessThan(450)
  })
})
