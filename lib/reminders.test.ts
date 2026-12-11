import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from './db.ts'
import { storeRun } from './collect/store.ts'
import { addMonths, dueKinds, runReminders } from './reminders.ts'
import { confirm, subscribe } from './subscriptions.ts'
import type { Mail } from './mail.ts'
import type { RawSession } from './types.ts'

test('addMonths 處理月底與閏年', () => {
  assert.equal(addMonths('2027-08-31', -6), '2027-02-28')
  assert.equal(addMonths('2028-08-31', -6), '2028-02-29')
  assert.equal(addMonths('2029-02-28', -12), '2028-02-28')
  assert.equal(addMonths('2028-02-29', -12), '2027-02-28')
  assert.equal(addMonths('2027-03-15', -3), '2026-12-15')
  assert.equal(addMonths('2026-11-30', 3), '2027-02-28')
})

test('dueKinds', () => {
  const expiry = '2028-03-31'
  assert.deepEqual(dueKinds(expiry, '2027-03-30', []), [])
  assert.deepEqual(dueKinds(expiry, '2027-03-31', []), ['1y'])
  assert.deepEqual(dueKinds(expiry, '2027-10-01', ['1y']), ['6m'])
  // 登記時已不足 6 個月：1 年與 6 個月都到了，合併成一封寄出
  assert.deepEqual(dueKinds(expiry, '2027-11-01', []), ['1y', '6m'])
  assert.deepEqual(dueKinds(expiry, '2028-01-01', ['1y', '6m']), ['3m'])
  assert.deepEqual(dueKinds(expiry, '2028-03-31', []), []) // 已到期不再提醒
})

const session = (start: string, county: string): RawSession => ({
  url: `https://example.org/${start}`, title: 't', level: 'EMT-1', category: 'continuing', module: null,
  start_date: start, end_date: start, county, location: null, hours: null, fee: null, quota: null, deadline: null,
})

test('runReminders：確認後才寄、每次只寄一封、推薦鄰近縣市、失敗隔天重試', async () => {
  const db = openDb(':memory:')
  db.exec(`INSERT INTO institutions (id, name, county, max_level, mode) VALUES (1, 'A', '高雄市', 'EMT-1', 'parser');
           INSERT INTO sources (id, institution_id, url) VALUES (1, 1, 'https://example.org/');`)
  storeRun(db, 1, 1, 'parser', [session('2027-01-05', '高雄市')], '2026-12-10', 'now')
  const now = '2026-12-10T01:00:00.000Z'
  const token = subscribe(db, 'a@example.org', { level: 'EMT-1', expiry_date: '2027-05-01', county: '臺南市' }, now)!

  const outbox: Mail[] = []
  const send = async (m: Mail) => void outbox.push(m)
  await runReminders(db, '2026-12-10', send, 'https://site')
  assert.equal(outbox.length, 0, '還沒確認不寄')

  confirm(db, token, now)
  let fail = true
  assert.deepEqual(await runReminders(db, '2026-12-10', async () => { if (fail) throw new Error('x') }, 'https://site'), { sent: 0, failed: 1 })
  fail = false
  await runReminders(db, '2026-12-11', send, 'https://site')
  assert.equal(outbox.length, 1)
  assert.match(outbox[0].subject, /初級，2027-05-01 到期/)
  assert.match(outbox[0].text, /剩下 141 天/)
  assert.match(outbox[0].text, /24 小時繼續教育/)
  assert.match(outbox[0].text, /臺南市未來三個月目前沒有收集到場次，以下是鄰近縣市/)
  assert.match(outbox[0].text, /2027-01-05｜高雄市/)

  await runReminders(db, '2026-12-12', send, 'https://site')
  assert.equal(outbox.length, 1, '同一次提醒不重複寄')
  await runReminders(db, '2027-02-01', send, 'https://site')
  assert.equal(outbox.length, 2, '到 3 個月前再寄一次')
})
