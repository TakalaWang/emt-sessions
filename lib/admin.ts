import { createHash, timingSafeEqual } from 'node:crypto'

const sha = (s: string) => createHash('sha256').update(s).digest()

// 管理頁用 HTTP Basic 驗證：帳號 admin，密碼為 ADMIN_PASSWORD；沒設密碼一律拒絕
export function isAdmin(authorization: string | null): boolean {
  const password = process.env.ADMIN_PASSWORD
  if (!password || !authorization?.startsWith('Basic ')) return false
  // 兩邊先雜湊成等長再做固定時間比較，避免從回應時間猜密碼
  return timingSafeEqual(sha(Buffer.from(authorization.slice(6), 'base64').toString()), sha(`admin:${password}`))
}
