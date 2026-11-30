"""Test hồ sơ cá nhân của sinh viên: xem, sửa thông tin liên hệ, kiểm tra dữ liệu nhập, trùng email, phân quyền.

Chạy: python tests/api/test_student_profile.py   (cần dữ liệu demo)
"""
import time
from datetime import date, timedelta

from apitest_lib import *

RUN = str(int(time.time()))[-6:]
sv1 = login("SV001", ENV["DEMO_PASSWORD"])
sv2 = login("SV002", ENV["DEMO_PASSWORD"])
gv = login("GV001", ENV["DEMO_PASSWORD"])
admin = login("admin", ENV["ADMIN_PASSWORD"])
assert sv1 and sv2 and gv and admin, "Không đăng nhập được các tài khoản demo"

print("== Xem hồ sơ ==")
st, p, _ = call("GET", "/students/me/profile", token=sv1)
check("Sinh viên xem hồ sơ của mình → 200", 200, st)
check("Có MSSV, họ tên, khoa, lớp, khóa", True, all(p.get(k) for k in ("studentCode", "fullName", "departmentName", "className", "enrollmentYear")))
check("MSSV đúng", "SV001", p["studentCode"])
check("Giảng viên xem hồ sơ sinh viên → 403", 403, call("GET", "/students/me/profile", token=gv)[0])
check("Admin xem hồ sơ sinh viên → 403", 403, call("GET", "/students/me/profile", token=admin)[0])
check("Không đăng nhập → 401", 401, call("GET", "/students/me/profile")[0])

print("== Sửa thông tin liên hệ ==")
email = f"sv001.{RUN}@example.com"
dob = (date.today() - timedelta(days=365 * 20)).isoformat()
body = {"email": email, "phoneNumber": "0901 234 567", "dateOfBirth": dob, "address": "12 Nguyễn Huệ, Quận 1, TP.HCM"}
st, saved, _ = call("PUT", "/students/me/profile", body, sv1)
check("Cập nhật hợp lệ → 200", 200, st)
check("Email được lưu", email, saved.get("email"))
check("Số điện thoại được lưu", "0901 234 567", saved.get("phoneNumber"))
check("Ngày sinh được lưu", dob, saved.get("dateOfBirth"))
check("Địa chỉ được lưu", "12 Nguyễn Huệ, Quận 1, TP.HCM", saved.get("address"))
st, again, _ = call("GET", "/students/me/profile", token=sv1)
check("Đọc lại thấy đúng dữ liệu vừa lưu", (email, "0901 234 567", dob), (again["email"], again["phoneNumber"], again["dateOfBirth"]))
check("Thông tin nhà trường không đổi", (p["studentCode"], p["fullName"], p["className"], p["departmentName"], p["enrollmentYear"]),
      (again["studentCode"], again["fullName"], again["className"], again["departmentName"], again["enrollmentYear"]))
check("/auth/me phản ánh email mới", email, call("GET", "/auth/me", token=sv1)[1]["email"])
check("Sinh viên khác không bị ảnh hưởng", True, call("GET", "/students/me/profile", token=sv2)[1]["email"] != email)

print("== Kiểm tra dữ liệu nhập ==")
good = {"email": email, "phoneNumber": "0901234567", "dateOfBirth": dob, "address": "abc"}
for name, patch in [
    ("Email sai định dạng", {"email": "khong-phai-email"}),
    ("Số điện thoại có chữ", {"phoneNumber": "09ab123456"}),
    ("Số điện thoại quá ngắn", {"phoneNumber": "12345"}),
    ("Số điện thoại quá dài", {"phoneNumber": "1" * 16}),
    ("Dấu + ở giữa số điện thoại", {"phoneNumber": "090+1234567"}),
    ("Ngày sinh ở tương lai", {"dateOfBirth": (date.today() + timedelta(days=1)).isoformat()}),
    ("Ngày sinh dưới 15 tuổi", {"dateOfBirth": (date.today() - timedelta(days=365 * 10)).isoformat()}),
    ("Ngày sinh trước 1950", {"dateOfBirth": "1949-12-31"}),
    ("Địa chỉ quá 300 ký tự", {"address": "a" * 301}),
]:
    check(f"{name} → 400", 400, call("PUT", "/students/me/profile", {**good, **patch}, sv1)[0])
check("Điện thoại có dấu + ở đầu hợp lệ", 200, call("PUT", "/students/me/profile", {**good, "phoneNumber": "+84 901234567"}, sv1)[0])

print("== Trùng email ==")
check("SV002 dùng email của SV001 → 409", 409, call("PUT", "/students/me/profile", {"email": email}, sv2)[0])
check("SV001 giữ email của chính mình → 200", 200, call("PUT", "/students/me/profile", good, sv1)[0])

print("== Xóa thông tin ==")
st, cleared, _ = call("PUT", "/students/me/profile", {"email": None, "phoneNumber": "", "dateOfBirth": None, "address": "  "}, sv1)
check("Gửi rỗng → 200", 200, st)
check("Các trường đã được xóa", (None, None, None, None), (cleared["email"], cleared["phoneNumber"], cleared["dateOfBirth"], cleared["address"]))
check("Giảng viên sửa hồ sơ sinh viên → 403", 403, call("PUT", "/students/me/profile", good, gv)[0])
check("Không đăng nhập sửa → 401", 401, call("PUT", "/students/me/profile", good)[0])

import sys
sys.exit(0 if summary() else 1)
