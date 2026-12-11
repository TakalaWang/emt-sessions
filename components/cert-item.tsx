'use client'

import { Collapsible } from '@base-ui/react/collapsible'
import { AlertDialog } from '@base-ui/react/alert-dialog'
import { IdCard, MapPin, Pencil, Trash2 } from 'lucide-react'
import { SubmitButton } from '@/components/submit-button'
import { CertFields } from '@/components/cert-fields'
import Button from '@/components/smoothui/smooth-button'
import { deleteCertAction, updateCertAction } from '@/app/manage/actions'

// 一張證照：預設只顯示摘要，按「編輯」展開表單；刪除先跳確認對話框
export function CertItem({ token, id, level, levelLabel, expiry, county }: {
  token: string; id: number; level: string; levelLabel: string; expiry: string; county: string
}) {
  const title = `${levelLabel}救護技術員，${expiry} 到期`
  return (
    <Collapsible.Root className="panel">
      <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
        <IdCard aria-hidden className="size-5 shrink-0 text-accent-foreground" />
        <div className="min-w-0 flex-1">
          <div className="font-medium">{levelLabel}救護技術員</div>
          <div className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
            <span>{expiry} 到期</span>
            <span className="inline-flex items-center gap-1"><MapPin aria-hidden className="size-3.5" />{county}</span>
          </div>
        </div>
        <Collapsible.Trigger render={<Button variant="ghost" size="sm" />}>
          <Pencil aria-hidden />
          編輯
        </Collapsible.Trigger>
      </div>
      <Collapsible.Panel className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
        <form action={updateCertAction} aria-label={`編輯：${title}`} className="grid gap-3 border-t px-4 py-4 sm:px-5">
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="id" value={id} />
          <CertFields level={level} expiry={expiry} county={county} />
          <div className="flex flex-wrap justify-between gap-2">
            <SubmitButton>儲存</SubmitButton>
            <AlertDialog.Root>
              <AlertDialog.Trigger render={<Button type="button" variant="ghost" className="h-11 text-destructive-ink hover:bg-destructive/5 sm:h-10" />}>
                <Trash2 aria-hidden />
                刪除這張證照
              </AlertDialog.Trigger>
              <AlertDialog.Portal>
                <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/30 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
                <AlertDialog.Popup className="overlay-surface fixed top-1/2 left-1/2 z-50 grid w-96 max-w-[calc(100vw-2rem)] -translate-1/2 gap-4 rounded-xl bg-card p-5 transition-[opacity,scale] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
                  <AlertDialog.Title className="section-title">刪除這張證照？</AlertDialog.Title>
                  <AlertDialog.Description className="text-sm text-muted-foreground">「{title}」刪除後無法復原，也不會再收到它的提醒。</AlertDialog.Description>
                  <form action={deleteCertAction} className="flex justify-end gap-2">
                    <input type="hidden" name="token" value={token} />
                    <input type="hidden" name="id" value={id} />
                    <AlertDialog.Close render={<Button type="button" variant="outline" className="h-11 sm:h-10" />}>取消</AlertDialog.Close>
                    <SubmitButton variant="destructive">刪除</SubmitButton>
                  </form>
                </AlertDialog.Popup>
              </AlertDialog.Portal>
            </AlertDialog.Root>
          </div>
        </form>
      </Collapsible.Panel>
    </Collapsible.Root>
  )
}
