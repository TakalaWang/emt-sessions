// 手動更新機構公告價（每月一號收集時也會自動跑）：node --env-file-if-exists=.env scripts/fees.ts
import { getDb } from '../lib/db.ts'
import { politeFetchRaw } from '../lib/collect/fetch.ts'
import { geminiFees } from '../lib/collect/ai.ts'
import { readFeePages, refreshFees } from '../lib/collect/fees.ts'

const tokens = await refreshFees(getDb(), readFeePages(), politeFetchRaw, geminiFees, new Date().toISOString())
console.log(`AI 用量：${tokens} tokens`)
