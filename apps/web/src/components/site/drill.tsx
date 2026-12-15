'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { GuideSection } from '../../lib/site/guides'
import type { Drill } from '../../lib/site/drills'
import { Text } from './guide'

function Blocks({ section }: { section: GuideSection }) {
  return section.blocks.map((block, index) => (block.kind === 'p'
    ? <p key={index}><Text text={block.text} /></p>
    : <ul key={index}>{block.items.map((item, i) => <li key={i}><Text text={item} /></li>)}</ul>))
}

/** YouTube's own player, from `start` to `end` (seconds). Privacy-enhanced domain; nothing is copied or hosted here. */
function Clip({ id, start, end, title }: { id: string, start: number, end?: number, title: string }) {
  const query = new URLSearchParams({ start: String(start), rel: '0', modestbranding: '1' })
  if (end !== undefined) query.set('end', String(end))
  return (
    <div className="drill-video">
      <iframe src={`https://www.youtube-nocookie.com/embed/${id}?${query}`} title={title} loading="lazy"
        allow="encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" />
    </div>
  )
}

/** A "what would you do?" drill: the game up to the decision, your pick, then the call, the reasoning and what happened. */
export function DrillView({ drill, lesson }: { drill: Drill, lesson?: { href: string, title: string } }) {
  const [picked, setPicked] = useState<number | null>(null)
  const answered = picked !== null
  return (
    <article className="lesson drill">
      <p className="lesson-back"><Link href="/drills/jungle/">Jungle drills</Link></p>
      <h1>{drill.title}</h1>
      {drill.summary && <p className="lesson-lede">{drill.summary}</p>}
      {drill.draft && <p className="lesson-draft">Draft: only visible in development until it&apos;s approved.</p>}
      {drill.video && (answered
        ? <Clip id={drill.video.id} start={drill.video.freeze} end={drill.video.reveal} title="What happened next" />
        : <Clip id={drill.video.id} start={drill.video.start} end={drill.video.freeze} title="The game, up to the decision" />)}
      {drill.credit && <p className="note">Footage: {drill.credit}</p>}
      {drill.situation && <section className="lesson-section"><h2>The situation</h2><Blocks section={drill.situation} /></section>}

      <section className="lesson-section" aria-labelledby="drill-ask">
        <h2 id="drill-ask">What would you do?</h2>
        <ul className="drill-options">
          {drill.options.map((option, index) => {
            const state = !answered ? '' : option.correct ? ' is-correct' : index === picked ? ' is-wrong' : ' is-other'
            return (
              <li key={option.label}>
                <button type="button" className={`drill-option${state}`} disabled={answered} aria-pressed={index === picked}
                  onClick={() => setPicked(index)}>
                  <span className="drill-option-label">{option.label}</span>
                  {answered && option.why && <span className="drill-option-why">{option.why}</span>}
                </button>
              </li>
            )
          })}
        </ul>
        <p className="drill-result" aria-live="polite">
          {answered && (drill.options[picked].correct
            ? <strong className="up">That&apos;s the call.</strong>
            : <><strong className="down">Not this time.</strong> The call: {drill.options.find((o) => o.correct)!.label}.</>)}
        </p>
      </section>

      {answered && (
        <>
          {drill.why && <section className="lesson-section"><h2>Why</h2><Blocks section={drill.why} /></section>}
          <p className="lesson-try">
            {drill.tryHref && <Link href={drill.tryHref} className="chip">See the gold in the planner</Link>}
            {lesson && <Link href={lesson.href} className="chip">Lesson: {lesson.title}</Link>}
            <button type="button" className="link-button" onClick={() => setPicked(null)}>Try again</button>
          </p>
        </>
      )}
    </article>
  )
}
