import { CircleCheck, TriangleAlert } from 'lucide-react'

// 頁內提示框：一般訊息用主色淡底，錯誤用紅色
export function Notice({ tone = 'info', children }: { tone?: 'info' | 'error'; children: React.ReactNode }) {
  const error = tone === 'error'
  const Icon = error ? TriangleAlert : CircleCheck
  return (
    <div
      role={error ? 'alert' : 'status'}
      className={`flex gap-2.5 rounded-lg border px-4 py-3 text-sm animate-in fade-in duration-200 motion-reduce:animate-none ${
        error ? 'border-destructive/25 bg-destructive/5 text-destructive-ink' : 'border-primary/20 bg-accent text-accent-foreground'
      }`}
    >
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 space-y-2">{children}</div>
    </div>
  )
}
