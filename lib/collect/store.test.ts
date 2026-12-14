import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../db.ts'
import { storeRun } from './store.ts'
import type { RawSession } from '../types.ts'

const today = '2026-12-10'
const s = (start: string, extra: Partial<RawSession> = {}): RawSession => ({
  url: `https://example.org/${start}`, title: 't', level: 'EMT-1', category: 'continuing', module: null,
  start_date: start, end_date: start, county: '高雄市',
  location: null, hours: null, fee: null, quota: null, deadline: null, ...extra,
})

function setup() {
  const db = openDb(':memory:')
  db.exec(`INSERT INTO institutions (id, name, county, max_level, mode) VALUES (1, 'A', '高雄市', 'EMT-1', 'parser');
           INSERT INTO sources (id, institution_id, url) VALUES (1, 1, 'https://example.org/');`)
  // node:sqlite 回傳的資料列沒有一般物件原型，展開成普通物件才能用 deepEqual 比對
  const rows = () =>
    (db.prepare('SELECT start_date, status, missing_count, pending_reason FROM sessions ORDER BY start_date').all() as {
      start_date: string; status: string; missing_count: number; pending_reason: string | null
    }[]).map((r) => ({ ...r }))
  return { db, rows, run: (items: RawSession[]) => storeRun(db, 1, 1, 'parser', items, today, '2026-12-10T00:00:00Z') }
}

test('去重、略過過期、可疑送審', () => {
  const { run, rows } = setup()
  run([s('2026-12-13'), s('2026-12-13'), s('2026-12-01'), s('2026-12-20', { county: '火星' })])
  assert.deepEqual(
    rows().map((r) => [r.start_date, r.status, r.pending_reason]),
    [['2026-12-13', 'published', null], ['2026-12-20', 'pending', '縣市無法辨識']],
  )
})

test('連續兩次消失才下架，重新出現就恢復', () => {
  const { run, rows } = setup()
  run([s('2026-12-13'), s('2026-12-20')])
  run([s('2026-12-13')])
  assert.deepEqual(rows()[1], { start_date: '2026-12-20', status: 'published', missing_count: 1, pending_reason: null })
  run([s('2026-12-13')])
  assert.equal(rows()[1].status, 'removed')
  run([s('2026-12-13'), s('2026-12-20')])
  assert.deepEqual(rows()[1], { start_date: '2026-12-20', status: 'published', missing_count: 0, pending_reason: null })
})

test('有疑慮的不上架、地點變動照常上架，手動決定會沿用', () => {
  const { db, run, rows } = setup()
  run([s('2026-12-13', { flag: 'AI 出處片段在原文中找不到', location: '甲教室' })])
  assert.equal(rows()[0].status, 'pending')
  db.exec(`UPDATE sessions SET status = 'published', reviewed = 'approved'`)
  run([s('2026-12-13', { flag: 'AI 出處片段在原文中找不到', location: '甲教室' })])
  assert.equal(rows()[0].status, 'published')
  run([s('2026-12-13', { location: '乙教室' })])
  assert.deepEqual([rows()[0].status, rows()[0].pending_reason], ['published', null])
  db.exec(`UPDATE sessions SET status = 'removed', reviewed = 'rejected'`)
  run([s('2026-12-13', { location: '乙教室' })])
  assert.equal(rows()[0].status, 'removed')
})
