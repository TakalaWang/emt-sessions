import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, truncateSync } from 'node:fs'
import { join } from 'node:path'
import { getDb } from '../lib/db.ts'
import { todayTaipei } from '../lib/dates.ts'
import { alertAdmin } from '../lib/mail.ts'

// 每天一份，保留最近 30 份。VACUUM INTO 在網站運作中也能產生一致的副本
const dir = process.env.BACKUP_DIR ?? 'backups'
const keep = 30
const file = join(dir, `emt-${todayTaipei()}.db`)
try {
  // 整段包起來：外接硬碟沒掛上時 mkdirSync 就會失敗
  mkdirSync(dir, { recursive: true })
  rmSync(file, { force: true })
  getDb().exec(`VACUUM INTO '${file.replaceAll("'", "''")}'`)
  const old = readdirSync(dir).filter((f) => /^emt-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort().slice(0, -keep)
  for (const f of old) rmSync(join(dir, f))
  console.log(`已備份到 ${file}，刪除 ${old.length} 份舊備份`)
} catch (e) {
  process.exitCode = 1
  await alertAdmin('資料庫備份失敗', [`${file}：${e}`])
}

// 順便輪替 logs/：超過 5 MB 就複製成 .1（蓋掉舊的）再清空。用清空而不是改名，
// 常駐的網站與 tunnel 還開著檔案，改名後它們會繼續寫進舊檔
for (const f of existsSync('logs') ? readdirSync('logs').filter((f) => f.endsWith('.log')) : []) {
  const path = join('logs', f)
  if (statSync(path).size > 5 * 1024 * 1024) {
    copyFileSync(path, `${path}.1`)
    truncateSync(path)
    console.log(`已輪替 ${path}`)
  }
}
