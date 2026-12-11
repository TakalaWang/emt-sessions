import { test } from 'node:test'
import assert from 'node:assert/strict'
import { layout } from './mail-layout.ts'

test('純文字與 HTML 由同一份內容產生，HTML 會跳脫特殊字元', () => {
  const { text, html } = layout('標題', [
    '第一段 <b>',
    { button: '確認', url: 'https://x.test/c?a=1&b=2' },
    { items: [{ meta: '2027-01-05｜高雄市', title: '某機構', url: 'https://x.test/s' }] },
    { small: '附註' },
  ], [['取消訂閱', 'https://x.test/u']])
  assert.equal(text, '標題\n\n第一段 <b>\n\n確認：https://x.test/c?a=1&b=2\n\n- 2027-01-05｜高雄市｜某機構\n  https://x.test/s\n\n附註\n\n取消訂閱：https://x.test/u')
  assert.match(html, /第一段 &lt;b&gt;/)
  assert.match(html, /href="https:\/\/x.test\/c\?a=1&amp;b=2"/)
  assert.match(html, /href="https:\/\/x.test\/u"/)
  assert.doesNotMatch(html, /<b>/)
})
