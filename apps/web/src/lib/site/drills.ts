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
  /** A short clip in apps/web/public/drills/ (served at /drills/clips/...), paused at `freeze` (seconds) for the question. */
  clip: { src: string, freeze: number, poster?: string }
  credit?: string
  lesson?: string
  tryHref?: string
  situation?: GuideSection
  options: { label: string, why: string, correct: boolean }[]
  why?: GuideSection
}

const DIR = join(process.cwd(), '..', '..', 'content', 'drills', 'jungle')
const SHOW_DRAFTS = process.env.NODE_ENV !== 'production'
/** Files in public/ don't get the base path from Next; links to them add it (as in art.ts). */
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? ''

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
  const clip = field('clip')
  if (clip === undefined || !/^[a-z0-9-]+\.(mp4|webm)$/.test(clip)) throw new Error(`drill ${slug}: needs clip: <name>.mp4 (a file in apps/web/public/drills/clips/)`)
  const poster = field('poster')
  const drill: Drill = {
    slug,
    title: /^# (.+)$/m.exec(head)?.[1].trim() ?? slug,
    summary: field('summary') ?? '',
    order: Number(field('order') ?? 99),
    draft: field('draft') !== 'false',
    clip: { src: `${BASE}/drills/clips/${clip}`, freeze: seconds(field('freeze') ?? '0'), ...(poster ? { poster: `${BASE}/drills/clips/${poster}` } : {}) },
    credit: field('credit'),
    lesson: field('lesson'),
    tryHref: field('try'),
    situation: section('situation'),
    options,
    why: section('why'),
  }
  // Author mistakes stop the build rather than ship a broken drill.
  if (options.length < 2 || options.filter((o) => o.correct).length !== 1) throw new Error(`drill ${slug}: needs 2+ options and exactly one [x]`)
  if (!(drill.clip.freeze > 0)) throw new Error(`drill ${slug}: needs freeze: m:ss, after the clip starts`)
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
