'use client'

import { useActionState } from 'react'
import { SubmitButton } from '@/components/submit-button'
import { SelectField } from '@/components/select-field'
import { TextField } from '@/components/text-field'
import { Notice } from '@/components/notice'
import { MESSAGE_MAX, REPORT_KINDS } from '@/lib/reports'
import { reportAction } from './actions'

export function ReportForm({ sessionId }: { sessionId?: number }) {
  const [state, action] = useActionState(reportAction, null)
  const v = state?.values
  return (
    <form action={action} className="panel grid gap-4 p-5">
      {state && <Notice tone="error">{state.error}</Notice>}
      {sessionId && <input type="hidden" name="session_id" value={sessionId} />}
      {/* 給機器人的陷阱欄位，真人看不到也不會用鍵盤跳到這裡 */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <div key={state?.n ?? 0} className="grid gap-4">
        <SelectField label="哪裡有誤" name="kind" value={v?.kind} options={REPORT_KINDS} placeholder="請選擇" required />
        <label className="grid gap-1.5">
          <span className="text-sm font-medium leading-none">說明</span>
          <textarea
            name="message"
            required
            minLength={5}
            maxLength={MESSAGE_MAX}
            rows={5}
            defaultValue={v?.message}
            placeholder="例如：官網寫的日期是 1 月 12 日"
            className="w-full rounded-md border border-input bg-card px-3 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:text-sm"
          />
        </label>
        <TextField label="Email（選填，需要回覆時才會用到）" type="email" name="email" autoComplete="email" defaultValue={v?.email} />
      </div>
      <SubmitButton>送出回報</SubmitButton>
    </form>
  )
}
