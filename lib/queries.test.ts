import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from './db.ts'
import { storeRun } from './collect/store.ts'
import { listInstitutions, searchSessions } from './queries.ts'
import type { RawSession } from './types.ts'

const today = '2026-12-10'
const s = (start: string, county: string, level: RawSession['level']): RawSession => ({
  url: `https://example.org/${start}`, title: 't', level, category: 'continuing', module: null,
  start_date: start, end_date: start, county, location: null, hours: null, fee: null, quota: null, deadline: null,
})

test('searchSessions 篩選與 listInstitutions 級別', () => {
  const db = openDb(':memory:')
  db.exec(`INSERT INTO institutions (id, name, county, max_level, mode) VALUES
             (1, 'A', '高雄市', 'EMT-2', 'parser'), (2, 'B', '臺北市', 'EMT-1', 'link_only');
           INSERT INTO sources (id, institution_id, url) VALUES (1, 1, 'https://example.org/');`)
  storeRun(db, 1, 1, 'parser', [s('2026-12-13', '高雄市', 'EMT-1'), s('2027-01-05', '臺南市', 'EMT-2'), s('2026-12-20', '火星', 'EMT-1')], today, 'now')

  const dates = (f: Parameters<typeof searchSessions>[0]) => searchSessions(f, db, today).map((r) => r.start_date)
  assert.deepEqual(dates({}), ['2026-12-13', '2027-01-05']) // 待審核的不顯示
  assert.deepEqual(dates({ county: '臺南市' }), ['2027-01-05'])
  assert.deepEqual(dates({ level: 'EMT-1' }), ['2026-12-13'])
  assert.deepEqual(dates({ from: '2027-01-01' }), ['2027-01-05'])
  assert.deepEqual(dates({ to: '2026-12-31' }), ['2026-12-13'])
  assert.deepEqual(dates({ from: '2020-01-01' }), ['2026-12-13', '2027-01-05']) // 不會顯示過去的場次

  assert.deepEqual(listInstitutions({ level: 'EMT-2' }, db, today).map((r) => r.name), ['A'])
  assert.equal(listInstitutions({}, db, today).find((r) => r.name === 'A')?.upcoming, 2)
})
