import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collect, parseList } from './redcross.ts'

const row = (code: string, branch: string, type: string, date: string, status = '可報名') => `
<tr class="even:bg-blue-gray-50/50">
  <td class="p-4"><a href="/course/${code}"><button type="button">${status}</button></a></td>
  <td class="p-4"><a href="/course/${code}">${branch}</a></td>
  <td class="p-4"><a href="/course/${code}">${code}</a></td>
  <td class="p-4"><a href="/course/${code}">${type}</a></td>
  <td class="p-4"><a href="/course/${code}">${date}</a></td>
</tr>`
const HTML = `<table><thead><tr><th>狀態</th><th>會別</th></tr></thead><tbody>
${row('A13B115016', '臺中市紅十字會', 'A13 初級救護技術員EMT1繼續教育訓練', '2026-12-25')}
${row('A13E116001', '新高雄紅十字會', 'A13 初級救護技術員EMT1繼續教育訓練', '2027-02-22', '已額滿')}
${row('X', '臺中市紅十字會', '沒有日期', '')}
</tbody></table>`

test('parseList 取出每列場次、縣市與詳細頁', () => {
  const rows = parseList(HTML, 'continuing')
  assert.equal(rows.length, 2)
  assert.deepEqual(rows[0], {
    url: 'http://www.redcross-class.org.tw/course/A13B115016',
    title: '臺中市紅十字會 A13 初級救護技術員EMT1繼續教育訓練',
    level: 'EMT-1', category: 'continuing', module: null,
    start_date: '2026-12-25', end_date: null, county: '臺中市',
    location: null, hours: null, fee: null, quota: null, deadline: null, full: false,
  })
  assert.equal(rows[1].county, '高雄市')
  assert.equal(parseList(`<tbody>${row('A08RC116001', '中華民國紅十字會', 'A08 初級救護技術員EMT1訓練', '2027-01-18')}</tbody>`, 'training')[0].county, '新北市')
  assert.equal(rows[1].full, true)
})

test('collect 依 organize_id 查初訓與繼續教育，表格消失就報錯', async () => {
  const asked: string[] = []
  const rows = await collect(async (u) => (asked.push(u), HTML), '', 'http://www.redcross-class.org.tw/course?organize_id=11')
  assert.deepEqual(asked, [
    'http://www.redcross-class.org.tw/course?organize_id=11&train_class_id=10',
    'http://www.redcross-class.org.tw/course?organize_id=11&train_class_id=14',
  ])
  assert.equal(rows[0].category, 'training')
  assert.equal(rows.length, 4)
  await assert.rejects(collect(async () => '<html></html>', '', 'http://www.redcross-class.org.tw/course?organize_id=11'), /改版/)
})
