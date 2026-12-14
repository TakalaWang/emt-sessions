// 同一個 IP 一天最多送幾次會寄信或寫入的表單（訂閱、管理連結、回報），避免一個人用光全站額度
// ponytail: 存在網站程序的記憶體，重啟就歸零；要跨程序或更嚴格時改存資料庫
// 學校、醫院、消防隊或手機網路常多人共用一個 IP，所以放寬到 10；全站每天的確認信上限是 30
const PER_DAY = 10
const DAY = 86_400_000
const hits = new Map<string, number[]>()

// IPv6 一台機器就能換整個 /64 裡的位址，所以用前 4 段當作同一個來源
const keyOf = (ip: string) => (ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip)

export function allowIp(ip: string, now = Date.now()): boolean {
  const key = keyOf(ip)
  const recent = (hits.get(key) ?? []).filter((t) => t > now - DAY)
  if (recent.length >= PER_DAY) return false
  hits.set(key, [...recent, now])
  // 防止被大量不同來源塞爆記憶體：只清掉一天內沒動靜的，不重置還在計數的來源
  if (hits.size > 10_000) for (const [k, ts] of hits) if (ts.at(-1)! <= now - DAY) hits.delete(k)
  return true
}
