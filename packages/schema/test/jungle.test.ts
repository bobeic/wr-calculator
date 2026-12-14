import { describe, expect, it } from 'vitest'
import { JungleFactSchema } from '../src/jungle'

const fact = { key: 'camp.blue.gold', since: '7.3', label: 'Blue', value: null, unit: 'gold', sources: [], verifiedInGame: false }
const measured = { kind: 'measured', date: '2026-12-20' }

describe('JungleFactSchema', () => {
  it('allows a blank with no source, not a value with none', () => {
    expect(JungleFactSchema.safeParse(fact).success).toBe(true)
    expect(JungleFactSchema.safeParse({ ...fact, value: 90 }).success).toBe(false)
  })

  it('only counts as verified with a measured source', () => {
    expect(JungleFactSchema.safeParse({ ...fact, value: 90, verifiedInGame: true,
      sources: [{ kind: 'patch-notes', date: '2026-09-21' }] }).success).toBe(false)
    expect(JungleFactSchema.safeParse({ ...fact, value: 90, verifiedInGame: true, sources: [measured] }).success).toBe(true)
  })
})
