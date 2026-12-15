import { test } from 'node:test'
import assert from 'node:assert/strict'
import { receive, trackServer, trackClient } from '../lib/runtime-errors.ts'

test('reports omit request data, reject cross-site requests and suppress duplicates', async (t) => {
  const logs = []
  t.mock.method(console, 'error', (line) => logs.push(JSON.parse(line)))
  const origin = 'https://example.org'
  const post = (body, source = origin) =>
    receive(
      new Request(origin + '/api/errors', {
        method: 'POST',
        headers: {
          origin: source,
          'content-type': 'application/json',
          'content-length': String(body.length),
        },
        body,
      }),
    )
  const calls = []
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    calls.push(init.body)
    return new Response()
  })
  const error = new TypeError('private')
  error.stack = 'TypeError: private\n at https://example.org/private.js:12:34'
  trackClient(error)
  trackClient(error)
  trackServer(error, 'test')
  assert.equal(calls.length, 1)
  assert.deepEqual(JSON.parse(calls[0]), {
    kind: 'TypeError',
    position: '12:34',
  })
  assert.equal((await post(calls[0], 'https://other.example')).status, 403)
  assert.equal((await post('{"kind":"private"}')).status, 400)
  assert.equal((await post(calls[0])).status, 204)
  assert.deepEqual(
    logs.map((x) => x.side),
    ['server', 'client'],
  )
  assert.ok(!JSON.stringify(logs).includes('private'))
})
