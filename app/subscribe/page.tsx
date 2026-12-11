import type { Metadata } from 'next'
import Link from 'next/link'
import { BellRing, Mail, MailCheck, ShieldCheck } from 'lucide-react'
import { mailEnabled } from '@/lib/mail'
import { Notice } from '@/components/notice'
import { LinkButton } from '@/components/link-button'
import { SubscribeForm } from './subscribe-form'

export const metadata: Metadata = {
  title: 'EMT 證照到期提醒',
  description: 'EMT（救護技術員）證書到期前寄 Email 提醒，並附上你所在縣市近期可報名的複訓（繼續教育）場次。免費訂閱，可隨時取消。',
  alternates: { canonical: '/subscribe' },
}

// 寄信設定（mailEnabled）要在執行時判斷，不能在建置時固定成靜態頁
export const dynamic = 'force-dynamic'

const STEPS = [
  [Mail, '填 Email 與證照'],
  [MailCheck, '開信確認訂閱'],
  [BellRing, '到期前 1 年、6 個月、3 個月提醒'],
] as const

export default function SubscribePage() {
  if (!mailEnabled()) {
    return (
      <main className="mx-auto max-w-xl space-y-6 px-4 py-8 sm:py-10">
        <h1 className="page-title">證照到期提醒</h1>
        <Notice>到期提醒功能即將開放，目前還不能訂閱。場次查詢與機構目錄可以正常使用。</Notice>
      </main>
    )
  }
  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-8 sm:py-10">
      <div className="space-y-3">
        <h1 className="page-title">證照到期提醒</h1>
        <p className="text-muted-foreground">提醒信會附上您所在縣市近期的繼續教育場次，不需要註冊帳號。</p>
      </div>
      <ol className="grid gap-2 sm:grid-cols-3">
        {STEPS.map(([Icon, text], i) => (
          <li key={text} className="flex items-center gap-2.5 rounded-lg bg-muted px-3 py-2.5 text-sm sm:flex-col sm:items-start sm:gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-card text-accent-foreground shadow-xs">
              <Icon aria-hidden className="size-4" />
            </span>
            <span><span className="sr-only">第 {i + 1} 步：</span>{text}</span>
          </li>
        ))}
      </ol>
      <SubscribeForm />
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck aria-hidden className="size-4 text-accent-foreground" />
          不收姓名、身分證、證號 · <Link href="/about#privacy">隱私權說明</Link>
        </span>
        <LinkButton href="/manage" variant="ghost" size="sm">已訂閱？重寄管理連結</LinkButton>
      </div>
    </main>
  )
}
