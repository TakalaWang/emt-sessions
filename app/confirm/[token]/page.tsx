import Link from 'next/link'
import { SubmitButton } from '@/components/submit-button'
import { confirmAction } from '@/app/subscribe/actions'

// 用按鈕確認，而不是打開連結就生效：信箱的安全掃描會自動開連結
export default async function ConfirmPage({ params, searchParams }: PageProps<'/confirm/[token]'>) {
  const { token } = await params
  const { error } = await searchParams
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">確認訂閱</h1>
      {error ? (
        <p className="text-destructive">
          這個確認連結已經失效。如果您已經按過「確認訂閱」，訂閱已生效，可到<Link href="/manage">重寄管理連結</Link>取得管理頁；如果是超過 15 分鐘，請<Link href="/subscribe">重新填寫</Link>。
        </p>
      ) : (
        <form action={confirmAction} className="space-y-4">
          <p className="text-muted-foreground">按下按鈕完成訂閱，之後會在證照到期前 1 年、6 個月、3 個月寄提醒給您。</p>
          <input type="hidden" name="token" value={token} />
          <SubmitButton>確認訂閱</SubmitButton>
        </form>
      )}
    </main>
  )
}
