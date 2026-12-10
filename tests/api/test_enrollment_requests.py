"""Test đề nghị thêm sinh viên vào lớp: giảng viên gửi, Admin duyệt hoặc từ chối.

Chạy: python tests/api/test_enrollment_requests.py   (cần dữ liệu demo)
"""
import sys
import time

from apitest_lib import *

RUN = str(int(time.time()))[-6:]
admin = login("admin", ENV["ADMIN_PASSWORD"])
gv1 = login("GV001", ENV["DEMO_PASSWORD"])
gv2 = login("GV002", ENV["DEMO_PASSWORD"])
sv = login("SV001", ENV["DEMO_PASSWORD"])
assert admin and gv1 and gv2 and sv, "Không đăng nhập được các tài khoản demo"

lecturers = {l["lecturerCode"]: l["id"] for l in call("GET", "/lecturers", token=admin)[1]}
course = call("GET", "/courses", token=admin)[1]["items"][0]["id"]


def semester(name, start, end):
    st, body, _ = call("POST", "/semesters", {"name": name, "startDate": start, "endDate": end, "isCurrent": False}, admin)
    assert st == 201, body
    return body["id"]


def section(code, semester_id):
    st, body, _ = call("POST", "/sections", {
        "code": code, "courseId": course, "semesterId": semester_id, "lecturerId": lecturers["GV001"], "totalSessions": 15,
        "weights": {"attendanceWeight": 0.1, "assignmentWeight": 0.2, "midtermWeight": 0.2, "finalWeight": 0.5}}, admin)
    assert st == 201, body
    return body["id"]


open_semester = semester(f"Mo {RUN}", "2090-01-01", "2090-05-01")
ended_semester = semester(f"Cu {RUN}", "2001-01-01", "2001-05-01")
open_section = section(f"DN{RUN}", open_semester)
ended_section = section(f"KT{RUN}", ended_semester)
code = f"N{RUN}"
body = {"sectionId": open_section, "studentCode": code, "fullName": "Sinh viên đề nghị", "email": f"n{RUN}@example.com",
        "className": "THU", "enrollmentYear": 2026}


def requests_of(token, extra=""):
    return call("GET", f"/enrollment-requests?sectionId={open_section}&pageSize=100{extra}", token=token)[1]["items"]


def pending_id(student_code):
    return next(r["id"] for r in requests_of(admin, "&status=Pending") if r["studentCode"] == student_code)


print("== Quyền và kiểm tra dữ liệu ==")
check("Không đăng nhập gửi đề nghị → 401", 401, call("POST", "/enrollment-requests", body)[0])
check("Sinh viên gửi đề nghị → 403", 403, call("POST", "/enrollment-requests", body, sv)[0])
check("Giảng viên khác gửi vào lớp không dạy → 403", 403, call("POST", "/enrollment-requests", body, gv2)[0])
check("Mã sinh viên có ký tự lạ → 400", 400, call("POST", "/enrollment-requests", {**body, "studentCode": "a b'"}, gv1)[0])
check("Học kỳ đã kết thúc → 409", 409, call("POST", "/enrollment-requests", {**body, "sectionId": ended_section}, gv1)[0])
check("Mã trùng username giảng viên → 409", 409, call("POST", "/enrollment-requests", {**body, "studentCode": "GV002", "email": None}, gv1)[0])

print("== Gửi đề nghị ==")
check("Giảng viên gửi đề nghị → 201", 201, call("POST", "/enrollment-requests", body, gv1)[0])
check("Gửi trùng khi đang chờ → 409", 409, call("POST", "/enrollment-requests", body, gv1)[0])
check("Chưa duyệt thì chưa đăng nhập được", None, login(code, "123456789"))
check("Giảng viên thấy đề nghị chờ duyệt", ["Pending"], [r["status"] for r in requests_of(gv1)])
check("Giảng viên khác không thấy", [], requests_of(gv2))
request_id = pending_id(code)
check("Giảng viên tự duyệt → 403", 403, call("POST", f"/enrollment-requests/{request_id}/approve", token=gv1)[0])
check("Giảng viên tự từ chối → 403", 403, call("POST", f"/enrollment-requests/{request_id}/reject", {"reason": "x"}, gv1)[0])

print("== Duyệt ==")
st, result, _ = call("POST", f"/enrollment-requests/{request_id}/approve", token=admin)
check("Admin duyệt → 200", 200, st)
check("Tạo tài khoản mới với mật khẩu 123456789", (True, "123456789"), (result["accountCreated"], result["initialPassword"]))
new_sv = login(code, "123456789")
check("Sinh viên mới đăng nhập được", True, new_sv is not None)
roster = call("GET", f"/sections/{open_section}/students", token=gv1)[1]
check("Sinh viên đã có trong lớp", [code], [s["studentCode"] for s in roster])
check("Duyệt lần nữa → 409", 409, call("POST", f"/enrollment-requests/{request_id}/approve", token=admin)[0])
check("Đề nghị lại sinh viên đã trong lớp → 409", 409, call("POST", "/enrollment-requests", body, gv1)[0])
check("Sinh viên tự đổi mật khẩu → 204", 204, call("POST", "/auth/change-password",
      {"currentPassword": "123456789", "newPassword": "MatKhauMoi@2026"}, new_sv)[0])
check("Đăng nhập bằng mật khẩu mới", True, login(code, "MatKhauMoi@2026") is not None)

print("== Sinh viên đã có tài khoản ==")
check("Gửi đề nghị cho SV001 → 201", 201, call("POST", "/enrollment-requests", {**body, "studentCode": "SV001", "email": None}, gv1)[0])
st, result, _ = call("POST", f"/enrollment-requests/{pending_id('SV001')}/approve", token=admin)
check("Duyệt: không tạo tài khoản, không đổi mật khẩu", (200, False, None), (st, result["accountCreated"], result["initialPassword"]))
check("SV001 vẫn đăng nhập bằng mật khẩu cũ", True, login("SV001", ENV["DEMO_PASSWORD"]) is not None)

print("== Từ chối ==")
other = f"R{RUN}"
check("Gửi đề nghị → 201", 201, call("POST", "/enrollment-requests", {**body, "studentCode": other, "email": None}, gv1)[0])
other_id = pending_id(other)
check("Từ chối không ghi lý do → 400", 400, call("POST", f"/enrollment-requests/{other_id}/reject", {"reason": "  "}, admin)[0])
check("Từ chối có lý do → 204", 204, call("POST", f"/enrollment-requests/{other_id}/reject", {"reason": "Sai mã sinh viên"}, admin)[0])
check("Giảng viên thấy lý do", "Sai mã sinh viên", next(r["rejectReason"] for r in requests_of(gv1) if r["studentCode"] == other))
check("Bị từ chối thì không có tài khoản", None, login(other, "123456789"))
check("Được gửi lại sau khi bị từ chối → 201", 201, call("POST", "/enrollment-requests", {**body, "studentCode": other, "email": None}, gv1)[0])
check("Đề nghị không tồn tại → 404", 404, call("POST", "/enrollment-requests/99999999/approve", token=admin)[0])

# Dọn dữ liệu thử
for s in call("GET", f"/sections/{open_section}/students", token=admin)[1]:
    call("DELETE", f"/sections/{open_section}/students/{s['enrollmentId']}", token=admin)
for user in call("GET", f"/users?q={code}", token=admin)[1]["items"]:
    call("DELETE", f"/users/{user['id']}", token=admin)
for item in (open_section, ended_section):
    call("DELETE", f"/sections/{item}", token=admin)
for item in (open_semester, ended_semester):
    call("DELETE", f"/semesters/{item}", token=admin)

sys.exit(0 if summary() else 1)
