import Link from 'next/link'
import { listInstitutions } from '@/lib/queries'
import { COUNTIES } from '@/lib/counties'
import { LEVEL_LABEL } from '@/lib/types'
import { FilterSelect } from '@/components/filter-select'
import Form from 'next/form'
import { AnimatedItem } from '@/components/animated-list'

const one = (v: string | string[] | undefined) => (typeof v === 'string' && v ? v : undefined)
const LEVEL_OPTIONS = Object.entries(LEVEL_LABEL)

export default async function InstitutionsPage({ searchParams }: PageProps<'/institutions'>) {
  const sp = await searchParams
  const f = { county: one(sp.county), level: one(sp.level) }
  const rows = listInstitutions(f)
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:py-10">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">EMT 訓練機構目錄</h1>
        <p className="max-w-prose text-muted-foreground">衛福部公告可辦理 EMT 訓練的機構。有自動收集的機構會列出近期場次，其餘請至官網查看。</p>
      </div>
      <Form action="/institutions" scroll={false} className="panel grid grid-cols-2 items-end gap-3 p-4">
        <FilterSelect name="county" label="縣市" value={f.county} options={COUNTIES.map((c) => [c, c] as const)} />
        <FilterSelect name="level" label="可辦理級別" value={f.level} options={LEVEL_OPTIONS} />
      </Form>
      <p role="status" className="text-sm text-muted-foreground">共 {rows.length} 家</p>
      <ul className="panel divide-y overflow-hidden">
        {rows.map((r, i) => (
          <AnimatedItem key={r.id} index={i} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3.5 sm:px-5">
            <div className="min-w-0 space-y-0.5">
            <Link href={`/institutions/${r.id}`} className="font-medium text-foreground no-underline hover:underline">
              {r.name}
            </Link>
            <div className="text-sm text-muted-foreground">
              {r.county} · 最高可辦理{LEVEL_LABEL[r.max_level]}
              {' · '}{r.mode === 'link_only' ? '場次請至官網查看' : `近期 ${r.upcoming} 場`}
            </div>
            </div>
            {r.website && (
              <a href={r.website} target="_blank" rel="noopener noreferrer" className="text-sm">
                官網 ↗
              </a>
            )}
          </AnimatedItem>
        ))}
      </ul>
    </main>
  )
}
