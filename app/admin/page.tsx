import { getDb } from '@/lib/db'
import { mailUsage } from '@/lib/mail'
import { todayTaipei } from '@/lib/dates'
import { CATEGORY_LABEL, LEVEL_LABEL, type Category, type Level } from '@/lib/types'
import { SubmitButton } from '@/components/submit-button'
import { approve, reject } from './actions'

export const dynamic = 'force-dynamic'

type Pending = {
  id: number
  name: string
  url: string
  title: string
  level: Level
  category: Category
  start_date: string
  end_date: string | null
  county: string
  location: string | null
  fee: number | null
  method: string
  pending_reason: string
  evidence: string | null
  source_url: string
}
type FailedSource = { id: number; name: string; url: string; fail_count: number; last_error: string | null }

export default function AdminPage() {
  const db = getDb()
  const failed = db
    .prepare(
      `SELECT s.id, i.name, s.url, s.fail_count, s.last_error FROM sources s
       JOIN institutions i ON i.id = s.institution_id WHERE s.fail_count > 0 ORDER BY s.fail_count DESC`,
    )
    .all() as FailedSource[]
  const pending = db
    .prepare(
      `SELECT x.id, x.url, x.title, x.level, x.category, x.start_date, x.end_date, x.county, x.location, x.fee,
         x.method, x.pending_reason, x.evidence, i.name, s.url AS source_url
       FROM sessions x JOIN institutions i ON i.id = x.institution_id JOIN sources s ON s.id = x.source_id
       WHERE x.status = 'pending' AND x.start_date >= ? ORDER BY x.start_date`,
    )
    .all(todayTaipei()) as Pending[]
  const usage = mailUsage(db)

  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">審核</h1>
      <p className="text-sm">
        寄信用量：近 24 小時 {usage.day}/{usage.dailyLimit} 封，近 30 天 {usage.month}/{usage.monthlyLimit} 封
      </p>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">抓取失敗的來源（{failed.length}）</h2>
        {failed.length === 0 && <p className="text-muted-foreground">沒有失敗的來源。</p>}
        <ul className="divide-y">
          {failed.map((f) => (
            <li key={f.id} className={`py-2 text-sm ${f.fail_count >= 3 ? 'text-destructive' : ''}`}>
              <div className="font-medium">
                {f.name}｜連續失敗 {f.fail_count} 次{f.fail_count >= 3 && '（需要處理）'}
              </div>
              <a href={f.url} target="_blank" rel="noopener noreferrer" className="break-all underline">
                {f.url}
              </a>
              <div className="text-muted-foreground">{f.last_error}</div>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">待審核場次（{pending.length}）</h2>
        {pending.length === 0 && <p className="text-muted-foreground">沒有待審核的場次。</p>}
        <ul className="divide-y">
          {pending.map((p) => (
            <li key={p.id} className="space-y-1 py-3 text-sm">
              <div className="font-medium">
                {p.start_date}
                {p.end_date && p.end_date !== p.start_date && ` – ${p.end_date}`}｜{p.county}｜
                {LEVEL_LABEL[p.level]}
                {CATEGORY_LABEL[p.category]}｜{p.name}
              </div>
              <div>
                {p.title}
                {p.location && `｜${p.location}`}
                {p.fee != null && `｜NT$${p.fee}`}
              </div>
              <div className="text-destructive">
                原因：{p.pending_reason}（{p.method === 'ai' ? 'AI 擷取' : '程式解析'}）
              </div>
              {p.evidence && (
                <blockquote className="rounded-md bg-muted px-3 py-2 text-muted-foreground">
                  AI 標示的出處：{(JSON.parse(p.evidence) as { start_date: string }).start_date}
                </blockquote>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <a href={p.source_url} target="_blank" rel="noopener noreferrer">
                  來源頁
                </a>
                {p.url !== p.source_url && (
                  <a href={p.url} target="_blank" rel="noopener noreferrer">
                    場次頁
                  </a>
                )}
                <form action={approve}>
                  <input type="hidden" name="id" value={p.id} />
                  <SubmitButton size="sm">
                    上架
                  </SubmitButton>
                </form>
                <form action={reject}>
                  <input type="hidden" name="id" value={p.id} />
                  <SubmitButton size="sm" variant="outline">
                    駁回
                  </SubmitButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
