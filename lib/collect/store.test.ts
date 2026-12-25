import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../db.ts'
import { reuseAiRun, storeRun } from './store.ts'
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

test('同一場被改判初訓／複訓時沿用原本那筆，不會先多一筆再下架', () => {
  const { db, run } = setup()
  run([s('2026-12-13', { category: 'training' })])
  const [{ id }] = db.prepare('SELECT id FROM sessions').all() as { id: number }[]
  run([s('2026-12-13', { category: 'continuing' })])
  assert.deepEqual(
    (db.prepare('SELECT id, category, status FROM sessions').all() as object[]).map((r) => ({ ...r })),
    [{ id, category: 'continuing', status: 'published' }],
  )
  // 同一天真的有初訓和複訓兩場時，兩筆都保留
  run([s('2026-12-13', { category: 'continuing' }), s('2026-12-13', { category: 'training' })])
  assert.equal((db.prepare("SELECT count(*) n FROM sessions WHERE status = 'published'").get() as { n: number }).n, 2)
})

test('同一場被改判到另一個縣市時，舊縣市那筆下架；同一次兩個縣市都有就都保留', () => {
  const { db, run } = setup()
  const live = () => (db.prepare("SELECT county FROM sessions WHERE status = 'published' ORDER BY county").all() as { county: string }[]).map((r) => r.county)
  run([s('2026-12-13', { county: '臺北市' })])
  run([s('2026-12-13', { county: '宜蘭縣' })])
  assert.deepEqual(live(), ['宜蘭縣'])
  run([s('2026-12-13', { county: '宜蘭縣' }), s('2026-12-13', { county: '臺北市' })])
  assert.deepEqual(live(), ['宜蘭縣', '臺北市'])
})

test('同機構的兩個來源各有一種類別的同日場次，兩筆都保留', () => {
  const { db } = setup()
  db.exec(`INSERT INTO sources (id, institution_id, url) VALUES (2, 1, 'https://example.org/2')`)
  const at = (src: number, category: RawSession['category']) =>
    storeRun(db, 1, src, 'parser', [s('2026-12-13', { category })], today, '2026-12-10T00:00:00Z')
  for (let i = 0; i < 2; i++) { at(1, 'training'); at(2, 'continuing') }
  assert.deepEqual(
    (db.prepare("SELECT category, source_id, status FROM sessions ORDER BY category").all() as object[]).map((r) => ({ ...r })),
    [{ category: 'continuing', source_id: 2, status: 'published' }, { category: 'training', source_id: 1, status: 'published' }],
  )
})


test('AI 內容相同但已有漏抽場次時不使用快取，確認再次消失後下架', () => {
  const { db, rows } = setup()
  const a = s('2026-12-13')
  const b = s('2026-12-20')
  const src = { id: 1, fingerprint: 'same', last_result: 'ok' }
  const initial = '2026-12-10T00:00:00Z'
  const first = '2026-12-11T00:00:00Z'
  const second = '2026-12-12T00:00:00Z'
  const times = () => db.prepare('SELECT last_confirmed_at FROM sessions ORDER BY start_date').all().map((r) => r.last_confirmed_at)
  storeRun(db, 1, 1, 'ai', [a, b], today, initial)
  storeRun(db, 1, 1, 'ai', [a], today, first)
  assert.equal(rows()[1].missing_count, 1)
  assert.equal(reuseAiRun(db, src, 'same', today, second), false)
  assert.equal(rows()[1].missing_count, 1)
  assert.deepEqual(times(), [first, initial])
  storeRun(db, 1, 1, 'ai', [a], today, second)
  assert.deepEqual(rows().map((r) => [r.status, r.missing_count]), [['published', 0], ['removed', 2]])
  assert.equal(reuseAiRun(db, src, 'same', today, '2026-12-12T01:00:00Z'), true)
  assert.deepEqual(times(), ['2026-12-12T01:00:00Z', initial])
})

test('AI 再次抽取找回場次時清除漏抽計數，正常來源仍可使用快取', () => {
  const { db, rows } = setup()
  const src = { id: 1, fingerprint: 'same', last_result: 'ok' }
  const a = s('2026-12-13')
  const b = s('2026-12-20')
  storeRun(db, 1, 1, 'ai', [a, b], today, '2026-12-10T00:00:00Z')
  storeRun(db, 1, 1, 'ai', [a], today, '2026-12-11T00:00:00Z')
  const now = '2026-12-12T00:00:00Z'
  assert.equal(reuseAiRun(db, src, 'same', today, now), false)
  storeRun(db, 1, 1, 'ai', [a, b], today, now)
  assert.deepEqual(rows().map((r) => [r.status, r.missing_count]), [['published', 0], ['published', 0]])
  assert.equal(reuseAiRun(db, src, 'same', today, now), true)
  assert.equal(reuseAiRun(db, { ...src, last_result: 'failed' }, 'same', today, now), false)
  assert.equal(reuseAiRun(db, src, 'changed', today, now), false)
})

test('其他來源及過期的漏抽場次不影響 AI 快取，也不會被快取重新確認', () => {
  const { db, rows } = setup()
  db.exec(`INSERT INTO sources (id, institution_id, url) VALUES (2, 1, 'https://example.org/2')`)
  const initial = '2026-12-10T00:00:00Z'
  const now = '2026-12-14T00:00:00Z'
  storeRun(db, 1, 1, 'ai', [s('2026-12-13'), s('2026-12-20')], today, initial)
  storeRun(db, 1, 2, 'ai', [s('2026-12-25')], today, initial)
  db.exec(`UPDATE sessions SET missing_count = 1 WHERE start_date IN ('2026-12-13', '2026-12-25')`)
  assert.equal(reuseAiRun(db, { id: 1, fingerprint: 'same', last_result: 'unchanged' }, 'same', '2026-12-14', now), true)
  assert.deepEqual(rows().map((r) => r.missing_count), [1, 0, 1])
  assert.deepEqual(
    db.prepare('SELECT last_confirmed_at FROM sessions ORDER BY start_date').all().map((r) => r.last_confirmed_at),
    [initial, now, initial],
  )
})
