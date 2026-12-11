export const todayTaipei = (now = new Date()) => now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' })

// ponytail: 2 月 29 日加一年會得到不存在的日期，但只拿來做字串比較，結果仍正確
export const plusOneYear = (d: string) => `${Number(d.slice(0, 4)) + 1}${d.slice(4)}`
