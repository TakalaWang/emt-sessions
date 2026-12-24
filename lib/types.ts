export type Level = 'EMT-1' | 'EMT-2' | 'EMT-P'
export type Category = 'training' | 'continuing'

export const LEVEL_LABEL: Record<Level, string> = { 'EMT-1': '初級', 'EMT-2': '中級', 'EMT-P': '高級' }
export const CATEGORY_LABEL: Record<Category, string> = { training: '訓練', continuing: '繼續教育' }

// 收集程式（解析規則或 AI）交給寫入流程的一筆場次
export type RawSession = {
  url: string
  title: string
  level: Level
  category: Category
  module: string | null
  start_date: string
  end_date: string | null
  county: string
  location: string | null
  hours: number | null
  fee: number | null
  quota: number | null
  deadline: string | null
  class_dates?: string[] | null // 實際上課的每一天（由早到晚）；來源沒逐日寫出就是 null
  start_time?: string | null // 第一天上課開始時間 HH:MM；原文沒寫就是 null
  enrolled?: number | null // 官網公開的已報名人數
  full?: boolean // 官網標示已額滿
  evidence?: string | null // AI 擷取時日期所在的原文片段（JSON），給審核頁對照
  flag?: string | null // 擷取端判定需要人工確認的原因
}
