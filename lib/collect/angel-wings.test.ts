import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classDates, collect, endDate, parseList } from './angel-wings.ts'

const HTML = `
<div class="ntitle"><a href="detail.php?nid=1123" id="seo_link"><span class="atime">2026-12-12</span>【高雄】基本救命術訓練課程(BLS & CPR+AED)(4小時)下午場</a></div>
        <div class="brief">課程日期：115年12月12日(六) (13:00-16:50) 下午場</div>
<div class="ntitle"><a href="detail.php?nid=1073" id="seo_link"><span class="atime">2026-12-13</span>【高雄】初級救護技術員繼續教育課程(EMT-1複訓)(模組二)</a></div>
        <div class="brief">課程日期：115年12月13日(日) (08:00-16:50)</div>
<div class="ntitle"><a href="detail.php?nid=1200" id="seo_link"><span class="atime">2027-01-09</span>【台南】初級救護技術員訓練課程(EMT-1初訓)(寒假假日班)</a></div>
        <div class="brief">課程時間：116年1月9、10、16(08:00-17:50)、17、23(08:00-18:50)、24日(08:00-17:50)</div>
`

test('parseList 只取 EMT 課程', () => {
  const rows = parseList(HTML)
  assert.equal(rows.length, 2)
  assert.deepEqual(rows[0], {
    url: 'https://angel-wings.tw/001_course/detail.php?nid=1073',
    title: '【高雄】初級救護技術員繼續教育課程(EMT-1複訓)(模組二)',
    level: 'EMT-1', category: 'continuing', module: '模組二',
    start_date: '2026-12-13', end_date: '2026-12-13', county: '高雄市',
    location: null, hours: null, fee: null, quota: null, deadline: null, class_dates: ['2026-12-13'],
  })
  assert.equal(rows[1].category, 'training')
  assert.equal(rows[1].county, '臺南市')
  assert.equal(rows[1].end_date, '2027-01-24')
  assert.deepEqual(rows[1].class_dates, ['2027-01-09', '2027-01-10', '2027-01-16', '2027-01-17', '2027-01-23', '2027-01-24'])
})

test('parseList 略過不對外招生的團體專班', () => {
  const html = `<a href="detail.php?nid=1145" id="seo_link"><span class="atime">2027-02-15</span>【彰師大運動學系專班】初級救護技術員訓練課程(EMT-1初訓)</a></div><div class="brief"></div>`
  assert.deepEqual(parseList(html), [])
})

test('endDate 跨月與解析失敗', () => {
  assert.equal(endDate('課程日期：115年12月27、28、3、4日', '2026-12-27'), '2027-01-04')
  assert.equal(endDate('詳見簡章', '2026-12-27'), '2026-12-27')
  assert.deepEqual(classDates('課程日期：115年12月27、28、3、4日'), ['2026-12-27', '2026-12-28', '2027-01-03', '2027-01-04'])
  assert.deepEqual(classDates('詳見簡章'), [])
})

test('collect 遇到日期倒退的歷史分頁就停', async () => {
  const page = (date: string) =>
    `<a href="detail.php?nid=1" id="seo_link"><span class="atime">${date}</span>【高雄】初級救護技術員繼續教育課程(EMT-1複訓)</a></div><div class="brief"></div>`
  const pages = [page('2026-12-13'), page('2027-01-10'), page('2025-02-07'), page('2025-03-01')]
  const asked: string[] = []
  const rows = await collect(async (url) => {
    asked.push(url)
    return pages[Number(url.split('=')[1])] ?? ''
  }, '2027-12-10')
  assert.deepEqual(rows.map((r) => r.start_date), ['2026-12-13', '2027-01-10'])
  assert.equal(asked.length, 3)
})
