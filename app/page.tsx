import type { Metadata } from 'next'
import Form from 'next/form'
import Link from 'next/link'
import { ViewTransition } from 'react'
import { RotateCcw, X } from 'lucide-react'
import { searchSessions } from '@/lib/queries'
import { COUNTIES } from '@/lib/counties'
import { CATEGORY_LABEL, LEVEL_LABEL } from '@/lib/types'
import { DAYS_LABEL, WHEN_FILTER_LABEL } from '@/lib/schedule'
import { FilterSelect } from '@/components/filter-select'
import { DateFilter } from '@/components/date-filter'
import { FilterPanel } from '@/components/filter-panel'
import { FormPending } from '@/components/form-pending'
import { SessionList } from '@/components/session-list'
import { CountyLinks } from '@/components/county-links'
import { jsonLdHtml, websiteJsonLd } from '@/lib/seo'
import { siteUrl } from '@/lib/mail'

export const metadata: Metadata = { alternates: { canonical: '/' } }

const one = (v: string | string[] | undefined) => (typeof v === 'string' && v ? v : undefined)
// 只接受選單裡有的值
const known = (v: string | undefined, labels: object) => (v && Object.hasOwn(labels, v) ? v : undefined)
const LABELS: Record<string, (v: string) => string> = {
  county: (v) => v,
  level: (v) => LEVEL_LABEL[v as keyof typeof LEVEL_LABEL] ?? v,
  category: (v) => CATEGORY_LABEL[v as keyof typeof CATEGORY_LABEL] ?? v,
  days: (v) => DAYS_LABEL[v as keyof typeof DAYS_LABEL],
  when: (v) => WHEN_FILTER_LABEL[v as keyof typeof WHEN_FILTER_LABEL],
  from: (v) => `${v} 起`,
  to: (v) => `至 ${v}`,
}

export default async function Home({ searchParams }: PageProps<'/'>) {
  const sp = await searchParams
  const f = { county: one(sp.county), level: one(sp.level), category: one(sp.category), days: known(one(sp.days), DAYS_LABEL), when: known(one(sp.when), WHEN_FILTER_LABEL), from: one(sp.from), to: one(sp.to) }
  const rows = searchSessions(f)
  const applied = Object.entries(f).filter((e): e is [string, string] => !!e[1])
  // 拿掉某個條件後的網址
  const without = (key: string) => {
    const q = new URLSearchParams(applied.filter(([k]) => k !== key))
    return q.size ? `/?${q}` : '/'
  }
  const chips = (
    <>
      {applied.map(([k, v]) => (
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
      {applied.length > 1 && (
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
      <FilterPanel chips={chips} active={applied.length}>
        <Form action="/" scroll={false} className="panel grid grid-cols-6 items-end gap-3 p-4 lg:grid-cols-10">
          <FormPending />
          <div className="col-span-2"><FilterSelect name="county" label="縣市" value={f.county} options={COUNTIES.map((c) => [c, c] as const)} /></div>
          <div className="col-span-2"><FilterSelect name="level" label="級別" value={f.level} options={Object.entries(LEVEL_LABEL)} /></div>
          <div className="col-span-2"><FilterSelect name="category" label="類別" value={f.category} options={Object.entries(CATEGORY_LABEL)} /></div>
          <div className="col-span-3 lg:col-span-2"><FilterSelect name="days" label="天數" value={f.days} options={Object.entries(DAYS_LABEL)} /></div>
          <div className="col-span-3 lg:col-span-2"><FilterSelect name="when" label="上課時間" value={f.when} options={Object.entries(WHEN_FILTER_LABEL)} /></div>
          <div className="col-span-3 lg:col-span-5"><DateFilter label="開始日期" name="from" value={f.from} /></div>
          <div className="col-span-3 lg:col-span-5"><DateFilter label="結束日期" name="to" value={f.to} /></div>
        </Form>
      </FilterPanel>
      {/* 畫面不顯示，篩選後讓螢幕閱讀器報出結果數 */}
      <p role="status" className="sr-only">共 {rows.length} 場</p>
      <SessionList rows={rows} />
      <CountyLinks />
    </main>
  )
}
