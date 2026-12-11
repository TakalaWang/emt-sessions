import Link from 'next/link'

export default function SentPage() {
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">請到信箱收確認信</h1>
      <p>確認信的連結 15 分鐘內有效。開啟連結並按「確認訂閱」後，提醒才會生效。</p>
      <p className="text-sm text-muted-foreground">
        幾分鐘後還沒收到，請檢查垃圾郵件匣。同一個 Email 一天最多寄 5 封信，超過請隔天再試。
      </p>
      <p className="text-sm text-muted-foreground">
        Email 填錯了，或連結已過期？請<Link href="/subscribe">重新填寫</Link>。
      </p>
    </main>
  )
}
