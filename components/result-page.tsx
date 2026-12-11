import type { LucideIcon } from 'lucide-react'

// 送出後、確認、刪除、找不到頁面等「結果頁」：大圖示、一行主訊息、動作按鈕、補充說明
export function ResultPage(props: {
  icon: LucideIcon
  tone?: 'ok' | 'muted' | 'error'
  title: string
  children?: React.ReactNode
  actions?: React.ReactNode
}) {
  const color = props.tone === 'error' ? 'bg-destructive/10 text-destructive-ink' : props.tone === 'muted' ? 'bg-muted text-muted-foreground' : 'bg-accent text-accent-foreground'
  return (
    <main className="mx-auto flex max-w-xl flex-col items-center gap-5 px-4 py-12 text-center sm:py-16">
      <div className={`flex size-16 items-center justify-center rounded-full ${color} animate-in fade-in zoom-in-90 duration-300 ease-out motion-reduce:animate-none`}>
        <props.icon aria-hidden className="size-8" />
      </div>
      <h1 className="page-title">{props.title}</h1>
      {props.children && <div className="max-w-prose space-y-2 text-muted-foreground">{props.children}</div>}
      {props.actions && <div className="flex flex-wrap justify-center gap-2">{props.actions}</div>}
    </main>
  )
}
