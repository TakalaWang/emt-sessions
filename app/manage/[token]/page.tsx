import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { getDb } from '@/lib/db'
import { bySubscriberToken, USER_STOPPED } from '@/lib/subscriptions'
import { LEVEL_LABEL } from '@/lib/types'
import { SubmitButton } from '@/components/submit-button'
import { CertFields } from '@/components/cert-fields'
import { CleanUrl } from '@/components/clean-url'
import {
  addCertAction, deleteAllAction, deleteCertAction, regenerateAction, resumeAction, stopAction, updateCertAction,
} from '../actions'

export const dynamic = 'force-dynamic'
// 管理連結含權杖，不讓搜尋引擎收錄，也不把網址送給外部網站
export const metadata: Metadata = { robots: { index: false }, referrer: 'no-referrer' }

export default async function ManagePage({ params, searchParams }: PageProps<'/manage/[token]'>) {
  const { token } = await params
  const { msg, error, welcome } = await searchParams
  const data = bySubscriberToken(getDb(), token)
  if (!data) notFound()
  const { sub, certs } = data
  const hidden = <input type="hidden" name="token" value={token} />

  return (
    <main className="mx-auto max-w-xl space-y-8 px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">管理到期提醒</h1>
      {welcome && <p role="status" className="rounded-lg border border-primary/20 bg-accent px-4 py-3 text-sm text-accent-foreground">訂閱完成。請把這個頁面的網址存起來，之後可用來修改或刪除資料。</p>}
      {typeof msg === 'string' && <p role="status" className="rounded-lg border border-primary/20 bg-accent px-4 py-3 text-sm text-accent-foreground">{msg}</p>}
      {typeof error === 'string' && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</p>}
      {/* 提示訊息只顯示一次：網址去掉 ?msg 等參數，使用者存下來的就是乾淨的管理連結 */}
      {(msg || error || welcome) && <CleanUrl />}
      <p className="text-sm text-muted-foreground">
        {sub.email}
        {!sub.stopped_at
          ? '｜提醒寄送中'
          : sub.stop_reason === USER_STOPPED
            ? '｜目前已停止寄信'
            : '｜因寄信失敗或被標為垃圾信，已暫停寄信。請確認信箱可正常收信後再按「恢復寄信」'}
      </p>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">我的證照</h2>
        {certs.length === 0 && <p className="text-muted-foreground">目前沒有證照。</p>}
        {certs.map((c) => (
          <form key={c.id} action={updateCertAction} aria-labelledby={`cert-${c.id}`} className="panel grid gap-3 p-5">
            {hidden}
            <input type="hidden" name="id" value={c.id} />
            <h3 id={`cert-${c.id}`} className="font-medium">
              {LEVEL_LABEL[c.level]}救護技術員｜{c.expiry_date} 到期
            </h3>
            <CertFields level={c.level} expiry={c.expiry_date} county={c.county} />
            <div className="flex flex-wrap justify-between gap-2">
              <SubmitButton>儲存</SubmitButton>
              <SubmitButton
                variant="ghost"
                className="text-destructive hover:bg-destructive/5"
                formAction={deleteCertAction}
                formNoValidate
                confirmText={`確定刪除「${LEVEL_LABEL[c.level]}救護技術員，${c.expiry_date} 到期」？刪除後無法復原。`}
              >
                刪除這張證照
              </SubmitButton>
            </div>
          </form>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">新增證照</h2>
        <form action={addCertAction} className="panel grid gap-3 p-5">
          {hidden}
          <CertFields />
          <SubmitButton>新增</SubmitButton>
        </form>
      </section>

      <section id="stop" className="space-y-3">
        <h2 className="text-lg font-semibold">寄信與連結</h2>
        <div className="flex flex-wrap gap-2">
          <form action={sub.stopped_at ? resumeAction : stopAction}>
            {hidden}
            <SubmitButton variant="outline">
              {sub.stopped_at ? '恢復寄信' : '停止寄信（取消訂閱）'}
            </SubmitButton>
          </form>
          <form action={regenerateAction}>
            {hidden}
            <SubmitButton variant="outline">
              重新產生管理連結
            </SubmitButton>
          </form>
        </div>
        <p className="text-sm text-muted-foreground">如果這個連結可能被別人看到，請重新產生，舊連結會立即失效。</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">刪除全部資料</h2>
        <form action={deleteAllAction} className="grid gap-3 rounded-xl border border-destructive/25 bg-card p-5">
          {hidden}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="sure" value="yes" required className="size-4 accent-primary" />
            我確定要刪除 Email、全部證照與寄信紀錄，無法復原
          </label>
          <SubmitButton variant="destructive">
            刪除全部資料
          </SubmitButton>
        </form>
      </section>
    </main>
  )
}
