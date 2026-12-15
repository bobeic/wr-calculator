import Link from 'next/link'
import { drillHref, loadDrills } from '../../../lib/site/drills'

export const metadata = {
  title: 'Jungle drills',
  description: 'Wild Rift jungle decisions from real games: watch up to the moment, pick your play, then see the call and why.',
}

/** Every drill, in order. Drafts appear only in development. */
export default function JungleDrillsRoute() {
  const drills = loadDrills()
  return (
    <main className="lessons">
      <h1>Jungle drills</h1>
      <p className="lesson-lede">
        A moment from a real game stops just before a decision. Pick what you&apos;d do, then see the call, the reasoning,
        and what happened next.
      </p>
      {drills.length === 0
        ? <p className="note">The first drills are being made.</p>
        : (
          <ol className="lessons-list">
            {drills.map((drill) => (
              <li key={drill.slug}>
                <Link href={drillHref(drill.slug)}>{drill.title}</Link>
                {drill.draft && <span className="lesson-draft-tag">Draft</span>}
                {drill.summary && <p>{drill.summary}</p>}
              </li>
            ))}
          </ol>
        )}
    </main>
  )
}
