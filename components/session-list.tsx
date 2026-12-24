import Link from 'next/link'
import { ViewTransition } from 'react'
import { Banknote, CalendarDays, Clock, ExternalLink, Flag, MapPin, MapPinned, SearchX, Users } from 'lucide-react'
import { LinkButton } from '@/components/link-button'
import { InfoTip } from '@/components/info-tip'
import { EmptyState } from '@/components/empty-state'
import { LoadMore } from '@/components/load-more'
import type { SessionRow } from '@/lib/queries'
import { WHEN_FILTER_LABEL, WHEN_LABEL, runs, schedule } from '@/lib/schedule'

const WEEKDAY = '日一二三四五六'
// 'YYYY-MM-DD' 是台灣日期，用 UTC 解析避免時區位移
const weekday = (iso: string) => WEEKDAY[new Date(`${iso}T00:00:00Z`).getUTCDay()]
const TAG = 'inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground'
const META = 'flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground'
const ITEM = 'inline-flex items-center gap-1'
// 1/9（六）
const shortDate = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8))}（${weekday(iso)}）`

function groupByMonth(rows: SessionRow[]) {
  const groups = new Map<string, SessionRow[]>()
  for (const r of rows) {
    const key = r.start_date.slice(0, 7)
    groups.set(key, [...(groups.get(key) ?? []), r])
  }
  return [...groups]
}

// 報名狀態：額滿 > 已報名 N／M > 名額 M
function Seats({ r }: { r: SessionRow }) {
  if (r.full) return <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive-ink">已額滿</span>
  if (r.enrolled == null && r.quota == null) return null
  return (
    <span className="inline-flex items-center gap-1">
      <Users aria-hidden className="size-3.5" />
      {r.enrolled != null && r.quota != null ? `已報名 ${r.enrolled}／${r.quota}` : r.enrolled != null ? `已報名 ${r.enrolled}` : `名額 ${r.quota}`}
    </span>
  )
}

// inInstitution：在機構頁裡，不再重複顯示（連回自己的）機構名稱
// limit／moreHref：只先顯示前 limit 場，捲到底自動前往 moreHref 載入更多
export function SessionList({ rows, inInstitution, limit = rows.length, moreHref }: { rows: SessionRow[]; inInstitution?: boolean; limit?: number; moreHref?: string }) {
  if (rows.length === 0) {
    return (
      <div data-results>
        <EmptyState icon={SearchX} title="沒有符合的場次">
          {!inInstitution && (
            <>
              <LinkButton href="/" size="sm" scroll={false}>清除條件</LinkButton>
              <LinkButton href="/institutions" size="sm" variant="ghost">機構目錄</LinkButton>
            </>
          )}
        </EmptyState>
      </div>
    )
  }
  // 月份標題的場數算整個月的，不是目前載入的
  const totals = new Map(groupByMonth(rows).map(([month, items]) => [month, items.length]))
  return (
    <div data-results className="space-y-6">
      {groupByMonth(rows.slice(0, limit)).map(([month, items]) => (
        <section key={month} aria-labelledby={`m-${month}`}>
          {/* 月份標題：往下捲時固定在上方（電腦版頁首也是固定的，所以往下讓開） */}
          <h2 id={`m-${month}`} className="sticky top-0 z-[5] -mx-1 mb-2 bg-background/90 px-1 py-2 text-sm font-medium text-muted-foreground backdrop-blur sm:top-[calc(3.75rem+1px)]">
            {Number(month.slice(0, 4))} 年 {Number(month.slice(5))} 月 · {totals.get(month)} 場
          </h2>
          <ul className="panel divide-y overflow-hidden">
            {items.map((r) => {
              const { dates, days, when, dayType } = schedule(r)
              // 假日班／集中班／平日班是初訓的班別；複訓只標開在平日還是假日
              const whenTag = r.category === 'training' ? when && WHEN_LABEL[when] : dayType && WHEN_FILTER_LABEL[dayType]
              // 上課日：逐日知道就列出每一段，只知道起訖日就顯示期間
              const dateParts = dates
                ? runs(dates).map(([a, b]) => (a === b ? shortDate(a) : `${shortDate(a)}–${shortDate(b)}`))
                : [r.end_date && r.end_date !== r.start_date ? `${shortDate(r.start_date)}–${shortDate(r.end_date)}` : `${shortDate(r.start_date)}起`]
              const timeText = [r.start_time && `${r.start_time} 開始`, r.hours != null && `${r.hours} 小時`].filter(Boolean).join(' · ')
              const hasFee = r.fee != null || r.listed_fee != null
              const hasSeats = !!r.full || r.enrolled != null || r.quota != null
              return (
                <ViewTransition key={r.id} name={`s-${r.id}`} enter="vt-in" exit="vt-out">
                  <li className="grid grid-cols-[2.75rem_1fr_auto] gap-x-3 px-4 py-3.5 sm:grid-cols-[3rem_1fr_auto] sm:items-center sm:gap-x-4 sm:px-5">
                    <div className="text-center leading-none" aria-label={`${r.start_date} 星期${weekday(r.start_date)}${r.end_date && r.end_date !== r.start_date ? ` 至 ${r.end_date}` : ''}`}>
                      <div className="text-2xl font-semibold tabular-nums">{Number(r.start_date.slice(8))}</div>
                      <div className="mt-1 text-xs text-muted-foreground">週{weekday(r.start_date)}</div>
                    </div>
                    {/* 每一行放的欄位固定，缺的欄位留空，其他欄位位置不變 */}
                    <div className="min-w-0 space-y-1.5">
                      {/* 第一行：課程、班別、縣市 */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-medium">
                          {/* 用大家搜尋時打的字：EMT-1 初訓／複訓 */}
                          {`${r.level} ${r.category === 'training' ? '初訓' : '複訓'}`}
                          {r.module && <span className="text-muted-foreground">（{r.module}）</span>}
                        </span>
                        {/* 縣市是最常用來挑場次的，放最前面並用強調色；班別維持灰色 */}
                        <span className={`${TAG} bg-accent! text-accent-foreground!`}>
                          <MapPin aria-hidden className="size-3" />
                          {r.county}
                        </span>
                        <span className={TAG}>{days === 1 ? '一日班' : days ? `${days} 日班` : '多日班'}</span>
                        {whenTag && <span className={TAG}>{whenTag}</span>}
                      </div>
                      {/* 第二行：上課日期、開始時間與時數。一日班的日期左邊已經有了，不再寫一次 */}
                      {(days !== 1 || timeText) && (
                        <div className={META}>
                          {days !== 1 && (
                            <span className="font-medium text-foreground">
                              <CalendarDays aria-hidden className="mr-1 inline size-3.5 align-[-0.125em]" />
                              {/* 換行只發生在兩段日期之間，不把一個日期拆成兩行 */}
                              {dateParts.map((t, i) => (
                                <span key={t} className="whitespace-nowrap">{t}{i < dateParts.length - 1 && '、'}</span>
                              ))}
                            </span>
                          )}
                          {/* 開始時間和時數綁在一起，手機上換行時不會被拆開 */}
                          {timeText && <span className={`${ITEM} whitespace-nowrap`}><Clock aria-hidden className="size-3.5" />{timeText}</span>}
                        </div>
                      )}
                      {/* 第三行：機構與地點 */}
                      {(!inInstitution || r.location) && (
                        <div className={META}>
                          {!inInstitution && <Link href={`/institutions/${r.institution_id}`}>{r.institution_name}</Link>}
                          {r.location && <span className={ITEM}><MapPinned aria-hidden className="size-3.5 shrink-0" />{r.location}</span>}
                        </div>
                      )}
                      {/* 第四行：費用與名額 */}
                      {(hasFee || hasSeats) && (
                        <div className={META}>
                          {r.fee != null ? (
                            <span className={ITEM}><Banknote aria-hidden className="size-3.5" />NT${r.fee.toLocaleString('zh-TW')}</span>
                          ) : (
                            r.listed_fee != null && (
                              <span className="inline-flex items-center gap-0.5">
                                <span className={ITEM}><Banknote aria-hidden className="size-3.5" />NT${r.listed_fee.toLocaleString('zh-TW')}{r.fee_per_day ? '／天' : ''}</span>
                                <InfoTip label="費用說明">
                                  機構公告的{r.category === 'training' ? '初訓' : '複訓'}價格{r.fee_note ? `（${r.fee_note}）` : ''}，每月更新，實際以官網為準。
                                </InfoTip>
                              </span>
                            )
                          )}
                          <Seats r={r} />
                        </div>
                      )}
                      {/* 每天都會重新確認；超過 3 天沒確認到（來源暫時讀不到）才提示 */}
                      {r.confirmed_days_ago > 3 && (
                        <div className="inline-flex items-center gap-1 text-xs text-amber-ink">
                          <Clock aria-hidden className="size-3" />
                          {r.confirmed_days_ago} 天前確認
                        </div>
                      )}
                    </div>
                    {/* 右側：報名按鈕，下面是回報錯誤。手機只放圖示；已額滿的按鈕降一階 */}
                    <div className="flex flex-col items-end gap-1 self-start sm:self-center">
                      <LinkButton href={r.url} external variant={r.full ? 'ghost' : 'outline'} size="icon-sm" className="sm:hidden" aria-label={`${r.full ? '查看官網' : '前往報名'}（另開視窗）`}>
                        <ExternalLink aria-hidden />
                      </LinkButton>
                      <LinkButton href={r.url} external variant={r.full ? 'ghost' : 'outline'} size="sm" className="hidden sm:inline-flex">
                        {r.full ? '查看官網' : '前往報名'}
                        <ExternalLink aria-hidden />
                      </LinkButton>
                      <Link href={`/report?session=${r.id}`} rel="nofollow" prefetch={false} aria-label="回報錯誤" className="inline-flex min-h-8 min-w-8 items-center justify-center gap-1 text-xs text-muted-foreground! no-underline! hover:text-foreground! hover:underline!">
                        <Flag aria-hidden className="size-3" />
                        <span className="sm:hidden">回報</span>
                        <span className="hidden sm:inline">回報錯誤</span>
                      </Link>
                    </div>
                  </li>
                </ViewTransition>
              )
            })}
          </ul>
        </section>
      ))}
      {moreHref && limit < rows.length && <LoadMore key={limit} href={moreHref} />}
    </div>
  )
}
