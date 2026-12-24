'use client'

import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'

// 捲到接近清單底部時自動載入下一批：把網址上的顯示筆數換大，伺服器重新輸出清單
// ponytail: 每次都重抓整份清單（越載越多），幾百場沒問題；上千場再改成只抓下一批
export function LoadMore({ href }: { href: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const router = useRouter()
  useEffect(() => {
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        router.replace(href, { scroll: false })
      },
      { rootMargin: '800px' },
    )
    io.observe(ref.current!)
    return () => io.disconnect()
  }, [href, router])
  return (
    <p ref={ref} role="status" className="py-4 text-center text-sm text-muted-foreground">
      載入更多場次…
      {/* 沒有 JavaScript 時（含搜尋引擎）仍然到得了後面的場次 */}
      <noscript><a href={href}>顯示更多場次</a></noscript>
    </p>
  )
}
