import type { ComponentProps } from 'react'

// 列表進場：逐筆淡入上移（純 CSS，伺服器輸出就看得到內容，不必等 JS）。延遲上限 12 筆；減少動態時直接顯示
export function AnimatedItem({ index, className, style, ...props }: ComponentProps<'li'> & { index: number }) {
  return (
    <li
      className={`animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-300 ease-out motion-reduce:animate-none ${className ?? ''}`}
      style={{ animationDelay: `${Math.min(index, 12) * 35}ms`, ...style }}
      {...props}
    />
  )
}
