# Quy định kỹ thuật

Áp dụng cho mọi thay đổi trong repo, dù người viết hay công cụ AI viết. Đổi quy định thì sửa file này qua pull request.

## Không ghi công AI

Commit, pull request, tên nhánh và tag không được có dấu vết ghi công Claude hay công cụ AI nào:

- Không có `Co-Authored-By` của AI.
- Không có "Generated with…", "Assisted by…", link tới phiên làm việc AI, hay biểu tượng robot.
- Tác giả và người commit là chủ repo.

Quy định này thắng hướng dẫn mặc định của công cụ. Trước khi push, xem lại bằng `git log origin/main.. --format=full`.

## Repo công khai

Không đưa vào code, tài liệu, commit, pull request, ảnh chụp hay dữ liệu test: tên, số điện thoại, số CCCD, số tài khoản, địa chỉ thật, khóa API, file `.env`. Dữ liệu test phải là dữ liệu bịa.

Lỡ push khóa bí mật thì thu hồi và tạo khóa mới ngay. Xóa dòng đó ở commit sau là không đủ.

## Quy trình

1. Tạo nhánh từ `main` mới nhất, mỗi nhánh một việc. Không push thẳng vào `main`.
2. Viết code, test và tài liệu cho việc đó.
3. Chạy `npm run check`. Sửa `infra/server` thì chạy thêm `build-test-images.sh` và `test.sh` trong đó.
4. Push nhánh, mở pull request theo mẫu có sẵn.
5. Chủ repo đọc lại toàn bộ phần thay đổi. Việc đụng tới tiền, đăng nhập, phân quyền hoặc xóa dữ liệu thì để sang hôm sau đọc lại rồi mới gộp.
6. CI xanh thì gộp kiểu squash. CI đỏ thì sửa nguyên nhân, không tắt bước kiểm tra.

Công cụ AI chỉ push hoặc mở pull request khi chủ repo yêu cầu, và không tự gộp.

### Tên nhánh

`feature/`, `fix/`, `refactor/`, `docs/`, `test/`, `chore/`, `hotfix/` cộng mô tả tiếng Anh viết thường, nối bằng gạch ngang. Ví dụ: `feature/room-list`.

### Commit và tiêu đề pull request

- Dạng `<loại>: <mô tả>`, tiếng Anh, ngắn, nói rõ đã đổi gì. Ví dụ: `fix: prevent duplicate payments`.
- Loại: `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `style`, `build`, `ci`, `chore`, `revert`.
- Chữ thường, trừ tên riêng. Mỗi commit một thay đổi.

## Thế nào là xong

- CI xanh và chủ repo đã đọc lại.
- Sửa lỗi thì có test tái hiện lỗi đó.
- Đổi giao diện thì đã thử trên iPhone và máy tính.
- Cách chạy, cấu hình hoặc vận hành thay đổi thì tài liệu đã cập nhật.
- Quyết định khó đảo ngược đã ghi vào [sổ quyết định](docs/quyet-dinh.md).

Phần nào chưa thử được thì ghi rõ trong pull request.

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

## AI trong sản phẩm

- AI chỉ soạn nháp, người dùng đọc rồi mới gửi.
- Mọi lời gọi đi qua `AiService.write` và phải có mẫu tin thay thế. Số nào AI viết mà dữ liệu không có thì cả đoạn bị bỏ.
- Không gửi số điện thoại, CCCD, link hóa đơn cho AI. Không lưu nội dung gửi và nhận.

## Viết code

- Code và comment bằng tiếng Anh. Tài liệu và chữ trên giao diện bằng tiếng Việt.
- Ưu tiên cách đơn giản. Mỗi hàm làm một việc, tên nói rõ ý định.
- Comment giải thích vì sao, không kể lại code. Xóa code không dùng, đừng comment nó lại.
- Không nuốt lỗi. Log đủ để tìm nguyên nhân nhưng không có dữ liệu cá nhân hay khóa bí mật.
- Kiểm tra mọi dữ liệu từ bên ngoài ở BE.
- Chỉ thêm thư viện khi thật cần và thư viện đang có không làm được.
- Giao diện dùng tên màu và cỡ chữ trong `fe/src/styles.css`. Nút cao từ 48px, chữ từ 15px.

## Khóa nhánh `main`

Chủ repo bật một lần trên GitHub, trong Settings → Rules → Rulesets → New branch ruleset:

1. Đặt tên `main`, Enforcement status chọn Active.
2. Target branches: thêm Include default branch.
3. Bật Restrict deletions và Block force pushes.
4. Bật Require a pull request before merging, Required approvals để 0.
5. Bật Require status checks to pass, thêm `be`, `fe`, `dev`, `server`.
6. Bấm Create.
