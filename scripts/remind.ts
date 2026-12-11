import { getDb } from '../lib/db.ts'
import { todayTaipei } from '../lib/dates.ts'
import { sendMail, siteUrl } from '../lib/mail.ts'
import { layout } from '../lib/mail-layout.ts'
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
  const to = process.env.ADMIN_EMAIL
  if (to) {
    await sendMail({ to, subject: `EMT 到期提醒：${failed} 封寄送失敗`, ...layout('到期提醒寄送失敗', [`${today} 有 ${failed} 封提醒寄送失敗，明天會自動重試。請查看 logs/remind.log。`]) }).catch(
      (e) => console.error(e),
    )
  }
}
