import { notFound } from 'next/navigation'
import { LessonView } from '../../../../components/site/lesson'
import { loadLessons } from '../../../../lib/site/lessons'

export const dynamicParams = false

export function generateStaticParams() {
  const slugs = loadLessons().map((lesson) => ({ slug: lesson.slug }))
  // ponytail: a static export needs one page here; until a lesson is approved it's a not-found placeholder.
  return slugs.length > 0 ? slugs : [{ slug: 'none' }]
}

const find = (slug: string) => loadLessons().find((lesson) => lesson.slug === slug)

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const lesson = find((await params).slug)
  return lesson ? { title: lesson.title, description: lesson.summary } : {}
}

export default async function LessonRoute({ params }: { params: Promise<{ slug: string }> }) {
  const lesson = find((await params).slug)
  if (!lesson) notFound()
  return <main><LessonView lesson={lesson} /></main>
}
