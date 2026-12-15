# Tài liệu API

> File này sinh tự động từ `docs/api/openapi.json` bằng `docs/tools/gen_api_doc.py`. Chi tiết dữ liệu gửi/nhận xem trên Swagger (`/swagger`) của backend.

**68 endpoint**, tất cả đã có logic thật (dùng dữ liệu trong database).

## Quy ước chung

- **Đăng nhập:** `POST /api/auth/login` → lấy `accessToken`, gửi kèm mọi request cần đăng nhập: `Authorization: Bearer <accessToken>`.
- **Role:** `Admin`, `Lecturer`, `Student` (chữ, không phải số). Sai role trả **403**, chưa đăng nhập hoặc token hết hạn trả **401**.
- **Enum dạng chữ:** `RiskLevel` = `Low` | `Medium` | `High`; `AttendanceStatus` = `Present` | `Absent` | `Late` | `Excused`.
- **Phân trang:** `?page=1&pageSize=20`, kết quả `{ items, page, pageSize, totalItems }`.
- **Ngày:** `DateOnly` dạng `yyyy-MM-dd`; thời gian là UTC dạng ISO 8601.
- **Lỗi:** 400 (dữ liệu sai, kèm chi tiết từng trường), 403 (không đủ quyền với dữ liệu đó, ví dụ giảng viên xem lớp của người khác), 404 (không tìm thấy), 409 (trùng hoặc còn dữ liệu liên quan), 429 (đăng nhập quá 10 lần/phút), 503 (ML service không khả dụng).
- **Mức rủi ro:** `Low` xác suất rớt < 0.3, `Medium` 0.3–0.6, `High` > 0.6.

## Đăng nhập

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `POST` | `/api/auth/change-password` | Mọi role | Đổi mật khẩu của chính mình. Sai mật khẩu hiện tại trả 400. |
| `POST` | `/api/auth/login` | Công khai | Đăng nhập bằng username (MSSV / mã GV / admin) và mật khẩu, trả về JWT. |
| `GET` | `/api/auth/me` | Mọi role | Thông tin người đang đăng nhập (cần gửi kèm token). |

## Quản trị: tài khoản

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/users` | Admin | Danh sách người dùng, lọc theo role và từ khóa (username, họ tên hoặc email), có phân trang. |
| `POST` | `/api/users` | Admin | Tạo tài khoản. Role = Student phải có Student, Role = Lecturer phải có Lecturer. Username, email, mã sinh viên, mã giảng viên trùng trả 409. |
| `GET` | `/api/users/{id}` | Admin | Chi tiết một người dùng, kèm hồ sơ sinh viên hoặc giảng viên. |
| `PUT` | `/api/users/{id}` | Admin | Sửa thông tin. Muốn khóa tài khoản thì đặt IsActive = false (không xóa dòng dữ liệu để giữ lịch sử). Không tự khóa chính mình và không khóa admin cuối cùng. Username không đổi được. |
| `POST` | `/api/users/{id}/reset-password` | Admin | Đặt lại mật khẩu cho người dùng (Admin đặt mật khẩu mới thay họ). |
| `DELETE` | `/api/users/{id}` | Admin | Xóa tài khoản giảng viên hoặc sinh viên chưa có dữ liệu học tập (tạo nhầm, tạo thử). Sinh viên đã đăng ký lớp, giảng viên đã có lớp hoặc đã gửi cảnh báo trả 409 (hãy khóa tài khoản thay vì xóa). Không xóa chính mình hoặc tài khoản quản trị (400). |

## Quản trị: sinh viên, giảng viên

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/lecturers` | Admin | Danh sách giảng viên đang hoạt động. |
| `GET` | `/api/students` | Admin | Danh sách sinh viên đang hoạt động, tìm theo mã hoặc họ tên, có phân trang. |

## Danh mục: khoa

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/departments` | Mọi role | Danh sách khoa. |
| `POST` | `/api/departments` | Admin | Thêm khoa. Mã khoa trùng trả 409. |
| `PUT` | `/api/departments/{id}` | Admin | Sửa khoa. |
| `DELETE` | `/api/departments/{id}` | Admin | Xóa khoa. Còn môn học, sinh viên hoặc giảng viên thuộc khoa thì trả 409. |

## Danh mục: môn học

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/courses` | Mọi role | Danh sách môn học, lọc theo khoa và từ khóa (mã hoặc tên), có phân trang. |
| `POST` | `/api/courses` | Admin | Thêm môn học. Mã môn trùng trả 409, khoa không tồn tại trả 400. |
| `PUT` | `/api/courses/{id}` | Admin | Sửa môn học. |
| `DELETE` | `/api/courses/{id}` | Admin | Xóa môn học. Môn đã mở lớp thì trả 409. |

## Danh mục: học kỳ

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/semesters` | Mọi role | Danh sách học kỳ, mới nhất trước. |
| `POST` | `/api/semesters` | Admin | Thêm học kỳ. Ngày kết thúc phải sau ngày bắt đầu. Đặt IsCurrent = true sẽ tự bỏ cờ của học kỳ khác. |
| `GET` | `/api/semesters/current` | Mọi role | Học kỳ hiện tại (IsCurrent = true). Chưa đặt học kỳ nào thì trả 404. |
| `PUT` | `/api/semesters/{id}` | Admin | Sửa học kỳ. |
| `DELETE` | `/api/semesters/{id}` | Admin | Xóa học kỳ. Học kỳ đã mở lớp thì trả 409. |

## Lớp học phần

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/sections` | Mọi role | Danh sách lớp học phần, lọc theo học kỳ, môn học, có phân trang. Học kỳ mới nhất trước. |
| `POST` | `/api/sections` | Admin | Mở lớp học phần. Tổng 4 trọng số phải bằng 1. Mã lớp trùng trả 409; môn, học kỳ, giảng viên, phòng không tồn tại trả 400. Lịch học không bắt buộc: `schedule.meetings` là danh sách các buổi học hằng tuần, mỗi phần tử `{weekday 2..8, startPeriod 1..12, periodCount, roomId}` (một lớp có thể học nhiều thứ, tối đa 7 buổi/tuần; hai buổi cùng lớp giao nhau trả 400). Lịch thi: `examDate`, `examStartTime`, `examRoomId`. Trùng phòng hoặc trùng giảng viên cùng học kỳ, cùng thứ, giao tiết trả 409. Phản hồi trả `schedule.meetings[]` kèm giờ, phòng, tòa, lầu. |
| `GET` | `/api/sections/{id}` | Mọi role | Chi tiết một lớp học phần, kèm trọng số điểm. Giảng viên chỉ xem lớp mình dạy, sinh viên chỉ xem lớp mình học (sai trả 403). |
| `PUT` | `/api/sections/{id}` | Admin | Sửa lớp học phần (thay toàn bộ: Schedule bỏ trống hoặc `meetings` rỗng nghĩa là xóa lịch học, thay `meetings` là thay toàn bộ các buổi học). Không giảm tổng số buổi xuống thấp hơn số buổi đã điểm danh. Trùng phòng hoặc trùng giảng viên trả 409. |
| `DELETE` | `/api/sections/{id}` | Admin | Xóa lớp học phần. Lớp còn sinh viên đăng ký thì trả 409 (xóa hết sinh viên khỏi lớp trước). Các buổi điểm danh còn sót được xóa theo. |
| `GET` | `/api/sections/{id}/students` | Admin hoặc Lecturer | Danh sách sinh viên trong lớp (kèm EnrollmentId, dùng cho điểm danh, điểm và cảnh báo). Giảng viên chỉ xem lớp mình dạy. |
| `POST` | `/api/sections/{id}/students` | Admin | Thêm sinh viên vào lớp. Sinh viên đã có trong lớp được bỏ qua, không báo lỗi. Id không tồn tại hoặc bị khóa trả 400. PriorGpa của từng sinh viên được tính tự động từ các học kỳ đã kết thúc trước học kỳ của lớp. |
| `DELETE` | `/api/sections/{id}/students/{enrollmentId}` | Admin | Xóa sinh viên khỏi lớp (xóa luôn điểm danh, điểm, dự đoán rủi ro, cảnh báo của sinh viên trong lớp). |

## Đề nghị thêm sinh viên vào lớp

Giảng viên gửi thông tin sinh viên, Admin duyệt hoặc từ chối.

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/enrollment-requests` | Admin hoặc Lecturer | Danh sách đề nghị, lọc theo `status` (Pending, Approved, Rejected) và `sectionId`. Giảng viên chỉ thấy đề nghị của lớp mình dạy. |
| `POST` | `/api/enrollment-requests` | Admin hoặc Lecturer | Gửi đề nghị (sectionId, studentCode, fullName, email, className, enrollmentYear). Chưa tạo tài khoản. Trả 409 nếu học kỳ đã kết thúc, sinh viên đã trong lớp hoặc đã có đề nghị đang chờ. |
| `POST` | `/api/enrollment-requests/{id}/approve` | Admin | Duyệt. Sinh viên chưa có tài khoản thì tạo (username = mã sinh viên, mật khẩu ban đầu `123456789`, đổi bằng cấu hình `Requests:InitialPassword`) rồi thêm vào lớp; đã có thì chỉ thêm vào lớp. |
| `POST` | `/api/enrollment-requests/{id}/reject` | Admin | Từ chối, bắt buộc có `reason`. |

## Nhập Excel

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `POST` | `/api/import/students` | Admin | Nhập danh sách sinh viên từ file .xlsx (gửi dạng multipart/form-data, field tên "file", tối đa 5MB và 500 dòng). Dòng đầu là tiêu đề, cột bắt buộc: MSSV, Họ tên, Mã khoa, Lớp, Năm nhập học (cột Email tùy chọn). Mỗi dòng tạo một tài khoản sinh viên với username = MSSV. Mật khẩu ban đầu là cấu hình Import:DefaultPassword, nếu không cấu hình thì bằng chính MSSV (nên đổi sau). Dòng lỗi được báo trong Errors, các dòng đúng vẫn được tạo. |

## Điểm danh

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/sections/{sectionId}/attendance` | Admin hoặc Lecturer | Tóm tắt tất cả các buổi của lớp (đủ TotalSessions buổi, buổi chưa điểm danh có Date = null). |
| `GET` | `/api/sections/{sectionId}/attendance/{sessionNo}` | Admin hoặc Lecturer | Bảng điểm danh của một buổi: mỗi sinh viên một trạng thái (Present, Absent, Late, Excused). Buổi chưa điểm danh mặc định tất cả Present. |
| `PUT` | `/api/sections/{sectionId}/attendance/{sessionNo}` | Lecturer | Lưu điểm danh một buổi (tạo mới hoặc ghi đè). Sinh viên không có trong Marks được ghi mặc định Present. Backend tự tính lại AttendanceScore, TotalScore, IsPassed của cả lớp. Trả 400 nếu có EnrollmentId không thuộc lớp hoặc trùng nhau; 404 nếu số buổi ngoài khoảng 1 đến TotalSessions. |

## Điểm

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/sections/{sectionId}/grades` | Admin hoặc Lecturer | Bảng điểm cả lớp. AttendanceScore, TotalScore, IsPassed do backend tính, chỉ đọc. |
| `PUT` | `/api/sections/{sectionId}/grades` | Lecturer | Lưu điểm bài tập, giữa kỳ, cuối kỳ cho nhiều sinh viên cùng lúc. Điểm trong khoảng 0–10 (sai trả 400); điểm null nghĩa là giữ nguyên. Có đủ điểm thì backend tự tính TotalScore và IsPassed. Trả 400 nếu EnrollmentId không thuộc lớp hoặc trùng nhau. Trả về bảng điểm đã cập nhật. |

## Rủi ro (ML)

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/enrollments/{enrollmentId}/risk-history` | Admin hoặc Lecturer | Lịch sử dự đoán của một sinh viên trong lớp (theo EnrollmentId), cũ trước mới sau, dùng vẽ biểu đồ xu hướng. |
| `POST` | `/api/sections/{sectionId}/predict` | Lecturer | Chạy dự đoán cho cả lớp (gọi ML service, lưu kết quả, giữ lịch sử). Sinh viên ra mức High được hệ thống tự gửi cảnh báo (không gửi lại nếu đã có cảnh báo tự động trong 7 ngày). Trả về tổng hợp số sinh viên theo từng mức rủi ro. **Không cần đủ điểm**: sinh viên chưa có điểm bài tập, giữa kỳ hoặc chưa có GPA các kỳ trước vẫn được dự đoán bằng dữ liệu hiện có (mô hình được huấn luyện cho cả các trường hợp thiếu điểm); kết quả ghi rõ đang thiếu gì ở `missingInputs`. Chỉ cần lớp có sinh viên và đã điểm danh ít nhất một buổi, nếu không trả 400; 503 nếu ML service không khả dụng. |
| `GET` | `/api/sections/{sectionId}/risk-summary` | Admin hoặc Lecturer | Tổng hợp số sinh viên theo mức rủi ro của lớp (dùng vẽ biểu đồ dashboard), tính trên kết quả dự đoán mới nhất của từng sinh viên. |
| `GET` | `/api/sections/{sectionId}/risks` | Admin hoặc Lecturer | Kết quả dự đoán mới nhất của từng sinh viên trong lớp, lọc theo mức rủi ro, sắp xếp xác suất giảm dần. Lớp chưa từng dự đoán thì trả danh sách rỗng (gọi POST predict trước). Mỗi dòng có `missingInputs`: các đầu vào chưa có lúc dự đoán (`assignment_score`, `midterm_score`, `prior_gpa`), rỗng nghĩa là đủ dữ liệu. |

## Cổng giảng viên

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/lecturers/me/timetable` | Lecturer | Lịch dạy hằng tuần của một học kỳ: môn, thứ, tiết, giờ, phòng, tòa, lầu, sĩ số, số tín chỉ và lịch thi. Sắp theo thứ rồi tiết. Không truyền semesterId thì lấy học kỳ hiện tại (nếu giảng viên không dạy học kỳ đó thì lấy học kỳ gần nhất có lớp); semesterId không tồn tại trả 404. Lớp chưa xếp lịch không nằm trong `items` mà được đếm ở `unscheduledCount`. |
| `GET` | `/api/lecturers/me/schedule` | Lecturer | Lịch dạy theo ngày trong khoảng from..to (mặc định tuần hiện tại, thứ hai đến chủ nhật; tối đa 92 ngày, quá thì 400). Mỗi dòng là một buổi dạy cụ thể với số buổi (`sessionNo`/`totalSessions`) của lớp trong học kỳ. Chỉ tính các ngày nằm trong học kỳ và không vượt tổng số buổi của lớp. |

## Cảnh báo

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/sections/{sectionId}/warnings` | Admin hoặc Lecturer | Các cảnh báo trong một lớp (của giảng viên và của hệ thống), mới nhất trước. |
| `POST` | `/api/warnings` | Lecturer | Giảng viên gửi cảnh báo cho một sinh viên (theo EnrollmentId trong lớp mình dạy). Nội dung tối đa 1000 ký tự. |
| `GET` | `/api/warnings/me` | Student | Cảnh báo của chính sinh viên đang đăng nhập, mới nhất trước. |
| `GET` | `/api/warnings/me/unread-count` | Student | Số cảnh báo chưa đọc của sinh viên (hiện trên chuông thông báo). |
| `PUT` | `/api/warnings/{id}/read` | Student | Sinh viên đánh dấu một cảnh báo của mình là đã đọc (gọi lại nhiều lần không sao). Cảnh báo của người khác trả 404. |

## Cổng sinh viên

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/students/me/exams` | Student | Điểm thi cuối kỳ và lịch thi (ngày, giờ, phòng, tòa, lầu) của từng lớp. Lọc theo semesterId nếu muốn; mặc định tất cả học kỳ, mới nhất trước. |
| `GET` | `/api/students/me/risks` | Student | Mức rủi ro của sinh viên ở từng lớp (kết quả dự đoán mới nhất), kèm các yếu tố chính và gợi ý cải thiện. Xác suất cao trước. Lớp chưa được dự đoán thì không có trong danh sách. Có `missingInputs` như bên giảng viên để giao diện ghi chú "dự đoán dựa trên dữ liệu hiện có". |
| `POST` | `/api/students/me/sections/{sectionId}/predict` | Student | Sinh viên tự dự đoán nguy cơ rớt của mình trong một lớp, không cần giảng viên chạy trước và **không cần có đủ điểm**: dùng chuyên cần và các điểm đã có, điểm nào chưa có thì bỏ qua (ghi ở `missingInputs`). Trả về như một phần tử của `me/risks`. Kết quả được lưu vào lịch sử nhưng không tự gửi cảnh báo. 404 nếu không đăng ký lớp; 409 nếu môn đã có kết quả cuối kỳ; 400 nếu lớp chưa điểm danh buổi nào; 503 nếu ML service không khả dụng. |
| `GET` | `/api/students/me/schedule` | Student | Lịch học theo ngày trong khoảng from..to (mặc định tuần hiện tại, thứ hai đến chủ nhật; tối đa 92 ngày). Mỗi dòng là một buổi học cụ thể với số buổi (SessionNo) của lớp trong học kỳ. Chỉ tính các ngày nằm trong học kỳ và không vượt tổng số buổi của lớp. |
| `GET` | `/api/students/me/sections` | Student | Các lớp sinh viên đang học (mới nhất trước), kèm số buổi vắng, điểm tổng, mức rủi ro hiện tại và `isFinished` (môn đã có kết quả cuối kỳ). |
| `GET` | `/api/students/me/sections/{sectionId}` | Student | Chi tiết một lớp của sinh viên: các điểm thành phần, trọng số, lịch sử điểm danh. Lớp không đăng ký trả 404. |
| `GET` | `/api/students/me/timetable` | Student | Thời khóa biểu hằng tuần của một học kỳ: môn, giảng viên, thứ, tiết, giờ học, phòng, tòa, lầu. Sắp theo thứ rồi tiết. Không truyền semesterId thì lấy học kỳ hiện tại (nếu sinh viên không học học kỳ đó thì lấy học kỳ gần nhất có đăng ký). Lớp chưa xếp lịch không có trong danh sách. |
| `GET` | `/api/students/me/transcript` | Student | Bảng điểm toàn khóa: điểm thành phần và điểm tổng từng môn (kèm điểm quy đổi thang 4), GPA từng học kỳ, GPA từng năm học và GPA tích lũy. GPA tính theo tín chỉ; môn không đạt tính 0; môn đang học (chưa có kết quả) không tính vào GPA. |
| `GET` | `/api/students/me/profile` | Student | Hồ sơ của chính sinh viên: mã số, họ tên, khoa, lớp, khóa nhập học (chỉ xem) và email, số điện thoại, ngày sinh, địa chỉ (được sửa). |
| `PUT` | `/api/students/me/profile` | Student | Sinh viên tự cập nhật email, số điện thoại, ngày sinh, địa chỉ; gửi null hoặc rỗng để xóa. Email đúng định dạng, trùng tài khoản khác trả 409; số điện thoại 8–15 chữ số (có thể bắt đầu bằng +); ngày sinh trong quá khứ, từ 15 tuổi trở lên, không trước 1950; địa chỉ tối đa 300 ký tự. Sai dữ liệu trả 400. |

## Mô hình ML

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/ml/models` | Admin | Danh sách các phiên bản mô hình và độ chính xác (Accuracy, Precision, Recall, F1, ROC-AUC), mới nhất trước. Tự đồng bộ từ ML service; nếu ML service không khả dụng thì trả dữ liệu đã lưu trong database. |
| `POST` | `/api/ml/models/{id}/activate` | Admin | Chuyển sang dùng một phiên bản mô hình đã lưu. Trả 404 nếu không có phiên bản đó, 503 nếu ML service không khả dụng. |
| `POST` | `/api/ml/retrain` | Admin | Yêu cầu huấn luyện lại mô hình bằng dữ liệu thật trong database. Chạy nền, trả 202 ngay; theo dõi ở GET /api/ml/retrain/status, phiên bản mới xuất hiện trong GET /api/ml/models. Mô hình mới được dùng ngay nếu ROC-AUC không kém mô hình hiện tại quá 0.01. Đang huấn luyện thì trả 409. |
| `GET` | `/api/ml/retrain/status` | Admin | Trạng thái lần huấn luyện lại gần nhất (Idle, Running, Succeeded, Failed) kèm thông báo kết quả. |
| `GET` | `/api/ml/training-data` | Admin | Dữ liệu huấn luyện lấy từ các đăng ký đã có kết quả cuối kỳ: đặc trưng chụp ở giữa kỳ và nhãn Failed. Không chứa thông tin định danh sinh viên (chỉ EnrollmentId). Script ml-service/scripts/export_training_data.py dùng API này. |

## Kiểm tra hệ thống

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/health` | Công khai | Kiểm tra backend, database và ML service có kết nối được không. |

## Rooms

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/rooms` | Mọi role | Danh sách phòng học, sắp theo tòa, lầu, mã phòng. Lọc theo tòa bằng building. |
| `POST` | `/api/rooms` | Admin | Thêm phòng học. Mã phòng trùng trả 409. |
| `PUT` | `/api/rooms/{id}` | Admin | Sửa phòng học. |
| `DELETE` | `/api/rooms/{id}` | Admin | Xóa phòng học. Phòng đang được dùng cho lịch học hoặc lịch thi của lớp nào thì trả 409. |

## Stats

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/api/stats/overview` | Admin | Tổng quan chi tiết một học kỳ: số liệu chung, phân bố điểm tổng, phân bố xếp loại GPA của sinh viên, phân bố mức rủi ro (theo dự đoán mới nhất), thống kê theo môn (điểm trung bình, tỷ lệ đạt, số sinh viên rủi ro) và theo lớp sinh hoạt. Không truyền semesterId thì lấy học kỳ hiện tại (không có thì lấy học kỳ mới nhất). Học kỳ không tồn tại trả 404. |
| `GET` | `/api/stats/trend` | Admin | Xu hướng qua các năm học: mỗi năm có số liệu gộp và danh sách học kỳ (điểm trung bình, GPA trung bình của sinh viên, tỷ lệ đạt). Năm học mới nhất trước. Chỉ các đăng ký đã có kết quả cuối mới được tính điểm, GPA và tỷ lệ đạt. |
