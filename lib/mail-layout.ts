// 信件版型：同一份內容同時產生純文字與 HTML，兩者不會各寫各的而走樣。
// HTML 用 table + inline style，Gmail、Outlook、手機郵件 App 都能正常顯示；顏色取自網站的森林綠配色。
export type Block =
  | string
  | { button: string; url: string }
  | { items: { meta: string; title: string; url: string }[] }
  | { small: string }

const C = { primary: '#007e46', bg: '#f8fbf9', fg: '#171c19', muted: '#5f6561', border: '#e2e6e3', accent: '#daf7e3', accentFg: '#005e31' }
const FONT = "-apple-system,BlinkMacSystemFont,'PingFang TC','Noto Sans TC','Microsoft JhengHei',sans-serif"

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function textOf(b: Block): string {
  if (typeof b === 'string') return b
  if ('button' in b) return `${b.button}：${b.url}`
  if ('items' in b) return b.items.map((i) => `- ${i.meta}｜${i.title}\n  ${i.url}`).join('\n')
  return b.small
}

function htmlOf(b: Block): string {
  if (typeof b === 'string') return `<p style="margin:0 0 16px;font-size:15px;line-height:1.7;color:${C.fg}">${esc(b)}</p>`
  if ('button' in b)
    // 內距放在 td 上：Outlook 桌面版會忽略 <a> 的 padding
    return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 8px"><tr><td style="border-radius:8px;background:${C.primary};padding:12px 22px">` +
      `<a href="${esc(b.url)}" style="display:inline-block;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none">${esc(b.button)}</a></td></tr></table>` +
      `<p style="margin:0 0 20px;font-size:12px;line-height:1.6;color:${C.muted};word-break:break-all">按鈕無法使用時，請複製這個網址：<br>${esc(b.url)}</p>`
  if ('items' in b)
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border:1px solid ${C.border};border-radius:10px;border-collapse:separate">` +
      b.items.map((i, n) =>
        `<tr><td style="padding:12px 14px;${n ? `border-top:1px solid ${C.border};` : ''}">` +
          `<div style="font-size:13px;color:${C.muted};margin-bottom:2px">${esc(i.meta)}</div>` +
          `<a href="${esc(i.url)}" style="font-size:15px;font-weight:600;color:${C.accentFg};text-decoration:underline">${esc(i.title)}</a></td></tr>`,
      ).join('') + '</table>'
  return `<p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:${C.muted}">${esc(b.small)}</p>`
}

// preheader：收件匣列表裡標題後面的預覽文字（不顯示在信件內文）
export function layout(
  heading: string,
  blocks: Block[],
  footer: [label: string, url: string][] = [],
  preheader = typeof blocks[0] === 'string' ? blocks[0] : '',
): { text: string; html: string } {
  const text = [heading, '', ...blocks.flatMap((b) => [textOf(b), '']), ...footer.map(([l, u]) => `${l}：${u}`)].join('\n').trim()
  const foot = footer.map(([l, u]) => `<a href="${esc(u)}" style="color:${C.muted};text-decoration:underline">${esc(l)}</a>`).join(' · ')
  const html = `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><style>:root{color-scheme:light;supported-color-schemes:light}</style><title>${esc(heading)}</title></head>
<body style="margin:0;padding:0;background:${C.bg}">
${preheader ? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${esc(preheader)}</div>` : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg};font-family:${FONT}"><tr><td align="center" style="padding:28px 12px">
<!--[if mso]><table role="presentation" width="560" align="center" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 4px 14px;font-size:15px;font-weight:700;color:${C.fg}"><span style="display:inline-block;width:22px;height:22px;line-height:22px;margin-right:8px;border-radius:6px;background:${C.primary};color:#fff;text-align:center;font-size:14px;vertical-align:middle">✱</span><span style="vertical-align:middle">EMT 場次查詢</span></td></tr>
<tr><td style="background:#ffffff;border:1px solid ${C.border};border-radius:14px;padding:28px 24px">
<h1 style="margin:0 0 18px;font-size:20px;line-height:1.4;font-weight:700;color:${C.fg}">${esc(heading)}</h1>
${blocks.map(htmlOf).join('\n')}
</td></tr>
${foot ? `<tr><td style="padding:16px 4px 0;font-size:12px;line-height:1.8;color:${C.muted}">${foot}</td></tr>` : ''}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`
  return { text, html }
}
