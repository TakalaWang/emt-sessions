import { getDb } from '@/lib/db'
import { stopByEmail } from '@/lib/subscriptions'
import { verifyWebhook } from '@/lib/webhook'

// Resend webhook：永久退信與垃圾信檢舉的地址停止寄送
export async function POST(request: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET
  const body = await request.text()
  const h = request.headers
  if (!secret || !verifyWebhook(secret, { id: h.get('svix-id'), timestamp: h.get('svix-timestamp'), signature: h.get('svix-signature') }, body)) {
    return new Response('invalid signature', { status: 401 })
  }
  const event = JSON.parse(body) as { type: string; data: { to?: string[]; bounce?: { type?: string } } }
  const reason =
    event.type === 'email.complained'
      ? '被標為垃圾信'
      : event.type === 'email.bounced' && event.data.bounce?.type === 'Permanent'
        ? '永久退信'
        : null
  if (reason) for (const to of event.data.to ?? []) stopByEmail(getDb(), to, reason, new Date().toISOString())
  return new Response(null, { status: 200 })
}
