import type { Metadata } from 'next'
import Link from 'next/link'
import { Ban, Bot, CalendarClock, Globe, Sparkles, Users } from 'lucide-react'

export const metadata: Metadata = {
  title: '關於與資料來源',
  description: '說明 EMT 場次查詢的資料來源與收集方式：每天讀取各訓練機構官網公開的初訓與複訓（繼續教育）課程，報名一律連回機構官網。',
  alternates: { canonical: '/about' },
}

const HOW = [
  [CalendarClock, '每天讀取一次機構官網的公開課程頁，只記錄日期、地點、級別、名額等事實欄位；已開始的場次自動下架。'],
  [Bot, '遵守各網站的 robots.txt；不繞過登入、驗證碼或其他防護。'],
  [Ban, '衛福部緊急醫療管理系統不允許自動讀取，本站不收集其內容，只提供連結。'],
  [Globe, '沒有自動收集的機構仍列在機構目錄，並附官網連結。'],
  [Users, '已報名人數與額滿狀態只在官網有公開時顯示，為每天更新時的數字，可能已有變動。'],
  [Sparkles, '部分機構的公告由 AI（Google Gemini）整理並標示「AI」；日期出處在原文中找不到時不會上架。'],
] as const

export default function AboutPage() {
  const contact = process.env.CONTACT_EMAIL
  const donate = process.env.DONATE_URL
  return (
    <main className="mx-auto max-w-xl px-4 py-8 sm:py-10 [&>h2]:mt-10 [&>h2]:mb-3">
      <h1 className="page-title mb-4">關於與資料來源</h1>
      <p>本站彙整各 EMT 訓練機構公開在官網上的訓練與繼續教育場次，方便依縣市、級別與日期查詢。報名一律連回各機構官網。</p>
      <p>
        程式碼以 MIT 授權公開在{' '}
        <a href="https://github.com/TakalaWang/emt-sessions" target="_blank" rel="noopener noreferrer">GitHub</a>
        ，歡迎一起補上機構或解析器。
      </p>
      <h2 className="section-title">怎麼收集</h2>
      <ul className="space-y-3">
        {HOW.map(([Icon, text]) => (
          <li key={text} className="flex gap-3">
            <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-accent-foreground" />
            <span>{text}</span>
          </li>
        ))}
      </ul>
      <h2 className="section-title">更正與下架</h2>
      <p>
        資料有誤請用<Link href="/report">回報表單</Link>告訴我們，每個場次下方也有「回報錯誤」。
        {contact && <>機構希望更正或下架場次，也可以來信 <a href={`mailto:${contact}`}>{contact}</a>。</>}
      </p>
      <h2 id="privacy" className="section-title">隱私權說明</h2>
      <ul className="list-disc space-y-1.5 pl-5">
        <li>個人資料蒐集者：EMT 場次查詢維護者 TakalaWang。</li>
        <li>查詢場次與機構目錄不需要提供任何資料。</li>
        <li>訂閱到期提醒只收集 Email、證照級別、到期日與推薦縣市；不收集姓名、身分證字號或證號。不提供 Email 就無法收到提醒，其他功能不受影響。</li>
        <li>這些資料只用來寄送確認信、管理連結與到期提醒，不提供給第三方。資料存放在本站位於臺灣的主機；信件透過 Resend（美國的寄信服務）寄出。</li>
        <li>訂閱資料保存到你刪除為止：信件底部的管理連結可以隨時修改、停止或恢復寄信、刪除全部資料，刪除後無法復原。沒有完成確認的訂閱一天後自動刪除。</li>
        <li>寄送失敗（永久退信）或被標為垃圾信的地址會自動停止寄送。</li>
        <li>回報錯誤時留下的 Email 只用來回覆該則回報，180 天後連同回報一起刪除。</li>
        <li>依個人資料保護法，你可以查詢、閱覽、要求複本、補充更正、停止處理或刪除你的資料{contact ? <>，請來信 <a href={`mailto:${contact}`}>{contact}</a></> : '，請使用管理連結'}。</li>
      </ul>
      {donate && (
        <>
          <h2 className="section-title">支持本站</h2>
          <p>
            本站免費、不放廣告。如果它幫你找到了課程，歡迎
            <a href={donate} target="_blank" rel="noopener noreferrer">請我喝杯咖啡</a>。
          </p>
        </>
      )}
      <p className="mt-10 text-sm text-muted-foreground">
        查詢自己的受訓紀錄與證照效期：
        <a href="https://ems.mohw.gov.tw/EMTHome/TrainingHistory" target="_blank" rel="noopener noreferrer">
          衛福部受訓紀錄及效期查詢
        </a>
      </p>
    </main>
  )
}
