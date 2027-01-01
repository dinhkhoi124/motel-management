# Vận hành máy chủ

Chưa có máy chủ nào được cài. Các bước dưới đây dùng khi đã có VPS và tên miền. Script đã được thử trong CI, riêng HTTPS, workflow `deploy` và chép sao lưu ra ngoài thì chưa.

## Chuẩn bị VPS

Ubuntu, RAM từ 2 GB. Trỏ tên miền về IP của VPS trước.

1. Cài [Docker Engine](https://docs.docker.com/engine/install/ubuntu/) và `gpg`. Cài thêm `rclone` nếu chép sao lưu ra ngoài.
2. Tạo tài khoản riêng cho deploy, thuộc nhóm `docker`, đăng nhập bằng khóa SSH. Tắt đăng nhập bằng mật khẩu.
3. Tường lửa chỉ mở cổng SSH, 80 và 443.
4. Tạo thư mục `/opt/motel` thuộc tài khoản đó.
5. Chép [.env.example](../infra/server/.env.example) thành `/opt/motel/.env`, điền giá trị, rồi `chmod 600`.

Giữ một bản `BACKUP_PASSPHRASE` ở ngoài máy chủ. Mất nó thì không đọc được bản sao lưu nào.

## Bật deploy trên GitHub

Trong Settings → Environments, tạo `production` với bốn secret:

| Secret | Giá trị |
| --- | --- |
| `VPS_HOST`, `VPS_USER` | Địa chỉ VPS và tài khoản deploy |
| `VPS_SSH_KEY` | Khóa SSH riêng dành cho deploy |
| `VPS_KNOWN_HOSTS` | Kết quả `ssh-keyscan <địa chỉ>`, so lại dấu vân tay với VPS |

Trong Settings → Secrets and variables → Actions → Variables, thêm `DEPLOY_ENABLED` = `true`. Sau đó vào Actions → deploy → Run workflow.

Mỗi lần deploy: chạy CI, build, sao lưu, chạy migration, khởi động bản mới. Bản mới không trả lời thì máy chủ tự quay về bản cũ. Migration không tự hoàn lại.

## Sao lưu

Chạy `crontab -e` trên VPS, sao lưu lúc 2 giờ sáng theo giờ máy chủ:

```cron
0 2 * * * cd /opt/motel && ./backup.sh >> backup.log 2>&1
```

Bản sao lưu giữ 14 ngày trong `/opt/motel/backups`. Điền `BACKUP_REMOTE` để có thêm một bản ở nơi khác, vì VPS hỏng thì mất luôn bản trên máy.

## Khôi phục

```sh
cd /opt/motel
./restore.sh backups/motel-20270101-020000.dump.gpg
```

Dữ liệu đang có không bị xóa, được đổi tên và giữ lại. Nên thử khôi phục mỗi quý.

## Xem lỗi

```sh
cd /opt/motel
export TAG=$(cat .release)
docker compose ps
docker compose logs --tail 100 api
```
