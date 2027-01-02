import type { ApiError } from './api'

const FIELD_TEXTS: Record<string, string> = {
  required: 'Chưa nhập ô này',
  phone_in_text: 'Bỏ số điện thoại ở đây, thêm vào bài sau khi soạn',
  link_in_text: 'Bỏ link ở đây, thêm vào bài sau khi soạn',
  wrong_password: 'Mật khẩu không đúng',
  phone: 'Số điện thoại gồm 10 số, bắt đầu bằng 0',
  too_short: 'Mật khẩu cần ít nhất 8 ký tự',
  above_left: 'Nhiều hơn số còn thiếu',
  account_number: 'Số tài khoản chỉ gồm số và chữ không dấu',
  account_taken: 'Nhà khác đang dùng tài khoản này',
  link_missing: 'Tin cần có {link} để người thuê mở hóa đơn',
  unknown_word: 'Có chỗ trong ngoặc { } viết sai, bấm nút bên dưới để chèn',
  no_last_bill: 'Tháng này không có hóa đơn để cộng vào. Thu riêng khoản này.',
  above_total: 'Nhiều hơn tiền của hóa đơn',
  after_end: 'Phải trước ngày hết hạn của lần ký đầu',
  before_last_end: 'Phải sau ngày hết hạn hiện tại',
  before_last_reading: 'Trước lần đọc số gần nhất',
  before_last_tenant: 'Người thuê trước chưa dọn đi vào ngày này',
  before_start: 'Phải sau ngày vào',
  below_last: 'Nhỏ hơn số lần trước',
  charge_repeated: 'Phòng này đã có khoản mang tên này',
  consent_required: 'Cần người thuê đồng ý trước khi lưu',
  date: 'Xem lại năm',
  id_number: 'Số CCCD gồm 12 số',
  in_future: 'Ngày này chưa tới',
  month_closed: 'Tháng này không đổi giá được nữa',
  room_occupied: 'Phòng này đã có người thuê',
  room_repeated: 'Số phòng này có hai lần trong file',
  room_taken: 'Phòng này đã có trong danh sách',
  too_large: 'Số này lớn quá, xem lại số 0',
  too_long: 'Nội dung quá dài',
}

export const explainField = (code: string, missing?: string) =>
  (code === 'required' && missing) || FIELD_TEXTS[code] || 'Xem lại ô này'

const PROBLEMS: Record<string, string> = {
  bills_changed: 'Có phòng vừa đổi số hoặc đổi giá. Xem lại rồi tạo.',
  locked: 'Nhập sai nhiều lần. Chờ 15 phút rồi thử lại.',
  deposit_payment: 'Khoản này được tính khi trả phòng. Vào trang phòng để hoàn tác trả phòng.',
  no_prices: 'Chưa có giá điện nước cho tháng cần tính. Vào Cài đặt để nhập giá trước.',
  settlement_changed: 'Có khoản vừa đổi. Tính lại rồi xem số mới.',
  credit_used: 'Tiền dư đã trừ vào hóa đơn tháng sau. Hủy hóa đơn đó trước.',
  invoice_paid: 'Hóa đơn này đã có tiền vào. Hoàn tác khoản thu trước.',
  payment_undone: 'Khoản này đã hoàn tác rồi.',
  transaction_changed: 'Khoản tiền này vừa được ghi, tải lại trang.',
  invoice_voided: 'Hóa đơn này vừa được thay bằng hóa đơn khác, tải lại trang.',
  later_billed: 'Phòng này đã có hóa đơn tháng sau. Hủy hóa đơn mới nhất trước.',
  nothing_used: 'Người mới vào chưa có điện nước để tính.',
  nothing_owed: 'Hóa đơn này đã đóng đủ, tải lại trang.',
  nothing_to_tell: 'Chưa có hóa đơn để tóm tắt.',
  offline: 'Không có mạng. Kiểm tra Wi-Fi rồi thử lại.',
  password_unchanged: 'Chọn mật khẩu khác với mật khẩu tạm.',
  phone_taken: 'Số điện thoại này đã có tài khoản.',
  reading_in_use: 'Số điện nước này đã dùng cho hợp đồng nên không sửa được.',
  room_occupied: 'Phòng này vừa có người thuê, tải lại trang.',
  room_taken: 'Đã có phòng mang số này.',
  room_used: 'Phòng này từng cho thuê nên không xóa được. Hóa đơn cũ vẫn cần đến phòng này.',
  refund_changed: 'Số tiền vừa đổi hoặc đã được ghi trả rồi. Tải lại trang để xem.',
  refunded: 'Khoản này đã trả lại người thuê. Hoàn tác lần trả lại trước.',
  not_found: 'Phần này không còn nữa, tải lại trang.',
  signed_out: 'Lâu rồi chưa dùng, mời đăng nhập lại.',
}

/** What happened and what to do, for the people who use the app. */
export function explain(error: ApiError): string {
  return (
    PROBLEMS[error.code] ??
    `Máy chủ đang lỗi, thử lại sau ít phút.${error.requestId ? ` Mã lỗi ${error.requestId}.` : ''}`
  )
}
