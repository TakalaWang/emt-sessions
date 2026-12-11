import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizeCounty } from './counties.ts'

test('normalizeCounty', () => {
  assert.equal(normalizeCounty('台南'), '臺南市')
  assert.equal(normalizeCounty('高雄市'), '高雄市')
  assert.equal(normalizeCounty('新竹縣'), '新竹縣')
  assert.equal(normalizeCounty('新竹'), '新竹市')
  assert.equal(normalizeCounty(' 臺東縣 '), '臺東縣')
  assert.equal(normalizeCounty('台'), null)
  assert.equal(normalizeCounty('火星'), null)
})
