import { isIPv4, isIPv6 } from 'node:net'

// 同一個 IP 一天最多送幾次會寄信或寫入的表單（訂閱、管理連結、回報），避免一個人用光全站額度
// ponytail: 存在網站程序的記憶體，重啟就歸零；要跨程序或更嚴格時改存資料庫
// 學校、醫院、消防隊或手機網路常多人共用一個 IP，所以放寬到 10；全站每天的確認信上限是 30
const PER_DAY = 10
const DAY = 86_400_000
// ponytail: 超過就丟掉最久沒動靜的來源；攻擊者要用上萬個不同網段才擠得掉別人的計數
const MAX_KEYS = 10_000
const hits = new Map<string, number[]>()

// IPv6 一台機器就能換整個 /64 裡的位址，所以把位址展開成 8 段後用前 4 段當作同一個來源
export function keyOf(ip: string): string {
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)?.[1]
  if (mapped && isIPv4(mapped)) return mapped
  if (!isIPv6(ip)) return ip
  const [head, tail = ''] = ip.toLowerCase().split('::')
  const h = head ? head.split(':') : []
  const t = tail ? tail.split(':') : []
  const groups = ip.includes('::') ? [...h, ...Array(8 - h.length - t.length).fill('0'), ...t] : h
  return groups.slice(0, 4).map((g) => g.padStart(4, '0')).join(':')
}

export function allowIp(ip: string, now = Date.now()): boolean {
  const key = keyOf(ip)
  const recent = (hits.get(key) ?? []).filter((t) => t > now - DAY)
  if (recent.length >= PER_DAY) return false
  hits.delete(key) // 重新插入，讓 Map 的順序維持「最久沒動靜的在前面」
  hits.set(key, [...recent, now])
  while (hits.size > MAX_KEYS) hits.delete(hits.keys().next().value!)
  return true
}
