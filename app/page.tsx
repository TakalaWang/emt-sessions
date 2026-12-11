import Form from 'next/form'
import Link from 'next/link'
import { searchSessions } from '@/lib/queries'
import { COUNTIES } from '@/lib/counties'
import { CATEGORY_LABEL, LEVEL_LABEL } from '@/lib/types'
import { FilterSelect } from '@/components/filter-select'
import { SessionList } from '@/components/session-list'
import Button from '@/components/smoothui/smooth-button'
import { TextField } from '@/components/text-field'

const one = (v: string | string[] | undefined) => (typeof v === 'string' && v ? v : undefined)

export default async function Home({ searchParams }: PageProps<'/'>) {
  const sp = await searchParams
  const f = { county: one(sp.county), level: one(sp.level), category: one(sp.category), from: one(sp.from), to: one(sp.to) }
  const rows = searchSessions(f)
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:py-10">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">EMT 訓練與繼續教育場次</h1>
        <p className="max-w-prose text-muted-foreground">彙整各機構官網公告的場次，依縣市、級別與日期篩選，報名一律連回原站。</p>
      </div>
      {/* 手機：三個選單一列、日期一列；選單一改就自動查詢，日期改完按「查詢」 */}
      <Form action="/" scroll={false} className="panel grid grid-cols-6 items-end gap-3 p-4 lg:grid-cols-[repeat(5,1fr)_auto]">
        <div className="col-span-2 lg:col-span-1"><FilterSelect name="county" label="縣市" value={f.county} options={COUNTIES.map((c) => [c, c] as const)} /></div>
        <div className="col-span-2 lg:col-span-1"><FilterSelect name="level" label="級別" value={f.level} options={Object.entries(LEVEL_LABEL)} /></div>
        <div className="col-span-2 lg:col-span-1"><FilterSelect name="category" label="類別" value={f.category} options={Object.entries(CATEGORY_LABEL)} /></div>
        <div className="col-span-3 lg:col-span-1"><TextField key={`from-${f.from}`} label="開始日期" type="date" name="from" defaultValue={f.from} /></div>
        <div className="col-span-3 lg:col-span-1"><TextField key={`to-${f.to}`} label="結束日期" type="date" name="to" defaultValue={f.to} /></div>
        <Button type="submit" className="col-span-full h-11 sm:h-10 lg:col-span-1">查詢</Button>
      </Form>
      <p role="status" className="text-sm text-muted-foreground">
        共 <span className="font-medium text-foreground tabular-nums">{rows.length}</span> 場。名額與報名狀態以各機構官網為準。
        {Object.values(f).some(Boolean) && <> <Link href="/" scroll={false} className="font-medium text-primary underline underline-offset-4">清除條件</Link></>}
      </p>
      <SessionList rows={rows} />
    </main>
  )
}
