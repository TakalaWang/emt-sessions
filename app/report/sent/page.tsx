import type { Metadata } from 'next'
import { MailCheck } from 'lucide-react'
import { ResultPage } from '@/components/result-page'
import { LinkButton } from '@/components/link-button'

export const metadata: Metadata = { title: '已收到回報', robots: { index: false } }

export default function ReportSentPage() {
  return (
    <ResultPage icon={MailCheck} title="已收到回報，謝謝" actions={<LinkButton href="/">回到場次查詢</LinkButton>}>
      <p>我們會對照機構官網確認後修正。有留 Email 的話，需要時會回信給您。</p>
    </ResultPage>
  )
}
