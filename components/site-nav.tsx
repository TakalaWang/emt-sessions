'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { motion, useReducedMotion } from 'motion/react'
import { BellRing, Building2, CalendarSearch, Info } from 'lucide-react'

const LINKS = [
  ['/', '場次查詢', CalendarSearch],
  ['/institutions', '機構目錄', Building2],
  ['/subscribe', '到期提醒', BellRing],
  ['/about', '關於', Info],
] as const

// 電腦版：頁首裡的一排連結；手機：固定在畫面底部的圖示分頁
export function SiteNav() {
  const path = usePathname()
  const reduce = useReducedMotion()
  return (
    <nav
      aria-label="主要"
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:static sm:flex sm:gap-1 sm:border-0 sm:bg-transparent sm:pb-0 sm:text-sm"
    >
      {LINKS.map(([href, label, Icon]) => {
        // 管理頁與確認頁都屬於「到期提醒」
        const current = href === '/' ? path === '/' : href === '/subscribe' ? /^\/(subscribe|manage|confirm)/.test(path) : path.startsWith(href)
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? 'page' : undefined}
            className="group relative isolate flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[0.6875rem] text-muted-foreground state-transition aria-[current=page]:font-medium aria-[current=page]:text-accent-foreground sm:flex-row sm:gap-1.5 sm:rounded-md sm:px-2.5 sm:py-1.5 sm:text-sm sm:hover:bg-muted sm:hover:text-foreground sm:aria-[current=page]:hover:bg-transparent"
          >
            {/* SmoothUI 的 layoutId 指示器：換頁時底色滑到新的項目 */}
            {current && (
              <motion.span
                layoutId="nav-current"
                className="absolute inset-x-3 top-1 bottom-auto -z-10 h-7 rounded-full bg-accent sm:inset-0 sm:h-auto sm:rounded-md"
                transition={reduce ? { duration: 0 } : { type: 'spring', duration: 0.3, bounce: 0.1 }}
              />
            )}
            <Icon aria-hidden className="size-5 sm:size-4" />
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
