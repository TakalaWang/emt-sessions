import type { RawSession } from '../types.ts'
import { normalizeCounty } from '../counties.ts'

// 紅十字會課程報名系統：伺服器端產生的表格，每列是 會別｜代碼｜訓練項目｜開課日期
const BASE = 'http://www.redcross-class.org.tw'
// 系統裡的 EMT 課程只有這兩種：A08 初訓（train_class_id=10）、A13 繼續教育（=14）
const TYPES = [
  { id: 10, code: 'A08', category: 'training' },
  { id: 14, code: 'A13', category: 'continuing' },
] as const
const ROW = /<tr[\s\S]*?<\/tr>/g
const cells = (tr: string) =>
  tr.replace(/<[^>]+>/g, '|').split('|').map((s) => s.trim()).filter(Boolean)

// 「臺中市紅十字會」「新高雄紅十字會」「大台南紅十字會」→ 縣市；總會（中華民國紅十字會）在新北市淡水的本會上課；台灣省等認不出的交給檢查規則送審
function countyOf(branch: string) {
  const name = branch.replace(/紅十字會$/, '').replace(/^新高雄$/, '高雄市').replace(/^大台南$/, '臺南市').replace(/^中華民國$/, '新北市')
  return normalizeCounty(name) ?? branch
}

export function parseList(html: string, category: 'training' | 'continuing'): RawSession[] {
  const out: RawSession[] = []
  for (const tr of html.slice(html.indexOf('<tbody')).match(ROW) ?? []) {
    const href = tr.match(/href="(\/course\/[A-Z0-9]+)"/)?.[1]
    const c = cells(tr)
    const date = c.find((s) => /^\d{4}-\d{2}-\d{2}$/.test(s))
    const title = c.find((s) => /救護技術員/.test(s))
    const branch = c.find((s) => /紅十字會$/.test(s))
    if (!href || !date || !title || !branch) continue
    out.push({
      url: BASE + href,
      title: `${branch} ${title}`,
      level: 'EMT-1',
      category,
      module: null,
      start_date: date,
      end_date: null,
      county: countyOf(branch),
      location: null,
      hours: null,
      fee: null,
      quota: null,
      deadline: null,
      full: tr.includes('額滿'),
    })
  }
  return out
}

// 來源網址帶 organize_id（哪一個分會），分別查初訓與繼續教育兩種課程
export async function collect(fetchText: (url: string) => Promise<string>, _horizon: string, sourceUrl: string): Promise<RawSession[]> {
  const org = new URL(sourceUrl).searchParams.get('organize_id')
  if (!org) throw new Error('紅十字會來源網址缺少 organize_id')
  const all: RawSession[] = []
  for (const t of TYPES) {
    const html = await fetchText(`${BASE}/course?organize_id=${org}&train_class_id=${t.id}`)
    if (!html.includes('<tbody')) throw new Error('找不到課程表格，網站可能改版')
    all.push(...parseList(html, t.category))
  }
  return all
}
