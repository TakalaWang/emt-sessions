// 班別：從實際上課日算出天數與上課時間
export type When = 'weekend' | 'intensive' | 'weekday'
// 初訓的班別名稱
export const WHEN_LABEL: Record<When, string> = { weekend: '假日班', intensive: '集中班', weekday: '平日班' }
// 篩選用：複訓沒有班別之分，只看開在平日還是假日
export const WHEN_FILTER_LABEL = { weekend: '假日', weekday: '平日' } as const
export type Days = 'one' | 'multi'
export const DAYS_LABEL: Record<Days, string> = { one: '一日班', multi: '多日班' }

type Dated = { start_date: string; end_date: string | null; class_dates: string | null; category?: string }

// 'YYYY-MM-DD' 是台灣日期，用 UTC 解析避免時區位移
const dow = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay()
// 真的存在的日期（2027-02-30 這種格式對但不存在的不算）
export function isDate(iso: string): boolean {
  const t = Date.parse(`${iso}T00:00:00Z`)
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === iso
}
// 資料庫裡萬一有壞日期也不能丟例外，不然整頁都出不來
const nextDay = (iso: string) => (isDate(iso) ? new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10) : '')

// 連續的日子併成一段：[[1/9, 1/10], [1/16, 1/17]]
export function runs(dates: string[]): [string, string][] {
  const out: [string, string][] = []
  for (const d of dates) {
    const last = out.at(-1)
    if (last && nextDay(last[1]) === d) last[1] = d
    else out.push([d, d])
  }
  return out
}

// dates 為 null：多日課程但來源沒寫出每一天，只知道起訖日
// when：初訓的班別；dayType：全在假日或全在平日（連續上完的集中班也可能全在平日）
export function schedule(r: Dated): { dates: string[] | null; days: number | null; when: When | null; dayType: 'weekend' | 'weekday' | null; multi: boolean } {
  // 初訓至少 40 小時，不可能一天上完：只收到開始日就當成多日、其他不知道
  const multi = (!!r.end_date && r.end_date !== r.start_date) || r.category === 'training'
  const dates = r.class_dates ? r.class_dates.split(',') : multi ? null : [r.start_date]
  if (!dates) return { dates, days: null, when: null, dayType: null, multi }
  // ponytail: 只把週六日當假日，國定假日與補班日不算；要算再接行事曆資料
  const isWeekend = (d: string) => dow(d) % 6 === 0
  const dayType = dates.every(isWeekend) ? 'weekend' : dates.some(isWeekend) ? null : 'weekday'
  const when = dayType === 'weekend' ? 'weekend' : dates.length > 1 && runs(dates).length === 1 ? 'intensive' : dayType
  return { dates, days: dates.length, when, dayType, multi: dates.length > 1 }
}
