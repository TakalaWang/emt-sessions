import type { Metadata } from 'next'
import { MailCheck, Unlink } from 'lucide-react'
import { SubmitButton } from '@/components/submit-button'
import { ResultPage } from '@/components/result-page'
import { LinkButton } from '@/components/link-button'
import { confirmAction } from '@/app/subscribe/actions'

export const metadata: Metadata = { robots: { index: false } }

// 用按鈕確認，而不是打開連結就生效：信箱的安全掃描會自動開連結
export default async function ConfirmPage({ params, searchParams }: PageProps<'/confirm/[token]'>) {
  const { token } = await params
  const { error } = await searchParams
  if (error) {
    return (
      <ResultPage
        icon={Unlink}
        tone="muted"
        title="這個確認連結已經失效"
        actions={
          <>
            <LinkButton href="/manage" size="sm">重寄管理連結</LinkButton>
            <LinkButton href="/subscribe" variant="outline" size="sm">重新填寫</LinkButton>
          </>
        }
      >
        <p>已經按過確認的話訂閱已生效，可以重寄管理連結；超過 15 分鐘請重新填寫。</p>
      </ResultPage>
    )
  }
  return (
    <ResultPage
      icon={MailCheck}
      title="確認訂閱"
      actions={
        <form action={confirmAction}>
          <input type="hidden" name="token" value={token} />
          <SubmitButton>確認訂閱</SubmitButton>
        </form>
      }
    >
      <p>按下按鈕完成訂閱，之後會在證照到期前 1 年、6 個月、3 個月寄提醒給您。</p>
    </ResultPage>
  )
}
