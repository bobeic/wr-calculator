import { Suspense } from 'react'
import { JunglePlanner } from '../../components/jungle/jungle-planner'

export const metadata = {
  title: 'Jungle gold planner',
  description: 'Plan your first six minutes of jungle in Wild Rift: clears, ganks, recalls and invades, and what each gank really costs in farm.',
}

/** The jungle gold planner. useSearchParams inside needs the Suspense boundary. */
export default function JungleRoute() {
  return (
    <main>
      <Suspense fallback={<p>Loading…</p>}>
        <JunglePlanner />
      </Suspense>
    </main>
  )
}
