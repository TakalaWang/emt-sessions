'use server'

import { redirect } from 'next/navigation'
import { allowRequest } from '@/app/client-ip'
import { getDb } from '@/lib/db'
import { sendMail, siteUrl } from '@/lib/mail'
import { getSessionSummary } from '@/lib/queries'
import { addReport, checkReport, REPORT_KINDS } from '@/lib/reports'

const field = (fd: FormData, name: string) => String(fd.get(name) ?? '').trim()

export type ReportState = { error: string; values: Record<string, string>; n: number } | null

export async function reportAction(prev: ReportState, fd: FormData): Promise<ReportState> {
  // 隱藏欄位：真人看不到，機器人常會填，填了就當作送出成功但不處理
  if (field(fd, 'website')) redirect('/report/sent')
  const input = { session_id: Number(field(fd, 'session_id')) || null, kind: field(fd, 'kind'), message: field(fd, 'message'), email: field(fd, 'email') }
  const fail = (error: string) => ({ error, values: { kind: input.kind, message: input.message, email: input.email }, n: (prev?.n ?? 0) + 1 })
  const error = checkReport(input)
  if (error) return fail(error)
  const db = getDb()
  if (!(await allowRequest())) return fail('這個網路今天送出太多次，請明天再試，或改用其他網路。')
  if (!addReport(db, input, new Date().toISOString())) return fail('今天收到的回報已達上限，請明天再試。')
  // 管理者信箱不公開：回報先存進資料庫（/admin 看得到），再寄通知；寄信失敗不影響回報
  const to = process.env.ADMIN_EMAIL
  if (to) {
    const s = input.session_id ? getSessionSummary(input.session_id, db) : undefined
    const kind = REPORT_KINDS.find(([k]) => k === input.kind)?.[1]
    await sendMail({
      to,
      subject: `[EMT 資料回報] ${kind}${s ? `：${s.institution_name} ${s.start_date}` : ''}`,
      text: [
        `類型：${kind}`,
        s ? `場次：${s.institution_name}｜${s.title}｜${s.start_date}｜${s.county}\n報名頁：${s.url}` : '場次：未指定',
        `回覆信箱：${input.email || '未留'}`,
        '',
        input.message,
        '',
        `處理：${siteUrl()}/admin`,
      ].join('\n'),
      replyTo: input.email || undefined,
    }).catch((e) => console.error(e))
  }
  redirect('/report/sent')
}
