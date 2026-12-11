import robotsParser from 'robots-parser'

export const BOT = 'EMTSessionsBot'

// 依 RFC 9309 判斷（萬用字元、Allow、同組多個 User-agent、針對本站 bot 的規則都算）
export const robotsAllows = (robotsTxt: string, url: string) =>
  robotsParser(new URL('/robots.txt', url).href, robotsTxt).isAllowed(url, BOT) !== false
