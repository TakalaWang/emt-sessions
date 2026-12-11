'use client'

import { useId, useState } from 'react'
import Select from '@/components/smoothui/select'
import { InfoTip } from '@/components/info-tip'

// SmoothUI Select + 標籤。值由 Select 內的隱藏欄位隨表單送出（伺服器端 checkCert 仍會再檢查）。
// 值存在這裡：換頁後網址條件改變時跟著更新，不必重建整張表單（重建會讓鍵盤焦點跑回頁首）
export function SelectField(props: {
  label: string
  name: string
  value?: string
  options: readonly (readonly [string, string])[]
  placeholder: string
  allowEmpty?: boolean
  autoSubmit?: boolean
  required?: boolean
  tip?: string
}) {
  const id = useId()
  const [value, setValue] = useState(props.value ?? '')
  const [prop, setProp] = useState(props.value)
  if (prop !== props.value) {
    setProp(props.value)
    setValue(props.value ?? '')
  }
  const options = props.options.map(([value, label]) => ({ value, label }))
  return (
    <div className="relative flex w-full flex-col gap-1.5">
      <span className="flex h-3.5 items-center gap-1">
        <span id={id} className="text-sm font-medium leading-none">{props.label}</span>
        {props.tip && <InfoTip label={`${props.label}說明`}>{props.tip}</InfoTip>}
      </span>
      <Select
        aria-labelledby={id}
        name={props.name}
        value={value}
        placeholder={props.placeholder}
        required={props.required}
        options={props.allowEmpty ? [{ value: '', label: props.placeholder }, ...options] : options}
        className="h-11 border-input bg-card sm:h-10"
        onValueChange={(v) => {
          setValue(v)
          // 篩選選單一改就送出，手機上不必再按「查詢」；等隱藏欄位更新完再送
          if (props.autoSubmit) setTimeout(() => document.getElementById(id)?.closest('form')?.requestSubmit())
        }}
      />
      {/* 隱藏欄位不會觸發瀏覽器的必填檢查；用一個看不見的 input 讓瀏覽器在送出前提示「請選擇」 */}
      {props.required && (
        <input
          tabIndex={-1}
          aria-hidden
          required
          value={value}
          onChange={() => {}}
          className="pointer-events-none absolute bottom-0 left-4 h-px w-px opacity-0"
        />
      )}
    </div>
  )
}
