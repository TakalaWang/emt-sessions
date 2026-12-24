import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validate } from './validate.ts'
import type { RawSession } from '../types.ts'

const today = '2026-12-10'
const ok: RawSession = {
  url: 'https://example.org/1', title: 't', level: 'EMT-1', category: 'continuing', module: null,
  start_date: '2026-12-13', end_date: '2026-12-13', county: '高雄市',
  location: null, hours: 8, fee: null, quota: null, deadline: null,
}

test('通過', () => {
  assert.equal(validate(ok, today), null)
  assert.equal(validate({ ...ok, category: 'training', hours: 56 }, today), null)
  assert.equal(validate({ ...ok, level: 'EMT-2', hours: 72 }, today), null)
})

test('不通過的情況', () => {
  const cases: [Partial<RawSession>, string][] = [
    [{ county: '' }, '缺少級別、日期或縣市'],
    [{ start_date: '12/13' }, '日期格式錯誤'],
    [{ county: '火星' }, '縣市無法辨識'],
    [{ start_date: '2026-12-01' }, '開始日期已過'],
    [{ start_date: '2027-12-11' }, '開始日期超過一年以後'],
    [{ end_date: '2026-12-12' }, '結束日期早於開始日期'],
    [{ hours: 0 }, '時數不合理'],
    [{ hours: 2000 }, '時數不合理'],
    [{ hours: 56 }, '複訓時數不合理'],
  ]
  for (const [patch, reason] of cases) assert.equal(validate({ ...ok, ...patch }, today), reason, JSON.stringify(patch))
})
