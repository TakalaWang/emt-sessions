'use server'

import { redirect } from 'next/navigation'
import { getDb } from '@/lib/db'
import { layout } from '@/lib/mail-layout'
import { sendMail, siteUrl } from '@/lib/mail'
import {
  addCertificate, bySubscriberToken, canSendUserMail, certFrom, checkCert, deleteCertificate, deleteSubscriber, regenerateToken, setStopped,
  logMail, updateCertificate, USER_STOPPED,
} from '@/lib/subscriptions'

const field = (fd: FormData, name: string) => String(fd.get(name) ?? '').trim()

// 管理連結上的權杖就是身分；每個動作都重新查一次
function owner(fd: FormData) {
  const token = field(fd, 'token')
  const data = bySubscriberToken(getDb(), token)
  if (!data) redirect('/manage')
  return { token, sub: data.sub }
}

// t：每次動作都不同，連續兩次相同訊息（例如連刪兩張證照）也會重新顯示提示
const back = (token: string, msg: string, kind: 'msg' | 'error' = 'msg') =>
  redirect(`/manage/${token}?${kind}=${encodeURIComponent(msg)}&t=${Date.now()}`)

export async function addCertAction(fd: FormData) {
  const { token, sub } = owner(fd)
  const cert = certFrom(fd)
  const error = checkCert(cert)
  if (error) back(token, error, 'error')
  addCertificate(getDb(), sub.id, cert, new Date().toISOString())
  back(token, '已新增證照')
}

export async function updateCertAction(fd: FormData) {
  const { token, sub } = owner(fd)
  const cert = certFrom(fd)
  const error = checkCert(cert)
  if (error) back(token, error, 'error')
  updateCertificate(getDb(), sub.id, Number(fd.get('id')), cert)
  back(token, '已儲存')
}

export async function deleteCertAction(fd: FormData) {
  const { token, sub } = owner(fd)
  deleteCertificate(getDb(), sub.id, Number(fd.get('id')))
  back(token, '已刪除證照')
}

export async function stopAction(fd: FormData) {
  const { token, sub } = owner(fd)
  setStopped(getDb(), sub.id, USER_STOPPED, new Date().toISOString())
  back(token, '已停止寄信')
}

export async function resumeAction(fd: FormData) {
  const { token, sub } = owner(fd)
  setStopped(getDb(), sub.id, null, new Date().toISOString())
  back(token, '已恢復寄信')
}

export async function regenerateAction(fd: FormData) {
  const { sub } = owner(fd)
  const db = getDb()
  const now = new Date().toISOString()
  const fresh = regenerateToken(db, sub.id)
  // 寄信同樣受每日上限管制，避免拿著管理連結反覆按來耗光全站寄信額度
  if (!canSendUserMail(db, sub.email, now)) back(fresh, '已產生新的管理連結，舊連結已失效。今天寄信次數已達上限，請立刻把目前這頁的網址存起來', 'error')
  logMail(db, sub.email, 'manage-link', now)
  const sent = await sendMail({
    to: sub.email,
    subject: 'EMT 證照到期提醒：新的管理連結',
    ...layout('管理連結已更新', [
      '舊連結已經失效，之後請改用這個新連結。',
      { button: '開啟管理頁', url: `${siteUrl()}/manage/${fresh}` },
      { small: '這個連結等同您的帳號，請勿轉寄。' },
    ]),
  })
    .then(() => true)
    .catch((e) => (console.error(e), false))
  if (sent) back(fresh, '已產生新的管理連結，舊連結已失效，新連結也寄到您的信箱')
  back(fresh, '已產生新的管理連結，舊連結已失效。新連結寄送失敗，請立刻把目前這頁的網址存起來', 'error')
}

export async function deleteAllAction(fd: FormData) {
  const { token, sub } = owner(fd)
  if (fd.get('sure') !== 'yes') back(token, '請先勾選確認刪除', 'error')
  deleteSubscriber(getDb(), sub.id)
  redirect('/manage?deleted=1')
}
