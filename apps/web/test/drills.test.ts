import { describe, expect, it } from 'vitest'
import { parseDrill } from '../src/lib/site/drills'

const source = `# Mid is pushed: what now?
summary: Three camps done.
video: abc123
start: 1:05
freeze: 1:32
reveal: 1:50
lesson: gank-or-farm

## Situation
Red side, 1:32.

## Options
- [ ] Take Wolves: the camp waits for you.
- [x] Gank mid: their Flash is down.

## Why
Because **Flash**.
`

describe('drills', () => {
  it('reads the video times, the options with the one answer, and the sections', () => {
    const drill = parseDrill('mid', source)
    expect(drill.video).toEqual({ id: 'abc123', start: 65, freeze: 92, reveal: 110 })
    expect(drill.options).toEqual([
      { correct: false, label: 'Take Wolves', why: 'the camp waits for you.' },
      { correct: true, label: 'Gank mid', why: 'their Flash is down.' },
    ])
    expect(drill).toMatchObject({ lesson: 'gank-or-farm', draft: true })
    expect(drill.situation?.blocks).toHaveLength(1)
    expect(drill.why?.blocks).toHaveLength(1)
  })

  it('refuses a drill without exactly one answer, or with times out of order', () => {
    expect(() => parseDrill('x', source.replace('[x]', '[ ]'))).toThrow(/exactly one/)
    expect(() => parseDrill('x', source.replace('freeze: 1:32', 'freeze: 0:30'))).toThrow(/start < freeze/)
  })
})
