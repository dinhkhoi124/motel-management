# Quản lý nhà trọ

[![ci](https://github.com/dinhkhoi124/motel-management/actions/workflows/ci.yml/badge.svg)](https://github.com/dinhkhoi124/motel-management/actions/workflows/ci.yml)

Web giúp chủ nhà trọ chốt số điện nước, tạo và gửi hóa đơn, biết phòng nào đã đóng tiền. Dùng trên điện thoại và máy tính.

**Hiện trạng:** mới có khung. Web chỉ có một trang kiểm tra máy chủ, cơ sở dữ liệu và AI. Chưa có đăng nhập và chức năng nghiệp vụ. Việc tiếp theo nằm trong [lộ trình](docs/ke-hoach.md).

## Chạy trên máy

Cần [Docker](https://docs.docker.com/get-docker/) và Node.js 24.

```sh
git clone https://github.com/dinhkhoi124/motel-management.git
cd motel-management
npm run dev
```

Mở http://localhost:5370. Sửa code trong `be/src` hoặc `fe/src` thì web tự cập nhật. Dừng bằng `npm run stop`, dữ liệu vẫn còn.

| Dịch vụ | Địa chỉ |
| --- | --- |
| Web | http://localhost:5370 |
| API | http://localhost:8370/api/health |
| PostgreSQL | `localhost:5437`, tài khoản, mật khẩu và tên database đều là `motel` |

Muốn bật AI: chép `infra/.env.example` thành `infra/.env`, điền `OPENAI_API_KEY` và `OPENAI_MODEL`, rồi chạy lại. Không có khóa thì web dùng mẫu tin có sẵn.

## Kiểm tra code

```sh
npm run setup   # một lần, cài thư viện
npm run db      # test của BE cần PostgreSQL
npm run check   # lint, kiểm tra kiểu và test cho cả BE và FE
```

Sau khi đổi thư viện, chạy `npm run dev` lại để Docker cài theo.

## Cấu trúc

| Thư mục | Nội dung |
| --- | --- |
| `be/` | API: NestJS, TypeORM, PostgreSQL. AI nằm trong `be/src/modules/ai` |
| `fe/` | Giao diện: React, Vite, Tailwind. Màu và cỡ chữ ở `fe/src/styles.css` |
| `infra/` | Docker cho máy lập trình và máy chủ, script cài bản mới, sao lưu, khôi phục |
| `.github/` | CI, deploy, cập nhật thư viện hằng tháng |
| `docs/` | [Kế hoạch và lộ trình](docs/ke-hoach.md), [vận hành máy chủ](docs/van-hanh.md), [sổ quyết định](docs/quyet-dinh.md) |

Quy định kỹ thuật và quy trình: [ENGINEER.md](ENGINEER.md).

## Đổi cấu trúc dữ liệu

```sh
cd be
npm run migration:new -- src/database/migrations/ten-thay-doi
```

Viết SQL vào cả `up` và `down`, sửa entity cho khớp, rồi chạy `npm test`. Test sẽ báo nếu entity lệch với bảng hoặc `down` không hoàn lại được.

`npm run dev` tự áp migration mới khi khởi động.
