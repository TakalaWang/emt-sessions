import type { RawSession } from '../types.ts'
import { COUNTIES } from '../counties.ts'
import { plusOneYear } from '../dates.ts'

const DATE = /^\d{4}-\d{2}-\d{2}$/

// 回傳待審核原因；null 表示可以直接上架
export function validate(s: RawSession, today: string): string | null {
  if (!s.level || !s.start_date || !s.county) return '缺少級別、日期或縣市'
  if (!DATE.test(s.start_date) || (s.end_date && !DATE.test(s.end_date))) return '日期格式錯誤'
  if (!(COUNTIES as readonly string[]).includes(s.county)) return '縣市無法辨識'
  if (s.start_date < today) return '開始日期已過'
  if (s.start_date > plusOneYear(today)) return '開始日期超過一年以後'
  if (s.end_date && s.end_date < s.start_date) return '結束日期早於開始日期'
  // ponytail: 上限取高級訓練 1296 小時再留緩衝
  if (s.hours !== null && (s.hours <= 0 || s.hours > 1500)) return '時數不合理'
  // 初級複訓三年只需要 24 小時；超過 40 小時多半是把初訓整班誤列成複訓
  if (s.level === 'EMT-1' && s.category === 'continuing' && s.hours !== null && s.hours > 40) return '複訓時數不合理'
  return null
}
