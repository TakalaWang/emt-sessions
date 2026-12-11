'use client'

import { useState } from 'react'
import Field, { FieldLabel } from '@/components/smoothui/field'
import Input from '@/components/smoothui/input'

// 篩選用的日期欄：選好完整日期（或清空）就自動送出，不必再按「查詢」。
// 鍵盤逐位輸入年份時（0002、0020…）不送出，等年份打完；值存在這裡，換頁不重建欄位、不丟焦點
export function DateFilter({ label, name, value }: { label: string; name: string; value?: string }) {
  const [v, setV] = useState(value ?? '')
  const [prop, setProp] = useState(value)
  if (prop !== value) {
    setProp(value)
    setV(value ?? '')
  }
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Input
        type="date"
        name={name}
        value={v}
        className="h-11 border-input bg-card sm:h-10"
        onChange={(e) => {
          const next = e.currentTarget.value
          setV(next)
          if (next === '' || /^2\d{3}-\d{2}-\d{2}$/.test(next)) e.currentTarget.form?.requestSubmit()
        }}
      />
    </Field>
  )
}
