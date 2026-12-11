import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { MailCheck, Trash2 } from 'lucide-react'
import { SubmitButton } from '@/components/submit-button'
import { TextField } from '@/components/text-field'
import { ResultPage } from '@/components/result-page'
import { LinkButton } from '@/components/link-button'
import { mailEnabled } from '@/lib/mail'
import { resendManageLinkAction } from '@/app/subscribe/actions'

export const metadata: Metadata = { robots: { index: false } }

export default async function ResendPage({ searchParams }: PageProps<'/manage'>) {
  const { sent, deleted } = await searchParams
  if (deleted) {
    return (
      <ResultPage
        icon={Trash2}
        tone="muted"
        title="資料已刪除"
        actions={
          <>
            <LinkButton href="/" size="sm">回到場次查詢</LinkButton>
            <LinkButton href="/subscribe" variant="outline" size="sm">重新訂閱</LinkButton>
          </>
        }
      >
        <p role="status">您的 Email、全部證照與寄信紀錄都已刪除，我們不會再寄信給您。</p>
      </ResultPage>
    )
  }
  if (!mailEnabled()) redirect('/subscribe')
  if (sent) {
    return (
      <ResultPage icon={MailCheck} title="請到信箱收管理連結">
        <p role="status">如果這個 Email 有訂閱提醒，管理連結已寄到信箱。</p>
      </ResultPage>
    )
  }
  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-8 sm:py-10">
      <div className="space-y-3">
        <h1 className="page-title">重寄管理連結</h1>
        <p className="text-muted-foreground">輸入訂閱時的 Email，我們會把管理連結寄給您，可用來修改證照或停止寄信。</p>
      </div>
      <form action={resendManageLinkAction} className="panel grid gap-4 p-5">
        <TextField label="訂閱時填的 Email" type="email" name="email" required autoComplete="email" />
        <SubmitButton>寄出管理連結</SubmitButton>
      </form>
    </main>
  )
}
