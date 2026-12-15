import Link from 'next/link'
import { lessonHref, loadLessons } from '../../../lib/site/lessons'

export const metadata = {
  title: 'Jungle lessons',
  description: 'Wild Rift jungle lessons built on the jungle gold model: where your gold comes from and which plays are worth it.',
}

/** The jungle lessons, in order. Drafts appear only in development. */
export default function JungleLessonsRoute() {
  const lessons = loadLessons()
  return (
    <main className="lessons">
      <h1>Jungle lessons</h1>
      <p className="lesson-lede">
        How a jungler gets gold in the first minutes, and which plays are worth the farm they cost. Every number links back to
        the <Link href="/jungle/">jungle gold planner</Link>.
      </p>
      {lessons.length === 0
        ? <p className="note">The first lessons are being written.</p>
        : (
          <ol className="lessons-list">
            {lessons.map((lesson) => (
              <li key={lesson.slug}>
                <Link href={lessonHref(lesson.slug)}>{lesson.title}</Link>
                {lesson.draft && <span className="lesson-draft-tag">Draft</span>}
                {lesson.summary && <p>{lesson.summary}</p>}
              </li>
            ))}
          </ol>
        )}
    </main>
  )
}
