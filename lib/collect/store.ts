import type { DatabaseSync } from 'node:sqlite'
import type { RawSession } from '../types.ts'
import { validate } from './validate.ts'

// 已經有場次漏抽一次時，即使來源內容相同，也要再抽一次才能確認是否下架。
export function reuseAiRun(
  db: DatabaseSync,
  source: { id: number; fingerprint: string | null; last_result: string | null },
  fingerprint: string,
  today: string,
  now: string,
): boolean {
  if (fingerprint !== source.fingerprint || source.last_result === 'failed') return false
  const missing = db.prepare(`
    SELECT 1 FROM sessions WHERE source_id = ? AND start_date >= ? AND status != 'removed' AND missing_count > 0 LIMIT 1`)
    .get(source.id, today)
  if (missing) return false
  // 只更新確實曾被確認的場次，不把快取命中當成重新發現漏抽的場次。
  db.prepare(`
    UPDATE sessions SET last_confirmed_at = ? WHERE source_id = ? AND status != 'removed' AND missing_count = 0`)
    .run(now, source.id)
  return true
}

export function storeRun(
  db: DatabaseSync,
  institutionId: number,
  sourceId: number,
  method: 'parser' | 'ai',
  items: RawSession[],
  today: string,
  now: string,
) {
  // ponytail: 同機構同日同縣市若有兩個不同模組，後者會蓋掉前者（2026-12 查過天使之翼 178 場沒有撞到）；
  // 撞到時會印警告，真的發生再把模組加進去重鍵
  const upsert = db.prepare(`
    INSERT INTO sessions (institution_id, source_id, url, title, level, category, module, start_date, end_date,
      county, location, hours, fee, quota, deadline, start_time, enrolled, full, method, status, pending_reason, evidence,
      reviewed, first_seen_at, last_confirmed_at, class_dates)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (institution_id, level, category, start_date, county) DO UPDATE SET
      source_id = excluded.source_id, url = excluded.url, title = excluded.title, module = excluded.module,
      end_date = excluded.end_date, location = excluded.location, hours = excluded.hours, fee = excluded.fee,
      quota = excluded.quota, deadline = excluded.deadline, start_time = excluded.start_time,
      enrolled = excluded.enrolled, full = excluded.full, method = excluded.method, status = excluded.status,
      pending_reason = excluded.pending_reason, evidence = excluded.evidence, reviewed = excluded.reviewed,
      missing_count = 0, last_confirmed_at = excluded.last_confirmed_at, class_dates = excluded.class_dates
    RETURNING id`)
  const previous = db.prepare(`
    SELECT reviewed FROM sessions
    WHERE institution_id = ? AND level = ? AND category = ? AND start_date = ? AND county = ?`)
  // AI 偶爾把同一場在初訓／複訓之間改判：沿用原本那筆改類別，免得多出一筆、舊的隔天才下架。
  // 只改同一來源的：同機構的另一個來源（例如另一個課程頁）可能真的有另一種類別的場次
  // OR IGNORE：目標類別已有一筆（例如之前下架的）時不改，照舊走新增／更新
  const relabel = db.prepare(`
    UPDATE OR IGNORE sessions SET category = ?
    WHERE institution_id = ? AND source_id = ? AND level = ? AND category != ? AND start_date = ? AND county = ? AND status != 'removed'`)
  // AI 偶爾把同一場改判到另一個縣市（機構所在地／上課地點）：縣市在去重鍵裡，會多出一筆，
  // 而來源內容沒變時舊的那筆又不會被下架。同一個報名連結、同一天、這次只出現在一個縣市時，把其他縣市的舊筆下架
  const dropOtherCounty = db.prepare(`
    UPDATE sessions SET status = 'removed'
    WHERE institution_id = ? AND source_id = ? AND level = ? AND category = ? AND start_date = ? AND url = ? AND county != ? AND status != 'removed'`)
  const active = db.prepare(
    `SELECT id FROM sessions WHERE source_id = ? AND start_date >= ? AND status != 'removed'`,
  )
  const miss = db.prepare(`
    UPDATE sessions SET missing_count = missing_count + 1,
      status = CASE WHEN missing_count + 1 >= 2 THEN 'removed' ELSE status END
    WHERE id = ?`)

  db.exec('BEGIN')
  try {
    const seen = new Map<number, string | null>()
    const key = (s: RawSession, category = s.category) => [s.level, category, s.start_date, s.county].join('|')
    const keys = new Set(items.map((s) => key(s)))
    const counties = new Map<string, Set<string>>()
    const sameDay = (s: RawSession) => [s.level, s.category, s.start_date, s.url].join('|')
    for (const s of items) counties.set(sameDay(s), (counties.get(sameDay(s)) ?? new Set()).add(s.county))
    for (const s of items) {
      if (s.start_date < today) continue // 已開課的場次不收
      const other = s.category === 'training' ? 'continuing' : 'training'
      // 這次兩種類別都有時是真的兩場，不改
      if (!keys.has(key(s, other))) relabel.run(s.category, institutionId, sourceId, s.level, s.category, s.start_date, s.county)
      const prev = previous.get(institutionId, s.level, s.category, s.start_date, s.county) as { reviewed: string | null } | undefined
      // 全自動：有 reason 的不上架（pending），沒有就直接上架；/admin 手動決定過的照舊沿用
      const reason = validate(s, today) ?? s.flag ?? null
      const reviewed = prev?.reviewed ?? null
      const status = reviewed === 'rejected' ? 'removed' : reviewed === 'approved' || !reason ? 'published' : 'pending'
      const { id } = upsert.get(
        institutionId, sourceId, s.url, s.title, s.level, s.category, s.module, s.start_date, s.end_date,
        s.county, s.location, s.hours, s.fee, s.quota, s.deadline, s.start_time ?? null, s.enrolled ?? null,
        s.full || (s.enrolled != null && s.quota != null && s.enrolled >= s.quota) ? 1 : 0, method,
        status, reason, s.evidence ?? null, reviewed, now, now, s.class_dates?.join(',') ?? null,
      ) as { id: number }
      if (counties.get(sameDay(s))!.size === 1) dropOtherCounty.run(institutionId, sourceId, s.level, s.category, s.start_date, s.url, s.county)
      if (seen.has(id) && seen.get(id) !== s.module) console.warn(`同一天兩個模組互相覆蓋：${s.start_date} ${s.county} ${s.module}`)
      seen.set(id, s.module)
    }
    for (const { id } of active.all(sourceId, today) as { id: number }[]) if (!seen.has(id)) miss.run(id)
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
