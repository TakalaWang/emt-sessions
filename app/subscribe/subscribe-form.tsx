'use client'

import { useActionState } from 'react'
import { SubmitButton } from '@/components/submit-button'
import { TextField } from '@/components/text-field'
import { CertFields } from '@/components/cert-fields'
import { Notice } from '@/components/notice'
import { subscribeAction } from './actions'

export function SubscribeForm() {
  const [state, action] = useActionState(subscribeAction, null)
  const v = state?.values
  return (
    <form action={action} className="panel grid gap-4 p-5">
      {state && <Notice tone="error">{state.error}</Notice>}
      {/* 每次送出失敗都重建欄位，帶回剛剛填的值（React 送出後會重設表單） */}
      <div key={state?.n ?? 0} className="grid gap-4">
        <TextField label="Email" type="email" name="email" required autoComplete="email" defaultValue={v?.email} />
        <CertFields level={v?.level} expiry={v?.expiry_date} county={v?.county} />
      </div>
      <SubmitButton>寄確認信</SubmitButton>
    </form>
  )
}
