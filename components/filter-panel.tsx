'use client'

import { Collapsible } from '@base-ui/react/collapsible'
import { SlidersHorizontal } from 'lucide-react'

// 篩選面板：手機上預設收合，只露出條件晶片與「篩選」按鈕；電腦版一律展開
export function FilterPanel({ chips, active, children }: { chips: React.ReactNode; active: number; children: React.ReactNode }) {
  return (
    <Collapsible.Root className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Collapsible.Trigger className="group inline-flex h-9 items-center gap-1.5 rounded-md border border-input bg-card px-3 text-sm font-medium state-transition hover:bg-muted focus-ring sm:hidden">
          <SlidersHorizontal aria-hidden className="size-4" />
          篩選
          {active > 0 && <span className="rounded-full bg-primary px-1.5 text-xs leading-5 text-primary-foreground tabular-nums">{active}</span>}
        </Collapsible.Trigger>
        {chips}
      </div>
      {/* 收合時仍留在 DOM：欄位值照樣隨表單送出 */}
      <Collapsible.Panel
        keepMounted
        data-filter-panel
        className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none sm:h-auto! sm:overflow-visible"
      >
        {children}
      </Collapsible.Panel>
    </Collapsible.Root>
  )
}
