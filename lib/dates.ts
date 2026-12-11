export const todayTaipei = (now = new Date()) => now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' })
// 台灣時間 HH:MM，用來判斷今天的場次是否已開始
export const timeTaipei = (now = new Date()) => now.toLocaleTimeString('sv-SE', { timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit' })

// ponytail: 2 月 29 日加一年會得到不存在的日期，但只拿來做字串比較，結果仍正確
export const plusOneYear = (d: string) => `${Number(d.slice(0, 4)) + 1}${d.slice(4)}`
