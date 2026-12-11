import { createHmac, timingSafeEqual } from 'node:crypto'

// Resend 的 webhook 用 Svix 格式簽章：HMAC-SHA256(`${id}.${timestamp}.${body}`)，金鑰是 whsec_ 後的 base64
export function verifyWebhook(
  secret: string,
  h: { id: string | null; timestamp: string | null; signature: string | null },
  body: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  if (!h.id || !h.timestamp || !h.signature) return false
  if (Math.abs(nowSeconds - Number(h.timestamp)) > 300) return false // 超過 5 分鐘視為重放
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64')
  const expected = createHmac('sha256', key).update(`${h.id}.${h.timestamp}.${body}`).digest()
  return h.signature.split(' ').some((part) => {
    const given = Buffer.from(part.split(',')[1] ?? '', 'base64')
    return given.length === expected.length && timingSafeEqual(given, expected)
  })
}
