import { getDb } from '../lib/db.ts'
import { todayTaipei } from '../lib/dates.ts'
import { alertAdmin, sendMail, siteUrl } from '../lib/mail.ts'
import { collectHealth, STALE_HOURS } from '../lib/health.ts'
import { runReminders } from '../lib/reminders.ts'
import { purgeStale } from '../lib/subscriptions.ts'

// 每天執行一次；可用 TODAY=YYYY-MM-DD 模擬某一天
const db = getDb()
const today = process.env.TODAY ?? todayTaipei()
const { sent, failed } = await runReminders(db, today, sendMail, siteUrl())
console.log(`${today}：寄出 ${sent} 封提醒，失敗 ${failed} 封（明天重試）`)
purgeStale(db, new Date().toISOString())

if (failed > 0) {
  process.exitCode = 1
  await alertAdmin(`到期提醒 ${failed} 封寄送失敗`, [`${today} 有 ${failed} 封提醒寄送失敗，明天會自動重試。請查看 logs/remind.log。`])
}

// 收集停擺偵測：收集掛掉時它自己寄不了信，由每天 09:00 的提醒排程代為檢查
const health = collectHealth(db)
if (health.stale) {
  console.error(`收集已超過 ${STALE_HOURS} 小時沒有執行（最後一次：${health.lastCollectAt ?? '從未'}）`)
  await alertAdmin('場次收集停擺', [`最後一次收集是 ${health.lastCollectAt ?? '從未執行'}，已超過 ${STALE_HOURS} 小時。請查看 logs/collect.log 與 launchctl list | grep emt。`])
}
