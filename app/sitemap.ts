import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/mail'
import { listInstitutions } from '@/lib/queries'

// 讀資料庫，每次請求時產生
export const dynamic = 'force-dynamic'

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl()
  return [
    { url: `${base}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/institutions`, changeFrequency: 'weekly', priority: 0.8 },
    ...listInstitutions({}).map((i) => ({ url: `${base}/institutions/${i.id}`, changeFrequency: 'daily' as const, priority: 0.6 })),
    { url: `${base}/subscribe`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${base}/about`, changeFrequency: 'monthly', priority: 0.3 },
  ]
}
