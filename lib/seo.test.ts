import { test } from 'node:test'
import assert from 'node:assert/strict'
import { jsonLdHtml, sessionsJsonLd } from './seo.ts'
import type { SessionRow } from './queries.ts'

test('場次結構化資料', () => {
  const row = { title: 'EMT-1 複訓', start_date: '2027-01-10', start_time: '08:30', end_date: null, location: null, county: '高雄市', url: 'https://a.example/1', fee: null, listed_fee: 1500, fee_per_day: 0, full: 1 } as unknown as SessionRow
  const [e] = sessionsJsonLd({ name: 'A 協會', website: null }, [row])
  assert.equal(e.startDate, '2027-01-10T08:30:00+08:00')
  assert.equal(e.endDate, '2027-01-10')
  assert.deepEqual(e.offers, { '@type': 'Offer', price: 1500, priceCurrency: 'TWD', url: 'https://a.example/1', availability: 'https://schema.org/SoldOut' })
  assert.equal('url' in e.organizer, false)
  assert.equal('offers' in sessionsJsonLd({ name: 'A', website: null }, [{ ...row, fee_per_day: 1 }])[0], false)
  assert.equal(jsonLdHtml({ t: '</script><b>' }), '{"t":"\\u003c/script>\\u003cb>"}')
})
