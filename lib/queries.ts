import type { DatabaseSync } from 'node:sqlite'
import { getDb } from './db.ts'
import { timeTaipei, todayTaipei } from './dates.ts'
import { LEVEL_LABEL, type Category, type Level } from './types.ts'
import { COUNTIES } from './counties.ts'
import { schedule } from './schedule.ts'

export type Institution = {
  id: number
  name: string
  county: string
  max_level: Level
  website: string | null
  mode: 'parser' | 'ai' | 'link_only'
  upcoming: number
}


// 還沒開始的場次：明天以後，或今天且已知開始時間還沒到（今天沒寫時間的視為已開始）。參數：today, today, time
const UPCOMING = `(s.start_date > ? OR (s.start_date = ? AND s.start_time > ?))`

const INSTITUTION_COLUMNS = `i.*, (
  SELECT count(*) FROM sessions s
  WHERE s.institution_id = i.id AND s.status = 'published' AND ${UPCOMING}
) AS upcoming`

export function listInstitutions(
  f: { county?: string; level?: string },
  db: DatabaseSync = getDb(),
  today = todayTaipei(),
  time = timeTaipei(),
): Institution[] {
  const where = ['1 = 1']
  const args: (string | number)[] = [today, today, time]
  if (f.county) { where.push('i.county = ?'); args.push(f.county) }
  // 'EMT-1' < 'EMT-2' < 'EMT-P' 字串排序剛好就是級別高低
  if (f.level && Object.hasOwn(LEVEL_LABEL, f.level)) { where.push('i.max_level >= ?'); args.push(f.level) }
  return db
    .prepare(`SELECT ${INSTITUTION_COLUMNS} FROM institutions i WHERE ${where.join(' AND ')} ORDER BY i.county, i.name`)
    .all(...args) as Institution[]
}

export function getInstitution(id: number, db: DatabaseSync = getDb(), today = todayTaipei(), time = timeTaipei()) {
  return db.prepare(`SELECT ${INSTITUTION_COLUMNS} FROM institutions i WHERE i.id = ?`).get(today, today, time, id) as
    | Institution
    | undefined
}

// 回報頁顯示被回報的是哪一場；只給已上架的，避免從編號看到待審核或已下架的場次
export function getSessionSummary(id: number, db: DatabaseSync = getDb()) {
  return db
    .prepare(`SELECT s.id, s.title, s.start_date, s.county, s.url, i.name AS institution_name FROM sessions s JOIN institutions i ON i.id = s.institution_id WHERE s.id = ? AND s.status = 'published'`)
    .get(id) as { id: number; title: string; start_date: string; county: string; url: string; institution_name: string } | undefined
}

// 有近期場次的縣市，給縣市頁、縣市連結與 sitemap
export function countiesWithSessions(db: DatabaseSync = getDb(), today = todayTaipei(), time = timeTaipei()) {
  return db
    .prepare(`SELECT s.county, count(*) AS n FROM sessions s WHERE s.status = 'published' AND ${UPCOMING} GROUP BY s.county ORDER BY n DESC, s.county`)
    .all(today, today, time)
    // 管理員核准的場次縣市可能不是正式名稱，沒有對應的縣市頁
    .filter((c) => (COUNTIES as readonly string[]).includes(c.county as string)) as { county: string; n: number }[]
}

export type SessionRow = {
  id: number
  institution_id: number
  institution_name: string
  url: string
  title: string
  level: Level
  category: Category
  module: string | null
  start_date: string
  end_date: string | null
  county: string
  location: string | null
  class_dates: string | null
  hours: number | null
  fee: number | null
  listed_fee: number | null
  fee_per_day: number | null
  fee_note: string | null
  quota: number | null
  enrolled: number | null
  full: number
  start_time: string | null
  method: 'parser' | 'ai'
  last_confirmed_at: string
  confirmed_days_ago: number
}

type SessionFilter = {
  county?: string
  level?: string
  category?: string
  from?: string
  to?: string
  days?: string // 'one' | 'multi'
  when?: string // 'weekend' | 'weekday' | 'intensive'
  institutionId?: number
}

export function searchSessions(f: SessionFilter, db: DatabaseSync = getDb(), today = todayTaipei(), time = timeTaipei()): SessionRow[] {
  const where = [`s.status = 'published'`, UPCOMING]
  const args: (string | number)[] = [today, today, time]
  if (f.from) { where.push('s.start_date >= ?'); args.push(f.from) }
  if (f.to) { where.push('s.start_date <= ?'); args.push(f.to) }
  if (f.county) { where.push('s.county = ?'); args.push(f.county) }
  if (f.level) { where.push('s.level = ?'); args.push(f.level) }
  if (f.category) { where.push('s.category = ?'); args.push(f.category) }
  if (f.institutionId) { where.push('s.institution_id = ?'); args.push(f.institutionId) }
  // ponytail: 上限 500 筆不分頁；全國一年的 EMT 場次超過這個數再加分頁
  const rows = db
    .prepare(
      `SELECT s.*, i.name AS institution_name, f.fee AS listed_fee, f.per_day AS fee_per_day, f.note AS fee_note,
         CAST(julianday(?) - julianday(substr(s.last_confirmed_at, 1, 10)) AS INTEGER) AS confirmed_days_ago
       FROM sessions s JOIN institutions i ON i.id = s.institution_id
       LEFT JOIN fees f ON f.institution_id = s.institution_id AND f.level = s.level AND f.category = s.category
         AND f.checked_at >= date(?, '-62 days')
       WHERE ${where.join(' AND ')} ORDER BY s.start_date, s.county LIMIT 500`,
    )
    .all(today, today, ...args) as SessionRow[]
  if (!f.days && !f.when) return rows
  // 班別是從上課日算出來的，不在資料表裡，所以查完再篩
  return rows.filter((r) => {
    const s = schedule(r)
    // 假日／平日看上課日落在哪；集中班看是不是連續上完
    return (!f.days || (f.days === 'multi') === s.multi) && (!f.when || (f.when === 'intensive' ? s.when : s.dayType) === f.when)
  })
}
