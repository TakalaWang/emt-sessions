import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { collectHealth } from './health.ts'

test('超過 30 小時沒收集就算停擺', () => {
  const db = new DatabaseSync(':memory:')
  db.exec('CREATE TABLE sources (last_run_at TEXT)')
  const now = new Date('2026-12-14T09:00:00Z')
  assert.equal(collectHealth(db, now).stale, true)
  db.exec(`INSERT INTO sources VALUES ('2026-12-13T19:00:00Z'), (NULL)`)
  assert.deepEqual(collectHealth(db, now), { lastCollectAt: '2026-12-13T19:00:00Z', stale: false })
  assert.equal(collectHealth(db, new Date('2026-12-15T02:00:00Z')).stale, true)
})
