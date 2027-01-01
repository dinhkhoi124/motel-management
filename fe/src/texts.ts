import type { ApiError } from './api'

const FIELD_TEXTS: Record<string, string> = {
  required: 'Chưa nhập ô này',
  phone: 'Số điện thoại gồm 10 số, bắt đầu bằng 0',
  too_short: 'Mật khẩu cần ít nhất 8 ký tự',
  too_long: 'Nội dung quá dài',
}

export const explainField = (code: string, missing?: string) =>
  (code === 'required' && missing) || FIELD_TEXTS[code] || 'Xem lại ô này'

const PROBLEMS: Record<string, string> = {
  offline: 'Không có mạng. Kiểm tra Wi-Fi rồi thử lại.',
  password_unchanged: 'Chọn mật khẩu khác với mật khẩu tạm.',
  phone_taken: 'Số điện thoại này đã có tài khoản.',
  signed_out: 'Lâu rồi chưa dùng, mời đăng nhập lại.',
}

/** What happened and what to do, for the people who use the app. */
export function explain(error: ApiError): string {
  return (
    PROBLEMS[error.code] ??
    `Máy chủ đang lỗi, thử lại sau ít phút.${error.requestId ? ` Mã lỗi ${error.requestId}.` : ''}`
  )
}
