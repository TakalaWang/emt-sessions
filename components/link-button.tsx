'use client'

import Link from 'next/link'
import type { VariantProps } from 'class-variance-authority'
import { smoothButtonVariants } from '@/components/smoothui/smooth-button'
import { cn } from '@/lib/utils'

// 長得像按鈕的連結。不用 SmoothButton asChild：它在伺服器端渲染時拿不到子元素，會整個漏掉
export function LinkButton({ href, external, variant = 'default', size = 'default', className, children, ...rest }: {
  href: string
  external?: boolean
  scroll?: boolean
  className?: string
  children: React.ReactNode
  'aria-label'?: string
} & Pick<VariantProps<typeof smoothButtonVariants>, 'variant' | 'size'>) {
  const props = { className: cn(smoothButtonVariants({ variant, size }), className), 'data-slot': 'link-button', 'data-variant': variant ?? 'default', ...rest }
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
      {children}
      {!rest['aria-label'] && <span className="sr-only">（另開視窗）</span>}
    </a>
  ) : (
    <Link href={href} {...props}>{children}</Link>
  )
}
