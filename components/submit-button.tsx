'use client'

import { useState } from 'react'
import { useFormStatus } from 'react-dom'
import Button, { type SmoothButtonProps } from '@/components/smoothui/smooth-button'

// 送出中顯示 SmoothButton 的 loading 動畫；同一張表單有多顆送出鈕時，只有被按的那顆轉圈
// （按 Enter 送出時瀏覽器也會觸發預設送出鈕的 click）
// confirmText：按下時先用瀏覽器的確認視窗問一次（刪除類動作）
export function SubmitButton({ onClick, confirmText, className, ...props }: Omit<SmoothButtonProps, 'type' | 'loading'> & { confirmText?: string }) {
  const { pending } = useFormStatus()
  const [clicked, setClicked] = useState(false)
  // 送出結束就清掉「被按過」；在 render 時比對前一次狀態（React 建議的寫法，不用 effect）
  const [prevPending, setPrevPending] = useState(pending)
  if (prevPending !== pending) {
    setPrevPending(pending)
    if (!pending) setClicked(false)
  }
  return (
    <Button
      {...props}
      // 手機上跟輸入欄一樣高（44px），好點
      className={props.size ? className : `h-11 sm:h-10 ${className ?? ''}`}
      type="submit"
      loading={pending && clicked}
      disabled={props.disabled || pending}
      onClick={(e) => {
        if (confirmText && !window.confirm(confirmText)) return e.preventDefault()
        setClicked(true)
        onClick?.(e)
      }}
    />
  )
}
