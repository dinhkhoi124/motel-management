# Sổ quyết định

Ghi những lựa chọn khó đảo ngược hoặc dễ quên lý do. Mục mới thêm lên đầu. Đổi ý thì thêm mục mới và ghi "thay cho mục…", không xóa mục cũ.

Mẫu:

```md
## YYYY-MM-DD: Tên quyết định

- **Chọn:** …
- **Vì:** …
- **Đổi lại:** …
```

## 2027-01-01: Chỉ dùng nhánh `main` và các nhánh ngắn

- **Chọn:** không có nhánh `dev` hay môi trường staging.
- **Vì:** một người làm, thêm nhánh trung gian chỉ thêm việc gộp.
- **Đổi lại:** CI phải chặn được lỗi trước khi vào `main`.

## 2027-01-01: PostgreSQL tự quản, không dùng Supabase

- **Chọn:** PostgreSQL, NestJS, TypeORM, migration viết tay.
- **Vì:** kiểm soát được cấu trúc dữ liệu và không phụ thuộc một nền tảng.
- **Đổi lại:** tự lo đăng nhập, sao lưu và cập nhật máy chủ.

## 2027-01-01: AI chỉ soạn nháp

- **Chọn:** OpenAI sau một lớp riêng, luôn có mẫu tin thay thế.
- **Vì:** AI có thể viết sai số tiền, và web vẫn phải chạy khi AI lỗi.
- **Đổi lại:** người dùng phải đọc lại trước khi gửi.

## 2027-01-01: Deploy bằng tay

- **Chọn:** tự bấm chạy deploy trên GitHub, bản mới lỗi thì quay về bản cũ.
- **Vì:** chọn được lúc cài, tránh giờ đang dùng.
- **Đổi lại:** gộp code xong chưa có nghĩa là web đã cập nhật.
