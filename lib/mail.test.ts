import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDb } from './db.ts'
import { mailUsage, sendMail } from './mail.ts'

process.env.DB_PATH = ':memory:'

// 沒有真的連到 Resend：攔下 fetch，檢查送出的請求格式
test('有 RESEND_API_KEY 時照 Resend 的格式送出，失敗時丟錯', async (t) => {
  process.env.RESEND_API_KEY = 're_test'
  process.env.MAIL_FROM = 'EMT <noreply@example.test>'
  t.after(() => {
    delete process.env.RESEND_API_KEY
    delete process.env.MAIL_FROM
  })
  const calls: { url: string; init: RequestInit }[] = []
  let status = 200
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    return new Response('{"id":"x"}', { status })
  })

  await sendMail({ to: 'a@example.test', subject: '主旨', text: '內文', headers: { 'List-Unsubscribe': '<https://x.test/u>' } })
  assert.equal(calls[0].url, 'https://api.resend.com/emails')
  assert.equal(calls[0].init.method, 'POST')
  assert.equal((calls[0].init.headers as Record<string, string>).authorization, 'Bearer re_test')
  assert.deepEqual(JSON.parse(String(calls[0].init.body)), {
    from: 'EMT <noreply@example.test>',
    to: ['a@example.test'],
    subject: '主旨',
    text: '內文',
    headers: { 'List-Unsubscribe': '<https://x.test/u>' },
  })

  status = 422
  await assert.rejects(sendMail({ to: 'a@example.test', subject: 's', text: 't' }), /寄信失敗 HTTP 422/)
})

test('總量上限：到一半告警一次，碰到上限告警一次並拒寄', async (t) => {
  const outbox = mkdtempSync(join(tmpdir(), 'outbox-'))
  process.env.MAIL_OUTBOX = outbox
  process.env.ADMIN_EMAIL = 'admin@example.test'
  t.after(() => {
    delete process.env.MAIL_OUTBOX
    delete process.env.ADMIN_EMAIL
  })
  const db = openDb(':memory:')
  const fill = (n: number) => {
    for (let i = 0; i < n; i++) db.prepare('INSERT INTO mail_sends (sent_at) VALUES (?)').run(new Date().toISOString())
  }
  const subjects = () => readdirSync(outbox).map((f) => JSON.parse(readFileSync(join(outbox, f), 'utf8')).subject).sort()
  const mail = { to: 'a@example.test', subject: '確認信', text: 'x' }

  fill(38)
  await sendMail(mail, db) // 第 39 封
  await sendMail(mail, db) // 第 40 封 = 80 的一半 → 告警
  assert.deepEqual(subjects(), ['[EMT 寄信告警] 寄信量已達每日上限的一半', '確認信', '確認信'])

  fill(80 - mailUsage(db).day - 1)
  await sendMail(mail, db) // 第 80 封，還能寄
  await assert.rejects(sendMail(mail, db), /用量上限/) // 碰到上限 → 告警並拒寄
  await assert.rejects(sendMail(mail, db), /用量上限/) // 不重複告警
  const s = subjects()
  assert.equal(s.filter((x) => x.includes('達上限')).length, 1)
  assert.ok(s.includes('[EMT 寄信告警] 寄信已達上限，暫停寄送'))
})
