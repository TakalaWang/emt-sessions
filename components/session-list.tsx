import Link from 'next/link'
import Button from '@/components/smoothui/smooth-button'
import { AnimatedItem } from '@/components/animated-list'
import type { SessionRow } from '@/lib/queries'
import { CATEGORY_LABEL, LEVEL_LABEL } from '@/lib/types'
import { todayTaipei } from '@/lib/dates'

const WEEKDAY = '日一二三四五六'
// 'YYYY-MM-DD' → 月、日、星期（日期字串本身就是台灣日期，用 UTC 解析避免時區位移）
function parts(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`)
  return { month: d.getUTCMonth() + 1, day: d.getUTCDate(), weekday: WEEKDAY[d.getUTCDay()] }
}

// inInstitution：在機構頁裡，不再重複顯示（連回自己的）機構名稱
export function SessionList({ rows, inInstitution }: { rows: SessionRow[]; inInstitution?: boolean }) {
  if (rows.length === 0) {
    return (
      <div className="panel px-6 py-10 text-center">
        <p className="font-medium">沒有符合的場次</p>
        <p className="mt-1 text-sm text-muted-foreground">
          試試放寬縣市或日期。不少機構只在自家網站公告場次，可到<Link href="/institutions">機構目錄</Link>查看。
        </p>
      </div>
    )
  }
  return (
    <ul className="panel divide-y overflow-hidden">
      {rows.map((r, i) => {
        const s = parts(r.start_date)
        const multi = r.end_date && r.end_date !== r.start_date
        const meta = [multi && `至 ${r.end_date}`, r.hours != null && `${r.hours} 小時`, r.fee != null && `NT$${r.fee.toLocaleString('zh-TW')}`].filter(Boolean)
        return (
          <AnimatedItem key={r.id} index={i} className="grid grid-cols-[3.5rem_1fr] gap-x-4 gap-y-3 px-4 py-4 sm:grid-cols-[3.5rem_1fr_auto] sm:items-center sm:px-5">
            <div className="text-center leading-none" aria-label={`${r.start_date} 星期${s.weekday}`}>
              <div className="text-xs text-muted-foreground">{s.month} 月</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">{s.day}</div>
              <div className="mt-1 text-xs text-muted-foreground">週{s.weekday}</div>
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-medium">
                  {LEVEL_LABEL[r.level]}{CATEGORY_LABEL[r.category]}
                  {r.module && <span className="text-muted-foreground">（{r.module}）</span>}
                </span>
                <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                  {r.county}
                </span>
              </div>
              <div className="text-sm text-muted-foreground">
                {!inInstitution && <Link href={`/institutions/${r.institution_id}`}>{r.institution_name}</Link>}
                {!inInstitution && meta.length > 0 && ' · '}
                {meta.join(' · ')}
              </div>
              <div className="text-xs text-muted-foreground">
                資料更新 {todayTaipei(new Date(r.last_confirmed_at))}
                {r.method === 'ai' && ' · AI 整理，以官網為準'}
              </div>
            </div>
            <Button asChild variant="outline" size="sm" className="col-start-2 justify-self-start sm:col-start-3">
              <a href={r.url} target="_blank" rel="noopener noreferrer" data-slot="link-button">
                前往報名
                <span aria-hidden>↗</span>
                <span className="sr-only">（另開視窗）</span>
              </a>
            </Button>
          </AnimatedItem>
        )
      })}
    </ul>
  )
}
