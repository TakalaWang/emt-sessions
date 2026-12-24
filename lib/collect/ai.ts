import { createHash } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import type { Category, Level, RawSession } from '../types.ts'
import { COUNTIES, normalizeCounty } from '../counties.ts'
import { isDate } from '../schedule.ts'

export const fingerprint = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex')

const ENTITIES: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

// 只保留文字與連結網址，給 AI 讀，也拿來比對出處片段
export function htmlToText(html: string, base: string): string {
  const abs = (href: string) => {
    try {
      return new URL(href.replaceAll('&amp;', '&'), base).href
    } catch {
      return href
    }
  }
  return html
    .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<a\s[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href, inner) => `${inner} [${abs(href)}]`)
    .replace(/<br\s*\/?>|<\/(p|div|li|tr|h\d|table|section|article)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#\d+|#x[\da-f]+|\w+);/gi, (m, e: string) =>
      e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ENTITIES[e] ?? m),
    )
    .replace(/[ \t\r\f]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim()
}

const EMT_TEXT = /救護技術員|緊急救護技術|EMT/i
// 不能自動讀的地方：衛福部系統（不收集）、要登入的社群與表單、會回 403 的 BeClass 活動頁
const SKIP_HOST = /(^|\.)(ems\.mohw\.gov\.tw|facebook\.com|instagram\.com|line\.me|forms\.gle|docs\.google\.com|drive\.google\.com)$/
const SKIP_PATH = /beclass\.com\/rid=/
// 短網址看不出會轉去哪，實際多半是雲端硬碟上的簡章檔（常常沒開權限）或表單
const SHORTENER = /(^|\.)(reurl\.cc|bit\.ly|tinyurl\.com|pse\.is|ppt\.cc|goo\.gl|is\.gd|lihi\d*\.(cc|com))$/

// 能不能當「前往報名」的連結：不能的一律改連來源頁（機構官網）
export function linkable(url: string): boolean {
  try {
    const host = new URL(url).hostname
    return !SKIP_HOST.test(host) && !SHORTENER.test(host)
  } catch {
    return false
  }
}

// 列表頁上文字提到 EMT 的連結，依出現順序取前 max 個；給只在內頁寫日期的公告列表用
export function emtLinks(html: string, base: string, max = 5): string[] {
  const out: string[] = []
  for (const [, href, inner] of html.matchAll(/<a\s[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const text = inner.replace(/<[^>]+>/g, '')
    if (!EMT_TEXT.test(text)) continue
    // 正取、備取、錄取名單不是課程公告：報名已經結束，名單檔也不能當報名連結
    if (/名單/.test(text + decodeURIComponent(href.replace(/%(?![0-9a-f]{2})/gi, '%25')))) continue
    let url: URL
    try {
      url = new URL(href.replaceAll('&amp;', '&'), base)
    } catch {
      continue
    }
    if (!/^https?:$/.test(url.protocol) || SKIP_HOST.test(url.hostname) || SKIP_PATH.test(url.href)) continue
    if (url.href === base || out.includes(url.href)) continue
    out.push(url.href)
    if (out.length === max) break
  }
  return out
}

// 有些站的列表由 JavaScript 從內嵌資料畫出來，原始 HTML 沒有 <a>：依網站把內嵌資料轉成連結，讓 emtLinks 能跟進
const INLINE: Record<string, (html: string) => string> = {
  // 中華緊急救護技術員協會課務公告：var data = [{ buId, title, ... }]
  'www.emt.org.tw': (html) => {
    const json = html.match(/var data\s*=\s*(\[[\s\S]*?\]);/)?.[1]
    if (!json) return ''
    const rows = JSON.parse(json) as { buId: string; title: string }[]
    return rows.map((r) => `<a href="/temtaf/GpBulletinDtl?bulletin=${encodeURIComponent(r.buId)}">${r.title}</a>`).join('\n')
  },
}
export const inlineLinks = (html: string, url: string) => INLINE[new URL(url).hostname]?.(html) ?? ''

const nullable = (type: string) => ({ type: [type, 'null'] })

const SCHEMA = {
  type: 'object',
  properties: {
    sessions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          level: { type: 'string', enum: ['EMT-1', 'EMT-2', 'EMT-P'] },
          category: { type: 'string', enum: ['training', 'continuing'] },
          module: nullable('string'),
          start_date: { type: 'string', description: 'YYYY-MM-DD，西元年' },
          end_date: nullable('string'),
          county: { type: 'string', enum: [...COUNTIES] },
          location: nullable('string'),
          hours: nullable('number'),
          fee: nullable('integer'),
          quota: nullable('integer'),
          deadline: nullable('string'),
          class_dates: { type: 'array', items: { type: 'string' }, description: '同一班實際上課的每一天 YYYY-MM-DD；看不出來就空陣列' },
          start_time: { ...nullable('string'), description: '第一天上課開始時間 HH:MM（24 小時制）' },
          enrolled: nullable('integer'),
          full: { type: 'boolean' },
          url: nullable('string'),
          start_date_evidence: { type: 'string', description: '原文中寫出開始日期的那一段文字，逐字照抄' },
        },
        required: ['title', 'level', 'category', 'module', 'start_date', 'end_date', 'county', 'location', 'hours',
          'fee', 'quota', 'deadline', 'class_dates', 'start_time', 'enrolled', 'full', 'url', 'start_date_evidence'],
      },
    },
  },
  required: ['sessions'],
}

const PROMPT = (today: string) => `你從臺灣救護訓練機構的公告中擷取「救護技術員（EMT）」課程場次。今天是 ${today}。
規則：
- 只收救護技術員課程：初級 EMT-1、中級 EMT-2、高級 EMT-P（又稱 EMTP）。BLS、ACLS、CPR、急救員等其他課程一律不收。
- category：初訓、訓練課程為 training；複訓、繼續教育為 continuing。
- 日期一律轉成西元 YYYY-MM-DD（民國年加 1911）。多日課程的 end_date 是最後一天；只有一天就與 start_date 相同。
- 原文列出好幾個可以擇一報名的日期或梯次時（例如複訓寫「可選擇上課梯次」再列三天、費用以每天計、標題寫 01/03.30.31），每個日期各列一筆，end_date 與 start_date 相同，hours 填一天的時數。只有同一班學員要全部上完的多日課程，才用 start_date 到 end_date 表示。
- class_dates：同一班實際上課的每一天，由早到晚。原文逐日寫出（例如 1/9、10、16、17、23、24）或寫起訖日而且看得出每天都上課（例如 1/25 至 1/27 共三天）時都要列出；只有一天的課就填那一天。看不出是哪幾天就回傳空陣列，不要推測。
- 初訓班註明其中幾天也開放複訓（繼續教育）報名時：初訓整班列一筆；複訓依可以報名的每一天各列一筆單日場次，hours 填一天的時數，不要沿用初訓的起訖日與總時數。
- 同一個場次只列一筆，不要因為機構所在地和上課地點不同就各列一筆。
- county 填開課地點所在縣市；原文沒寫地點時填機構所在縣市。
- url 填該場次的詳細頁或報名頁連結（原文中以 [網址] 標示），沒有就填 null。
- 原文沒寫的欄位填 null，不要推測。費用填新臺幣整數。
- quota 是名額上限；enrolled 是原文明寫的已報名人數。原文寫「15/20」這類報名人數時 enrolled=15、quota=20。
- full：原文寫「已額滿」「報名額滿」「名額已滿」時為 true，否則 false。
- start_time：原文寫出第一天上課開始時間時填 HH:MM（24 小時制，例如 09:00），沒寫填 null。
- start_date_evidence 從原文逐字照抄寫出開始日期的那一段，不要改寫。
- 沒有符合的課程就回傳空陣列。`

// 規則改了，舊規則抽出來的場次就要重抽：收集時把這個指紋跟頁面內容算在一起
export const PROMPT_FINGERPRINT = fingerprint(PROMPT(''))

type AiItem = {
  title: string; level: Level; category: Category; module: string | null; start_date: string; end_date: string | null
  county: string; location: string | null; hours: number | null; fee: number | null; quota: number | null
  deadline: string | null; class_dates: string[]; start_time: string | null; enrolled: number | null; full: boolean; url: string | null
  start_date_evidence: string
}

export type Extract = (input: { text?: string; pdf?: Uint8Array }, today: string) => Promise<{ items: AiItem[]; tokens: number }>

// 逗號分隔，依序嘗試；flash 準確度較好放前面，lite 當備援
const MODELS = (process.env.GEMINI_MODEL || 'gemini-flash-latest,gemini-flash-lite-latest,gemini-2.5-flash,gemini-2.5-flash-lite')
  .split(',').map((m) => m.trim()).filter(Boolean)
const exhausted = new Set<string>()
export class QuotaExhausted extends Error {
  constructor(message = 'Gemini 今天的免費額度已全部用完') {
    super(message)
  }
}

// 送一份文字或 PDF 給 Gemini，依 schema 回傳 JSON；場次擷取與費用擷取共用
async function callGemini(system: string, schema: object, input: { text?: string; pdf?: Uint8Array }) {
  const key = process.env.GEMINI_API_KEY
  if (!key) throw new Error('沒有設定 GEMINI_API_KEY')
  const parts = input.pdf
    ? [{ inlineData: { mimeType: 'application/pdf', data: Buffer.from(input.pdf).toString('base64') } }]
    : [{ text: input.text ?? '' }]
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseJsonSchema: schema,
      temperature: 0,
      // 擷取欄位不需要深度推理；低思考強度快很多，也比較省免費額度
      thinkingConfig: { thinkingLevel: process.env.GEMINI_THINKING ?? 'low' },
    },
  })
  // 免費方案每個模型每天各有額度（目前 20 次）：一個用完就換下一個，全部用完才放棄
  let res!: Response
  for (const model of MODELS) {
    if (exhausted.has(model)) continue
    for (let attempt = 0; ; attempt++) {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body,
        signal: AbortSignal.timeout(300_000),
      })
      // 404：模型已下架或不開放給這把金鑰，當作用完換下一個
      if (res.status === 404 || (res.status === 429 && /PerDay/.test(await res.clone().text()))) {
        exhausted.add(model)
        break
      }
      // 每分鐘速率超過（429）與模型忙碌（503）是暫時的，間隔遞增重試
      if ((res.status !== 429 && res.status !== 503) || attempt === 3) break
      await sleep(20_000 * (attempt + 1))
    }
    // 模型持續忙碌（503）也換下一個
    if (!exhausted.has(model) && res.status !== 503) break
  }
  if (MODELS.every((m) => exhausted.has(m))) throw new QuotaExhausted()
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}：${(await res.text()).slice(0, 300)}`)
  const data = await res.json()
  const text = (data.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('')
  if (!text) throw new Error(`Gemini 沒有回傳內容：${data.candidates?.[0]?.finishReason ?? data.promptFeedback?.blockReason}`)
  return { json: JSON.parse(text), tokens: (data.usageMetadata?.totalTokenCount ?? 0) as number }
}

export const geminiExtract: Extract = async (input, today) => {
  const { json, tokens } = await callGemini(PROMPT(today), SCHEMA, input)
  if (!Array.isArray(json.sessions)) throw new Error('Gemini 回傳格式不符')
  return { items: json.sessions, tokens }
}

const FEE_SCHEMA = {
  type: 'object',
  properties: {
    fees: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          level: { type: 'string', enum: ['EMT-1', 'EMT-2', 'EMT-P'] },
          category: { type: 'string', enum: ['training', 'continuing'] },
          fee: { type: 'integer', description: '一般（原價、非會員）每人費用，新臺幣整數' },
          per_day: { type: 'boolean', description: '費用是一天的價格（依天數計價）' },
          note: { ...nullable('string'), description: '30 字內的優惠或計價說明' },
        },
        required: ['level', 'category', 'fee', 'per_day', 'note'],
      },
    },
  },
  required: ['fees'],
}

const FEE_PROMPT = `你從臺灣救護訓練機構的課程頁或簡章擷取「救護技術員（EMT）」課程的報名費用。
規則：
- 只收救護技術員課程：初級 EMT-1、中級 EMT-2、高級 EMT-P。BLS、ACLS、CPR、急救員等其他課程一律不收。
- category：初訓、訓練課程為 training；複訓、繼續教育、回訓為 continuing。
- fee 填一般價（原價、非會員、個人報名）的每人費用，新臺幣整數。沒有寫原價、只依開課前天數分段加價時，填最早報名那一段的價格。繼續教育以天計價時填一天的價格，per_day 填 true；否則 per_day 填 false。
- note 用 30 字內簡述其他價格，例如「早鳥 8,500、學生 7,800」；沒有就填 null。不要寫帳號、電話、姓名、網址。
- 證照工本費、補件費、會費、講義費不是課程費用，不要填。
- 原文沒寫費用就回傳空陣列，不要推測。`

export type FeeItem = { level: Level; category: Category; fee: number; per_day: boolean; note: string | null }
export type ExtractFees = (input: { text?: string; pdf?: Uint8Array }) => Promise<{ items: FeeItem[]; tokens: number }>

export const geminiFees: ExtractFees = async (input) => {
  const { json, tokens } = await callGemini(FEE_PROMPT, FEE_SCHEMA, input)
  if (!Array.isArray(json.fees)) throw new Error('Gemini 回傳格式不符')
  return { items: json.fees, tokens }
}

const squash = (s: string) => s.replace(/\s+/g, '')

// sourceText 為 null 代表來源是 PDF，無法比對出處；直接上架（網站上有「以官網為準」）
export function toRawSessions(items: AiItem[], sourceText: string | null, sourceUrl: string): RawSession[] {
  const haystack = sourceText === null ? null : squash(sourceText)
  return items.map((it) => {
    const snippet = squash(it.start_date_evidence ?? '')
    // 日期出處在原文找不到，可能是 AI 編的，不上架
    // 上課日要格式正確、第一天等於開始日才採用；採用時結束日以最後一個上課日為準
    const sorted = [...new Set(it.class_dates ?? [])].sort()
    const dates = sorted.length > 0 && sorted.every(isDate) && sorted[0] === it.start_date ? sorted : null
    const flag = haystack !== null && (!snippet || !haystack.includes(snippet)) ? 'AI 出處片段在原文中找不到' : null
    return {
      // AI 給的連結必須真的出現在原文裡，而且不是雲端硬碟、表單或短網址，不然用來源頁；PDF 無從比對，一律用 PDF 本身的網址
      url: sourceText !== null && it.url && /^https?:\/\//.test(it.url) && sourceText.includes(it.url) && linkable(it.url) ? it.url : sourceUrl,
      title: it.title,
      level: it.level,
      category: it.category,
      module: it.module,
      start_date: it.start_date,
      end_date: dates?.at(-1) ?? it.end_date,
      class_dates: dates,
      county: normalizeCounty(it.county ?? '') ?? it.county ?? '',
      location: it.location,
      hours: it.hours != null && it.hours > 0 ? it.hours : null, // AI 偶爾把沒寫的時數填成 0
      fee: it.fee,
      quota: it.quota,
      deadline: it.deadline,
      start_time: it.start_time && /^([01]\d|2[0-3]):[0-5]\d$/.test(it.start_time) ? it.start_time : null,
      enrolled: it.enrolled,
      full: it.full === true,
      evidence: JSON.stringify({ start_date: it.start_date_evidence }),
      flag,
    }
  })
}
