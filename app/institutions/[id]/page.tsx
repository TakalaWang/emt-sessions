import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ViewTransition } from 'react'
import { ArrowLeft, CalendarX, ExternalLink, Globe, MapPin } from 'lucide-react'
import { countiesWithSessions, getInstitution, searchSessions } from '@/lib/queries'
import { LEVEL_LABEL } from '@/lib/types'
import { SessionList } from '@/components/session-list'
import { EmptyState } from '@/components/empty-state'
import { InfoTip } from '@/components/info-tip'
import { LinkButton } from '@/components/link-button'
import { jsonLdHtml, sessionsJsonLd } from '@/lib/seo'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: PageProps<'/institutions/[id]'>): Promise<Metadata> {
  const id = Number((await params).id)
  const inst = Number.isInteger(id) ? getInstitution(id) : undefined
  if (!inst) return {}
  return {
    title: `${inst.name} EMT 初訓、複訓課程場次`,
    description: `${inst.name}（${inst.county}）的救護技術員 EMT 初訓、複訓（繼續教育）場次、費用與報名連結。`,
    alternates: { canonical: `/institutions/${inst.id}` },
  }
}

export default async function InstitutionPage({ params }: PageProps<'/institutions/[id]'>) {
  const id = Number((await params).id)
  const inst = Number.isInteger(id) ? getInstitution(id) : undefined
  if (!inst) notFound()
  const rows = searchSessions({ institutionId: inst.id })
  const hasCountyPage = countiesWithSessions().some((c) => c.county === inst.county)
  // 這家沒有近期場次時，列同縣市其他機構的場次，頁面才有內容可看
  const nearby = rows.length === 0 ? searchSessions({ county: inst.county }).filter((r) => r.institution_id !== inst.id).slice(0, 5) : []
  const website = inst.website && (
    <LinkButton href={inst.website} external size="sm">
      前往官網
      <ExternalLink aria-hidden />
    </LinkButton>
  )
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:py-10">
      <Link href="/institutions" className="inline-flex items-center gap-1 text-sm text-muted-foreground! no-underline! hover:text-foreground!">
        <ArrowLeft aria-hidden className="size-4" />
        機構目錄
      </Link>
      <div className="space-y-2">
        <h1 className="page-title">
          <ViewTransition name={`inst-${inst.id}`}><span>{inst.name}</span></ViewTransition>
        </h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <MapPin aria-hidden className="size-3.5" />
            {hasCountyPage ? <Link href={`/county/${inst.county}`}>{inst.county}</Link> : inst.county}
          </span>
          <span>{`最高可辦理 ${inst.max_level}（${LEVEL_LABEL[inst.max_level]}）`}</span>
          {inst.website && (
            <a href={inst.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1">
              官網<ExternalLink aria-hidden className="size-3.5" /><span className="sr-only">（另開視窗）</span>
            </a>
          )}
        </div>
        <p className="text-muted-foreground">
          {inst.county}的救護技術員（EMT）訓練機構。
          {rows.length > 0 ? '本頁整理這家機構公告的 EMT 初訓、複訓（繼續教育）場次與報名連結。' : '場次與報名請見機構官網。'}
        </p>
      </div>
      {rows.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(sessionsJsonLd(inst, rows)) }} />
      )}
      {inst.mode === 'link_only' ? (
        <EmptyState icon={Globe} title="這家機構的場次請至官網查看">{website}</EmptyState>
      ) : rows.length === 0 ? (
        <EmptyState icon={CalendarX} title="目前沒有近期場次">
          {website}
          <InfoTip label="更新說明">每天自動更新一次，機構公告新場次後會自動加入。</InfoTip>
        </EmptyState>
      ) : (
        <SessionList rows={rows} inInstitution />
      )}
      {nearby.length > 0 && (
        <section aria-labelledby="nearby" className="space-y-3">
          <h2 id="nearby" className="section-title">{inst.county}其他近期 EMT 場次</h2>
          {nearby.length > 0 && <SessionList rows={nearby} />}
          <Link href={`/county/${inst.county}`}>{`查看${inst.county}全部場次`}</Link>
        </section>
      )}
    </main>
  )
}
