import type { DatabaseSync } from 'node:sqlite'
import { searchSessions, type SessionRow } from './queries.ts'
import { LEVEL_LABEL, type Level } from './types.ts'
import type { Mail } from './mail.ts'
import { layout } from './mail-layout.ts'

const KINDS = [
  ['1y', 12],
  ['6m', 6],
  ['3m', 3],
] as const
type Kind = (typeof KINDS)[number][0]

// 依《救護技術員管理辦法》（2025-01-01 施行）展延所需繼續教育時數；上線前再對一次條文
const RENEWAL_HOURS: Record<Level, number> = { 'EMT-1': 24, 'EMT-2': 72, 'EMT-P': 96 }

const pad = (n: number) => String(n).padStart(2, '0')

// 加減 n 個月（n 可為負）；日期超過該月天數就取月底（8/31 往前 6 個月是 2/28 或 2/29）
export function addMonths(date: string, n: number): string {
  const t = Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1 + n
  const y = Math.floor(t / 12)
  const m = (t % 12) + 1
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return `${y}-${pad(m)}-${pad(Math.min(Number(date.slice(8, 10)), lastDay))}`
}

// 已到提醒時間、還沒寄過、證照也還沒到期的提醒種類（由遠到近）
export function dueKinds(expiry: string, today: string, sent: string[]): Kind[] {
  if (today >= expiry) return []
  return KINDS.filter(([kind, months]) => addMonths(expiry, -months) <= today && !sent.includes(kind)).map(([k]) => k)
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)

// ponytail: 只列陸地相鄰與常見交通往來的縣市；離島推薦本島最近的縣市
const NEIGHBORS: Record<string, string[]> = {
  臺北市: ['新北市', '基隆市', '桃園市'],
  新北市: ['臺北市', '基隆市', '桃園市', '宜蘭縣'],
  基隆市: ['臺北市', '新北市'],
  桃園市: ['新北市', '臺北市', '新竹縣', '新竹市'],
  新竹市: ['新竹縣', '桃園市', '苗栗縣'],
  新竹縣: ['新竹市', '桃園市', '苗栗縣'],
  苗栗縣: ['新竹縣', '新竹市', '臺中市'],
  臺中市: ['彰化縣', '苗栗縣', '南投縣'],
  彰化縣: ['臺中市', '南投縣', '雲林縣'],
  南投縣: ['臺中市', '彰化縣', '雲林縣'],
  雲林縣: ['嘉義縣', '嘉義市', '彰化縣'],
  嘉義市: ['嘉義縣', '雲林縣', '臺南市'],
  嘉義縣: ['嘉義市', '雲林縣', '臺南市'],
  臺南市: ['高雄市', '嘉義市', '嘉義縣'],
  高雄市: ['臺南市', '屏東縣'],
  屏東縣: ['高雄市', '臺東縣'],
  宜蘭縣: ['新北市', '臺北市', '花蓮縣'],
  花蓮縣: ['宜蘭縣', '臺東縣'],
  臺東縣: ['花蓮縣', '屏東縣'],
  澎湖縣: ['高雄市', '臺南市', '嘉義市'],
  金門縣: ['臺北市', '臺中市', '高雄市'],
  連江縣: ['臺北市', '新北市', '基隆市'],
}

// 推薦縣市未來三個月、還沒額滿的繼續教育場次，最多五場；沒有就改列鄰近縣市
export function recommend(db: DatabaseSync, level: Level, county: string, today: string) {
  const find = (c: string) =>
    searchSessions({ level, county: c, category: 'continuing', from: today, to: addMonths(today, 3) }, db, today).filter(
      (s) => !s.full, // 已額滿的不推薦
    )
  const own = find(county).slice(0, 5)
  if (own.length) return { sessions: own, nearby: false }
  const near = (NEIGHBORS[county] ?? []).flatMap(find).sort((a, b) => a.start_date.localeCompare(b.start_date))
  return { sessions: near.slice(0, 5), nearby: true }
}

type DueCert = { id: number; level: Level; expiry_date: string; county: string; email: string; token: string }

export function reminderMail(
  cert: DueCert,
  today: string,
  rec: { sessions: SessionRow[]; nearby: boolean },
  site: string,
): Mail {
  const level = LEVEL_LABEL[cert.level]
  const days = daysBetween(today, cert.expiry_date)
  const manage = `${site}/manage/${cert.token}`
  const intro =
    rec.sessions.length === 0
      ? `未來三個月在${cert.county}與鄰近縣市目前沒有收集到${level}繼續教育場次。`
      : rec.nearby
        ? `${cert.county}未來三個月目前沒有收集到場次，以下是鄰近縣市的${level}繼續教育場次：`
        : `${cert.county}未來三個月的${level}繼續教育場次：`
  const body = layout(
    `${level}救護技術員證照 ${days} 天後到期`,
    [
      `您登記的${level}救護技術員證照將於 ${cert.expiry_date} 到期，剩下 ${days} 天。展延需完成 ${RENEWAL_HOURS[cert.level]} 小時繼續教育。`,
      intro,
      ...(rec.sessions.length
        ? [{ items: rec.sessions.map((s) => ({ meta: `${s.start_date}｜${s.county}`, title: `${s.institution_name}${s.module ? `（${s.module}）` : ''}`, url: s.url })) }]
        : []),
      { button: '查看更多場次', url: `${site}/?level=${cert.level}&category=continuing` },
      { small: '名額與報名以各機構官網為準。' },
    ],
    [
      ['查詢受訓紀錄與效期（衛福部）', 'https://ems.mohw.gov.tw/EMTHome/TrainingHistory'],
      ['修改或刪除證照', manage],
      ['停止寄信', `${manage}#stop`],
    ],
  )
  return {
    to: cert.email,
    subject: `EMT 證照到期提醒：${level}，${cert.expiry_date} 到期`,
    ...body,
    headers: {
      'List-Unsubscribe': `<${site}/api/unsubscribe/${cert.token}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  }
}

// 每天執行：每張證照一次最多寄一封；同時到期的幾次提醒合併成一封並一起記錄，不再補寄
export async function runReminders(
  db: DatabaseSync,
  today: string,
  send: (mail: Mail) => Promise<void>,
  site: string,
): Promise<{ sent: number; failed: number }> {
  const certs = db
    .prepare(
      `SELECT c.id, c.level, c.expiry_date, c.county, s.email, s.token FROM certificates c
       JOIN subscribers s ON s.id = c.subscriber_id
       WHERE c.active = 1 AND s.confirmed_at IS NOT NULL AND s.stopped_at IS NULL AND c.expiry_date > ?`,
    )
    .all(today) as DueCert[]
  const sentKinds = db.prepare('SELECT kind FROM reminders WHERE certificate_id = ?')
  const record = db.prepare('INSERT OR IGNORE INTO reminders (certificate_id, kind, sent_at) VALUES (?, ?, ?)')
  let sent = 0
  let failed = 0
  for (const cert of certs) {
    const due = dueKinds(cert.expiry_date, today, (sentKinds.all(cert.id) as { kind: string }[]).map((r) => r.kind))
    if (due.length === 0) continue
    try {
      await send(reminderMail(cert, today, recommend(db, cert.level, cert.county, today), site))
      const now = new Date().toISOString()
      for (const kind of due) record.run(cert.id, kind, now)
      sent++
    } catch (e) {
      // 沒有寫入提醒紀錄，明天會再試
      console.error(`提醒寄送失敗（證照 ${cert.id}）：${e}`)
      failed++
    }
  }
  return { sent, failed }
}
