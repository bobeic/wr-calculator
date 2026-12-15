import { describe, expect, it } from 'vitest'
import { parseDrill } from '../src/lib/site/drills'

const source = `# Mid is pushed: what now?
summary: Three camps done.
clip: mid-pushed.mp4
freeze: 0:12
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
  it('reads the clip and freeze time, the options with the one answer, and the sections', () => {
    const drill = parseDrill('mid', source)
    expect(drill.clip).toEqual({ src: '/drills/clips/mid-pushed.mp4', freeze: 12 })
    expect(drill.options).toEqual([
      { correct: false, label: 'Take Wolves', why: 'the camp waits for you.' },
      { correct: true, label: 'Gank mid', why: 'their Flash is down.' },
    ])
    expect(drill).toMatchObject({ lesson: 'gank-or-farm', draft: true })
    expect(drill.situation?.blocks).toHaveLength(1)
    expect(drill.why?.blocks).toHaveLength(1)
  })

  it('refuses a drill without exactly one answer, a clip file, or a freeze time', () => {
    expect(() => parseDrill('x', source.replace('[x]', '[ ]'))).toThrow(/exactly one/)
    expect(() => parseDrill('x', source.replace('clip: mid-pushed.mp4', 'clip: https://youtu.be/x'))).toThrow(/clip/)
    expect(() => parseDrill('x', source.replace('freeze: 0:12\n', ''))).toThrow(/freeze/)
  })
})
