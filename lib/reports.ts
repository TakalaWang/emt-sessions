import type { DatabaseSync } from 'node:sqlite'
import { isEmail, normalizeEmail } from './subscriptions.ts'

export const REPORT_KINDS = [
  ['date', '日期或時間不對'],
  ['fee', '費用不對'],
  ['seats', '名額或額滿不對'],
  ['gone', '場次取消或不存在'],
  ['institution', '機構資料不對或缺漏'],
  ['other', '其他'],
] as const

// ponytail: 全站每天最多收 30 則，擋灌爆寄信額度；真的被濫用再加 IP 限制
export const DAILY_REPORT_LIMIT = 30
export const MESSAGE_MAX = 1000

export type ReportInput = { session_id: number | null; kind: string; message: string; email: string }

export function checkReport(r: ReportInput): string | null {
  if (!REPORT_KINDS.some(([k]) => k === r.kind)) return '請選擇錯誤類型'
  if (r.message.length < 5) return '請簡單說明哪裡有誤（至少 5 個字）'
  if (r.message.length > MESSAGE_MAX) return `說明請在 ${MESSAGE_MAX} 字以內`
  if (r.email && !isEmail(normalizeEmail(r.email))) return 'Email 格式不正確，或留空'
  return null
}

// 回傳 false 代表今天已收滿
export function addReport(db: DatabaseSync, r: ReportInput, now: string): boolean {
  const since = new Date(Date.parse(now) - 86_400_000).toISOString()
  const n = (db.prepare('SELECT count(*) n FROM reports WHERE created_at > ?').get(since) as { n: number }).n
  if (n >= DAILY_REPORT_LIMIT) return false
  db.prepare('INSERT INTO reports (session_id, kind, message, email, created_at) VALUES (?, ?, ?, ?, ?)').run(
    r.session_id, r.kind, r.message, r.email ? normalizeEmail(r.email) : null, now,
  )
  return true
}
