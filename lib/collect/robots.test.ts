import { test } from 'node:test'
import assert from 'node:assert/strict'
import { robotsAllows } from './robots.ts'

const at = (path: string) => `https://example.org${path}`

test('robotsAllows', () => {
  assert.equal(robotsAllows('', at('/001_course/')), true)
  assert.equal(robotsAllows('User-agent: *\nDisallow: /', at('/001_course/')), false)
  assert.equal(robotsAllows('User-agent: *\nDisallow: /admin # 後台', at('/001_course/')), true)
  assert.equal(robotsAllows('User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nDisallow:', at('/x')), true)
  assert.equal(robotsAllows('User-agent: *\r\nDisallow: /001_course\r\n', at('/001_course/?p=1')), false)
  // 萬用字元、同組多個 User-agent、指名本站 bot
  assert.equal(robotsAllows('User-agent: *\nDisallow: /*.pdf', at('/files/a.pdf')), false)
  assert.equal(robotsAllows('User-agent: *\nUser-agent: Googlebot\nDisallow: /news', at('/news/1')), false)
  assert.equal(robotsAllows('User-agent: EMTSessionsBot\nDisallow: /', at('/x')), false)
})
