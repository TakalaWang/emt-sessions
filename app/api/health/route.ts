import { getDb } from '@/lib/db'
import { collectHealth } from '@/lib/health'

export const dynamic = 'force-dynamic'

// 給外部監測用：網站活著而且收集沒停擺就回 200，否則 503
export function GET() {
  const h = collectHealth(getDb())
  return Response.json(h, { status: h.stale ? 503 : 200, headers: { 'cache-control': 'no-store' } })
}
