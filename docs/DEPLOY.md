# Hướng dẫn triển khai (Render + MonsterASP.NET)

Mô hình: database SQL Server ở **MonsterASP.NET**, ba dịch vụ ở **Render** (vùng Frankfurt, gói Free), tất cả dựng từ file `render.yaml` ở thư mục gốc.

```
Trình duyệt ──> dacn-web (trang tĩnh) ──/api──> dacn-api (backend) ──> dacn-ml (ML service)
                                                       │
                                                       └──> Database MonsterASP.NET (remote access)
```

## 1. Database (MonsterASP.NET)

1. Tạo database MSSQL gói Free, vùng EU.
2. Mở **Manage > Remote access > Enabled**. Bấm **Test connection** phải ra OK.
3. Chuỗi kết nối dùng tên server công khai (có chữ `public`), KHÔNG dùng tên ở tab Local access:

```
Server=<ten>.public.databaseasp.net;Database=<ten>;User Id=<ten>;Password=<mat khau>;Encrypt=True;TrustServerCertificate=True;MultipleActiveResultSets=True
```

Mật khẩu nên dài, ngẫu nhiên, không chứa `;` `=` hay khoảng trắng.

## 2. Dựng dịch vụ trên Render

1. Render Dashboard > **New > Blueprint**, chọn repo `DACN-CNTT`, chọn nhánh chứa `render.yaml` (`develop` hoặc `main`).
2. Render đọc file và hỏi giá trị cho các biến đánh dấu `sync: false`:

| Dịch vụ | Biến | Giá trị |
|---|---|---|
| dacn-api | `ConnectionStrings__Default` | chuỗi kết nối ở mục 1 (có mật khẩu) |
| dacn-api | `Seed__AdminPassword` | mật khẩu tài khoản `admin` (mạnh, tự đặt) |
| dacn-api | `Seed__DemoPassword` | mật khẩu chung của tài khoản demo; để trống nếu không muốn nạp dữ liệu demo |
| dacn-api | `MlService__BaseUrl` | `https://dacn-ml.onrender.com` (xem lại tên miền thật trên Render) |
| dacn-api | `Cors__Origins__0` | `https://dacn-web.onrender.com` (xem lại tên miền thật) |
| dacn-web | `VITE_API_BASE` | `https://dacn-api.onrender.com/api` (xem lại tên miền thật) |

3. Nếu tên miền Render cấp khác (thêm hậu tố ngẫu nhiên), sửa lại ba giá trị địa chỉ ở bảng trên trong **Environment** của từng dịch vụ, rồi **Manual Deploy**. Riêng `VITE_API_BASE` được "đóng" vào bản build nên sau khi đổi phải deploy lại `dacn-web`.

## 3. Kiểm tra

- `https://<dacn-api>/api/health` trả `mlService: true` (và thông tin database).
- Mở `https://<dacn-web>`, đăng nhập `admin` bằng `Seed__AdminPassword`.
- Lần chạy đầu backend tự tạo bảng (migration) và nạp dữ liệu demo nên mất thêm 1-3 phút.

## 4. Lưu ý gói Free

- Dịch vụ ngủ sau 15 phút không có truy cập, lần gọi đầu mất khoảng 30-60 giây. Trước khi bảo vệ, mở sẵn trang vài phút.
- Render Free không giữ file: mô hình huấn luyện lại sẽ mất khi dịch vụ khởi động lại; mô hình ban đầu nằm sẵn trong image nên demo vẫn chạy.
- RAM 512 MB mỗi dịch vụ. Nếu ML service bị dừng vì thiếu RAM, xem tab Logs/Events trên Render.
- Mật khẩu và chuỗi kết nối chỉ nhập trên Render, không ghi vào file trong repo.
