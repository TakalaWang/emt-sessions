// Never serialize a raw Error, URL, request or component state.
const kinds = [
  'Error',
  'TypeError',
  'ReferenceError',
  'RangeError',
  'SyntaxError',
  'DOMException',
  'AggregateError',
]

function describe(error: unknown) {
  const kind =
    error instanceof Error && kinds.includes(error.name) ? error.name : 'Error'
  const frame =
    error instanceof Error
      ? error.stack
          ?.split('\n')
          .slice(1)
          .join('\n')
          .match(/\.m?js:(\d{1,8}:\d{1,8})\b/)
      : null
  return { kind, position: frame?.[1] ?? 'unknown' }
}

export function trackServer(error: unknown, operation: string) {
  console.error(
    JSON.stringify({
      event: 'runtime_error',
      side: 'server',
      operation,
      ...describe(error),
    }),
  )
}

const sent = new Set<string>()
export function trackClient(error: unknown) {
  const body = JSON.stringify(describe(error))
  if (sent.has(body) || sent.size >= 5) return
  sent.add(body)
  void fetch('/api/errors', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    credentials: 'omit',
    keepalive: true,
  }).catch(() => {})
}

export function listen() {
  window.addEventListener('error', (e) => trackClient(e.error))
  window.addEventListener('unhandledrejection', (e) => trackClient(e.reason))
}

export async function receive(request: Request) {
  const size = Number(request.headers.get('content-length'))
  if (
    request.headers.get('origin') !==
      (request.headers.has('host') && process.env.NODE_ENV === 'production'
        ? 'https://' + request.headers.get('host')
        : new URL(request.url).origin) ||
    request.headers.get('content-type') !== 'application/json' ||
    !(size > 0 && size <= 160)
  )
    return new Response(null, { status: 403 })
  const data = await request.json().catch(() => null)
  if (
    !kinds.includes(data?.kind) ||
    typeof data.position !== 'string' ||
    !/^(unknown|\d{1,8}:\d{1,8})$/.test(data.position)
  )
    return new Response(null, { status: 400 })
  console.error(
    JSON.stringify({
      event: 'runtime_error',
      side: 'client',
      kind: data.kind,
      position: data.position,
    }),
  )
  return new Response(null, { status: 204 })
}
