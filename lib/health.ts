import type { DatabaseSync } from 'node:sqlite'

// 收集每天 03:00 跑；超過這個時數沒跑就算停擺（留一次失敗的緩衝）
export const STALE_HOURS = 30

// 最後一次收集的時間與是否停擺；還沒收集過也算停擺
export function collectHealth(db: DatabaseSync, now = new Date()) {
  const { t } = db.prepare('SELECT max(last_run_at) t FROM sources').get() as { t: string | null }
  const stale = !t || +now - Date.parse(t) > STALE_HOURS * 3_600_000
  return { lastCollectAt: t, stale }
}
