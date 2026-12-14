'use server'

import { redirect } from 'next/navigation'
import { allowRequest } from '@/app/client-ip'
import { getDb } from '@/lib/db'
import { layout } from '@/lib/mail-layout'
import { mailEnabled, sendMail, siteUrl } from '@/lib/mail'
import {
  canSendUserMail, certFrom, checkCert, confirm, FORM_ERRORS, isEmail, logMail, normalizeEmail, subscribe,
} from '@/lib/subscriptions'

const field = (fd: FormData, name: string) => String(fd.get(name) ?? '').trim()

export type SubscribeState = { error: string; values: Record<string, string>; n: number } | null

// 驗證失敗時把使用者填的值帶回去，表單不會被清空
export async function subscribeAction(prev: SubscribeState, fd: FormData): Promise<SubscribeState> {
  if (!mailEnabled()) redirect('/subscribe')
  const email = normalizeEmail(field(fd, 'email'))
  const cert = certFrom(fd)
  const fail = (error: string) => ({
    error,
    values: { email: field(fd, 'email'), level: cert.level, expiry_date: cert.expiry_date, county: cert.county },
    n: (prev?.n ?? 0) + 1,
  })
  const error = isEmail(email) ? checkCert(cert) : FORM_ERRORS.email
  if (error) return fail(error)
  // 同一 IP 超過次數時明講（不會洩漏任何地址的資訊），免得使用者以為信寄出了
  if (!(await allowRequest())) return fail(FORM_ERRORS.busy)
  const token = subscribe(getDb(), email, cert, new Date().toISOString())
  // 超過當日上限時不寄信，但畫面一樣，避免被拿來探測或轟炸信箱
  if (token) {
    let sent = true
    try {
      await sendMail({
        to: email,
        subject: '請確認 EMT 證照到期提醒',
        ...layout('請確認您的訂閱', [
          '請在 15 分鐘內按下面的按鈕，再按「確認訂閱」，證照到期提醒才會生效。',
          { button: '確認訂閱', url: `${siteUrl()}/confirm/${token}` },
          { small: '連結 15 分鐘內有效，過期請回到網站的「到期提醒」重新填寫。如果您沒有申請，請忽略這封信，我們不會再寄信給您。' },
        ]),
      })
    } catch (e) {
      console.error(e)
      sent = false
    }
    if (!sent) return fail(FORM_ERRORS.send)
  }
  redirect('/subscribe/sent')
}

export async function confirmAction(fd: FormData) {
  const manage = confirm(getDb(), field(fd, 'token'), new Date().toISOString())
  if (!manage) redirect(`/confirm/${encodeURIComponent(field(fd, 'token'))}?error=1`)
  redirect(`/manage/${manage}?welcome=1`)
}

export async function resendManageLinkAction(fd: FormData) {
  if (!mailEnabled()) redirect('/subscribe')
  const db = getDb()
  const email = normalizeEmail(field(fd, 'email'))
  const now = new Date().toISOString()
  const sub = db.prepare('SELECT token FROM subscribers WHERE email = ? AND confirmed_at IS NOT NULL').get(email) as
    | { token: string }
    | undefined
  // 不論地址有沒有訂閱，畫面都一樣，避免洩漏誰訂閱了
  if (sub && canSendUserMail(db, email, now) && (await allowRequest())) {
    logMail(db, email, 'manage-link', now)
    await sendMail({
      to: email,
      subject: 'EMT 證照到期提醒：管理連結',
      ...layout('您的管理連結', [
        '用這個連結可以修改、新增或刪除證照，也可以暫停或取消提醒。',
        { button: '開啟管理頁', url: `${siteUrl()}/manage/${sub.token}` },
        { small: '這個連結等同您的帳號，請勿轉寄。' },
      ]),
    }).catch((e) => console.error(e))
  }
  redirect('/manage?sent=1')
}
