import Link from 'next/link'
import { SubmitButton } from '@/components/submit-button'
import { TextField } from '@/components/text-field'
import { CertFields } from '@/components/cert-fields'
import { mailEnabled } from '@/lib/mail'
import { isFormError } from '@/lib/subscriptions'
import { subscribeAction } from './actions'

export default async function SubscribePage({ searchParams }: PageProps<'/subscribe'>) {
  const { error } = await searchParams
  if (!mailEnabled()) {
    return (
      <main className="mx-auto max-w-xl space-y-6 px-4 py-8 sm:py-10">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">證照到期提醒</h1>
        <p role="status" className="rounded-lg border border-primary/20 bg-accent px-4 py-3 text-sm text-accent-foreground">到期提醒功能即將開放，目前還不能訂閱。場次查詢與機構目錄可以正常使用。</p>
      </main>
    )
  }
  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">證照到期提醒</h1>
      <p className="text-sm text-muted-foreground">
        登記證照到期日，我們會在到期前 1 年、6 個月、3 個月寄 Email 提醒您，並附上推薦縣市近期的繼續教育場次。不需要註冊帳號。
      </p>
      {isFormError(error) && <p role="alert" className="rounded-lg border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</p>}
      <form action={subscribeAction} className="panel grid gap-4 p-5">
        <TextField label="Email" type="email" name="email" required autoComplete="email" />
        <CertFields />
        <SubmitButton>寄確認信</SubmitButton>
      </form>
      <p className="text-sm text-muted-foreground">
        我們只用這些資料寄送提醒，不需要姓名、身分證字號或證號，可隨時刪除。詳見<Link href="/about#privacy">隱私權說明</Link>。
        已經訂閱過？<Link href="/manage">重寄管理連結</Link>
      </p>
    </main>
  )
}
