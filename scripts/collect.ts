import { getDb } from '../lib/db.ts'
import { decodeHtml, politeFetch, politeFetchRaw } from '../lib/collect/fetch.ts'
import { storeRun } from '../lib/collect/store.ts'
import { collect as angelWings } from '../lib/collect/angel-wings.ts'
import { collect as redCross } from '../lib/collect/redcross.ts'
import { emtLinks, fingerprint, inlineLinks, geminiExtract, geminiFees, htmlToText, linkable, PROMPT_FINGERPRINT, QuotaExhausted, toRawSessions } from '../lib/collect/ai.ts'
import { readFeePages, refreshFees } from '../lib/collect/fees.ts'
import { plusOneYear, todayTaipei } from '../lib/dates.ts'
import { alertAdmin, sendMail, siteUrl } from '../lib/mail.ts'
import { layout } from '../lib/mail-layout.ts'
import type { RawSession } from '../lib/types.ts'

// 解析規則以來源網址的主機名稱對應
type Parser = (fetchText: (url: string) => Promise<string>, horizon: string, sourceUrl: string) => Promise<RawSession[]>
const PARSERS: Record<string, Parser> = { 'angel-wings.tw': angelWings, 'redcross-class.org.tw': redCross }
// 紅十字會各分會常常一段時間沒有開課，零筆是正常的（它自己會在表格消失時報錯）
const EMPTY_OK = new Set(['redcross-class.org.tw'])
const TOKEN_LIMIT = Number(process.env.AI_TOKEN_LIMIT ?? 3_000_000)

const db = getDb()
const today = todayTaipei()
const runStart = new Date().toISOString()
console.log(`=== 開始收集 ${runStart}`)
let tokensUsed = 0

type Source = { id: number; url: string; kind: string; fingerprint: string | null; last_result: string | null; institution_id: number; name: string; mode: string }
const sources = db
  .prepare(
    `SELECT s.id, s.url, s.kind, s.fingerprint, s.last_result, s.institution_id, i.name, i.mode FROM sources s
     JOIN institutions i ON i.id = s.institution_id WHERE i.mode IN ('parser', 'ai') ORDER BY s.last_run_at IS NOT NULL, s.last_run_at, s.id`,
  )
  .all() as Source[]
const mark = db.prepare(`
  UPDATE sources SET last_run_at = ?1, last_result = ?2, last_error = ?3, fingerprint = coalesce(?4, fingerprint),
    fail_count = CASE WHEN ?2 = 'failed' THEN fail_count + 1 ELSE 0 END
  WHERE id = ?5`)
const touch = db.prepare(`UPDATE sessions SET last_confirmed_at = ?, missing_count = 0 WHERE source_id = ? AND status != 'removed'`)
const listed = db.prepare(`SELECT count(*) n FROM sessions WHERE source_id = ? AND start_date >= ? AND status = 'published'`)

// 來源內容沒變就不會重抽，所以既有場次的連結要在這裡補：不能當報名連結的（規則後來才擋的）改連來源頁
const relink = db.prepare(`UPDATE sessions SET url = (SELECT url FROM sources WHERE id = sessions.source_id) WHERE id = ?`)
for (const s of db.prepare(`SELECT id, url FROM sessions WHERE status != 'removed'`).all() as { id: number; url: string }[]) {
  if (!linkable(s.url)) relink.run(s.id)
}

async function runParser(src: Source, now: string) {
  const host = new URL(src.url).hostname.replace(/^www\./, '')
  const parser = PARSERS[host]
  if (!parser) throw new Error('沒有對應的解析規則')
  const items = await parser(politeFetch, plusOneYear(today), src.url)
  // 零筆多半是改版或被擋，當成失敗才不會把既有場次全部下架
  if (items.length === 0 && !EMPTY_OK.has(host)) throw new Error('解析結果為零，網站可能改版或被阻擋')
  storeRun(db, src.institution_id, src.id, 'parser', items, today, now)
  return `${items.length} 筆`
}

async function runAi(src: Source, now: string): Promise<[string, string]> {
  const { body, contentType } = await politeFetchRaw(src.url)
  const isPdf = src.kind === 'pdf' || contentType.includes('pdf')
  const raw = isPdf ? null : decodeHtml(body, contentType)
  const html = raw === null ? null : raw + inlineLinks(raw, src.url)
  // 很多機構只在列表放公告標題、日期寫在內頁：跟進標題提到 EMT 的連結（最多 5 個），內頁是 PDF 的分開讀
  const pages: string[] = html === null ? [] : [htmlToText(html, src.url)]
  const pdfs: { url: string; body: Uint8Array }[] = isPdf ? [{ url: src.url, body }] : []
  for (const link of html === null ? [] : emtLinks(html, src.url)) {
    try {
      const r = await politeFetchRaw(link)
      if (r.contentType.includes('pdf') || /\.pdf($|\?)/i.test(link)) pdfs.push({ url: link, body: r.body })
      else pages.push(`=== [${link}] ===\n${htmlToText(decodeHtml(r.body, r.contentType), link)}`)
    } catch (e) {
      console.error(`  略過內頁 ${link}：${e}`)
    }
  }
  const text = pages.length ? pages.join('\n\n') : null
  const fp = fingerprint([PROMPT_FINGERPRINT, text ?? '', ...pdfs.map((p) => fingerprint(p.body))].join('|'))
  if (fp === src.fingerprint && src.last_result !== 'failed') {
    touch.run(now, src.id)
    return ['unchanged', '內容沒有變動']
  }
  const items = []
  let used = 0
  for (const input of [...(text === null ? [] : [{ text }]), ...pdfs.map((p) => ({ pdf: p.body, url: p.url }))]) {
    // 自訂預算用完跟額度用完一樣：不算來源失敗，剩下的明天跑
    if (tokensUsed >= TOKEN_LIMIT) throw new QuotaExhausted(`本次 AI 用量已達上限 ${TOKEN_LIMIT} tokens`)
    const { items: got, tokens } = await geminiExtract(input, today)
    tokensUsed += tokens
    used += tokens
    items.push(...('pdf' in input ? toRawSessions(got, null, input.url) : toRawSessions(got, text, src.url)))
  }
  // AI 偶爾整頁抽不到東西（或把年份判讀成去年）；原本有上架場次卻沒抽到任何未來場次，當成失敗，不拿來下架（明天重抽）
  if (!items.some((i) => i.start_date >= today) && (listed.get(src.id, today) as { n: number }).n > 0) throw new Error('AI 沒有擷取到未來場次，但原本有上架場次，先不下架')
  storeRun(db, src.institution_id, src.id, 'ai', items, today, now)
  mark.run(now, 'ok', null, fp, src.id)
  return ['ok', `AI 擷取 ${items.length} 筆（${pages.length + pdfs.length} 頁，${used} tokens）`]
}

// 每天跑；AI 額度用完後剩下的 AI 來源留到明天（照上次執行時間排序，久沒跑的先跑）
let quotaOut = false
let attempted = 0
let failures = 0
const failedNow = new Set<number>()
for (const src of sources) {
  const now = new Date().toISOString()
  if (quotaOut && src.mode === 'ai') continue
  attempted++
  try {
    if (src.mode === 'parser') {
      const msg = await runParser(src, now)
      mark.run(now, 'ok', null, null, src.id)
      console.log(`✓ ${src.name}：${msg}`)
    } else {
      const [result, msg] = await runAi(src, now)
      if (result === 'unchanged') mark.run(now, 'unchanged', null, null, src.id)
      console.log(`✓ ${src.name}：${msg}`)
    }
  } catch (e) {
    if (e instanceof QuotaExhausted) {
      quotaOut = true
      attempted--
      console.error(`… ${e.message}，其餘 AI 來源明天再跑`)
      continue
    }
    failures++
    failedNow.add(src.id)
    mark.run(now, 'failed', String(e), null, src.id)
    console.error(`✗ ${src.name}：${e}`)
  }
}

// 機構公告價變動很少，每月一號才重讀（手動更新：scripts/fees.ts）
if (today.endsWith('-01') && !quotaOut) {
  try {
    tokensUsed += await refreshFees(db, readFeePages(), politeFetchRaw, geminiFees, new Date().toISOString())
  } catch (e) {
    console.error(`… 費用更新中斷：${e}`)
  }
}

// 沒上架的場次（AI 出處對不上、資料不合理）開課後就沒有用了
db.prepare(`UPDATE sessions SET status = 'removed' WHERE status = 'pending' AND start_date < ?`).run(today)

// 摘要給管理者
const added = (db.prepare(`SELECT count(*) n FROM sessions WHERE first_seen_at >= ?`).get(runStart) as { n: number }).n
const pending = (db.prepare(`SELECT count(*) n FROM sessions WHERE status = 'pending' AND start_date >= ?`).get(today) as { n: number }).n
const failed = db.prepare(`SELECT s.id, s.url, s.fail_count, s.last_error, i.name FROM sources s JOIN institutions i ON i.id = s.institution_id WHERE s.last_result = 'failed' AND i.mode IN ('parser', 'ai') ORDER BY s.fail_count DESC`).all() as { id: number; url: string; fail_count: number; last_error: string; name: string }[]
const summary = [
  `收集日期：${today}`,
  `新增場次：${added}`,
  `未上架（自動判定有疑慮）：${pending}`,
  `AI 用量：${tokensUsed} tokens`,
  `失敗的來源：${failed.length}`,
  ...failed.map((f) => `- ${f.name}（連續 ${f.fail_count} 次）${f.url}\n  ${f.last_error}`),
].join('\n')
console.log(`\n${summary}`)
console.log(`=== 結束 ${new Date().toISOString()}，耗時 ${Math.round((Date.now() - Date.parse(runStart)) / 60000)} 分鐘`)
// 收集每天跑，摘要只在週一寄
if (process.env.ADMIN_EMAIL && new Date(`${today}T00:00:00Z`).getUTCDay() === 1) await sendMail({ to: process.env.ADMIN_EMAIL, subject: `EMT 場次每週收集摘要 ${today}`, ...layout(`每週收集摘要 ${today}`, [...summary.split('\n').filter(Boolean), { button: '查看來源狀態', url: `${siteUrl()}/admin` }]) }).catch((e) => console.error(e))

// 不等週一，當天就通知：這次跑了而且剛好連續壞第 3 天的來源、這次全部失敗、
// AI 一開始就用不了（模型全下架或金鑰失效時 AI 來源整批被跳過，不會留下失敗紀錄）
const broke = failed.filter((f) => f.fail_count === 3 && failedNow.has(f.id))
const allFailed = attempted > 0 && failures === attempted
const aiDead = quotaOut && tokensUsed === 0
if (allFailed || aiDead) process.exitCode = 1
if (broke.length || allFailed || aiDead) {
  await alertAdmin(allFailed ? `收集全部失敗 ${today}` : aiDead ? `AI 收集無法使用 ${today}` : `${broke.length} 個來源連續失敗 3 天`, [
    ...(allFailed ? [`這次 ${attempted} 個來源全部失敗，可能是網路或程式問題。請查看 logs/collect.log。`] : []),
    ...(aiDead ? ['第一個 AI 請求就失敗，AI 來源今天全部沒跑：可能是 Gemini 模型下架（404）或金鑰失效。請查看 logs/collect.log 與 GEMINI_MODEL。'] : []),
    ...broke.map((f) => `${f.name}：${f.url}\n${f.last_error}`),
  ])
}
