'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { motion, useReducedMotion } from 'motion/react'

const LINKS = [
  ['/', '場次查詢'],
  ['/institutions', '機構目錄'],
  ['/subscribe', '到期提醒'],
  ['/about', '關於'],
] as const

export function SiteNav() {
  const path = usePathname()
  const reduce = useReducedMotion()
  return (
    <nav aria-label="主要" className="-mx-2 -my-1 flex gap-1 overflow-x-auto py-1 text-sm">
      {LINKS.map(([href, label]) => {
        // 管理頁與確認頁都屬於「到期提醒」
        const current = href === '/' ? path === '/' : href === '/subscribe' ? /^\/(subscribe|manage|confirm)/.test(path) : path.startsWith(href)
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? 'page' : undefined}
            className="state-transition relative isolate whitespace-nowrap rounded-md px-2.5 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground aria-[current=page]:font-medium aria-[current=page]:text-accent-foreground aria-[current=page]:hover:bg-transparent"
          >
            {/* SmoothUI 的 layoutId 指示器：換頁時底色滑到新的項目 */}
            {current && (
              <motion.span
                layoutId="nav-current"
                className="absolute inset-0 -z-10 rounded-md bg-accent"
                transition={reduce ? { duration: 0 } : { type: 'spring', duration: 0.3, bounce: 0.1 }}
              />
            )}
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
