import type { Metadata } from 'next'
import Form from 'next/form'
import Link from 'next/link'
import { ViewTransition } from 'react'
import { RotateCcw, X } from 'lucide-react'
import { searchSessions } from '@/lib/queries'
import { COUNTIES } from '@/lib/counties'
import { LEVEL_LABEL } from '@/lib/types'
import { DAYS_LABEL, WHEN_FILTER_LABEL } from '@/lib/schedule'
import { FilterSelect } from '@/components/filter-select'
import { DateFilter } from '@/components/date-filter'
import { FilterPanel } from '@/components/filter-panel'
import { FormPending } from '@/components/form-pending'
import { AutoSubmitCheckbox } from '@/components/auto-submit-checkbox'
import { SessionList } from '@/components/session-list'
import { CountyLinks } from '@/components/county-links'
import { jsonLdHtml, websiteJsonLd } from '@/lib/seo'
import { siteUrl } from '@/lib/mail'

export const metadata: Metadata = { alternates: { canonical: '/' } }

const one = (v: string | string[] | undefined) => (typeof v === 'string' && v ? v : undefined)
// 只接受選單裡有的值
const known = (v: string | undefined, labels: object) => (v && Object.hasOwn(labels, v) ? v : undefined)
// 跟場次列表用同一組字：初訓／複訓
const COURSE_LABEL = { training: '初訓', continuing: '複訓' } as const
const PAGE = 40
const LABELS: Record<string, (v: string) => string> = {
  county: (v) => v,
  level: (v) => LEVEL_LABEL[v as keyof typeof LEVEL_LABEL] ?? v,
  open: () => '還能報名',
  when: (v) => WHEN_FILTER_LABEL[v as keyof typeof WHEN_FILTER_LABEL],
  from: (v) => `${v} 起`,
  to: (v) => `至 ${v}`,
}

export default async function Home({ searchParams }: PageProps<'/'>) {
  const sp = await searchParams
  const category = known(one(sp.category), COURSE_LABEL)
  const f = {
    county: one(sp.county), level: one(sp.level), category,
    // 一日／多日只有複訓才分（初訓一定是多日），沒選複訓時不套用
    days: category === 'continuing' ? known(one(sp.days), DAYS_LABEL) : undefined,
    when: known(one(sp.when), WHEN_FILTER_LABEL), from: one(sp.from), to: one(sp.to), open: sp.open === '1' ? '1' : undefined,
  }
  const rows = searchSessions(f)
  // 先顯示 PAGE 場，捲到底再加 PAGE 場（網址上的 n）
  const limit = Math.max(PAGE, Math.min(Number(one(sp.n)) || PAGE, rows.length))
  const applied = Object.entries(f).filter((e): e is [string, string] => !!e[1])
  // 拿掉某個條件後的網址
  const without = (key: string) => {
    const q = new URLSearchParams(applied.filter(([k]) => k !== key))
    return q.size ? `/?${q}` : '/'
  }
  // 換一個條件後的網址（給切換鈕用）：其他條件照舊；換掉課程時，複訓才有的天數一起拿掉
  const withParam = (key: string, value?: string) => {
    const q = new URLSearchParams(applied.filter(([k]) => k !== key && !(key === 'category' && k === 'days')))
    if (value) q.set(key, value)
    return q.size ? `/?${q}` : '/'
  }
  const segment = (key: string, current: string | undefined, options: [string | undefined, string][], label: string) => (
    <nav aria-label={label} className="inline-flex rounded-lg bg-muted p-1">
      {options.map(([value, text]) => (
        <Link
          key={text}
          href={withParam(key, value)}
          scroll={false}
          aria-current={current === value ? 'true' : undefined}
          className="inline-flex h-9 items-center rounded-md px-4 text-sm font-medium text-muted-foreground no-underline! state-transition focus-ring hover:text-foreground aria-[current]:bg-card aria-[current]:text-foreground aria-[current]:shadow-xs"
        >
          {text}
        </Link>
      ))}
    </nav>
  )
  // 課程與天數已經顯示在切換鈕上，不再重複成晶片
  const chipped = applied.filter(([k]) => k !== 'category' && k !== 'days')
  const chips = (
    <>
      {chipped.map(([k, v]) => (
        <ViewTransition key={k} name={`chip-${k}`} enter="vt-in" exit="vt-out">
          <Link
            href={without(k)}
            scroll={false}
            aria-label={`移除條件：${LABELS[k](v)}`}
            className="inline-flex h-8 items-center gap-1 rounded-full bg-accent pr-2 pl-3 text-sm font-medium text-accent-foreground no-underline! state-transition hover:bg-primary/15"
          >
            {LABELS[k](v)}
            <X aria-hidden className="size-3.5" />
          </Link>
        </ViewTransition>
      ))}
      {chipped.length > 1 && (
        <Link href="/" scroll={false} className="inline-flex h-8 items-center gap-1 rounded-full px-2 text-sm text-muted-foreground no-underline! state-transition hover:text-foreground">
          <RotateCcw aria-hidden className="size-3.5" />
          清除
        </Link>
      )}
    </>
  )
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(websiteJsonLd(siteUrl())) }} />
      <h1 className="page-title">EMT 救護技術員初訓、複訓場次</h1>
      {/* 第一個決定：要初訓還是複訓。一日／多日只有複訓才分，選了複訓才出現 */}
      <div className="flex flex-wrap items-center gap-3">
        {segment('category', f.category, [[undefined, '全部'], ['training', '初訓'], ['continuing', '複訓']], '課程')}
        {f.category === 'continuing' && segment('days', f.days, [[undefined, '不限天數'], ['one', '一日'], ['multi', '多日']], '複訓天數')}
      </div>
      <FilterPanel chips={chips} active={chipped.length}>
        <Form action="/" scroll={false} className="panel grid grid-cols-6 items-end gap-3 p-4 lg:grid-cols-10">
          <FormPending />
          {/* 課程與天數由上面的切換鈕決定，改其他條件時要一起帶著 */}
          {f.category && <input type="hidden" name="category" value={f.category} />}
          {f.days && <input type="hidden" name="days" value={f.days} />}
          <div className="col-span-3 lg:col-span-2"><FilterSelect name="county" label="縣市" value={f.county} options={COUNTIES.map((c) => [c, c] as const)} /></div>
          <div className="col-span-3 lg:col-span-2"><FilterSelect name="level" label="級別" value={f.level} options={Object.entries(LEVEL_LABEL)} /></div>
          <div className="col-span-6 lg:col-span-2"><FilterSelect name="when" label="平日／假日" value={f.when} options={Object.entries(WHEN_FILTER_LABEL)} /></div>
          <div className="col-span-3 lg:col-span-2"><DateFilter label="開始日期" name="from" value={f.from} /></div>
          <div className="col-span-3 lg:col-span-2"><DateFilter label="結束日期" name="to" value={f.to} /></div>
          <div className="col-span-full"><AutoSubmitCheckbox key={String(!!f.open)} name="open" label="只看還能報名" checked={!!f.open} /></div>
        </Form>
      </FilterPanel>
      {/* 畫面不顯示，篩選後讓螢幕閱讀器報出結果數 */}
      <p role="status" className="sr-only">共 {rows.length} 場</p>
      <SessionList rows={rows} limit={limit} moreHref={`/?${new URLSearchParams([...applied, ['n', String(limit + PAGE)]])}`} />
      <CountyLinks />
    </main>
  )
}
