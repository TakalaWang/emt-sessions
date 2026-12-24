import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const SCHEMA = `
CREATE TABLE IF NOT EXISTS institutions (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  county TEXT NOT NULL,
  max_level TEXT NOT NULL CHECK (max_level IN ('EMT-1', 'EMT-2', 'EMT-P')),
  website TEXT,
  mode TEXT NOT NULL DEFAULT 'link_only' CHECK (mode IN ('parser', 'ai', 'link_only'))
);
CREATE TABLE IF NOT EXISTS sources (
  id INTEGER PRIMARY KEY,
  institution_id INTEGER NOT NULL REFERENCES institutions (id),
  url TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL DEFAULT 'html' CHECK (kind IN ('html', 'pdf')),
  fingerprint TEXT,
  last_run_at TEXT,
  last_result TEXT CHECK (last_result IN ('ok', 'failed', 'unchanged')),
  fail_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT
);
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY,
  institution_id INTEGER NOT NULL REFERENCES institutions (id),
  source_id INTEGER NOT NULL REFERENCES sources (id),
  url TEXT NOT NULL,
  title TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('EMT-1', 'EMT-2', 'EMT-P')),
  category TEXT NOT NULL CHECK (category IN ('training', 'continuing')),
  module TEXT,
  start_date TEXT NOT NULL,
  end_date TEXT,
  county TEXT NOT NULL,
  location TEXT,
  hours REAL,
  fee INTEGER,
  quota INTEGER,
  deadline TEXT,
  method TEXT NOT NULL CHECK (method IN ('parser', 'ai')),
  status TEXT NOT NULL CHECK (status IN ('published', 'pending', 'removed')),
  pending_reason TEXT,
  evidence TEXT,
  reviewed TEXT CHECK (reviewed IN ('approved', 'rejected')),
  missing_count INTEGER NOT NULL DEFAULT 0,
  first_seen_at TEXT NOT NULL,
  last_confirmed_at TEXT NOT NULL,
  UNIQUE (institution_id, level, category, start_date, county)
);
CREATE TABLE IF NOT EXISTS subscribers (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  token TEXT NOT NULL UNIQUE,
  confirmed_at TEXT,
  stopped_at TEXT,
  stop_reason TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS certificates (
  id INTEGER PRIMARY KEY,
  subscriber_id INTEGER NOT NULL REFERENCES subscribers (id) ON DELETE CASCADE,
  level TEXT NOT NULL CHECK (level IN ('EMT-1', 'EMT-2', 'EMT-P')),
  expiry_date TEXT NOT NULL,
  county TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS confirmations (
  token TEXT PRIMARY KEY,
  certificate_id INTEGER NOT NULL REFERENCES certificates (id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  used_at TEXT
);
CREATE TABLE IF NOT EXISTS reminders (
  id INTEGER PRIMARY KEY,
  certificate_id INTEGER NOT NULL REFERENCES certificates (id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('1y', '6m', '3m')),
  sent_at TEXT NOT NULL,
  UNIQUE (certificate_id, kind)
);
-- 機構公告價：多數機構的初訓、複訓是固定價，每月一號從 data/fee-pages.tsv 列的頁面重讀
CREATE TABLE IF NOT EXISTS fees (
  institution_id INTEGER NOT NULL REFERENCES institutions (id),
  level TEXT NOT NULL CHECK (level IN ('EMT-1', 'EMT-2', 'EMT-P')),
  category TEXT NOT NULL CHECK (category IN ('training', 'continuing')),
  fee INTEGER NOT NULL,
  per_day INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  url TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  PRIMARY KEY (institution_id, level, category)
);
-- 使用者回報的資料錯誤；回覆用的 Email 選填，180 天後連同回報一起刪除
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY,
  session_id INTEGER,
  kind TEXT NOT NULL,
  message TEXT NOT NULL,
  email TEXT,
  created_at TEXT NOT NULL,
  resolved_at TEXT
);
CREATE TABLE IF NOT EXISTS mail_sends (
  id INTEGER PRIMARY KEY,
  sent_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS email_log (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL,
  kind TEXT NOT NULL,
  sent_at TEXT NOT NULL
);
`

// 既有資料表新增欄位：CREATE TABLE IF NOT EXISTS 不會幫舊資料庫補欄位，在這裡補
const COLUMNS = [
  ['sessions', 'start_time', 'TEXT'],
  ['sessions', 'enrolled', 'INTEGER'],
  ['sessions', 'full', 'INTEGER NOT NULL DEFAULT 0'],
  ['sessions', 'class_dates', 'TEXT'], // 實際上課的每一天，逗號分隔；來源沒逐日寫出就是 NULL
] as const

export function openDb(path: string) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  // web、collect、remind、backup 是不同行程共寫一個檔案：撞到寫入鎖時等最多 5 秒，不要直接失敗
  const db = new DatabaseSync(path, { timeout: 5000 })
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')
  db.exec(SCHEMA)
  for (const [table, column, type] of COLUMNS) {
    const has = db.prepare(`SELECT 1 FROM pragma_table_info('${table}') WHERE name = ?`).get(column)
    if (!has) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`)
  }
  return db
}

let shared: DatabaseSync | undefined
// ponytail: 每個行程共用一條連線；單機流量 SQLite WAL 足夠
export const getDb = () => (shared ??= openDb(process.env.DB_PATH ?? 'data/emt.db'))
