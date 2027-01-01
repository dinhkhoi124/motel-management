# Kế hoạch

## Đã dựng

| Phần | Cách làm |
| --- | --- |
| Repo | Một repo, `be` và `fe` có thư viện riêng. Nhánh `main` là bản chuẩn |
| BE | NestJS, kiểm tra biến môi trường khi khởi động, log JSON có che cookie, trang `/api/health` |
| Dữ liệu | PostgreSQL 17, TypeORM, migration viết tay. Hiện chỉ có bảng `ai_runs` ghi nhật ký gọi AI |
| FE | React, Tailwind với bộ màu và cỡ chữ của thiết kế, trang kiểm tra hệ thống |
| AI | Một cửa `AiService.write`, gọi OpenAI, tự dùng mẫu tin khi chưa có khóa, lỗi, hoặc AI viết sai số |
| Docker | `npm run dev` chạy đủ database, BE, FE |
| Máy chủ | Script cài bản mới tự quay về bản cũ khi lỗi, sao lưu có mã hóa, khôi phục |
| CI | Bốn việc chạy song song: BE, FE, môi trường lập trình, cài đặt máy chủ |

## Lộ trình

| Mốc | Nội dung | Xong khi |
| --- | --- | --- |
| M0 | Máy chủ, tên miền, HTTPS, theo dõi lỗi, nhận thử một khoản chuyển | Khoản chuyển thật hiện trên web, khôi phục được bản sao lưu |
| M1 | Đăng nhập, phân quyền, phòng, người thuê, hợp đồng, đơn giá | Nhập đủ phòng, tài khoản khác không đọc được |
| M2 | Chốt số, tính tiền, tạo hóa đơn | Khớp 100% một tháng sổ giấy |
| M3 | Gửi hóa đơn, tự gạch nợ, tiền mặt | Một tin ngân hàng gửi lại ba lần chỉ ghi một khoản |
| M4 | Cọc, trả phòng, thu chi, tạm trú, tổng quan | Số liệu khớp cách tính độc lập |
| M5 | AI nhắc nợ, bài đăng, tóm tắt tháng | Tin có số tiền lạ bị chặn |

M0 chờ máy chủ và tên miền. M1 chờ duyệt thiết kế.

## Để sau, có lý do

| Việc | Thêm khi |
| --- | --- |
| Thư viện định tuyến, lấy dữ liệu, bộ thành phần giao diện | Làm màn hình thật đầu tiên ở M1 |
| Test bằng trình duyệt (Playwright) | Có luồng đăng nhập ở M1 |
| Theo dõi lỗi (Sentry) và cảnh báo khi web sập hoặc sao lưu hỏng | Có máy chủ ở M0 |
| Mã yêu cầu trên màn hình lỗi để tra log | Có màn hình thật ở M1 |
| Ghi phiên bản prompt, bộ tình huống mẫu để so kết quả AI | Làm tính năng AI ở M5 |
| Cài web lên màn hình chính, nhập khi mất mạng | Làm chốt số ở M2 |
| Chatbot, `pgvector` | Luồng chính chạy ổn định |

## Cách làm việc một mình

Theo [ENGINEER.md](../ENGINEER.md). Lý do của các lựa chọn lớn nằm trong [sổ quyết định](quyet-dinh.md).
