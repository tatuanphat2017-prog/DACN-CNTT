"""Test khóa/mở khóa và xóa tài khoản (Admin): chỉ xóa được tài khoản chưa có dữ liệu học tập.

Chạy: python tests/api/test_user_delete.py   (cần dữ liệu demo)
"""
import time

from apitest_lib import *

RUN = str(int(time.time()))[-6:]
admin = login("admin", ENV["ADMIN_PASSWORD"])
gv = login("GV001", ENV["DEMO_PASSWORD"])
sv = login("SV001", ENV["DEMO_PASSWORD"])
assert admin and gv and sv, "Không đăng nhập được các tài khoản demo"

users = call("GET", "/users?pageSize=100&page=1", token=admin)[1]["items"] + call("GET", "/users?pageSize=100&page=2", token=admin)[1]["items"]
by_name = {u["username"]: u for u in users}
dept = call("GET", "/departments", token=admin)[1][0]["id"]

print("== Tạo tài khoản thử ==")
st, new_student, _ = call("POST", "/users", {
    "username": f"T{RUN}", "password": "Matkhau@12345", "fullName": "Sinh viên thử xóa", "email": f"t{RUN}@example.com", "role": 1,
    "student": {"studentCode": f"T{RUN}", "departmentId": dept, "className": "THU", "enrollmentYear": 2026}}, admin)
if st != 201:  # role có thể là chuỗi
    st, new_student, _ = call("POST", "/users", {
        "username": f"T{RUN}", "password": "Matkhau@12345", "fullName": "Sinh viên thử xóa", "email": f"t{RUN}@example.com", "role": "Student",
        "student": {"studentCode": f"T{RUN}", "departmentId": dept, "className": "THU", "enrollmentYear": 2026}}, admin)
check("Tạo sinh viên thử → 201", 201, st)
total_before = len(users)

print("== Khóa và mở khóa ==")
body = {"fullName": new_student["fullName"], "email": new_student["email"], "isActive": False}
check("Khóa tài khoản → 200", 200, call("PUT", f"/users/{new_student['id']}", body, admin)[0])
check("Tài khoản khóa không đăng nhập được", None, login(f"T{RUN}", "Matkhau@12345"))
check("Mở khóa → 200", 200, call("PUT", f"/users/{new_student['id']}", {**body, "isActive": True}, admin)[0])
check("Mở khóa xong đăng nhập lại được", True, login(f"T{RUN}", "Matkhau@12345") is not None)

print("== Xóa tài khoản ==")
check("Giảng viên xóa tài khoản → 403", 403, call("DELETE", f"/users/{new_student['id']}", token=gv)[0])
check("Sinh viên xóa tài khoản → 403", 403, call("DELETE", f"/users/{new_student['id']}", token=sv)[0])
check("Không đăng nhập xóa → 401", 401, call("DELETE", f"/users/{new_student['id']}")[0])
check("Xóa sinh viên chưa có dữ liệu → 204", 204, call("DELETE", f"/users/{new_student['id']}", token=admin)[0])
check("Tài khoản đã xóa không còn (GET 404)", 404, call("GET", f"/users/{new_student['id']}", token=admin)[0])
check("Tài khoản đã xóa không đăng nhập được", None, login(f"T{RUN}", "Matkhau@12345"))
check("Xóa lại → 404", 404, call("DELETE", f"/users/{new_student['id']}", token=admin)[0])
after = call("GET", "/users?pageSize=100&page=1", token=admin)[1]["totalItems"]
check("Tổng tài khoản trở lại như trước", total_before, after)

print("== Xóa tài khoản đã có dữ liệu → 409 ==")
check("Sinh viên SV001 (đã đăng ký lớp) → 409", 409, call("DELETE", f"/users/{by_name['SV001']['id']}", token=admin)[0])
check("Giảng viên GV001 (đã có lớp) → 409", 409, call("DELETE", f"/users/{by_name['GV001']['id']}", token=admin)[0])
check("SV001 vẫn còn sau khi bị từ chối", 200, call("GET", f"/users/{by_name['SV001']['id']}", token=admin)[0])

print("== Xóa tài khoản không được phép ==")
check("Không xóa chính mình / tài khoản quản trị → 400", 400, call("DELETE", f"/users/{by_name['admin']['id']}", token=admin)[0])
check("Xóa id không tồn tại → 404", 404, call("DELETE", "/users/99999999", token=admin)[0])

import sys
sys.exit(0 if summary() else 1)
