'use client'

import { useEffect, useRef } from 'react'
import { useFormStatus } from 'react-dom'

// 放在篩選表單裡：送出中替表單加上 data-pending，CSS 讓結果區變淡，看得出「正在查」
export function FormPending() {
  const { pending } = useFormStatus()
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    ref.current?.closest('form')?.toggleAttribute('data-pending', pending)
  }, [pending])
  return <span ref={ref} hidden />
}
