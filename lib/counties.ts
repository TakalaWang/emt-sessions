export const COUNTIES = [
  '臺北市', '新北市', '基隆市', '桃園市', '新竹市', '新竹縣', '苗栗縣', '臺中市',
  '彰化縣', '南投縣', '雲林縣', '嘉義市', '嘉義縣', '臺南市', '高雄市', '屏東縣',
  '宜蘭縣', '花蓮縣', '臺東縣', '澎湖縣', '金門縣', '連江縣',
] as const
export type County = (typeof COUNTIES)[number]

// ponytail: 「新竹」「嘉義」這類沒寫市或縣的一律當成市；遇到實際在縣的機構再人工修正
export function normalizeCounty(s: string): County | null {
  const t = s.trim().replaceAll('台', '臺')
  if (t.length < 2) return null
  return COUNTIES.find((c) => c === t || c.startsWith(t)) ?? null
}
