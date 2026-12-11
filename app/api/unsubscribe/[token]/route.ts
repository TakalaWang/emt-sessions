import { getDb } from '@/lib/db'
import { siteUrl } from '@/lib/mail'
import { bySubscriberToken, setStopped, USER_STOPPED } from '@/lib/subscriptions'

// 信箱的「一鍵取消訂閱」（RFC 8058）會 POST 到這裡
export async function POST(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const data = bySubscriberToken(getDb(), (await params).token)
  if (data) setStopped(getDb(), data.sub.id, USER_STOPPED, new Date().toISOString())
  return new Response(null, { status: data ? 200 : 404 })
}

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  return Response.redirect(`${siteUrl()}/manage/${(await params).token}#stop`, 303)
}
