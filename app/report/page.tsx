import type { Metadata } from 'next'
import { getSessionSummary } from '@/lib/queries'
import { ReportForm } from './report-form'

export const metadata: Metadata = { title: '回報資料錯誤', robots: { index: false } }
export const dynamic = 'force-dynamic'

export default async function ReportPage({ searchParams }: PageProps<'/report'>) {
  const id = Number((await searchParams).session)
  const s = Number.isInteger(id) && id > 0 ? getSessionSummary(id) : undefined
  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-8 sm:py-10">
      <h1 className="page-title">回報資料錯誤</h1>
      {s && (
        <div className="panel space-y-0.5 p-4 text-sm">
          <div className="text-muted-foreground">回報的場次</div>
          <div className="font-medium">{s.title}</div>
          <div className="text-muted-foreground">{s.institution_name}｜{s.start_date}｜{s.county}</div>
        </div>
      )}
      <ReportForm sessionId={s?.id} />
    </main>
  )
}
