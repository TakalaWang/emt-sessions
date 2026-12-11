import type { Institution, SessionRow } from './queries.ts'

// 給 Google 的場次結構化資料（schema.org EducationEvent）
export function sessionsJsonLd(inst: Pick<Institution, 'name' | 'website'>, rows: SessionRow[]) {
  return rows.map((r) => {
    // 以天計價的機構公告價不是整場的價格，不放進 offers
    const price = r.fee ?? (r.fee_per_day ? null : r.listed_fee)
    return {
      '@context': 'https://schema.org',
      '@type': 'EducationEvent',
      name: r.title,
      startDate: r.start_time ? `${r.start_date}T${r.start_time}:00+08:00` : r.start_date,
      endDate: r.end_date ?? r.start_date,
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: {
        '@type': 'Place',
        name: r.location ?? `${inst.name}（${r.county}）`,
        address: { '@type': 'PostalAddress', addressRegion: r.county, addressCountry: 'TW', ...(r.location && { streetAddress: r.location }) },
      },
      organizer: { '@type': 'Organization', name: inst.name, ...(inst.website && { url: inst.website }) },
      url: r.url,
      ...(price != null && {
        offers: {
          '@type': 'Offer',
          price,
          priceCurrency: 'TWD',
          url: r.url,
          availability: r.full ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
        },
      }),
    }
  })
}

// 讓 Google 搜尋結果顯示網站名稱（只放首頁）
export const websiteJsonLd = (url: string) => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'EMT 場次查詢',
  alternateName: ['EMT 課程查詢', '救護技術員課程查詢'],
  url: `${url}/`,
})

// <script> 內的 JSON：把 < 換掉，避免資料裡的 </script> 跳出標籤
export const jsonLdHtml = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c')
