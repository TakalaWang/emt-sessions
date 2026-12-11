import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getInstitution, searchSessions } from '@/lib/queries'
import { LEVEL_LABEL } from '@/lib/types'
import { SessionList } from '@/components/session-list'

export const dynamic = 'force-dynamic'

export default async function InstitutionPage({ params }: PageProps<'/institutions/[id]'>) {
  const id = Number((await params).id)
  const inst = Number.isInteger(id) ? getInstitution(id) : undefined
  if (!inst) notFound()
  const rows = searchSessions({ institutionId: inst.id })
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:py-10">
      <Link href="/institutions" className="text-sm text-muted-foreground no-underline hover:text-foreground">← 機構目錄</Link>
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{inst.name}</h1>
      <p className="text-sm text-muted-foreground">
        {inst.county} · 最高可辦理{LEVEL_LABEL[inst.max_level]}
        {inst.website && (
          <>
            {' · '}<a href={inst.website} target="_blank" rel="noopener noreferrer">官網 ↗</a>
          </>
        )}
      </p>
      {inst.mode === 'link_only' ? (
        <p>這家機構的場次目前沒有自動收集，請至官網查看。</p>
      ) : rows.length === 0 ? (
        <p className="panel px-6 py-10 text-center text-muted-foreground">目前沒有收集到這家機構的近期場次，新公告會在每天更新時加入。</p>
      ) : (
        <SessionList rows={rows} inInstitution />
      )}
    </main>
  )
}
