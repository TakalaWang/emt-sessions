'use client'

import { Popover } from '@base-ui/react/popover'
import { CircleHelp } from 'lucide-react'

// (?) 說明：Base UI 的 Tooltip 在觸控裝置上停用，所以用 Popover，滑鼠移上去也會開
export function InfoTip({ children, label = '說明' }: { children: React.ReactNode; label?: string }) {
  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        delay={150}
        aria-label={label}
        className="relative inline-flex size-5 shrink-0 items-center justify-center rounded-full align-middle text-muted-foreground state-transition hover:text-foreground focus-ring after:absolute after:-inset-2.5 after:content-['']"
      >
        <CircleHelp aria-hidden className="size-4" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={6} className="z-50">
          <Popover.Popup className="overlay-surface max-w-64 origin-(--transform-origin) rounded-lg bg-popover px-3 py-2 text-sm leading-relaxed text-popover-foreground transition-[opacity,scale] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
