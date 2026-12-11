import Link from 'next/link'

// 最常見的情況是舊的管理連結（重新產生後舊連結失效、資料已刪除）
export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">找不到這個頁面</h1>
      <p>如果您是從信裡的管理連結過來的，這個連結可能已經失效（重新產生過連結，或資料已刪除）。</p>
      <p className="text-sm text-muted-foreground">
        請到<Link href="/manage">重寄管理連結</Link>取得新的連結，或<Link href="/">回到場次查詢</Link>。
      </p>
    </main>
  )
}
