import { describe, expect, it } from 'vitest'
import { JungleFactSchema } from '@wr-calc/schema'
import { JUNGLE_FACTS, comparePatches, jungleFacts, jungleNumbers, jungleValue, renderJungleSheet } from '../src/jungle'

describe('jungle facts', () => {
  it('all parse, and no key appears twice on one patch', () => {
    for (const fact of JUNGLE_FACTS) JungleFactSchema.parse(fact)
    const ids = JUNGLE_FACTS.map((fact) => `${fact.key}@${fact.since}`)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('orders patches', () => {
    expect(['7.4', '7.3h', '7.10', '7.3', '7.3a'].sort(comparePatches)).toEqual(['7.3', '7.3a', '7.3h', '7.4', '7.10'])
  })

  it('picks the newest fact not after the patch', () => {
    expect(jungleValue('7.3', 'stack.gold')).toBe(45)
    expect(jungleValue('7.3e', 'stack.gold')).toBe(45)
    expect(jungleValue('7.3h', 'stack.gold')).toBe(30)
    expect(jungleValue('7.3', 'smite.burnMin')).toBe(30)
    expect(jungleValue('7.3a', 'smite.burnMin')).toBe(22)
    expect(jungleValue('7.3h', 'smite.burnMin')).toBe(18)
    expect(jungleValue('7.3h', 'camp.blue.respawn')).toBe(145)
    expect(jungleValue('7.3h', 'camp.blue.xp')).toBeNull()
    expect(jungleValue('7.3h', 'camp.scuttle.gold')).toBe(85)
    expect(jungleValue('7.3h', 'camp.scuttle.firstSpawn')).toBe(95)
    expect(jungleValue('7.3h', 'epic.baron.firstSpawn')).toBe(660)
    expect(() => jungleValue('7.3h', 'camp.nope.gold')).toThrow()
  })

  it('every key is live from 7.3 on', () => {
    const keys = new Set(JUNGLE_FACTS.map((fact) => fact.key))
    expect(jungleFacts('7.3').size).toBe(keys.size - [...keys].filter((key) => key.startsWith('bounty.')).length)
  })
})

describe('jungle measurement sheet', () => {
  const sheet = renderJungleSheet('7.3h')

  it('lists every live fact once, blanks marked to measure', () => {
    const facts = [...jungleFacts('7.3h').values()].filter((fact) => !fact.verifiedInGame)
    for (const fact of facts) expect(sheet).toContain(fact.label.replaceAll('|', '\\|'))
    const rows = sheet.split('\n').filter((line) => line.startsWith('| [ ]'))
    expect(rows).toHaveLength(facts.length)
    expect(rows.filter((row) => row.includes('**measure**'))).toHaveLength(facts.filter((fact) => fact.value === null).length)
  })

  it('formats times, ratios and the patch a value came from', () => {
    expect(sheet).toMatch(/Outer plate gold starts to decay at \| 5:00 \| notes 7\.3 \|/)
    expect(sheet).not.toContain('Rift Scuttler: first spawn')
    expect(sheet).toMatch(/Gold for spending a stack on a camp \(Conservation\).*\| 30 gold \| notes 7\.3f \|/)
    expect(sheet).toMatch(/\| 90% \| notes 7\.3 \|/)
  })
})

describe('jungleNumbers', () => {
  it('builds the gold model\'s defaults and lists what is unverified', () => {
    const { numbers, unverified } = jungleNumbers('7.3h')
    expect(numbers.camps.scuttle).toEqual({ gold: 85, respawn: 120 })
    expect(numbers.camps.blue.respawn).toBe(145)
    expect(numbers.plateDecayInterval).toBe(30)
    expect(unverified).toContain('camp.blue.gold')
    expect(unverified).toContain('turret.outer.plateGold')
  })
})
