import { readFile } from 'node:fs/promises'

export const dynamic = 'force-dynamic'

export async function GET() {
  const revision = (await readFile('REVISION', 'utf8')).trim()
  return new Response(/^[0-9a-f]{7,40}$/.test(revision) ? revision : '', {
    headers: { 'Cache-Control': 'no-store' },
  })
}
