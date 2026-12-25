import { notFound } from 'next/navigation'
import { DrillView } from '../../../../components/site/drill'
import { loadDrills } from '../../../../lib/site/drills'
import { lessonHref, loadLessons } from '../../../../lib/site/lessons'

export const dynamicParams = false

export function generateStaticParams() {
  const slugs = loadDrills().map((drill) => ({ slug: drill.slug }))
  // ponytail: a static export needs one page here; until a drill is approved it's a not-found placeholder.
  return slugs.length > 0 ? slugs : [{ slug: 'none' }]
}

const find = (slug: string) => loadDrills().find((drill) => drill.slug === slug)

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const drill = find((await params).slug)
  return drill ? { title: drill.title, description: drill.summary } : {}
}

export default async function DrillRoute({ params }: { params: Promise<{ slug: string }> }) {
  const drill = find((await params).slug)
  if (!drill) notFound()
  // Link the lesson only once it's live (drafts are left out of the build).
  const lesson = loadLessons().find((entry) => entry.slug === drill.lesson)
  return <main><DrillView drill={drill} lesson={lesson && { href: lessonHref(lesson.slug), title: lesson.title }} /></main>
}
