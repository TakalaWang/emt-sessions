'use client'

import { Toast } from '@base-ui/react/toast'
import { useEffect, useRef } from 'react'
import { CircleCheck, X } from 'lucide-react'

function Show({ message }: { message: string }) {
  const toasts = Toast.useToastManager()
  const shown = useRef(false)
  useEffect(() => {
    if (shown.current) return
    shown.current = true
    toasts.add({ title: message, timeout: 4000 })
  }, [toasts, message])
  return (
    <Toast.Portal>
      <Toast.Viewport className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-4 z-50 mx-auto sm:right-6 sm:bottom-6 sm:left-auto sm:w-80">
        {toasts.toasts.map((t) => (
          <Toast.Root
            key={t.id}
            toast={t}
            className="overlay-surface flex items-start gap-2.5 rounded-lg bg-card px-4 py-3 text-sm transition-[opacity,translate] duration-200 ease-out data-ending-style:translate-y-2 data-ending-style:opacity-0 data-starting-style:translate-y-2 data-starting-style:opacity-0 motion-reduce:transition-none"
          >
            <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-foreground" />
            <Toast.Title className="min-w-0 flex-1 font-normal" />
            <Toast.Close aria-label="關閉" className="-m-1 rounded p-1 text-muted-foreground hover:text-foreground focus-ring">
              <X aria-hidden className="size-4" />
            </Toast.Close>
          </Toast.Root>
        ))}
      </Toast.Viewport>
    </Toast.Portal>
  )
}

// 動作完成的提示：右下角（手機在底部導覽上方）滑入，4 秒後消失
export function ToastOnce({ message }: { message: string }) {
  return (
    <Toast.Provider>
      <Show message={message} />
    </Toast.Provider>
  )
}
