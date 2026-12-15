import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseGuide } from './guides'
import type { GuideSection } from './guides'

/** A "what would you do?" drill from content/drills/jungle/<slug>.md (format in that folder's README). */
export interface Drill {
  slug: string
  title: string
  summary: string
  order: number
  draft: boolean
  /** YouTube video id, played from `start` to `freeze`, then after the answer from `freeze` to `reveal`. */
  video?: { id: string, start: number, freeze: number, reveal?: number }
  credit?: string
  lesson?: string
  tryHref?: string
  situation?: GuideSection
  options: { label: string, why: string, correct: boolean }[]
  why?: GuideSection
}

const DIR = join(process.cwd(), '..', '..', 'content', 'drills', 'jungle')
const SHOW_DRAFTS = process.env.NODE_ENV !== 'production'

/** "1:32" or "92" to seconds. */
const seconds = (raw: string) => raw.split(':').reduce((sum, part) => sum * 60 + Number(part), 0)

export function parseDrill(slug: string, source: string): Drill {
  const head = source.split(/^## /m)[0]
  const field = (key: string) => new RegExp(`^${key}:\\s*(.+)$`, 'm').exec(head)?.[1].trim()
  const { sections } = parseGuide(source)
  const section = (title: string) => sections.find((s) => s.title.toLowerCase() === title)
  const optionsText = /^## Options\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(source)?.[1] ?? ''
  const options = [...optionsText.matchAll(/^- \[( |x)\] ([^:\n]+):?\s*(.*)$/gm)]
    .map((m) => ({ correct: m[1] === 'x', label: m[2].trim(), why: m[3].trim() }))
  const id = field('video')
  const drill: Drill = {
    slug,
    title: /^# (.+)$/m.exec(head)?.[1].trim() ?? slug,
    summary: field('summary') ?? '',
    order: Number(field('order') ?? 99),
    draft: field('draft') !== 'false',
    video: id === undefined ? undefined : {
      id, start: seconds(field('start') ?? '0'), freeze: seconds(field('freeze') ?? '0'),
      reveal: field('reveal') === undefined ? undefined : seconds(field('reveal')!),
    },
    credit: field('credit'),
    lesson: field('lesson'),
    tryHref: field('try'),
    situation: section('situation'),
    options,
    why: section('why'),
  }
  // Author mistakes stop the build rather than ship a broken drill.
  if (options.length < 2 || options.filter((o) => o.correct).length !== 1) throw new Error(`drill ${slug}: needs 2+ options and exactly one [x]`)
  if (drill.video && !(drill.video.start < drill.video.freeze && (drill.video.reveal ?? Infinity) > drill.video.freeze)) throw new Error(`drill ${slug}: needs start < freeze < reveal`)
  return drill
}

export function loadDrills(): Drill[] {
  if (!existsSync(DIR)) return []
  return readdirSync(DIR)
    .filter((file) => /^[a-z0-9-]+\.md$/.test(file))
    .map((file) => parseDrill(file.slice(0, -3), readFileSync(join(DIR, file), 'utf8')))
    .filter((drill) => SHOW_DRAFTS || !drill.draft)
    .sort((a, b) => a.order - b.order)
}

export const drillHref = (slug: string) => `/drills/jungle/${slug}/`
