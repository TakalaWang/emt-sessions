import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { openDb } from './db.ts'
import {
  MAX_MAILS_PER_DAY, bySubscriberToken, checkCert, confirm, deleteSubscriber, purgeStale, regenerateToken, stopByEmail, subscribe,
  updateCertificate,
} from './subscriptions.ts'
import { verifyWebhook } from './webhook.ts'
import { isAdmin } from './admin.ts'

const cert = { level: 'EMT-1', expiry_date: '2027-05-01', county: '台南' }
const now = '2026-12-10T01:00:00.000Z'
const later = (min: number) => new Date(Date.parse(now) + min * 60_000).toISOString()

test('checkCert', () => {
  assert.equal(checkCert(cert, '2026-12-10'), null)
  assert.equal(checkCert({ ...cert, level: 'BLS' }), '請選擇證照級別')
  assert.equal(checkCert({ ...cert, expiry_date: '2027-13-40' }), '請填寫正確的到期日')
  assert.equal(checkCert({ ...cert, county: '火星' }), '請選擇推薦場次的縣市')
  assert.equal(checkCert({ ...cert, expiry_date: '2026-12-10' }, '2026-12-10'), '到期日已過，無法提醒，請確認年份')
  assert.equal(checkCert({ ...cert, expiry_date: '2026-12-11' }, '2026-12-10'), null)
})

test('重複訂閱同一張證照只生效一張', () => {
  const db = openDb(':memory:')
  const manage = confirm(db, subscribe(db, 'd@example.org', cert, now)!, later(1))!
  assert.equal(confirm(db, subscribe(db, 'd@example.org', cert, now)!, later(2)), manage)
  assert.equal(bySubscriberToken(db, manage)!.certs.length, 1)
})

test('確認連結 15 分鐘內有效、只能用一次', () => {
  const db = openDb(':memory:')
  const t1 = subscribe(db, 'a@example.org', cert, now)!
  assert.equal(confirm(db, t1, later(16)), null, '過期')
  const t2 = subscribe(db, 'a@example.org', cert, now)!
  const manage = confirm(db, t2, later(14))
  assert.ok(manage)
  assert.equal(confirm(db, t2, later(14)), null, '用過了')
  const data = bySubscriberToken(db, manage!)!
  assert.equal(data.certs.length, 1, '只有確認過的證照生效')
  assert.equal(data.certs[0].county, '臺南市')
})

test('同一 Email 每天寄信有上限', () => {
  const db = openDb(':memory:')
  for (let i = 0; i < MAX_MAILS_PER_DAY; i++) assert.ok(subscribe(db, 'a@example.org', cert, now))
  assert.equal(subscribe(db, 'a@example.org', cert, now), null)
  assert.ok(subscribe(db, 'a@example.org', cert, later(24 * 60 + 1)), '隔天恢復')
})

test('改到期日會清掉提醒紀錄；重新產生連結；退信停寄；刪除全部', () => {
  const db = openDb(':memory:')
  const manage = confirm(db, subscribe(db, 'a@example.org', cert, now)!, now)!
  const { sub, certs } = bySubscriberToken(db, manage)!
  db.prepare(`INSERT INTO reminders (certificate_id, kind, sent_at) VALUES (?, '1y', ?)`).run(certs[0].id, now)
  updateCertificate(db, sub.id, certs[0].id, { ...cert, expiry_date: '2030-05-01' })
  assert.equal((db.prepare('SELECT count(*) n FROM reminders').get() as { n: number }).n, 0)

  const fresh = regenerateToken(db, sub.id)
  assert.equal(bySubscriberToken(db, manage), null, '舊連結失效')
  stopByEmail(db, 'A@Example.org', '退信', now)
  assert.equal(bySubscriberToken(db, fresh)!.sub.stopped_at, now)

  deleteSubscriber(db, sub.id)
  for (const t of ['subscribers', 'certificates', 'confirmations', 'email_log'])
    assert.equal((db.prepare(`SELECT count(*) n FROM ${t}`).get() as { n: number }).n, 0, t)
})

test('verifyWebhook', () => {
  const secret = `whsec_${Buffer.from('k'.repeat(24)).toString('base64')}`
  const body = '{"type":"email.bounced"}'
  const sig = createHmac('sha256', Buffer.from('k'.repeat(24))).update(`m1.1000.${body}`).digest('base64')
  assert.equal(verifyWebhook(secret, { id: 'm1', timestamp: '1000', signature: `v1,xxx v1,${sig}` }, body, 1100), true)
  assert.equal(verifyWebhook(secret, { id: 'm1', timestamp: '1000', signature: `v1,${sig}` }, body + ' ', 1100), false)
  assert.equal(verifyWebhook(secret, { id: 'm1', timestamp: '1000', signature: `v1,${sig}` }, body, 2000), false)
})

test('isAdmin', () => {
  process.env.ADMIN_PASSWORD = 's3cret'
  assert.equal(isAdmin(`Basic ${btoa('admin:s3cret')}`), true)
  assert.equal(isAdmin(`Basic ${btoa('admin:wrong')}`), false)
  assert.equal(isAdmin(null), false)
  delete process.env.ADMIN_PASSWORD
  assert.equal(isAdmin(`Basic ${btoa('admin:')}`), false)
})

test('全站使用者寄信總量有上限，保留額度給提醒', () => {
  const db = openDb(':memory:')
  let sent = 0
  while (subscribe(db, `u${sent}@example.org`, cert, now)) sent++
  assert.equal(sent, 30)
})

test('purgeStale 清掉未確認資料與過期紀錄，保留已確認的訂閱', () => {
  const db = openDb(':memory:')
  const token = subscribe(db, 'keep@example.org', cert, now)!
  confirm(db, token, later(1))
  subscribe(db, 'gone@example.org', cert, now)
  purgeStale(db, later(2 * 24 * 60))
  const count = (sql: string) => (db.prepare(sql).get() as { n: number }).n
  assert.equal(count('SELECT count(*) n FROM subscribers'), 1)
  assert.equal(count('SELECT count(*) n FROM certificates'), 1)
  assert.equal(count('SELECT count(*) n FROM confirmations'), 0)
  assert.equal(count('SELECT count(*) n FROM email_log'), 0)
})

test('未確認的地址隔天重新送出，不會被清理刪掉', () => {
  const db = openDb(':memory:')
  subscribe(db, 'retry@example.org', cert, now)
  const token = subscribe(db, 'retry@example.org', cert, later(2 * 24 * 60))!
  purgeStale(db, later(2 * 24 * 60 + 5))
  assert.ok(confirm(db, token, later(2 * 24 * 60 + 6)))
})
