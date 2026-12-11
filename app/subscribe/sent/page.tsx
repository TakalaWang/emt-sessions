import type { Metadata } from 'next'
import { MailCheck } from 'lucide-react'
import { ResultPage } from '@/components/result-page'
import { InfoTip } from '@/components/info-tip'
import { LinkButton } from '@/components/link-button'

export const metadata: Metadata = { robots: { index: false } }

export default function SentPage() {
  return (
    <ResultPage
      icon={MailCheck}
      title="請到信箱收確認信"
      actions={<LinkButton href="/subscribe" variant="ghost" size="sm">Email 填錯了？重新填寫</LinkButton>}
    >
      <p>
        15 分鐘內開啟信中的連結並按「確認訂閱」，提醒才會生效。
        <InfoTip label="收不到信？">幾分鐘後還沒收到，請檢查垃圾郵件匣。同一個 Email 一天最多寄 5 封信，超過請隔天再試。</InfoTip>
      </p>
    </ResultPage>
  )
}
