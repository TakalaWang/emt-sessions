import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allowIp } from './ip-limit.ts'

test('同一 IP 一天 10 次，隔天恢復；不同 IP 分開算', () => {
  const t = Date.parse('2026-12-15T00:00:00Z')
  for (let i = 0; i < 10; i++) assert.equal(allowIp('1.1.1.1', t + i), true)
  assert.equal(allowIp('1.1.1.1', t + 10), false)
  assert.equal(allowIp('2.2.2.2', t + 10), true)
  assert.equal(allowIp('1.1.1.1', t + 86_400_001 + 10), true)
})

test('同一個 IPv6 /64 網段算同一個來源', () => {
  const t = Date.parse('2026-12-16T00:00:00Z')
  for (let i = 0; i < 10; i++) assert.equal(allowIp(`2001:db8:1:2::${i}`, t + i), true)
  assert.equal(allowIp('2001:db8:1:2::ffff', t + 20), false)
  assert.equal(allowIp('2001:db8:1:3::1', t + 20), true)
})

test('IPv6 縮寫寫法展開後再比對', async () => {
  const { keyOf } = await import('./ip-limit.ts')
  assert.equal(keyOf('2001:db8::1'), keyOf('2001:0db8:0000:0000:ffff::2'))
  assert.equal(keyOf('2001:DB8:0:0:1:2:3:4'), '2001:0db8:0000:0000')
  assert.equal(keyOf('::ffff:1.2.3.4'), '1.2.3.4')
  assert.equal(keyOf('1.2.3.4'), '1.2.3.4')
  assert.notEqual(keyOf('2001:db8:0:1::1'), keyOf('2001:db8:0:2::1'))
})
