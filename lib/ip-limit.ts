// 同一個 IP 一天最多送幾次會寄信或寫入的表單（訂閱、管理連結、回報），避免一個人用光全站額度
// ponytail: 存在網站程序的記憶體，重啟就歸零；要跨程序或更嚴格時改存資料庫
// 學校、醫院、消防隊或手機網路常多人共用一個 IP，所以放寬到 10；全站每天的確認信上限是 30
const PER_DAY = 10
const hits = new Map<string, number[]>()

export function allowIp(ip: string, now = Date.now()): boolean {
  const recent = (hits.get(ip) ?? []).filter((t) => t > now - 86_400_000)
  if (recent.length >= PER_DAY) return false
  hits.set(ip, [...recent, now])
  if (hits.size > 10_000) hits.clear() // 防止被大量不同 IP 塞爆記憶體
  return true
}
