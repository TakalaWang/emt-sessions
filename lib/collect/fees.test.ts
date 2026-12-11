import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../db.ts'
import { refreshFees } from './fees.ts'
import { searchSessions } from '../queries.ts'

test('機構公告價：存合理的價格，並補在沒寫費用的場次上', async () => {
  const db = openDb(':memory:')
  db.exec(`INSERT INTO institutions (id, name, county, max_level, mode) VALUES (1, 'A', '高雄市', 'EMT-1', 'ai');
           INSERT INTO sources (id, institution_id, url) VALUES (1, 1, 'https://a.example/');
           INSERT INTO sessions (institution_id, source_id, url, title, level, category, start_date, county, method, status, first_seen_at, last_confirmed_at)
           VALUES (1, 1, 'https://a.example/1', '複訓', 'EMT-1', 'continuing', '2027-01-10', '高雄市', 'ai', 'published', 'x', '2026-12-10')`)
  const html = new TextEncoder().encode('<p>初訓 9,000 元，複訓一天 1,500 元</p>')
  const tokens = await refreshFees(
    db,
    [{ name: 'A', url: 'https://a.example/fee' }, { name: '不存在', url: 'https://b.example/' }],
    async () => ({ body: html, contentType: 'text/html; charset=utf-8' }),
    async (input) => {
      assert.match(input.text ?? '', /複訓一天 1,500/)
      return {
        tokens: 10,
        items: [
          { level: 'EMT-1', category: 'training', fee: 9000, per_day: false, note: null },
          { level: 'EMT-1', category: 'continuing', fee: 1500, per_day: true, note: '早鳥 1,300' },
          { level: 'EMT-1', category: 'continuing', fee: 9000, per_day: false, note: '三日專班' },
          { level: 'EMT-2', category: 'training', fee: 12345678, per_day: false, note: null },
        ],
      }
    },
    '2026-12-01T00:00:00Z',
  )
  assert.equal(tokens, 10)
  assert.equal((db.prepare('SELECT count(*) n FROM fees').get() as { n: number }).n, 2)
  const [row] = searchSessions({}, db, '2026-12-11', '09:00')
  assert.deepEqual([row.fee, row.listed_fee, row.fee_per_day, row.fee_note], [null, 1500, 1, '早鳥 1,300'])
  // 下個月頁面不再寫複訓價格：舊價格要清掉
  db.exec(`INSERT INTO fees (institution_id, level, category, fee, url, checked_at) VALUES (1, 'EMT-2', 'continuing', 2000, 'x', '2026-11-01T00:00:00Z')`)
  await refreshFees(db, [{ name: 'A', url: 'https://a.example/fee' }], async () => ({ body: html, contentType: 'text/html' }),
    async () => ({ tokens: 1, items: [{ level: 'EMT-1', category: 'training', fee: 9000, per_day: false, note: null }] }), '2027-01-01T00:00:00Z')
  assert.deepEqual(db.prepare('SELECT level, category FROM fees').all().map((r) => ({ ...r })), [{ level: 'EMT-1', category: 'training' }])
  // 讀取失敗時保留上次的價格
  await refreshFees(db, [{ name: 'A', url: 'https://a.example/fee' }], async () => { throw new Error('timeout') }, async () => ({ tokens: 0, items: [] }), '2027-02-01T00:00:00Z')
  assert.equal((db.prepare('SELECT count(*) n FROM fees').get() as { n: number }).n, 1)
})
