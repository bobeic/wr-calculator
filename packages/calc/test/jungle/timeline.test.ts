import { describe, expect, it } from 'vitest'
import { compareWithFarming, simulateJungle } from '../../src/jungle/timeline'
import type { JunglePlan } from '../../src/jungle/timeline'
import type { CampId, JungleNumbers } from '../../src/jungle/gold-model'

// The owner's estimates (2026-12-14) and route: Gromp, Blue, Wolves, Raptors, Red, Krugs, then Scuttle; six camps
// done by ~1:40 and Scuttle by ~2:00. Camps first spawn at 0:20, Scuttle at 1:35.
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
  route: ROUTE, start: 20, end: 360,
  campSeconds: each(12.5, 20),
  firstSpawn: { ...each(20, 95) },
}
// Owner: 3 camps into mid usually follows a red-side start: Krugs, Red, Raptors, gank.
const RED_SIDE: JunglePlan = { ...PLAN, route: ['krugs', 'red', 'raptors', 'wolves', 'blue', 'gromp', 'scuttle'] }
const FIRST_BLOOD = { label: 'gank mid, first blood', afterClears: 3, seconds: 30, gold: 450 }
// Full clear and Scuttle, then a 45s gank; the enemy jungler takes your Gromp at 2:30, just after it respawns.
const AFTER_FULL_CLEAR = { label: 'gank mid, first blood', afterClears: 7, seconds: 45, gold: 450 }
const GROMP_INVADED = [{ camp: 'gromp' as const, at: 150 }]

describe('simulateJungle', () => {
  it('clears the first route on time and waits for camps that are respawning', () => {
    const run = simulateJungle(N, PLAN)
    expect(run.events.slice(0, 7).map((e) => [e.label, e.at])).toEqual([
      ['gromp', 32.5], ['blue', 45], ['wolves', 57.5], ['raptors', 70], ['red', 82.5], ['krugs', 95], ['scuttle', 115],
    ])
    expect(run.goldAt(120)).toBe(685)
    // Back at Gromp at 1:55, but it's up at 32.5 + 110 = 2:22.5.
    expect(run.events[7]).toMatchObject({ label: 'gromp', at: 155 })
    expect(run.waited).toBeGreaterThan(0)
  })

  it('takes the camp that is up soonest: the owner\'s second clear', () => {
    expect(simulateJungle(N, PLAN).events.slice(7, 13).map((e) => e.label)).toEqual(['gromp', 'wolves', 'raptors', 'blue', 'krugs', 'red'])
  })

  it('an invade takes a camp that is up, and you skip it', () => {
    const run = simulateJungle(N, { ...PLAN, plays: [AFTER_FULL_CLEAR], enemyClears: GROMP_INVADED })
    expect(run.enemyGold).toBe(100)
    expect(run.events.map((e) => e.label).slice(7, 10)).toEqual(['enemy took gromp', 'gank mid, first blood', 'wolves'])
    expect(run.events.map((e) => e.total)).toEqual([...run.events.map((e) => e.total)].sort((a, b) => a - b))
  })

  it('an invade on a camp you already took finds nothing', () => {
    expect(simulateJungle(N, { ...PLAN, enemyClears: [{ camp: 'gromp', at: 60 }] }).enemyGold).toBe(0)
  })
})

describe('compareWithFarming (first 6 minutes)', () => {
  const differences = (plan: JunglePlan) => compareWithFarming(N, plan).map((r) => r.difference)

  it('red side, 3 camps into a first-blood gank: a camp or two late at times, the full 450 ahead at 6:00', () => {
    expect(differences({ ...RED_SIDE, plays: [FIRST_BLOOD] })).toEqual([0, 265, 450, 250, 350, 450])
    // Part of the 30s away came out of time spent waiting for respawns.
    expect(simulateJungle(N, { ...RED_SIDE, plays: [FIRST_BLOOD] }).waited).toBeLessThan(simulateJungle(N, RED_SIDE).waited)
  })

  it('full clear, then a 45s gank: free, the full 450 ahead from 4:00', () => {
    expect(differences({ ...PLAN, plays: [AFTER_FULL_CLEAR] })).toEqual([0, 0, 350, 450, 450, 450])
  })

  it('the same gank while the enemy takes your Gromp at 2:30: 100 less', () => {
    expect(differences({ ...PLAN, plays: [AFTER_FULL_CLEAR], enemyClears: GROMP_INVADED })).toEqual([0, 0, 350, 350, 350, 350])
  })

  it('a slow clearer with no time to spare loses a camp to the same gank', () => {
    const slow = { ...RED_SIDE, campSeconds: each(25, 30) }
    expect(simulateJungle(N, slow).waited).toBe(0)
    expect(differences({ ...slow, plays: [FIRST_BLOOD] }).at(-1)).toBe(350)
  })
})

describe('recalls and the end state', () => {
  const RECALL = { label: 'recall', afterClears: 7, seconds: 6 + 15, gold: 0, routine: true } // owner: channel + walk

  it('a routine recall stays in the pure-farm line, so only the gank is compared', () => {
    const rows = compareWithFarming(N, { ...PLAN, plays: [RECALL] })
    expect(rows.every((r) => r.difference === 0)).toBe(true)
  })

  it('says where you are at the end and when each camp is up', () => {
    const run = simulateJungle(N, { ...PLAN, end: 115 })
    expect(run.atEnd.doing).toBe('just took scuttle')
    expect(run.atEnd.upAt.gromp).toBe(32.5 + 110)
    expect(simulateJungle(N, { ...PLAN, end: 140 }).atEnd.doing).toBe('waiting for gromp')
    expect(simulateJungle(N, { ...PLAN, end: 40 }).atEnd.doing).toBe('clearing blue')
    expect(simulateJungle(N, { ...PLAN, end: 140, plays: [{ ...RECALL, seconds: 60 }] }).atEnd.doing).toBe('away: recall')
  })
})
