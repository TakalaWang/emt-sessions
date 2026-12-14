import { mkdirSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

import type { DatabaseSync } from 'node:sqlite'
import { getDb } from './db.ts'
import { layout } from './mail-layout.ts'

export type Mail = { to: string; subject: string; text: string; html?: string; headers?: Record<string, string>; replyTo?: string }

// Resend 免費方案每天 100 封、每月 3,000 封；上限設低一點，留空間給告警信
const DAILY_LIMIT = Number(process.env.MAIL_DAILY_LIMIT ?? 80)
const MONTHLY_LIMIT = Number(process.env.MAIL_MONTHLY_LIMIT ?? 2500)

export function mailUsage(db: DatabaseSync, now = new Date()) {
  const since = (ms: number) =>
    (db.prepare('SELECT count(*) n FROM mail_sends WHERE sent_at > ?').get(new Date(+now - ms).toISOString()) as { n: number }).n
  return { day: since(86_400_000), month: since(30 * 86_400_000), dailyLimit: DAILY_LIMIT, monthlyLimit: MONTHLY_LIMIT }
}

// 所有寄信都經過這裡：超過上限就拒寄（呼叫端會當成寄信失敗），
// 用量剛好到一半或剛好碰到上限時，寄一封告警信給 ADMIN_EMAIL。
// ponytail: 只擋總量，不分 IP；被灌時正常使用者當天也寄不出確認信，但帳單不會失控
export async function sendMail(mail: Mail, db = getDb()): Promise<void> {
  const u = mailUsage(db)
  const alert = async (why: string) => {
    const to = process.env.ADMIN_EMAIL
    if (!to || to === mail.to) return
    const text = `${why}\n近 24 小時已寄 ${u.day}/${u.dailyLimit} 封，近 30 天 ${u.month}/${u.monthlyLimit} 封。\n若不是正常使用，請到 /admin 查看或暫時移除 RESEND_API_KEY。`
    await deliver({ to, subject: `[EMT 寄信告警] ${why}`, text }).catch((e) => console.error(e))
    db.prepare('INSERT INTO mail_sends (sent_at) VALUES (?)').run(new Date().toISOString())
  }
  if (u.day >= u.dailyLimit || u.month >= u.monthlyLimit) {
    if (u.day === u.dailyLimit || u.month === u.monthlyLimit) await alert('寄信已達上限，暫停寄送')
    throw new Error('寄信已達用量上限')
  }
  await deliver(mail)
  db.prepare('INSERT INTO mail_sends (sent_at) VALUES (?)').run(new Date().toISOString())
  if (u.day + 1 === Math.floor(u.dailyLimit / 2)) await alert('寄信量已達每日上限的一半')
}

// 有 RESEND_API_KEY 就經 Resend 寄出；沒有就寫到 data/outbox/ 方便開發檢查
async function deliver(mail: Mail): Promise<void> {
  const key = process.env.RESEND_API_KEY
  if (!key) {
    const dir = process.env.MAIL_OUTBOX ?? 'data/outbox'
    mkdirSync(dir, { recursive: true })
    writeFileSync(`${dir}/${Date.now()}-${randomUUID().slice(0, 8)}.json`, JSON.stringify(mail, null, 2))
    return
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: [mail.to], subject: mail.subject, text: mail.text, html: mail.html, headers: mail.headers, reply_to: mail.replyTo }),
    signal: AbortSignal.timeout(30_000),
  })
  if (!res.ok) throw new Error(`寄信失敗 HTTP ${res.status}：${(await res.text()).slice(0, 200)}`)
}

export const siteUrl = () => process.env.SITE_URL ?? 'http://localhost:3000'

// 排程出問題時通知管理者。不受寄信總量上限限制（被灌信那天正是最需要告警的時候），但照樣記入用量；
// 寄不出去只記錄，不讓告警本身把排程弄掛
export async function alertAdmin(subject: string, lines: string[], db = getDb()) {
  const to = process.env.ADMIN_EMAIL
  console.error(`[告警] ${subject}：${lines.join(' / ')}`)
  if (!to) return
  if (!process.env.RESEND_API_KEY) console.error('沒有 RESEND_API_KEY，告警只寫進 outbox，不會真的寄出')
  try {
    await deliver({ to, subject: `[EMT 告警] ${subject}`, ...layout(subject, lines) })
    db.prepare('INSERT INTO mail_sends (sent_at) VALUES (?)').run(new Date().toISOString())
  } catch (e) {
    console.error(e)
  }
}

// 正式環境沒有寄信金鑰時，訂閱功能先不開放（MAIL_OUTBOX 用於測試）
export const mailEnabled = () =>
  !!process.env.RESEND_API_KEY || !!process.env.MAIL_OUTBOX || process.env.NODE_ENV !== 'production'
