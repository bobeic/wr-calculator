import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseGuide } from './guides'
import type { GuideSection } from './guides'

/** A lesson from content/lessons/jungle/<slug>.md (format in that folder's README). */
export interface Lesson {
  slug: string
  title: string
  summary: string
  order: number
  draft: boolean
  /** A planner link set up for this lesson, if any. */
  tryHref?: string
  /** The "one thing to remember" box (the `## Remember` section). */
  remember?: GuideSection
  sections: GuideSection[]
}

const DIR = join(process.cwd(), '..', '..', 'content', 'lessons', 'jungle')
/** Drafts show in `next dev` only, so nothing goes live before the owner approves it. */
const SHOW_DRAFTS = process.env.NODE_ENV !== 'production'

export function parseLesson(slug: string, source: string): Lesson {
  const head = source.split(/^## /m)[0]
  const field = (key: string) => new RegExp(`^${key}:\\s*(.+)$`, 'm').exec(head)?.[1].trim()
  const { sections } = parseGuide(source)
  return {
    slug,
    title: /^# (.+)$/m.exec(head)?.[1].trim() ?? slug,
    summary: field('summary') ?? '',
    order: Number(field('order') ?? 99),
    draft: field('draft') !== 'false',
    tryHref: field('try'),
    remember: sections.find((s) => s.title.toLowerCase() === 'remember'),
    sections: sections.filter((s) => s.title.toLowerCase() !== 'remember'),
  }
}

/** Every lesson the build should show, in order. Server-only (build time). */
export function loadLessons(): Lesson[] {
  if (!existsSync(DIR)) return []
  return readdirSync(DIR)
    .filter((file) => /^[a-z0-9-]+\.md$/.test(file))
    .map((file) => parseLesson(file.slice(0, -3), readFileSync(join(DIR, file), 'utf8')))
    .filter((lesson) => SHOW_DRAFTS || !lesson.draft)
    .sort((a, b) => a.order - b.order)
}

export const lessonHref = (slug: string) => `/learn/jungle/${slug}/`
