import { describe, expect, it } from 'vitest'
import { campDelayCost, farmWage, heraldGold, killGoldToMe, laneGoldKept, plateGold, scorePlay } from '../../src/jungle/gold-model'
import type { CampTimer, JungleNumbers } from '../../src/jungle/gold-model'

// The owner's estimates (2026-12-14): camps 100 (Scuttle 85), buffs 2:25, small camps 1:50, Scuttle 2:00.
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
const ROUTE = ['blue', 'red', 'gromp', 'krugs', 'raptors', 'wolves'] as const
const allUp: CampTimer[] = ROUTE.map((camp) => ({ camp, upIn: 0 }))
const WAGE = 2 * 100 * 60 / 145 + 4 * 100 * 60 / 110 // ≈ 300.9

describe('farmWage', () => {
  it('adds each camp\'s gold per minute on cooldown, and shows it', () => {
    const wage = farmWage(N, ROUTE)
    expect(wage.value).toBeCloseTo(WAGE, 9)
    expect(wage.steps.at(-1)!.formula).toBe('41.4 + 41.4 + 54.5 + 54.5 + 54.5 + 54.5 = 300.9 gold per minute')
  })
})

describe('campDelayCost', () => {
  it('with every camp up, being away costs time × wage', () => {
    expect(campDelayCost(N, 30, allUp).value).toBeCloseTo(WAGE * 30 / 60, 9)
  })

  it('costs nothing for camps that are still respawning when you get back', () => {
    const down = ROUTE.map((camp) => ({ camp, upIn: 40 }))
    expect(campDelayCost(N, 30, down).value).toBe(0)
    expect(campDelayCost(N, 50, down).value).toBeCloseTo(WAGE * 10 / 60, 9)
  })
})

describe('kill gold', () => {
  it('splits assists', () => {
    expect(killGoldToMe(N, 'kill').value).toBe(300)
    expect(killGoldToMe(N, 'assist').value).toBeCloseTo(99, 9)
    expect(killGoldToMe(N, 'assist', 2).value).toBe(75)
  })
})

describe('plates and Herald', () => {
  it('decays outer plates from 5:00 to the floor', () => {
    expect([299, 300, 329, 330, 389, 390, 1200].map((t) => plateGold(N, 'outer', t).value)).toEqual([140, 130, 130, 120, 110, 100, 100])
    expect(plateGold(N, 'inner', 1200).value).toBe(120)
  })

  it('values a Herald as its charge plus the plates it breaks', () => {
    expect(heraldGold(N, 360, 3).value).toBe(50 + 3 * 110) // 6:00: three 10-gold drops
  })
})

describe('laneGoldKept', () => {
  it('halves lane gold over 40% of monster gold, until 12:00', () => {
    expect(laneGoldKept(N, 600, 300, 1000).value).toBe(1)
    expect(laneGoldKept(N, 600, 500, 1000).value).toBe(0.5)
    expect(laneGoldKept(N, 720, 500, 1000).value).toBe(1)
  })
})

describe('scorePlay', () => {
  it('a gank while camps are respawning is free: any chance is worth it', () => {
    const score = scorePlay(N, { seconds: 30, camps: ROUTE.map((camp) => ({ camp, upIn: 60 })), gains: [{ label: 'kill', gold: 300 }] })
    expect(score.cost).toBe(0)
    expect(score.breakEvenChance).toBe(0)
  })

  it('a 30s gank with every camp up needs half the kill gold back', () => {
    const score = scorePlay(N, { seconds: 30, camps: allUp, gains: [{ label: 'kill', gold: 300 }] })
    expect(score.breakEvenChance).toBeCloseTo(WAGE * 0.5 / 300, 9)
    expect(score.steps.find((s) => s.label === 'break-even')!.formula).toBe('150.5 cost ÷ 300 gold = 50.2% chance needed')
  })

  it('discounts gold that needs teammates, and prices failing', () => {
    const score = scorePlay(N, { seconds: 30, camps: allUp, gains: [{ label: 'kill', gold: 300, needsTeam: true }], failCost: 300 })
    expect(score.ownGold).toBe(150)
    expect(score.breakEvenChance).toBeCloseTo((WAGE * 0.5 + 300) / (150 + 300), 9)
  })

  it('shows the team swing and flags plays that lose the team gold', () => {
    const invade = scorePlay(N, { seconds: 20, camps: [], gains: [{ label: 'enemy wolves', gold: 100 }], enemyGold: -100 })
    expect(invade.teamSwing).toBe(200)
    expect(invade.losesTeamGold).toBe(false)
    const campOverDragon = scorePlay(N, { seconds: 20, camps: [], gains: [{ label: 'gromp', gold: 100 }], enemyGold: 300 })
    expect(campOverDragon.losesTeamGold).toBe(true)
  })

  it('a play with no gold is never worth it', () => {
    expect(scorePlay(N, { seconds: 10, camps: allUp, gains: [] }).breakEvenChance).toBe(Infinity)
  })
})
