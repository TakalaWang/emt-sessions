import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ViewTransition } from 'react'
import { ArrowLeft, CalendarX, ExternalLink, Globe, MapPin } from 'lucide-react'
import { getInstitution, searchSessions } from '@/lib/queries'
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
    title: `${inst.name} EMT 課程場次`,
    description: `${inst.name}（${inst.county}）近期的救護技術員初訓、繼續教育場次、費用與報名連結。`,
    alternates: { canonical: `/institutions/${inst.id}` },
  }
}

export default async function InstitutionPage({ params }: PageProps<'/institutions/[id]'>) {
  const id = Number((await params).id)
  const inst = Number.isInteger(id) ? getInstitution(id) : undefined
  if (!inst) notFound()
  const rows = searchSessions({ institutionId: inst.id })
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
          <span className="inline-flex items-center gap-1"><MapPin aria-hidden className="size-3.5" />{inst.county}</span>
          <span>最高可辦理{LEVEL_LABEL[inst.max_level]}</span>
          {inst.website && (
            <a href={inst.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1">
              官網<ExternalLink aria-hidden className="size-3.5" /><span className="sr-only">（另開視窗）</span>
            </a>
          )}
        </div>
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
    </main>
  )
}
