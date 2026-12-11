'use client'

import { useEffect } from 'react'

// 把網址上的一次性參數（?msg=、?welcome= 等）拿掉，重新整理或存書籤時不會再看到舊訊息
export function CleanUrl() {
  useEffect(() => window.history.replaceState(null, '', window.location.pathname), [])
  return null
}
