import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { countiesWithSessions, listInstitutions, searchSessions } from '@/lib/queries'
import { normalizeCounty } from '@/lib/counties'
import { SessionList } from '@/components/session-list'
import { CountyLinks } from '@/components/county-links'

export const dynamic = 'force-dynamic'

// 大家搜尋時常打「台中」而不是「臺中市」
const shortName = (county: string) => county.replaceAll('臺', '台').replace(/[市縣]$/, '')

// 網址裡的中文可能還是編碼過的；解不開就原樣用
function decode(s: string) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

// 只有近期有場次的縣市才有頁面；「台中」這類寫法導向正式名稱
async function resolve(params: PageProps<'/county/[county]'>['params']) {
  const raw = decode((await params).county)
  const county = normalizeCounty(raw)
  if (!county) notFound()
  if (county !== raw) permanentRedirect(`/county/${encodeURIComponent(county)}`)
  const n = countiesWithSessions().find((c) => c.county === county)?.n
  if (!n) notFound()
  return { county, n }
}

export async function generateMetadata({ params }: PageProps<'/county/[county]'>): Promise<Metadata> {
  const { county, n } = await resolve(params)
  return {
    title: `${shortName(county)} EMT 課程：救護技術員初訓、複訓場次（${county}）`,
    description: `${county}（${shortName(county)}）近期 EMT 救護技術員初訓與複訓（繼續教育）場次共 ${n} 場，列出日期、時數、費用與報名連結，每天更新。`,
    alternates: { canonical: `/county/${county}` },
  }
}

export default async function CountyPage({ params }: PageProps<'/county/[county]'>) {
  const { county, n } = await resolve(params)
  const rows = searchSessions({ county })
  const institutions = listInstitutions({ county })
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:py-10">
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground! no-underline! hover:text-foreground!">
        <ArrowLeft aria-hidden className="size-4" />
        全國場次
      </Link>
      <div className="space-y-2">
        <h1 className="page-title">{county} EMT 初訓與複訓場次</h1>
        <p className="text-muted-foreground">
          {county}近期共 {n} 場救護技術員（EMT）初訓與複訓（繼續教育）課程，整理自各訓練機構官網，每天更新，報名請點各場次連回機構官網。
        </p>
      </div>
      <SessionList rows={rows} />
      {institutions.length > 0 && (
        <section aria-labelledby="county-inst" className="space-y-2">
          <h2 id="county-inst" className="text-sm font-medium text-muted-foreground">{county}的 EMT 訓練機構</h2>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {institutions.map((i) => (
              <li key={i.id}><Link href={`/institutions/${i.id}`}>{i.name}</Link></li>
            ))}
          </ul>
        </section>
      )}
      <CountyLinks current={county} />
    </main>
  )
}
