import type { Category, Level, RawSession } from '../types.ts'
import { normalizeCounty } from '../counties.ts'
import { isDate } from '../schedule.ts'

const BASE = 'https://angel-wings.tw/001_course/'
const ITEM =
  /<a href="detail\.php\?nid=(\d+)"[^>]*><span class="atime">(\d{4}-\d{2}-\d{2})<\/span>([^<]+)<\/a><\/div>\s*<div class="brief">([^<]*)<\/div>/g
const LEVELS: Record<string, Level> = { 初級: 'EMT-1', 中級: 'EMT-2', 高級: 'EMT-P' }
const pad = (n: number) => String(n).padStart(2, '0')

// 從「115年12月27、28、3、4日」取出每一個上課日；日數變小代表跨到下個月。解析不出來回傳空陣列
export function classDates(brief: string): string[] {
  const m = brief.match(/(\d{2,3})年(\d{1,2})月(.*?)日/)
  if (!m) return []
  let year = Number(m[1]) + 1911
  let month = Number(m[2])
  const days = m[3].replace(/\([^)]*\)/g, '').split('、').map(Number)
  if (days.some(Number.isNaN)) return []
  let last = 0
  return days.map((d) => {
    if (d < last && ++month > 12) { month = 1; year++ }
    last = d
    return `${year}-${pad(month)}-${pad(d)}`
  })
}

export function endDate(brief: string, start: string): string {
  const end = classDates(brief).at(-1) ?? start
  return end < start ? start : end
}

export function parseList(html: string): RawSession[] {
  const out: RawSession[] = []
  for (const [, nid, start, rawTitle, brief] of html.matchAll(ITEM)) {
    const title = rawTitle.trim()
    const level = LEVELS[title.match(/(初級|中級|高級)救護技術員/)?.[1] ?? '']
    if (!level) continue // BLS 等非 EMT 課程
    if (title.includes('專班')) continue // 幫學校或單位開的團體專班，不對外招生
    const rawCounty = title.match(/【(.+?)】/)?.[1] ?? ''
    const category: Category = /繼續教育|複訓/.test(title) ? 'continuing' : 'training'
    const dates = classDates(brief)
    out.push({
      url: `${BASE}detail.php?nid=${nid}`,
      title,
      level,
      category,
      module: title.match(/\((模組[^)]+)\)/)?.[1] ?? null,
      start_date: start,
      end_date: endDate(brief, start),
      county: normalizeCounty(rawCounty) ?? rawCounty, // 認不出的縣市交給檢查規則送審
      location: null,
      hours: null,
      fee: null,
      quota: null,
      deadline: null,
      // 第一天對不上列表上的開始日就不採用
      class_dates: dates[0] === start && dates.every(isDate) ? dates : null,
    })
  }
  return out
}

// ponytail: 只讀列表頁，不進每筆的詳細頁；費用與名額要顯示時再加
export async function collect(fetchText: (url: string) => Promise<string>, horizon: string): Promise<RawSession[]> {
  const all: RawSession[] = []
  let last = ''
  for (let page = 0; page < 15; page++) {
    const html = await fetchText(`${BASE}index.php?pageNum_news=${page}`)
    const dates = [...html.matchAll(/class="atime">([\d-]+)</g)].map((m) => m[1])
    // 近期場次列完後，後面的分頁是依日期排列的歷史課程，日期一倒退就停
    if (dates.length === 0 || dates[0] < last) break
    all.push(...parseList(html))
    last = dates.at(-1)!
    if (last > horizon) break
  }
  return all
}
