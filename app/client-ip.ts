import { headers } from 'next/headers'
import { allowIp } from '@/lib/ip-limit'

// 正式站經 Cloudflare Tunnel 進來，真正的來源 IP 在 cf-connecting-ip（由 Cloudflare 覆寫，使用者偽造不了）；
// 本機開發沒有這個標頭，全部算同一個來源
export async function allowRequest(): Promise<boolean> {
  return allowIp((await headers()).get('cf-connecting-ip') ?? 'local')
}
