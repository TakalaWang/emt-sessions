'use server'

import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { isAdmin } from '@/lib/admin'
import { getDb } from '@/lib/db'

// Server Action 可以從任何頁面被呼叫，所以這裡再驗證一次
async function review(formData: FormData, decision: 'approved' | 'rejected') {
  if (!isAdmin((await headers()).get('authorization'))) throw new Error('需要管理者帳號')
  const status = decision === 'approved' ? 'published' : 'removed'
  getDb()
    .prepare('UPDATE sessions SET status = ?, reviewed = ? WHERE id = ?')
    .run(status, decision, Number(formData.get('id')))
  revalidatePath('/admin')
}

export async function approve(formData: FormData) {
  await review(formData, 'approved')
}

export async function reject(formData: FormData) {
  await review(formData, 'rejected')
}

export async function resolveReport(formData: FormData) {
  if (!isAdmin((await headers()).get('authorization'))) throw new Error('需要管理者帳號')
  getDb().prepare('UPDATE reports SET resolved_at = ? WHERE id = ?').run(new Date().toISOString(), Number(formData.get('id')))
  revalidatePath('/admin')
}
