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
      <div className="space-y-2">
        <h1 className="page-title">回報資料錯誤</h1>
        <p className="text-muted-foreground">日期、費用、名額跟官網不一樣，或場次已經取消，請告訴我們，我們會對照官網修正。</p>
      </div>
      {s && (
        <div className="panel space-y-0.5 p-4 text-sm">
          <div className="text-muted-foreground">回報的場次</div>
          <div className="font-medium">{s.title}</div>
          <div className="text-muted-foreground">{s.institution_name}｜{s.start_date}｜{s.county}</div>
        </div>
      )}
      <ReportForm sessionId={s?.id} />
      <p className="text-xs text-muted-foreground">留下的 Email 只用來回覆這則回報，180 天後連同回報一起刪除。</p>
    </main>
  )
}
