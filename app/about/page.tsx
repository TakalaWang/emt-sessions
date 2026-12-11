export default function AboutPage() {
  const contact = process.env.CONTACT_EMAIL
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">關於與資料來源</h1>
      <p>本站彙整各 EMT 訓練機構公開在官網上的訓練與繼續教育場次，方便依縣市、級別與日期查詢。報名一律連回各機構官網。</p>
      <h2 className="text-lg font-semibold">怎麼收集</h2>
      <ul className="list-disc pl-5">
        <li>每天一次讀取機構官網的公開課程頁（內容沒變就不重新整理），只記錄日期、地點、級別等事實欄位。</li>
        <li>遵守各網站的 robots.txt；不繞過登入、驗證碼或其他防護。</li>
        <li>衛福部緊急醫療管理系統不允許自動讀取，本站不收集其內容，只提供連結。</li>
        <li>沒有自動收集的機構仍列在機構目錄，並附官網連結。</li>
        <li>
          部分機構的公告由 AI（Google Gemini）整理，這些場次會標示「AI 整理，以官網為準」；AI 標示的日期出處在原文中找不到時，先經人工確認才會上架。
        </li>
      </ul>
      {contact && (
        <>
          <h2 className="text-lg font-semibold">更正與下架</h2>
          <p>資料有誤，或機構希望更正、下架場次，請來信 <a href={`mailto:${contact}`}>{contact}</a>。</p>
        </>
      )}
      <h2 id="privacy" className="text-lg font-semibold">隱私權說明</h2>
      <ul className="list-disc pl-5">
        <li>查詢場次與機構目錄不需要提供任何資料。</li>
        <li>訂閱到期提醒只收集 Email、證照級別、到期日與推薦縣市；不收集姓名、身分證字號或證號。</li>
        <li>這些資料只用來寄送確認信、管理連結與到期提醒，不提供給第三方。寄信透過外部寄信服務處理。</li>
        <li>信件底部的管理連結可以隨時修改、停止寄信或刪除全部資料；刪除後無法復原。</li>
        <li>寄送失敗（永久退信）或被標為垃圾信的地址會自動停止寄送。</li>
      </ul>
      <p className="text-sm text-muted-foreground">
        查詢自己的受訓紀錄與證照效期：
        <a href="https://ems.mohw.gov.tw/EMTHome/TrainingHistory" target="_blank" rel="noopener noreferrer">
          衛福部受訓紀錄及效期查詢
        </a>
      </p>
    </main>
  )
}
