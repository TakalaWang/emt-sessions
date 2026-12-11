import type { NextRequest } from 'next/server'
import { isAdmin } from '@/lib/admin'

export const config = { matcher: ['/admin', '/admin/:path*'] }

export function proxy(request: NextRequest) {
  if (!isAdmin(request.headers.get('authorization'))) {
    return new Response('需要管理者帳號', {
      status: 401,
      headers: { 'WWW-Authenticate': 'Basic realm="admin", charset="UTF-8"' },
    })
  }
}
