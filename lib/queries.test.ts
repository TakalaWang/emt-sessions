import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from './db.ts'
import { storeRun } from './collect/store.ts'
import { countiesWithSessions, listInstitutions, searchSessions } from './queries.ts'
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
           INSERT INTO sources (id, institution_id, url) VALUES (1, 1, 'https://example.org/'), (2, 1, 'https://example.org/2'), (3, 1, 'https://example.org/3');`)
  storeRun(db, 1, 1, 'parser', [s('2026-12-13', '高雄市', 'EMT-1'), s('2027-01-05', '臺南市', 'EMT-2'), s('2026-12-20', '火星', 'EMT-1')], today, 'now')

  const dates = (f: Parameters<typeof searchSessions>[0]) => searchSessions(f, db, today, '09:00').map((r) => r.start_date)
  assert.deepEqual(dates({}), ['2026-12-13', '2027-01-05']) // 待審核的不顯示
  assert.deepEqual(dates({ county: '臺南市' }), ['2027-01-05'])
  assert.deepEqual(dates({ level: 'EMT-1' }), ['2026-12-13'])
  assert.deepEqual(dates({ from: '2027-01-01' }), ['2027-01-05'])
  assert.deepEqual(dates({ to: '2026-12-31' }), ['2026-12-13'])
  assert.deepEqual(dates({ from: '2020-01-01' }), ['2026-12-13', '2027-01-05']) // 不會顯示過去的場次

  // 今天的場次：已知開始時間還沒到才顯示；沒寫時間的視為已開始
  storeRun(db, 1, 2, 'parser', [{ ...s(today, '高雄市', 'EMT-1'), start_time: '13:00' }, s(today, '臺南市', 'EMT-1')], today, 'now')
  assert.deepEqual(searchSessions({}, db, today, '09:00').map((r) => r.start_date), [today, '2026-12-13', '2027-01-05'])
  assert.deepEqual(searchSessions({}, db, today, '13:00').map((r) => r.start_date), ['2026-12-13', '2027-01-05'])

  // 已報名達名額上限視為額滿
  storeRun(db, 1, 3, 'parser', [{ ...s('2027-02-01', '高雄市', 'EMT-1'), enrolled: 20, quota: 20 }], today, 'now')
  assert.equal(searchSessions({ from: '2027-02-01' }, db, today, '09:00')[0].full, 1)

  // 班別：天數與上課時間從上課日算（2027-04-10 是週六）
  storeRun(db, 1, 3, 'parser', [
    { ...s('2027-04-10', '高雄市', 'EMT-1'), end_date: '2027-04-18', class_dates: ['2027-04-10', '2027-04-11', '2027-04-17', '2027-04-18'] },
    { ...s('2027-04-12', '高雄市', 'EMT-1'), end_date: '2027-04-14', class_dates: ['2027-04-12', '2027-04-13', '2027-04-14'] },
    s('2027-04-15', '高雄市', 'EMT-1'),
  ], today, 'now')
  assert.deepEqual(dates({ from: '2027-04-01', days: 'multi' }), ['2027-04-10', '2027-04-12'])
  assert.deepEqual(dates({ from: '2027-04-01', days: 'one' }), ['2027-04-15'])
  assert.deepEqual(dates({ from: '2027-04-01', when: 'weekend' }), ['2027-04-10'])
  assert.deepEqual(dates({ from: '2027-04-01', when: 'intensive' }), ['2027-04-12'])
  assert.deepEqual(dates({ from: '2027-04-01', when: 'weekday' }), ['2027-04-12', '2027-04-15']) // 連續三個平日也算平日
  storeRun(db, 1, 3, 'parser', [{ ...s('2027-02-01', '高雄市', 'EMT-1'), enrolled: 20, quota: 20 }], today, 'now') // 4 月那三場沒再出現
  storeRun(db, 1, 3, 'parser', [{ ...s('2027-02-01', '高雄市', 'EMT-1'), enrolled: 20, quota: 20 }], today, 'now') // 連續兩次沒出現就下架

  assert.deepEqual(listInstitutions({ level: 'EMT-2' }, db, today).map((r) => r.name), ['A'])
  assert.equal(listInstitutions({}, db, today, '13:00').find((r) => r.name === 'A')?.upcoming, 3) // 12-13、01-05、02-01；今天 13:00 那場已開始
  // 縣市頁：只算已上架、還沒開始、縣市是正式名稱的場次（待審核的「火星」與管理員核准的「某大學專班」不算）
  db.exec(`INSERT INTO sessions (institution_id, source_id, url, title, level, category, start_date, county, method, status, first_seen_at, last_confirmed_at)
           VALUES (1, 1, 'https://example.org/x', 't', 'EMT-1', 'continuing', '2027-03-01', '某大學專班', 'parser', 'published', 'x', 'x')`) // 管理員核准、縣市不是正式名稱
  assert.deepEqual(countiesWithSessions(db, today, '13:00').map((r) => ({ ...r })), [{ county: '高雄市', n: 2 }, { county: '臺南市', n: 1 }])
})
