import { test } from 'node:test'
import assert from 'node:assert/strict'
import { emtLinks, htmlToText, inlineLinks, linkable, toRawSessions } from './ai.ts'
import { decodeHtml } from './fetch.ts'

test('htmlToText 保留文字與絕對網址', () => {
  const html = `<style>x{}</style><div>課程日期：116年1月9日&nbsp;(六)</div><p><a href="/c?id=1&amp;y=2">報名</a></p>`
  assert.equal(htmlToText(html, 'https://ex.org/list/'), '課程日期：116年1月9日 (六)\n報名 [https://ex.org/c?id=1&y=2]')
})

test('decodeHtml 依 meta 解 Big5', () => {
  const big5 = new Uint8Array([...Buffer.from('<meta charset="big5">'), 0xaa, 0xec]) // 「初」
  assert.equal(decodeHtml(big5, 'text/html').slice(-1), '初')
})

test('toRawSessions 出處檢查', () => {
  const item = {
    title: '初級救護技術員複訓', level: 'EMT-1' as const, category: 'continuing' as const, module: null,
    start_date: '2027-01-09', end_date: null, county: '台南', location: null, hours: 24, fee: 1500, quota: null,
    deadline: null, start_time: null, enrolled: null, full: false, url: null, start_date_evidence: '課程日期：116年1月9日',
    class_dates: [] as string[],
  }
  const text = '課程日期： 116年1月9日 (六)'
  const [ok] = toRawSessions([item], text, 'https://ex.org/')
  assert.equal(ok.flag, null)
  assert.equal(ok.county, '臺南市')
  assert.equal(ok.url, 'https://ex.org/')
  assert.equal(toRawSessions([{ ...item, start_date_evidence: '1月10日' }], text, 'x')[0].flag, 'AI 出處片段在原文中找不到')
  assert.equal(toRawSessions([item], null, 'x')[0].flag, null)
  assert.equal(toRawSessions([{ ...item, url: 'https://ex.org/made-up' }], null, 'https://ex.org/a.pdf')[0].url, 'https://ex.org/a.pdf')
  // 報名人數與開始時間：時間格式不對就丟掉
  const counted = toRawSessions([{ ...item, enrolled: 15, quota: 20, start_time: '09:00' }], text, 'x')[0]
  assert.deepEqual([counted.enrolled, counted.quota, counted.start_time, counted.full], [15, 20, '09:00', false])
  assert.equal(toRawSessions([{ ...item, start_time: '9點' }], text, 'x')[0].start_time, null)
  // AI 給的連結不在原文裡就用來源頁
  assert.equal(toRawSessions([{ ...item, url: 'https://evil.example/pay' }], text, 'https://ex.org/')[0].url, 'https://ex.org/')
  assert.equal(toRawSessions([{ ...item, url: 'https://ex.org/c?id=1' }], text + ' [https://ex.org/c?id=1]', 'x')[0].url, 'https://ex.org/c?id=1')
  // 上課日：第一天要等於開始日，結束日跟著最後一天；對不上或格式不對就不採用
  const dated = toRawSessions([{ ...item, class_dates: ['2027-01-10', '2027-01-09', '2027-01-16'] }], text, 'x')[0]
  assert.deepEqual([dated.class_dates, dated.end_date], [['2027-01-09', '2027-01-10', '2027-01-16'], '2027-01-16'])
  assert.equal(ok.class_dates, null)
  assert.equal(toRawSessions([{ ...item, class_dates: ['2027-01-10', '2027-01-11'] }], text, 'x')[0].class_dates, null)
  assert.equal(toRawSessions([{ ...item, class_dates: ['2027-01-09', '1/10'] }], text, 'x')[0].class_dates, null)
  assert.equal(toRawSessions([{ ...item, class_dates: ['2027-01-09', '2027-02-30'] }], text, 'x')[0].class_dates, null)
  assert.equal(toRawSessions([{ ...item, hours: 0 }], text, 'x')[0].hours, null)
  // 原文裡的簡章短網址（轉到雲端硬碟）不能當報名連結，用來源頁
  assert.equal(toRawSessions([{ ...item, url: 'https://reurl.cc/m79bEM' }], text + ' 報名簡章:https://reurl.cc/m79bEM', 'https://ex.org/')[0].url, 'https://ex.org/')
})

test('linkable 擋掉雲端硬碟、表單、社群與短網址', () => {
  for (const u of ['https://drive.google.com/file/d/x/view', 'https://docs.google.com/forms/d/x', 'https://forms.gle/x', 'https://reurl.cc/x', 'https://bit.ly/x', 'https://www.facebook.com/x', '不是網址'])
    assert.equal(linkable(u), false, u)
  for (const u of ['https://www.beclass.com/rid=abc', 'https://ex.org/files/emt.pdf']) assert.equal(linkable(u), true, u)
})

test('emtLinks 只取提到 EMT 的連結，跳過不能讀的網站', () => {
  const html = `<a href="/news/1">115年<b>初級救護技術員</b>複訓公告</a>
    <a href="/news/2">BLS 課程</a>
    <a href="https://www.facebook.com/x">EMT 報名</a>
    <a href="/files/115-1EMT-1%E8%A4%87%E8%A8%93%E6%AD%A3%E5%8F%96%E5%90%8D%E5%96%AE%E5%85%AC%E5%91%8A.pdf">EMT-1 複訓公告</a>
    <a href="/news/9">EMT-1 複訓錄取名單</a>
    <a href="https://www.beclass.com/rid=abc">EMT-1 報名</a>
    <a href="https://ems.mohw.gov.tw/x">救護技術員名冊</a>
    <a href="/files/emt.pdf">EMT-1 簡章.pdf</a>
    <a href="/news/1">初級救護技術員（重複）</a>`
  assert.deepEqual(emtLinks(html, 'https://h.org.tw/list'), ['https://h.org.tw/news/1', 'https://h.org.tw/files/emt.pdf'])
  assert.equal(emtLinks(html, 'https://h.org.tw/list', 1).length, 1)
})

test('geminiExtract 每日額度用完就換下一個模型，全部用完丟 QuotaExhausted', async () => {
  const { geminiExtract, QuotaExhausted } = await import('./ai.ts')
  process.env.GEMINI_API_KEY = 'test'
  const real = globalThis.fetch
  const asked: string[] = []
  let okModel = 'gemini-flash-lite-latest'
  globalThis.fetch = (async (url: string) => {
    const model = url.split('/models/')[1].split(':')[0]
    asked.push(model)
    if (model !== okModel) return new Response('{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}', { status: 429 })
    return Response.json({ candidates: [{ content: { parts: [{ text: '{"sessions":[]}' }] } }], usageMetadata: { totalTokenCount: 5 } })
  }) as typeof fetch
  try {
    assert.deepEqual(await geminiExtract({ text: 'x' }, '2026-12-10'), { items: [], tokens: 5 })
    assert.deepEqual(asked, ['gemini-flash-latest', 'gemini-flash-lite-latest'])
    okModel = 'none'
    await assert.rejects(geminiExtract({ text: 'x' }, '2026-12-10'), QuotaExhausted)
  } finally {
    globalThis.fetch = real
  }
})

test('inlineLinks 把 emt.org.tw 的內嵌資料轉成可跟進的 EMT 連結', () => {
  const html = `<script>var data = [{"buId":"20261210161025","date":"2026-12-10","title":"【1151219梯次】北區 初級救護技術員(EMT-1) 教育訓練"}];</script>`
  const url = 'https://www.emt.org.tw/temtaf/GpBulletinList?type=C'
  assert.deepEqual(emtLinks(inlineLinks(html, url), url), ['https://www.emt.org.tw/temtaf/GpBulletinDtl?bulletin=20261210161025'])
  assert.equal(inlineLinks(html, 'https://other.org/x'), '')
})
