import { readFileSync } from 'node:fs'
import type { DatabaseSync } from 'node:sqlite'
import { decodeHtml } from './fetch.ts'
import { htmlToText, QuotaExhausted, type ExtractFees } from './ai.ts'

type FetchRaw = (url: string) => Promise<{ body: Uint8Array; contentType: string }>

export function readFeePages(path = 'data/fee-pages.tsv'): { name: string; url: string }[] {
  const [header, ...rows] = readFileSync(path, 'utf8').trim().split('\n')
  if (header.trim() !== 'name\turl') throw new Error('fee-pages.tsv 表頭必須是：name\turl')
  return rows.map((line) => {
    const [name = '', url = ''] = line.split('\t').map((c) => c.trim())
    return { name, url }
  })
}

// 機構公告價：多數機構初訓、複訓是固定價，寫在某一頁或簡章裡，不必每天讀。
// 每頁交給 AI 只取價格數字與簡短說明，不存原文；回傳用掉的 tokens
export async function refreshFees(db: DatabaseSync, pages: { name: string; url: string }[], fetchRaw: FetchRaw, extract: ExtractFees, now: string) {
  const idOf = db.prepare('SELECT id FROM institutions WHERE name = ?')
  const upsert = db.prepare(`
    INSERT INTO fees (institution_id, level, category, fee, per_day, note, url, checked_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (institution_id, level, category) DO UPDATE SET
      fee = excluded.fee, per_day = excluded.per_day, note = excluded.note, url = excluded.url, checked_at = excluded.checked_at
    -- 同一次更新裡同類別有好幾種班（例如加開專班），留最低的基本價
    WHERE fees.checked_at < excluded.checked_at OR excluded.fee < fees.fee`)
  let tokens = 0
  // 這次每一頁都讀成功的機構，才清掉這次沒再出現的價格；讀取失敗時保留上次的價格
  const ok = new Map<number, boolean>()
  for (const p of pages) {
    const inst = idOf.get(p.name) as { id: number } | undefined
    if (!inst) {
      console.error(`✗ 費用：找不到機構「${p.name}」`)
      continue
    }
    if (!ok.has(inst.id)) ok.set(inst.id, true)
    try {
      const { body, contentType } = await fetchRaw(p.url)
      const isPdf = contentType.includes('pdf') || /\.pdf($|\?)/i.test(p.url)
      const r = await extract(isPdf ? { pdf: body } : { text: htmlToText(decodeHtml(body, contentType), p.url) })
      tokens += r.tokens
      // 超出合理範圍的數字多半是讀錯（例如把帳號當金額），不存
      const good = r.items.filter((f) => Number.isInteger(f.fee) && f.fee >= 100 && f.fee <= 50_000)
      for (const f of good) upsert.run(inst.id, f.level, f.category, f.fee, f.per_day ? 1 : 0, f.note?.slice(0, 40) || null, p.url, now)
      console.log(`✓ 費用 ${p.name}：${good.map((f) => `${f.level} ${f.category === 'training' ? '初訓' : '複訓'} ${f.fee}${f.per_day ? '／天' : ''}`).join('、') || '頁面沒寫'}`)
    } catch (e) {
      ok.set(inst.id, false)
      if (e instanceof QuotaExhausted) throw e
      console.error(`✗ 費用 ${p.name} ${p.url}：${e}`)
    }
  }
  const prune = db.prepare('DELETE FROM fees WHERE institution_id = ? AND checked_at < ?')
  for (const [id, allOk] of ok) if (allOk) prune.run(id, now)
  return tokens
}
