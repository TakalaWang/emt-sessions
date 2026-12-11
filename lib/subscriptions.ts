import type { DatabaseSync } from 'node:sqlite'
import { randomBytes } from 'node:crypto'
import { normalizeCounty } from './counties.ts'
import type { Level } from './types.ts'
import { todayTaipei } from './dates.ts'

const LEVELS = ['EMT-1', 'EMT-2', 'EMT-P']
const DATE = /^\d{4}-\d{2}-\d{2}$/
const CONFIRM_MINUTES = 15
export const MAX_MAILS_PER_DAY = 5
// 所有人加起來每天最多寄幾封確認信與管理連結，保留全站寄信額度給到期提醒
const USER_MAILS_PER_DAY = 30
export const USER_STOPPED = '使用者停止寄信'

// 表單錯誤訊息。頁面只顯示這些字串，網址參數帶別的文字一律忽略
export const FORM_ERRORS = {
  email: '請填寫正確的 Email',
  level: '請選擇證照級別',
  date: '請填寫正確的到期日',
  past: '到期日已過，無法提醒，請確認年份',
  county: '請選擇推薦場次的縣市',
  send: '確認信寄送失敗，請稍後再試',
}
export const isFormError = (s: unknown): s is string => Object.values(FORM_ERRORS).includes(s as string)

const newToken = () => randomBytes(32).toString('base64url')
const minutesLater = (now: string, m: number) => new Date(Date.parse(now) + m * 60_000).toISOString()

export type CertInput = { level: string; expiry_date: string; county: string }
export type Subscriber = { id: number; email: string; token: string; confirmed_at: string | null; stopped_at: string | null; stop_reason: string | null }
export type Certificate = { id: number; level: Level; expiry_date: string; county: string; active: number }

// 回傳錯誤訊息；null 表示通過
export function checkCert(c: CertInput, today = todayTaipei(new Date())): string | null {
  if (!LEVELS.includes(c.level)) return FORM_ERRORS.level
  if (!DATE.test(c.expiry_date) || Number.isNaN(Date.parse(c.expiry_date))) return FORM_ERRORS.date
  if (c.expiry_date <= today) return FORM_ERRORS.past
  if (!normalizeCounty(c.county)) return FORM_ERRORS.county
  return null
}

export const normalizeEmail = (s: string) => s.trim().toLowerCase()
// ponytail: 只擋明顯打錯的格式；地址是否真的存在由確認信判斷
export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 254

export function mailsToday(db: DatabaseSync, email: string, now: string): number {
  const since = new Date(Date.parse(now) - 86_400_000).toISOString()
  return (db.prepare('SELECT count(*) n FROM email_log WHERE email = ? AND sent_at > ?').get(email, since) as { n: number }).n
}

// 給表單用：取出證照欄位
export const certFrom = (fd: FormData): CertInput => ({
  level: String(fd.get('level') ?? '').trim(),
  expiry_date: String(fd.get('expiry_date') ?? '').trim(),
  county: String(fd.get('county') ?? '').trim(),
})

// 使用者觸發的信（確認信、管理連結）今天是否還能寄：同一地址與全站合計都有上限
export function canSendUserMail(db: DatabaseSync, email: string, now: string): boolean {
  const since = new Date(Date.parse(now) - 86_400_000).toISOString()
  const all = db.prepare('SELECT count(*) n FROM email_log WHERE sent_at > ?').get(since) as { n: number }
  return all.n < USER_MAILS_PER_DAY && mailsToday(db, email, now) < MAX_MAILS_PER_DAY
}

export function logMail(db: DatabaseSync, email: string, kind: string, now: string) {
  db.prepare('INSERT INTO email_log (email, kind, sent_at) VALUES (?, ?, ?)').run(email, kind, now)
}

// 公開表單送出：建立尚未生效的證照與確認權杖。超過寄信上限回傳 null
export function subscribe(db: DatabaseSync, email: string, cert: CertInput, now: string) {
  if (!canSendUserMail(db, email, now)) return null
  const token = newToken()
  db.exec('BEGIN IMMEDIATE')
  try {
    // 尚未確認的地址重新送出時更新建立時間，免得被每日清理當成過期資料刪掉
    db.prepare(
      `INSERT INTO subscribers (email, token, created_at) VALUES (?, ?, ?)
       ON CONFLICT (email) DO UPDATE SET created_at = excluded.created_at WHERE confirmed_at IS NULL`,
    ).run(
      email,
      newToken(),
      now,
    )
    const { id: subscriberId } = db.prepare('SELECT id FROM subscribers WHERE email = ?').get(email) as { id: number }
    const { id: certificateId } = db
      .prepare('INSERT INTO certificates (subscriber_id, level, expiry_date, county, created_at) VALUES (?, ?, ?, ?, ?) RETURNING id')
      .get(subscriberId, cert.level, cert.expiry_date, normalizeCounty(cert.county), now) as { id: number }
    db.prepare('INSERT INTO confirmations (token, certificate_id, expires_at) VALUES (?, ?, ?)').run(
      token,
      certificateId,
      minutesLater(now, CONFIRM_MINUTES),
    )
    logMail(db, email, 'confirm', now)
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
  return token
}

// 點確認：權杖有效且未使用才生效。回傳管理用權杖
export function confirm(db: DatabaseSync, token: string, now: string): string | null {
  const row = db
    .prepare(
      `SELECT c.certificate_id, x.subscriber_id FROM confirmations c JOIN certificates x ON x.id = c.certificate_id
       WHERE c.token = ? AND c.used_at IS NULL AND c.expires_at > ?`,
    )
    .get(token, now) as { certificate_id: number; subscriber_id: number } | undefined
  if (!row) return null
  // 共用連線：中途失敗一定要 ROLLBACK，否則之後的寫入都會卡在這個交易裡
  db.exec('BEGIN IMMEDIATE')
  try {
    db.prepare('UPDATE confirmations SET used_at = ? WHERE token = ?').run(now, token)
    // 已有同級別、同到期日的生效證照就不再啟用第二張，避免重複訂閱收到兩封一樣的提醒
    db.prepare(
      `UPDATE certificates SET active = 1 WHERE id = ? AND NOT EXISTS (
         SELECT 1 FROM certificates o WHERE o.subscriber_id = certificates.subscriber_id AND o.active = 1
         AND o.level = certificates.level AND o.expiry_date = certificates.expiry_date)`,
    ).run(row.certificate_id)
    // 能點確認信代表地址可用，解除先前因退信造成的停寄
    db.prepare(
      'UPDATE subscribers SET confirmed_at = coalesce(confirmed_at, ?), stopped_at = NULL, stop_reason = NULL WHERE id = ?',
    ).run(now, row.subscriber_id)
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
  return (db.prepare('SELECT token FROM subscribers WHERE id = ?').get(row.subscriber_id) as { token: string }).token
}

export function bySubscriberToken(db: DatabaseSync, token: string) {
  const sub = db
    .prepare('SELECT id, email, token, confirmed_at, stopped_at, stop_reason FROM subscribers WHERE token = ? AND confirmed_at IS NOT NULL')
    .get(token) as Subscriber | undefined
  if (!sub) return null
  const certs = db
    .prepare('SELECT id, level, expiry_date, county, active FROM certificates WHERE subscriber_id = ? AND active = 1 ORDER BY expiry_date')
    .all(sub.id) as Certificate[]
  return { sub, certs }
}

export function addCertificate(db: DatabaseSync, subscriberId: number, cert: CertInput, now: string) {
  db.prepare(
    'INSERT INTO certificates (subscriber_id, level, expiry_date, county, active, created_at) VALUES (?, ?, ?, ?, 1, ?)',
  ).run(subscriberId, cert.level, cert.expiry_date, normalizeCounty(cert.county), now)
}

export function updateCertificate(db: DatabaseSync, subscriberId: number, id: number, cert: CertInput) {
  const before = db.prepare('SELECT expiry_date FROM certificates WHERE id = ? AND subscriber_id = ?').get(id, subscriberId) as
    | { expiry_date: string }
    | undefined
  if (!before) return
  db.prepare('UPDATE certificates SET level = ?, expiry_date = ?, county = ? WHERE id = ?').run(
    cert.level,
    cert.expiry_date,
    normalizeCounty(cert.county),
    id,
  )
  // 展延後換了到期日，提醒重新計算
  if (before.expiry_date !== cert.expiry_date) db.prepare('DELETE FROM reminders WHERE certificate_id = ?').run(id)
}

export function deleteCertificate(db: DatabaseSync, subscriberId: number, id: number) {
  db.prepare('DELETE FROM certificates WHERE id = ? AND subscriber_id = ?').run(id, subscriberId)
}

// 刪除全部資料，連同寄信紀錄
export function deleteSubscriber(db: DatabaseSync, subscriberId: number) {
  const { email } = db.prepare('SELECT email FROM subscribers WHERE id = ?').get(subscriberId) as { email: string }
  db.prepare('DELETE FROM subscribers WHERE id = ?').run(subscriberId)
  db.prepare('DELETE FROM email_log WHERE email = ?').run(email)
}

export function setStopped(db: DatabaseSync, subscriberId: number, reason: string | null, now: string) {
  db.prepare('UPDATE subscribers SET stopped_at = ?, stop_reason = ? WHERE id = ?').run(reason ? now : null, reason, subscriberId)
}

export function regenerateToken(db: DatabaseSync, subscriberId: number): string {
  const token = newToken()
  db.prepare('UPDATE subscribers SET token = ? WHERE id = ?').run(token, subscriberId)
  return token
}

// 退信或垃圾信檢舉：停止寄送
// 每天清掉不再需要的資料：未確認的地址與證照、過期的確認權杖、超過計數期間的寄信紀錄
export function purgeStale(db: DatabaseSync, now: string) {
  const ago = (days: number) => new Date(Date.parse(now) - days * 86_400_000).toISOString()
  db.prepare('DELETE FROM subscribers WHERE confirmed_at IS NULL AND created_at < ?').run(ago(1))
  db.prepare('DELETE FROM certificates WHERE active = 0 AND created_at < ?').run(ago(1))
  db.prepare('DELETE FROM confirmations WHERE expires_at < ?').run(now)
  db.prepare('DELETE FROM email_log WHERE sent_at < ?').run(ago(1))
  db.prepare('DELETE FROM mail_sends WHERE sent_at < ?').run(ago(31))
}

export function stopByEmail(db: DatabaseSync, email: string, reason: string, now: string) {
  db.prepare('UPDATE subscribers SET stopped_at = ?, stop_reason = ? WHERE email = ?').run(now, reason, normalizeEmail(email))
}
