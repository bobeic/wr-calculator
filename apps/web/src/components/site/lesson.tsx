import Link from 'next/link'
import type { GuideSection } from '../../lib/site/guides'
import type { Lesson } from '../../lib/site/lessons'
import { Text } from './guide'

function Blocks({ section }: { section: GuideSection }) {
  return section.blocks.map((block, index) => (block.kind === 'p'
    ? <p key={index}><Text text={block.text} /></p>
    : <ul key={index}>{block.items.map((item, i) => <li key={i}><Text text={item} /></li>)}</ul>))
}

/** A jungle lesson: title, the one thing to remember, its sections, and a link to the planner set up for it. */
export function LessonView({ lesson }: { lesson: Lesson }) {
  return (
    <article className="lesson">
      <p className="lesson-back"><Link href="/learn/jungle/">Jungle lessons</Link></p>
      <h1>{lesson.title}</h1>
      {lesson.summary && <p className="lesson-lede">{lesson.summary}</p>}
      {lesson.draft && <p className="lesson-draft">Draft: only visible in development until it&apos;s approved.</p>}
      {lesson.remember && (
        <aside className="lesson-remember" aria-label="One thing to remember">
          <h2>Remember</h2>
          <Blocks section={lesson.remember} />
        </aside>
      )}
      {lesson.sections.map((section) => (
        <section key={section.title} className="lesson-section">
          <h2>{section.title}</h2>
          <Blocks section={section} />
        </section>
      ))}
      {lesson.tryHref && <p className="lesson-try"><Link href={lesson.tryHref} className="chip">Try it in the jungle gold planner</Link></p>}
    </article>
  )
}
