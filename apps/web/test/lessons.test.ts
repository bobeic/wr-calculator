import { describe, expect, it } from 'vitest'
import { parseLesson } from '../src/lib/site/lessons'

describe('lessons', () => {
  it('reads the head fields, pulls out Remember, and is a draft unless it says draft: false', () => {
    const lesson = parseLesson('gold', '# Where gold comes from\nsummary: Camps first.\norder: 1\ntry: /jungle/\n\n## Remember\n**Camps.**\n\n## Why\nText.\n')
    expect(lesson).toMatchObject({ title: 'Where gold comes from', summary: 'Camps first.', order: 1, draft: true, tryHref: '/jungle/' })
    expect(lesson.remember?.blocks).toHaveLength(1)
    expect(lesson.sections.map((s) => s.title)).toEqual(['Why'])
    expect(parseLesson('x', '# X\ndraft: false\n').draft).toBe(false)
  })
})
