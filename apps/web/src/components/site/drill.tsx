'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import type { GuideSection } from '../../lib/site/guides'
import type { Drill } from '../../lib/site/drills'
import { Text } from './guide'

function Blocks({ section }: { section: GuideSection }) {
  return section.blocks.map((block, index) => (block.kind === 'p'
    ? <p key={index}><Text text={block.text} /></p>
    : <ul key={index}>{block.items.map((item, i) => <li key={i}><Text text={item} /></li>)}</ul>))
}

type Stage = 'ready' | 'playing' | 'question' | 'answered' | 'reveal' | 'done'

/**
 * A "what would you do?" drill, played like MOBA Trainer's daily puzzle: the clip plays, freezes at the decision with
 * the options over the frame, you pick, see the call, and the clip plays on to show what happened. Our own player:
 * no controls, so the clip can't be skipped past the decision.
 */
export function DrillView({ drill, lesson }: { drill: Drill, lesson?: { href: string, title: string } }) {
  const video = useRef<HTMLVideoElement>(null)
  const [stage, setStage] = useState<Stage>('ready')
  const [picked, setPicked] = useState<number | null>(null)
  const correct = drill.options.findIndex((option) => option.correct)

  // Watch every frame while playing, so the freeze lands on the right one (timeupdate only fires ~4 times a second).
  useEffect(() => {
    if (stage !== 'playing') return
    let frame = 0
    const check = () => {
      const el = video.current
      if (el && el.currentTime >= drill.clip.freeze) {
        el.pause()
        el.currentTime = drill.clip.freeze
        setStage('question')
      } else frame = requestAnimationFrame(check)
    }
    frame = requestAnimationFrame(check)
    return () => cancelAnimationFrame(frame)
  }, [stage, drill.clip.freeze])

  const play = (next: Stage, from?: number) => {
    const el = video.current
    if (!el) return
    if (from !== undefined) el.currentTime = from
    setStage(next)
    void el.play()
  }
  const restart = () => { setPicked(null); play('playing', 0) }
  const answered = picked !== null

  return (
    <article className="lesson drill">
      <p className="lesson-back"><Link href="/drills/jungle/">Jungle drills</Link></p>
      <h1>{drill.title}</h1>
      {drill.summary && <p className="lesson-lede">{drill.summary}</p>}
      {drill.draft && <p className="lesson-draft">Draft: only visible in development until it&apos;s approved.</p>}
      {drill.situation && <div className="drill-situation"><Blocks section={drill.situation} /></div>}

      <div className={`drill-player is-${stage}`}>
        <div className="drill-screen">
          <video ref={video} src={drill.clip.src} poster={drill.clip.poster} preload="auto" playsInline
            onEnded={() => setStage('done')} aria-label="Game clip" />
          {stage === 'ready' && (
            <button type="button" className="drill-play" onClick={() => play('playing', 0)}>Play</button>
          )}
          {stage === 'done' && (
            <button type="button" className="drill-play is-small" onClick={restart}>Watch again</button>
          )}
        </div>

        {(stage === 'question' || stage === 'answered') && (
          <div className="drill-popup" role="dialog" aria-labelledby="drill-ask">
            <h2 id="drill-ask">{stage === 'question' ? 'What would you do?' : picked === correct ? 'That’s the call.' : 'Not this time.'}</h2>
            <ul className="drill-options">
              {drill.options.map((option, index) => {
                const state = !answered ? '' : index === correct ? ' is-correct' : index === picked ? ' is-wrong' : ' is-other'
                return (
                  <li key={option.label}>
                    <button type="button" className={`drill-option${state}`} disabled={answered} aria-pressed={index === picked}
                      onClick={() => { setPicked(index); setStage('answered') }} autoFocus={index === 0 && !answered}>
                      <span className="drill-option-label">{option.label}</span>
                      {answered && (index === picked || index === correct) && option.why && <span className="drill-option-why">{option.why}</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
            {stage === 'answered' && (
              <button type="button" className="drill-continue" onClick={() => play('reveal')} autoFocus>See what happened</button>
            )}
          </div>
        )}
      </div>
      {drill.credit && <p className="note">Footage: {drill.credit}</p>}

      {stage === 'done' && answered && (
        <>
          <section className="lesson-section">
            <h2>Why</h2>
            {drill.why && <Blocks section={drill.why} />}
            <ul className="drill-breakdown">
              {drill.options.map((option, index) => (
                <li key={option.label} className={index === correct ? 'up' : undefined}>
                  <strong>{option.label}{index === correct ? ' (the call)' : ''}{index === picked ? ', your pick' : ''}.</strong> {option.why}
                </li>
              ))}
            </ul>
          </section>
          <p className="lesson-try">
            {drill.tryHref && <Link href={drill.tryHref} className="chip">See the gold in the planner</Link>}
            {lesson && <Link href={lesson.href} className="chip">Lesson: {lesson.title}</Link>}
            <button type="button" className="link-button" onClick={restart}>Try again</button>
          </p>
        </>
      )}
    </article>
  )
}
