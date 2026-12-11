import { setTimeout as sleep } from 'node:timers/promises'
import { BOT, robotsAllows } from './robots.ts'

const UA = `${BOT}/0.1 (+${process.env.SITE_URL ?? 'http://localhost:3000'}/about)`
const GAP_MS = 3000
const lastHit = new Map<string, number>()
const robots = new Map<string, string>()

// 衛福部緊急醫療管理系統不允許自動讀取：連同轉址目標一律不碰
const BLOCKED_HOST = /(^|\.)ems\.mohw\.gov\.tw$/

const DISALLOW_ALL = 'User-agent: *\nDisallow: /'
// 轉址到本機或內網位址一律不跟（收集程式跑在正式機上）。
// ponytail: 只擋 IP 字面值與 localhost，不做 DNS 解析；來源都是人工整理的機構網站
const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[(::1?|f[cd]|fe80))/i
const blocked = (u: URL) => !/^https?:$/.test(u.protocol) || BLOCKED_HOST.test(u.hostname) || PRIVATE_HOST.test(u.hostname)

// 一律不自動跟轉址，由呼叫端逐跳檢查
async function get(url: string) {
  const host = new URL(url).host
  const wait = (lastHit.get(host) ?? 0) + GAP_MS - Date.now()
  if (wait > 0) await sleep(wait)
  lastHit.set(host, Date.now())
  return fetch(url, { headers: { 'user-agent': UA }, redirect: 'manual', signal: AbortSignal.timeout(30_000) })
}

const redirectTarget = (res: Response, from: URL) => {
  const location = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null
  return location ? new URL(location, from) : null
}

// RFC 9309：最多跟 5 次轉址；4xx 視為沒有限制；5xx 或讀不到視為全部禁止
async function readRobots(origin: string) {
  let u = new URL('/robots.txt', origin)
  for (let hop = 0; hop < 5; hop++) {
    if (blocked(u)) return DISALLOW_ALL
    const res = await get(u.href)
    const next = redirectTarget(res, u)
    if (next) {
      u = next
      continue
    }
    return res.ok ? await res.text() : res.status >= 500 ? DISALLOW_ALL : ''
  }
  return DISALLOW_ALL
}

async function allowed(u: URL) {
  if (blocked(u)) return false
  if (!robots.has(u.origin)) robots.set(u.origin, await readRobots(u.origin))
  return robotsAllows(robots.get(u.origin)!, u.href)
}

// 回傳原始位元組與內容類型；HTML 與 PDF 都走這裡。轉址自己跟，每一跳都重新檢查 robots.txt 與禁止的網域
export async function politeFetchRaw(url: string): Promise<{ body: Uint8Array; contentType: string }> {
  let u = new URL(url)
  for (let hop = 0; hop < 5; hop++) {
    if (!(await allowed(u))) throw new Error(`robots.txt 或本站規則禁止：${u.href}`)
    const res = await get(u.href)
    const next = redirectTarget(res, u)
    if (next) {
      u = next
      continue
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}：${u.href}`)
    return { body: new Uint8Array(await res.arrayBuffer()), contentType: res.headers.get('content-type') ?? '' }
  }
  throw new Error(`轉址太多次：${url}`)
}

export async function politeFetch(url: string): Promise<string> {
  const { body, contentType } = await politeFetchRaw(url)
  return decodeHtml(body, contentType)
}

// 臺灣不少機構網站仍是 Big5，依標頭或 <meta charset> 解碼
export function decodeHtml(body: Uint8Array, contentType: string): string {
  const head = new TextDecoder('latin1').decode(body.subarray(0, 2048))
  const charset = (contentType.match(/charset=["']?([\w-]+)/i) ?? head.match(/charset=["']?([\w-]+)/i))?.[1] ?? 'utf-8'
  try {
    return new TextDecoder(charset).decode(body)
  } catch {
    return new TextDecoder('utf-8').decode(body)
  }
}
