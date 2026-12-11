import { Unlink } from 'lucide-react'
import { ResultPage } from '@/components/result-page'
import { LinkButton } from '@/components/link-button'

// 最常見的情況是舊的管理連結（重新產生後舊連結失效、資料已刪除）
export default function NotFound() {
  return (
    <ResultPage
      icon={Unlink}
      tone="muted"
      title="找不到這個頁面"
      actions={
        <>
          <LinkButton href="/manage" size="sm">重寄管理連結</LinkButton>
          <LinkButton href="/" variant="outline" size="sm">回到場次查詢</LinkButton>
        </>
      }
    >
      <p>從信裡的管理連結過來的話，連結可能已經失效（重新產生過，或資料已刪除）。</p>
    </ResultPage>
  )
}
