'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import Button from '@/components/smoothui/smooth-button'

// 複製目前頁面的網址（不含 ?參數）
export function CopyLink({ label }: { label: string }) {
  const [done, setDone] = useState(false)
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(location.origin + location.pathname)
        setDone(true)
      }}
    >
      {done ? <Check aria-hidden /> : <Copy aria-hidden />}
      <span aria-live="polite">{done ? '已複製' : label}</span>
    </Button>
  )
}
