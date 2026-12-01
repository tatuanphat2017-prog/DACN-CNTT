# DACN-CNTT – Hệ thống hỗ trợ học tập & cảnh báo sinh viên có nguy cơ rớt môn

Đồ án chuyên ngành – Công nghệ phần mềm.

| Thành viên | Phụ trách |
|---|---|
| Phát | Backend (ASP.NET Core), Database (SQL Server), ML service, DevOps |
| Huy | Frontend (React) |

## Bản chạy thật (đã triển khai)

| Thành phần | Địa chỉ | Nơi chạy |
|---|---|---|
| Giao diện web | https://dacn-web.onrender.com | Render (trang tĩnh) |
| Backend API (Swagger) | https://dacn-api-8077.onrender.com | Render (Docker, Frankfurt) |
| ML service | https://dacn-ml.onrender.com/health | Render (Docker, Frankfurt) |
| Database | SQL Server trên MonsterASP.NET | Bật remote access, vùng EU |

Gói miễn phí nên backend và ML service **ngủ sau 15 phút không dùng**, lần mở đầu chờ 30–60 giây. Trước khi demo, mở `https://dacn-api-8077.onrender.com/api/health` để đánh thức cả hai. Mô hình huấn luyện lại bị mất khi ML service khởi động lại (không có đĩa lưu trữ), hệ thống tự quay về mô hình ban đầu. Cách dựng lại từ đầu: [docs/DEPLOY.md](docs/DEPLOY.md) (file `render.yaml` ở thư mục gốc).

## Kiến trúc

```
Frontend (React) ──► Backend (ASP.NET Core 10) ──► SQL Server 2022
                              │
                              └──► ML Service (Python FastAPI)
```

| Thư mục | Nội dung |
|---|---|
| `backend/` | ASP.NET Core Web API + EF Core |
| `ml-service/` | FastAPI phục vụ mô hình dự đoán |
| `frontend/` | React + TypeScript + Vite; hướng dẫn chạy tại [frontend/README.md](frontend/README.md) |
| `docs/` | Báo cáo, use case, ERD |

## Chạy toàn bộ hệ thống bằng Docker

Yêu cầu: Docker Desktop đang chạy.

1. Tạo file `.env` từ mẫu và đặt mật khẩu SQL Server:
   ```bash
   cp .env.example .env
   ```
2. Build và chạy:
   ```bash
   docker compose up -d --build
   ```
3. Kiểm tra:
   - Swagger: http://localhost:8080/swagger
   - Health: http://localhost:8080/api/health → `{"backend":true,"database":true,"mlService":true}`
   - ML service: http://localhost:8000/docs
   - Frontend: http://localhost:5173

Dừng hệ thống: `docker compose down` (dữ liệu DB vẫn giữ trong volume).

## Kết nối SQL Server bằng SSMS

- Server name: `127.0.0.1,1433` (không dùng `localhost` vì có thể bị phân giải sang IPv6 và bị từ chối)
- Authentication: SQL Server Authentication
- Login: `sa` – Password: giá trị `MSSQL_SA_PASSWORD` trong `.env`
- Tick **Trust server certificate**

## Đăng nhập & phân quyền (JWT)

- Lần chạy đầu tiên backend tự tạo tài khoản **admin** với mật khẩu `ADMIN_PASSWORD` trong `.env`.
- `POST /api/auth/login` với `{"username": "...", "password": "..."}` → trả về `accessToken` (hết hạn sau 8 giờ) và thông tin người dùng.
- Gọi API cần đăng nhập: gửi header `Authorization: Bearer <accessToken>`.
- `GET /api/auth/me` → thông tin người đang đăng nhập.
- Token chứa các claim `sub` (id), `name` (username), `role` (`Admin` | `Lecturer` | `Student`).
- Trên Swagger: gọi login, copy `accessToken`, bấm nút **Authorize** 🔒 và dán vào.
- Sai quá 10 lần/phút/IP → bị chặn tạm thời (HTTP 429).

Chạy backend bằng F5 (Visual Studio) cần đặt thêm 2 user-secrets (chạy trong `backend/DACN.Api`):

```bash
dotnet user-secrets set "Jwt:Key" "<chuỗi ngẫu nhiên ≥ 32 ký tự, giống JWT_KEY trong .env>"
dotnet user-secrets set "Seed:AdminPassword" "<giống ADMIN_PASSWORD trong .env>"
```

## API cho Frontend

- Swagger (xem và gọi thử): http://localhost:8080/swagger — nút **Authorize** để dán token.
- Bảng tóm tắt 68 endpoint và quyền của từng role: [docs/API.md](docs/API.md).
- Đặc tả OpenAPI: [docs/api/openapi.json](docs/api/openapi.json) (có thể dùng sinh kiểu TypeScript, ví dụ `npx openapi-typescript docs/api/openapi.json -o src/api/schema.d.ts`).
- Tất cả API đã có logic thật. Hình dạng dữ liệu giữ nguyên so với bản mock trước đó nên Frontend không phải sửa.
- Quyền theo dữ liệu: giảng viên chỉ thao tác lớp mình dạy, sinh viên chỉ xem dữ liệu của mình (sai trả **403**). Khóa tài khoản làm token cũ hết hiệu lực ngay.
- Đăng nhập sai quá **10 lần mỗi phút** từ một IP thì bị chặn tạm (**429**).

**Dữ liệu demo thật** (tự tạo lần chạy đầu khi đặt `DEMO_PASSWORD` trong `.env`): 6 giảng viên, 120 sinh viên, 16 môn, 12 phòng học (3 tòa × 4 lầu), 3 học kỳ (2 kỳ đã kết thúc có đủ điểm và kết quả qua/rớt, 1 kỳ hiện tại đang học giữa kỳ), 48 lớp, mỗi lớp đúng 40 sinh viên mã liên tiếp (lớp học nhóm SV001–SV040, SV041–SV080 hoặc SV081–SV120, không bỏ số), 1.920 lượt đăng ký, khoảng 24.300 lượt điểm danh. Mỗi sinh viên học 5–6 môn mỗi học kỳ và đủ 16 môn qua 3 học kỳ. Dữ liệu sinh bằng mô phỏng cố định (cùng một kết quả mỗi lần), tỷ lệ rớt khoảng 15%. Hai học kỳ đã kết thúc là lịch sử để huấn luyện mô hình ML.

| Role | Username | Mật khẩu |
|---|---|---|
| Admin | `admin` | `ADMIN_PASSWORD` |
| Giảng viên | `GV001` … `GV006` | `DEMO_PASSWORD` |
| Sinh viên | `SV001` … `SV120` | `DEMO_PASSWORD` |

> Dữ liệu demo chỉ được tạo khi database **chưa có lớp học phần nào**. Nếu database cũ đã có dữ liệu thử và muốn tạo lại dữ liệu demo mới: `docker compose down -v` (⚠️ xóa toàn bộ database dev trong Docker) rồi `docker compose up -d --build`.

## Cổng sinh viên và thống kê

| Chức năng | Endpoint | Role |
|---|---|---|
| Thời khóa biểu hằng tuần (môn, thứ, tiết, giờ, phòng, **tòa, lầu**) | `GET /api/students/me/timetable?semesterId=` | Student |
| Lịch học theo ngày (tuần này hoặc khoảng `from`–`to`) | `GET /api/students/me/schedule` | Student |
| Điểm thi cuối kỳ và lịch thi (ngày, giờ, phòng) | `GET /api/students/me/exams?semesterId=` | Student |
| Bảng điểm, GPA từng học kỳ, từng năm học và tích lũy | `GET /api/students/me/transcript` | Student |
| Hồ sơ cá nhân: xem, sửa email, số điện thoại, ngày sinh, địa chỉ | `GET`, `PUT /api/students/me/profile` | Student |
| Danh mục phòng học (tòa, lầu, sức chứa) | `GET/POST/PUT/DELETE /api/rooms` | đọc: mọi role; ghi: Admin |
| Xếp lịch học và lịch thi cho lớp | trường `schedule` của `POST/PUT /api/sections` | Admin |
| Xu hướng theo năm học, học kỳ (điểm TB, GPA TB, tỷ lệ đạt) | `GET /api/stats/trend` | Admin |
| Tổng quan một học kỳ (phân bố điểm, GPA, rủi ro; theo môn, theo lớp) | `GET /api/stats/overview?semesterId=` | Admin |

Quy ước: tiết 1 bắt đầu 07:00, mỗi tiết 45 phút, nghỉ 5 phút, tối đa 12 tiết/ngày; thứ 2–7 là 2–7, chủ nhật là 8. Năm học tính từ tháng 7 (học kỳ bắt đầu từ tháng 7 trở đi thuộc năm học `Y-(Y+1)`). Hệ thống chặn xếp trùng phòng hoặc trùng giảng viên cùng thứ, giao tiết (**409**).

## Luồng dự đoán nguy cơ rớt môn

1. Giảng viên điểm danh và nhập điểm giữa kỳ (`/api/sections/{id}/attendance`, `/grades`); backend tự tính điểm chuyên cần, điểm tổng, qua/rớt.
2. Giảng viên bấm dự đoán (`POST /api/sections/{id}/predict`): backend gửi 5 đặc trưng của từng sinh viên sang **ML service**, lưu xác suất rớt, mức rủi ro (Thấp/Trung bình/Cao) và các yếu tố chính (có lịch sử qua các lần dự đoán).
3. Sinh viên mức **Cao** tự nhận một cảnh báo do hệ thống gửi (không gửi lại trong 7 ngày); giảng viên cũng gửi cảnh báo thủ công được.
4. Dashboard đọc `risk-summary` và `risks`; sinh viên xem mức rủi ro, lý do và gợi ý ở `/api/students/me/risks`.
5. Admin huấn luyện lại bằng dữ liệu thật trong database (`POST /api/ml/retrain`, chạy nền), xem và đổi phiên bản mô hình (`/api/ml/models`).

Chi tiết ML service (thuật toán, API, cách chạy): [ml-service/README.md](ml-service/README.md). So sánh thuật toán và biểu đồ: [docs/ml/model_comparison.md](docs/ml/model_comparison.md).

## Kiểm thử

| Bộ test | Lệnh | Nội dung |
|---|---|---|
| Test đơn vị .NET (59) | `dotnet test backend/DACN.Tests` | công thức điểm, quy đổi GPA, nhãn và gợi ý rủi ro, quy ước tiết học và năm học |
| Test ML service (41) | `cd ml-service && pytest tests -q` | huấn luyện, dự đoán, giải thích, tính đơn điệu, khóa API |
| Test tích hợp API (487) | `python tests/api/test_*.py` (hệ thống đang chạy) | từng chức năng: đúng, sai, trùng, sai quyền; xem [tests/api/README.md](tests/api/README.md) |

**CI (GitHub Actions):** file [.github/workflows/ci.yml](.github/workflows/ci.yml) tự chạy mỗi khi push lên `main`, `develop`, các nhánh `feature/*`, `docs/*`, `fix/*` và khi mở Pull Request vào `main` hoặc `develop`: build và test .NET, pytest ML service, build frontend, rồi dựng cả hệ thống bằng Docker Compose và chạy toàn bộ test tích hợp API. Kết quả xem ở tab **Actions** trên GitHub.

## Database & migration (backend)

Thiết kế CSDL: [docs/ERD.md](docs/ERD.md). Bảng được tạo bằng EF Core Code First; backend tự áp dụng migration khi khởi động.

Sau khi sửa entity trong `backend/DACN.Api/Entities` hoặc `AppDbContext`, tạo migration mới (chạy trong thư mục `backend/`):

```bash
dotnet tool restore
dotnet ef migrations add <TenMigration> --project DACN.Api
dotnet ef database update --project DACN.Api
```

## Quy tắc Git

- `main`: bản ổn định, đang deploy. `develop`: bản tích hợp.
- Mỗi chức năng một nhánh tách từ `develop`: `feature/be-...`, `feature/fe-...`, sửa lỗi: `fix/...`.
- Làm xong tạo Pull Request vào `develop`, người còn lại review rồi mới merge. Không push thẳng lên `main`.
- Commit theo dạng `feat: ...`, `fix: ...`, `docs: ...`.
- Không commit file `.env` hay mật khẩu.
