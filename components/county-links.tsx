import Link from 'next/link'
import { countiesWithSessions } from '@/lib/queries'

// 各縣市頁的連結：讓搜尋引擎找得到縣市頁，也方便使用者直接點
export function CountyLinks({ current }: { current?: string }) {
  const counties = countiesWithSessions()
  if (counties.length === 0) return null
  return (
    <nav aria-labelledby="county-links" className="space-y-2">
      <h2 id="county-links" className="text-sm font-medium text-muted-foreground">各縣市 EMT 初訓、複訓課程</h2>
      <ul className="flex flex-wrap gap-2">
        {counties.map((c) => (
          <li key={c.county}>
            <Link href={`/county/${c.county}`} aria-current={c.county === current ? 'page' : undefined} className="aria-[current=page]:bg-accent aria-[current=page]:font-medium inline-flex h-8 items-center rounded-full bg-secondary px-3 text-sm text-secondary-foreground no-underline! state-transition hover:bg-accent">
              {c.county} EMT 課程<span className="ml-1 text-muted-foreground tabular-nums">{c.n} 場</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
