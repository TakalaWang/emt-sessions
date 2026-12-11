import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { BellOff, BellRing, Plus, TriangleAlert } from 'lucide-react'
import { getDb } from '@/lib/db'
import { bySubscriberToken, USER_STOPPED } from '@/lib/subscriptions'
import { LEVEL_LABEL } from '@/lib/types'
import { SubmitButton } from '@/components/submit-button'
import { CertFields } from '@/components/cert-fields'
import { CertItem } from '@/components/cert-item'
import { CleanUrl } from '@/components/clean-url'
import { CopyLink } from '@/components/copy-link'
import { InfoTip } from '@/components/info-tip'
import { Notice } from '@/components/notice'
import { ToastOnce } from '@/components/toast-once'
import { addCertAction, deleteAllAction, regenerateAction, resumeAction, stopAction } from '../actions'

export const dynamic = 'force-dynamic'
// 管理連結含權杖，不讓搜尋引擎收錄，也不把網址送給外部網站
export const metadata: Metadata = { robots: { index: false }, referrer: 'no-referrer' }

export default async function ManagePage({ params, searchParams }: PageProps<'/manage/[token]'>) {
  const { token } = await params
  const { msg, error, welcome, t } = await searchParams
  const data = bySubscriberToken(getDb(), token)
  if (!data) notFound()
  const { sub, certs } = data
  const hidden = <input type="hidden" name="token" value={token} />
  const status = !sub.stopped_at ? 'on' : sub.stop_reason === USER_STOPPED ? 'stopped' : 'bounced'
  const toggle = (
    <form action={sub.stopped_at ? resumeAction : stopAction}>
      {hidden}
      <SubmitButton variant={status === 'bounced' ? 'default' : 'outline'} size="sm">
        {sub.stopped_at ? '恢復寄信' : '停止寄信'}
      </SubmitButton>
    </form>
  )

  return (
    <main className="mx-auto max-w-xl space-y-8 px-4 py-8 sm:py-10">
      <h1 className="page-title">管理到期提醒</h1>
      {welcome && (
        <Notice>
          <p>訂閱完成。這個頁面的網址就是您的管理連結，之後用它修改或刪除資料。</p>
          <CopyLink label="複製管理連結" />
        </Notice>
      )}
      {/* key：同一頁連續動作時重新掛載，每次都顯示 */}
      {typeof msg === 'string' && <ToastOnce key={String(t)} message={msg} />}
      {typeof error === 'string' && <Notice tone="error">{error}</Notice>}
      {/* 提示訊息只顯示一次：網址去掉 ?msg 等參數，使用者存下來的就是乾淨的管理連結 */}
      {(msg || error || welcome) && <CleanUrl key={String(t)} />}

      {/* #stop：信裡「停止寄信」連結的錨點 */}
      <section
        id="stop"
        aria-label="寄信狀態"
        className={`flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3.5 sm:px-5 ${
          status === 'on' ? 'border-primary/20 bg-accent' : status === 'bounced' ? 'border-amber/40 bg-amber/10' : 'bg-muted'
        }`}
      >
        {status === 'on' ? (
          <BellRing aria-hidden className="size-5 shrink-0 text-accent-foreground" />
        ) : status === 'bounced' ? (
          <TriangleAlert aria-hidden className="size-5 shrink-0 text-amber-ink" />
        ) : (
          <BellOff aria-hidden className="size-5 shrink-0 text-muted-foreground" />
        )}
        <div className="min-w-0 flex-1">
          <div className="font-medium">
            {status === 'on' ? '提醒寄送中' : status === 'bounced' ? '寄信失敗，已暫停' : '已停止寄信'}
          </div>
          <div className="truncate text-sm text-muted-foreground">
            {status === 'bounced' ? '請確認信箱可正常收信後再恢復' : sub.email}
          </div>
        </div>
        {toggle}
      </section>

      <section className="space-y-3">
        <h2 className="section-title">我的證照</h2>
        {certs.length === 0 && <p className="text-muted-foreground">目前沒有證照。</p>}
        {certs.map((c) => (
          <CertItem key={c.id} token={token} id={c.id} level={c.level} levelLabel={LEVEL_LABEL[c.level]} expiry={c.expiry_date} county={c.county} />
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="section-title">新增證照</h2>
        <form action={addCertAction} className="panel grid gap-3 p-5">
          {hidden}
          <CertFields />
          <SubmitButton>
            <Plus aria-hidden />
            新增
          </SubmitButton>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="section-title">管理連結</h2>
        <div className="flex items-center gap-1.5">
          <form action={regenerateAction}>
            {hidden}
            <SubmitButton variant="outline">重新產生管理連結</SubmitButton>
          </form>
          <InfoTip label="重新產生的說明">這個連結可能被別人看到時使用：舊連結會立即失效，新連結會寄到您的信箱。</InfoTip>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="section-title">刪除全部資料</h2>
        <form action={deleteAllAction} className="grid gap-3 rounded-xl border border-destructive/25 bg-card p-5">
          {hidden}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="sure" value="yes" required className="size-4 accent-primary" />
            我確定要刪除 Email、全部證照與寄信紀錄，無法復原
          </label>
          <SubmitButton variant="destructive">刪除全部資料</SubmitButton>
        </form>
      </section>
    </main>
  )
}
