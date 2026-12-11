import { SubmitButton } from '@/components/submit-button'
import { TextField } from '@/components/text-field'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { mailEnabled } from '@/lib/mail'
import { resendManageLinkAction } from '@/app/subscribe/actions'

export default async function ResendPage({ searchParams }: PageProps<'/manage'>) {
  const { sent, deleted } = await searchParams
  if (deleted) {
    return (
      <main className="mx-auto max-w-xl space-y-4 px-4 py-8 sm:py-10">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">資料已刪除</h1>
        <p role="status">您的 Email、全部證照與寄信紀錄都已刪除，我們不會再寄信給您。</p>
        <p className="text-sm text-muted-foreground">
          <Link href="/">回到場次查詢</Link>，或之後需要時再<Link href="/subscribe">重新訂閱</Link>。
        </p>
      </main>
    )
  }
  if (!mailEnabled()) redirect('/subscribe')
  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">重寄管理連結</h1>
      <p className="text-muted-foreground">輸入訂閱時的 Email，我們會把管理連結寄給您，可用來修改證照或停止寄信。</p>
      {sent ? (
        <p role="status" className="rounded-lg border border-primary/20 bg-accent px-4 py-3 text-sm text-accent-foreground">如果這個 Email 有訂閱提醒，管理連結已寄到信箱。</p>
      ) : (
        <form action={resendManageLinkAction} className="panel grid gap-4 p-5">
          <TextField label="訂閱時填的 Email" type="email" name="email" required autoComplete="email" />
          <SubmitButton>寄出管理連結</SubmitButton>
        </form>
      )}
    </main>
  )
}
