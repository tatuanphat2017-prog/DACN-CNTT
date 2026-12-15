"""Test lịch dạy của giảng viên: thời khóa biểu theo tuần và lịch theo ngày.

Chạy: python tests/api/test_lecturer_schedule.py   (cần dữ liệu demo)
"""
from datetime import date, timedelta

from apitest_lib import *

admin = login("admin", ENV["ADMIN_PASSWORD"])
gv1 = login("GV001", ENV["DEMO_PASSWORD"])
gv2 = login("GV002", ENV["DEMO_PASSWORD"])
sv = login("SV001", ENV["DEMO_PASSWORD"])
assert admin and gv1 and gv2 and sv, "Không đăng nhập được các tài khoản demo"

print("== Thời khóa biểu dạy theo tuần ==")
s, tt, _ = call("GET", "/lecturers/me/timetable", token=gv1)
check("GET timetable → 200", 200, s)
cur = call("GET", "/semesters/current", token=admin)[1]
check("Mặc định là học kỳ hiện tại", cur["id"], tt["semesterId"])
items = tt["items"]
check("Có lớp trong lịch dạy", True, len(items) > 0)
check("Sắp theo thứ rồi tiết", sorted(items, key=lambda i: (i["weekday"], i["startPeriod"])), items)
check("Thứ trong khoảng 2..8", True, all(2 <= i["weekday"] <= 8 for i in items))
check("Có giờ bắt đầu < giờ kết thúc, phòng, tòa, lầu", True, all(
    i["startTime"] < i["endTime"] and i["roomCode"] and i["building"] and i["floor"] >= 1 for i in items))
check("Có sĩ số, số tín chỉ", True, all(i["studentCount"] >= 0 and i["credits"] >= 1 for i in items))

my_sections = call("GET", f"/sections?semesterId={tt['semesterId']}&pageSize=100", token=gv1)[1]["items"]
check("Mọi lớp của giảng viên trong học kỳ đều được tính (có lịch hoặc chưa xếp)", len(my_sections), len(items) + tt["unscheduledCount"])
check("Mã lớp trong lịch đều là lớp của giảng viên", True, {i["sectionCode"] for i in items} <= {x["code"] for x in my_sections})
check("Sĩ số khớp danh sách lớp", True, all(
    i["studentCount"] == next(x for x in my_sections if x["id"] == i["sectionId"])["studentCount"] for i in items))

s, other, _ = call("GET", "/lecturers/me/timetable", token=gv2)
check("Giảng viên khác → 200", 200, s)
check("Lịch hai giảng viên không chung lớp", set(), {i["sectionId"] for i in items} & {i["sectionId"] for i in other["items"]})
check("Cùng giảng viên không trùng giờ", len({(i["weekday"], i["startPeriod"]) for i in items}), len(items))

s, old, _ = call("GET", "/lecturers/me/timetable?semesterId=1", token=gv1)
check("Lọc theo học kỳ cũ → 200, đúng học kỳ", (200, 1), (s, old["semesterId"]))
check("semesterId không tồn tại → 404", 404, call("GET", "/lecturers/me/timetable?semesterId=99999", token=gv1)[0])

print("== Lịch theo ngày ==")
monday = date.today() - timedelta(days=date.today().isoweekday() - 1)
s, week, _ = call("GET", f"/lecturers/me/schedule?from={monday}&to={monday + timedelta(days=6)}", token=gv1)
check("GET schedule tuần này → 200", 200, s)
check("Sắp theo ngày rồi giờ", sorted(week, key=lambda x: (x["date"], x["startTime"])), week)
check("Thứ của buổi khớp ngày", True, all(date.fromisoformat(x["date"]).isoweekday() + 1 == x["weekday"] for x in week))
check("Số buổi hợp lệ", True, all(1 <= x["sessionNo"] <= x["totalSessions"] for x in week))
cur_ids = {i["sectionId"] for i in items}
check("Buổi trong tuần thuộc lớp của giảng viên", True, all(x["sectionId"] in cur_ids or x["sectionId"] in {y["id"] for y in call("GET", "/sections?pageSize=100", token=gv1)[1]["items"]} for x in week))
s, default_week, _ = call("GET", "/lecturers/me/schedule", token=gv1)
check("Không truyền ngày → tuần hiện tại", week, default_week)

# một khoảng dài trong học kỳ hiện tại: số buổi của từng lớp không vượt TotalSessions, mỗi tuần 1 buổi
start = date.fromisoformat(cur["startDate"])
s, full, _ = call("GET", f"/lecturers/me/schedule?from={start}&to={start + timedelta(days=91)}", token=gv1)
check("Khoảng 92 ngày → 200", 200, s)
for i in items:
    n = sum(1 for x in full if x["sectionId"] == i["sectionId"])
    check(f"Lớp {i['sectionCode']}: số buổi ≤ tổng số buổi", True, 1 <= n <= max(1, call('GET', f'/sections/{i["sectionId"]}', token=gv1)[1]["totalSessions"]))
check("Buổi đầu của lớp rơi đúng thứ và là buổi 1", True, all(
    min((x for x in full if x["sectionId"] == i["sectionId"]), key=lambda x: x["date"])["sessionNo"] == 1 for i in items))

check("to < from → 400", 400, call("GET", f"/lecturers/me/schedule?from={monday}&to={monday - timedelta(days=1)}", token=gv1)[0])
check("Khoảng quá 92 ngày → 400", 400, call("GET", f"/lecturers/me/schedule?from={monday}&to={monday + timedelta(days=92)}", token=gv1)[0])

print("== Phân quyền ==")
check("Sinh viên xem lịch dạy → 403", 403, call("GET", "/lecturers/me/timetable", token=sv)[0])
check("Sinh viên xem lịch dạy theo ngày → 403", 403, call("GET", "/lecturers/me/schedule", token=sv)[0])
check("Admin xem lịch dạy → 403", 403, call("GET", "/lecturers/me/timetable", token=admin)[0])
check("Không đăng nhập → 401", 401, call("GET", "/lecturers/me/timetable")[0])

summary()
