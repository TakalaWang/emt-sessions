// 給開發用：在本機資料庫放幾筆假場次，不用連到任何機構網站。先跑 npm run seed。
// 場次標題都有「範例」字樣；正式機不要跑。
import { getDb } from '../lib/db.ts'
import { todayTaipei } from '../lib/dates.ts'

const db = getDb()
// 已經有真實場次的資料庫（例如正式機）不放
if (db.prepare("SELECT 1 FROM sessions WHERE title NOT LIKE '%（範例）'").get()) throw new Error('資料庫已有真實場次，不放範例資料')
const picks = db.prepare(`
  SELECT i.id, i.county, i.max_level, MIN(s.id) source_id, i.website
  FROM institutions i JOIN sources s ON s.institution_id = i.id
  GROUP BY i.id ORDER BY i.id LIMIT 6`).all() as { id: number; county: string; max_level: string; source_id: number; website: string | null }[]
if (!picks.length) throw new Error('沒有機構資料，請先跑 npm run seed')

const day = (n: number) => new Date(Date.parse(todayTaipei()) + n * 86_400_000).toISOString().slice(0, 10)
const now = new Date().toISOString()
const insert = db.prepare(`
  INSERT OR IGNORE INTO sessions (institution_id, source_id, url, title, level, category, start_date, end_date, county,
    hours, fee, quota, method, status, first_seen_at, last_confirmed_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'parser', 'published', ?, ?)`)
let n = 0
picks.forEach((p, i) => {
  const level = p.max_level === 'EMT-P' ? 'EMT-2' : p.max_level
  const url = p.website ?? 'https://example.org/'
  n += Number(insert.run(p.id, p.source_id, url, `${level} 複訓（範例）`, level, 'continuing', day(7 + i * 5), day(8 + i * 5), p.county, 24, 3000, 40, now, now).changes)
  n += Number(insert.run(p.id, p.source_id, url, `${level} 初訓（範例）`, level, 'training', day(30 + i * 9), day(40 + i * 9), p.county, level === 'EMT-1' ? 40 : 280, level === 'EMT-1' ? 6000 : 30000, 30, now, now).changes)
})
console.log(`新增 ${n} 筆範例場次`)
