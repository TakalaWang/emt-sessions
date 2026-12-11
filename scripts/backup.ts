import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { getDb } from '../lib/db.ts'
import { todayTaipei } from '../lib/dates.ts'

// 每天一份，保留最近 30 份。VACUUM INTO 在網站運作中也能產生一致的副本
const dir = process.env.BACKUP_DIR ?? 'backups'
const keep = 30
mkdirSync(dir, { recursive: true })
const file = join(dir, `emt-${todayTaipei()}.db`)
rmSync(file, { force: true })
getDb().exec(`VACUUM INTO '${file.replaceAll("'", "''")}'`)
const old = readdirSync(dir).filter((f) => /^emt-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort().slice(0, -keep)
for (const f of old) rmSync(join(dir, f))
console.log(`已備份到 ${file}，刪除 ${old.length} 份舊備份`)
