import { readFileSync } from 'node:fs'
import { getDb } from '../lib/db.ts'
import { normalizeCounty } from '../lib/counties.ts'

const HEADER = 'name\tcounty\tmax_level\twebsite\tmode\tsource_url'
const [header, ...rows] = readFileSync(process.argv[2] ?? 'data/institutions.tsv', 'utf8').trim().split('\n')
if (header.trim() !== HEADER) throw new Error(`表頭必須是：${HEADER}`)

const db = getDb()
const upsertInstitution = db.prepare(`
  INSERT INTO institutions (name, county, max_level, website, mode) VALUES (?, ?, ?, ?, ?)
  ON CONFLICT (name) DO UPDATE SET
    county = excluded.county, max_level = excluded.max_level, website = excluded.website, mode = excluded.mode
  RETURNING id`)
const addSource = db.prepare('INSERT INTO sources (institution_id, url) VALUES (?, ?) ON CONFLICT (url) DO NOTHING')

db.exec('BEGIN')
rows.forEach((line, i) => {
  const [name = '', county = '', level = '', website = '', mode = '', sourceUrl = ''] = line.split('\t').map((c) => c.trim())
  const c = normalizeCounty(county)
  if (!name || !c) throw new Error(`第 ${i + 2} 行：名稱或縣市有誤：${line}`)
  // 級別與收集方式不合法時，資料表的 CHECK 會直接報錯
  const { id } = upsertInstitution.get(name, c, level, website || null, mode || 'link_only') as { id: number }
  // 一家機構可以有多個來源，以空白分隔
  for (const url of sourceUrl.split(/\s+/).filter(Boolean)) addSource.run(id, url)
})
db.exec('COMMIT')
console.log(`匯入 ${rows.length} 家機構`)
