# Quy ước

Repo công khai. Không đưa vào đây: tên, số điện thoại, số CCCD, số tài khoản, địa chỉ thật, khóa API, file `.env`.

## Kiến trúc

- BE chia ba lớp: controller → service → repository. Mỗi lớp chỉ gọi lớp kế tiếp. Module này chỉ gọi service của module khác. Linter chặn nếu sai.
- Logic nghiệp vụ nằm trong service, để chatbot sau này dùng lại được.
- Chỉ `be/src/modules/ai/openai.client.ts` biết nhà cung cấp AI là ai.
- Trình duyệt chỉ gọi BE, không gọi thẳng OpenAI hay ngân hàng.

## Dữ liệu

- Migration viết tay bằng SQL, có `up` và `down`. Không bật `synchronize`, không dùng `migration:generate`.
- Không sửa migration đã vào `main`, chỉ thêm cái mới.
- Migration phải chạy được với cả bản code trước đó, vì bản mới lỗi thì máy chủ quay về bản cũ.
- Đặt ràng buộc trong Postgres: khóa ngoại, `CHECK`, unique.

## Tiền

- Số nguyên VND. Không dùng số thực.
- Hàm tính tiền là hàm thuần, có test.
- Không xóa khoản thu. Hoàn tác bằng bút toán đảo.

## AI

- AI chỉ soạn nháp, người dùng đọc rồi mới gửi.
- Mọi lời gọi đi qua `AiService.write` và phải có mẫu tin thay thế. Số nào AI viết mà dữ liệu không có thì cả đoạn bị bỏ.
- Không gửi số điện thoại, CCCD, link hóa đơn cho AI. Không lưu nội dung gửi và nhận.

## Viết code

- Code, comment và commit bằng tiếng Anh. Tài liệu và chữ trên giao diện bằng tiếng Việt.
- Giao diện dùng tên màu và cỡ chữ trong `fe/src/styles.css`. Nút cao từ 48px, chữ từ 15px.
- Commit theo dạng `feat:`, `fix:`, `docs:`, `chore:`.
- Trước khi commit chạy `npm run check`. Sửa `infra/server` thì chạy thêm `build-test-images.sh` và `test.sh` trong đó.
