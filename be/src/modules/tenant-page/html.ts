import { createHash } from 'node:crypto'
import { addMonths } from '../../dates'
import type { TenantBill } from '../invoices/invoices.service'

export interface TenantView {
  property: string
  bill: TenantBill
  /** Empty when the bill is paid, or when no bank account is set. */
  transfer: {
    bank: string
    account: string
    name: string
    amount: number
    content: string
    qr: string
  } | null
}

// The colours and sizes of fe/src/styles.css.
const STYLE = `
*{box-sizing:border-box}
body{margin:0;background:#f2f5f8;color:#172639;font:400 17px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:480px;margin:0 auto;padding:20px 16px 48px}
h1{font-size:28px;line-height:1.2;margin:4px 0 20px}
h2{font-size:19px;margin:0 0 4px}
p{margin:0}
section{background:#fff;border:1px solid #e3e8ee;border-radius:14px;padding:16px;margin-top:12px}
.soft{color:#546779;font-size:15px}
.big{font-size:32px;font-weight:700;line-height:1.2}
.row{display:flex;justify-content:space-between;gap:16px;align-items:center;padding:10px 0;border-top:1px solid #e3e8ee}
.row:first-of-type{border-top:0}
.row b{font-weight:600;overflow-wrap:anywhere}
.row span:last-child{white-space:nowrap}
.sum{font-weight:700}
.paid{display:inline-block;background:#e4f4ea;color:#0f6b3e;border-radius:8px;padding:4px 10px;font-weight:600}
img{display:block;width:100%;max-width:300px;margin:0 auto}
button{flex:none;min-height:48px;min-width:84px;border:1px solid #8494a5;border-radius:10px;background:#fff;color:#1d5fd1;font:600 17px system-ui,-apple-system,sans-serif}
button:focus-visible{outline:3px solid #1d5fd1;outline-offset:2px}
`
// The buttons stay hidden where copying is not possible, such as in a very old browser.
const SCRIPT = `
if(navigator.clipboard)for(const b of document.querySelectorAll('button')){b.hidden=false
b.onclick=()=>navigator.clipboard.writeText(b.dataset.copy).then(()=>{b.textContent='Đã chép';setTimeout(()=>{b.textContent='Chép'},2000)})}
`
const hash = (text: string) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`

export const CONTENT_SECURITY_POLICY = `default-src 'none'; img-src data:; style-src ${hash(STYLE)}; script-src ${hash(SCRIPT)}; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)
const number = (value: number) => new Intl.NumberFormat('vi-VN').format(value)
const dong = (value: number) => `${number(value).replace('-', '−')}đ`
const day = (date: string) => date.split('-').reverse().join('/')
const monthName = (month: string) => `tháng ${Number(month.slice(5, 7))}/${month.slice(0, 4)}`

const shortMonth = (month: string) => `tháng ${Number(month.slice(5, 7))}`

const page = (title: string, body: string) => `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="referrer" content="no-referrer">
<title>${escapeHtml(title)}</title>
<style>${STYLE}</style>
</head>
<body><main>${body}</main><script>${SCRIPT}</script></body>
</html>`

export const notFoundPage = () =>
  page(
    'Không tìm thấy hóa đơn',
    '<h1>Không tìm thấy hóa đơn</h1><p>Link bị chép thiếu hoặc đã đổi. Nhắn chủ nhà để nhận link mới.</p>',
  )

export function billPage({ property, bill, transfer }: TenantView): string {
  const title = `Phòng ${bill.room}, ${monthName(bill.month)}`
  const head = `<p class="soft">${escapeHtml(property)}</p><h1>${escapeHtml(title)}</h1>`
  if (bill.isVoid)
    return page(
      title,
      `${head}<section><h2>Hóa đơn này đã hủy</h2><p>Chủ nhà sẽ gửi hóa đơn mới. Dùng link trong tin gần nhất.</p></section>`,
    )
  return page(title, head + amountDue(bill) + (transfer ? payment(transfer) : '') + details(bill))
}

function amountDue({ due, total, dueOn }: TenantBill): string {
  if (total < 0)
    return `<section><p class="soft">Được trả lại</p><p class="big">${dong(-total)}</p></section>`
  if (due === 0)
    return `<section><p class="big">${dong(total)}</p><p><span class="paid">Đã đóng đủ</span></p></section>`
  return `<section><p class="soft">Cần đóng</p><p class="big">${dong(due)}</p><p class="soft">Hạn đóng ${day(dueOn)}</p></section>`
}

function payment({ bank, account, name, amount, content, qr }: NonNullable<TenantView['transfer']>): string {
  const copyRow = (label: string, shown: string, copied = shown) =>
    `<div class="row"><span><span class="soft">${label}</span><br><b>${escapeHtml(shown)}</b></span><button type="button" hidden data-copy="${escapeHtml(copied)}" aria-label="Chép ${label.toLowerCase()}">Chép</button></div>`
  return `<section><h2>Chuyển khoản</h2><p class="soft">Quét mã, hoặc giữ vào mã để lưu ảnh rồi mở bằng app ngân hàng.</p>
<img src="${qr}" alt="Mã QR chuyển khoản" width="300" height="300">
<div class="row"><span><span class="soft">Ngân hàng</span><br><b>${escapeHtml(bank)}</b></span></div>
<div class="row"><span><span class="soft">Chủ tài khoản</span><br><b>${escapeHtml(name)}</b></span></div>
${copyRow('Số tài khoản', account)}${copyRow('Số tiền', dong(amount), String(amount))}${copyRow('Nội dung', content)}
<p class="soft">Giữ nguyên nội dung để tiền được ghi đúng phòng.</p></section>`
}

/** Everything but the rent is for the month before, and the tenant should see that. */
const USED = ['refund', 'electricity', 'water', 'trash', 'internet', 'service']

const NAMES = {
  rent: 'Tiền phòng',
  refund: 'Trả lại tiền phòng',
  electricity: 'Điện',
  water: 'Nước',
  trash: 'Rác',
  internet: 'Wifi',
  service: 'Dịch vụ',
  other: 'Khác',
  rounding: 'Làm tròn',
  credit: 'Trừ tiền đóng dư',
}

function details({ month, lines, total, paid, older, due }: TenantBill): string {
  const row = (name: string, detail: string | null, amount: number, mark = '') =>
    `<div class="row${mark}"><span>${escapeHtml(name)}${detail ? `<br><span class="soft">${detail}</span>` : ''}</span><span>${dong(amount)}</span></div>`
  const shown = lines.map((line) => {
    const { kind, label, from, to, quantity, outOf, unitPrice, amount } = line
    const price = `${number(unitPrice ?? 0)}đ`
    let detail: string | null = null
    if ((kind === 'rent' || kind === 'refund') && quantity !== outOf)
      detail = `${quantity}/${outOf} ngày × ${price}`
    if (kind === 'electricity' || kind === 'water') {
      const used = `${number(quantity ?? 0)} ${kind === 'water' ? 'khối' : 'kWh'} × ${price}`
      detail = from === null || to === null ? used : `Số ${number(from)} → ${number(to)}, ${used}`
    }
    const of = USED.includes(kind) ? addMonths(month, -1) : kind === 'rent' ? month : null
    return row([label ?? NAMES[kind], of && shortMonth(of)].filter(Boolean).join(' '), detail, amount)
  })
  const debts = older.map(({ month, left }) => row(`Còn thiếu ${monthName(month)}`, null, left))
  const received = paid > 0 && total > 0 ? [row('Đã đóng', null, -Math.min(paid, total))] : []
  const last = received.length + debts.length > 0 ? [row('Còn phải đóng', null, due, ' sum')] : []
  const all = [...shown, row('Tổng', null, total, ' sum'), ...received, ...debts, ...last]
  return `<section><h2>Chi tiết</h2>${all.join('')}</section>`
}
