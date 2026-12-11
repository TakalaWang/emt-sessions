import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from './db.ts'
import { addReport, checkReport, DAILY_REPORT_LIMIT } from './reports.ts'

const ok = { session_id: 3, kind: 'date', message: '日期應該是 1/12', email: '' }

test('回報檢查', () => {
  assert.equal(checkReport(ok), null)
  assert.equal(checkReport({ ...ok, kind: 'x' }), '請選擇錯誤類型')
  assert.match(checkReport({ ...ok, message: '錯' }) ?? '', /至少/)
  assert.match(checkReport({ ...ok, message: 'x'.repeat(1001) }) ?? '', /以內/)
  assert.match(checkReport({ ...ok, email: 'nope' }) ?? '', /Email/)
  assert.equal(checkReport({ ...ok, email: 'A@Example.org' }), null)
})

test('每天上限', () => {
  const db = openDb(':memory:')
  const now = '2026-12-11T10:00:00Z'
  for (let i = 0; i < DAILY_REPORT_LIMIT; i++) assert.equal(addReport(db, ok, now), true)
  assert.equal(addReport(db, ok, now), false)
  assert.equal(addReport(db, ok, '2026-12-12T10:00:01Z'), true)
})
