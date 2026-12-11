import type { Metadata } from 'next'
import Form from 'next/form'
import Link from 'next/link'
import { ViewTransition } from 'react'
import { Building2, CalendarDays, ExternalLink, MapPin } from 'lucide-react'
import { listInstitutions } from '@/lib/queries'
import { COUNTIES } from '@/lib/counties'
import { LEVEL_LABEL } from '@/lib/types'
import { FilterSelect } from '@/components/filter-select'
import { AutoSubmitCheckbox } from '@/components/auto-submit-checkbox'
import { FormPending } from '@/components/form-pending'
import { InfoTip } from '@/components/info-tip'
import { EmptyState } from '@/components/empty-state'
import { LinkButton } from '@/components/link-button'
import { CountyLinks } from '@/components/county-links'

export const metadata: Metadata = {
  title: 'EMT 救護技術員訓練機構目錄',
  description: '全國救護技術員（EMT）訓練機構目錄，可依縣市與可辦理級別（EMT-1、EMT-2、EMT-P）查詢，附官網連結與近期場次數。',
  alternates: { canonical: '/institutions' },
}

const one = (v: string | string[] | undefined) => (typeof v === 'string' && v ? v : undefined)
const LEVEL_OPTIONS = Object.entries(LEVEL_LABEL)

export default async function InstitutionsPage({ searchParams }: PageProps<'/institutions'>) {
  const sp = await searchParams
  const f = { county: one(sp.county), level: one(sp.level) }
  const has = sp.has === '1'
  const all = listInstitutions(f)
  const rows = has ? all.filter((r) => r.upcoming > 0) : all
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:py-10">
      <div className="flex items-center gap-1.5">
        <h1 className="page-title">EMT 訓練機構目錄</h1>
        <InfoTip label="機構目錄說明">衛福部公告可辦理 EMT 訓練的機構。有自動收集的機構會列出近期場次，其餘請至官網查看。</InfoTip>
      </div>
      <Form action="/institutions" scroll={false} className="panel grid grid-cols-2 items-end gap-3 p-4 sm:grid-cols-[1fr_1fr_auto]">
        <FormPending />
        <FilterSelect name="county" label="縣市" value={f.county} options={COUNTIES.map((c) => [c, c] as const)} />
        <FilterSelect name="level" label="可辦理級別" value={f.level} options={LEVEL_OPTIONS} />
        <div className="col-span-full sm:col-span-1">
          <AutoSubmitCheckbox key={String(has)} name="has" label="只看有近期場次" checked={has} />
        </div>
      </Form>
      <p role="status" className="text-sm text-muted-foreground">共 <span className="font-medium text-foreground tabular-nums">{rows.length}</span> 家</p>
      <div data-results>
        {rows.length === 0 ? (
          <EmptyState icon={Building2} title="沒有符合的機構">
            <LinkButton href="/institutions" size="sm" scroll={false}>清除條件</LinkButton>
          </EmptyState>
        ) : (
          <ul className="panel divide-y overflow-hidden">
            {rows.map((r) => (
              <ViewTransition key={r.id} name={`i-${r.id}`} enter="vt-in" exit="vt-out">
                <li className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5">
                  <div className="min-w-0 space-y-1">
                    <Link href={`/institutions/${r.id}`} className="font-medium text-foreground! no-underline! hover:underline!">
                      <ViewTransition name={`inst-${r.id}`}><span>{r.name}</span></ViewTransition>
                    </Link>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                      <span className="inline-flex items-center gap-1"><MapPin aria-hidden className="size-3.5" />{r.county}</span>
                      <span>{`最高 ${r.max_level}（${LEVEL_LABEL[r.max_level]}）`}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {r.mode === 'link_only' ? (
                      <span className="text-xs text-muted-foreground">場次見官網</span>
                    ) : r.upcoming > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground tabular-nums">
                        <CalendarDays aria-hidden className="size-3.5" />
                        {r.upcoming} 場
                      </span>
                    ) : (
                      <span className="px-2 text-sm text-muted-foreground" aria-label="目前沒有近期場次">—</span>
                    )}
                    {r.website && (
                      <LinkButton href={r.website} external variant="ghost" size="icon-sm" aria-label={`${r.name} 官網（另開視窗）`}>
                        <ExternalLink aria-hidden />
                      </LinkButton>
                    )}
                  </div>
                </li>
              </ViewTransition>
            ))}
          </ul>
        )}
      </div>
      <CountyLinks />
    </main>
  )
}
