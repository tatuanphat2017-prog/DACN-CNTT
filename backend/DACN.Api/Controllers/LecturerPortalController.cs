using DACN.Api.Auth;
using DACN.Api.Data;
using DACN.Api.Dtos;
using DACN.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DACN.Api.Controllers;

/// <summary>Cổng giảng viên: lịch dạy của chính người đang đăng nhập. Chỉ Lecturer.</summary>
[ApiController]
[Route("api/lecturers/me")]
[Authorize(Roles = Roles.Lecturer)]
public class LecturerPortalController(AppDbContext db, ICurrentUser user) : ApiControllerBase
{
    /// <summary>
    /// Thời khóa biểu dạy hằng tuần của một học kỳ: môn, thứ, tiết, giờ, phòng, tòa, lầu, sĩ số và lịch thi. Sắp theo thứ rồi tiết.
    /// Không truyền semesterId thì lấy học kỳ hiện tại (nếu giảng viên không dạy học kỳ đó thì lấy học kỳ gần nhất có lớp).
    /// Lớp chưa xếp lịch không có trong Items mà được đếm ở UnscheduledCount.
    /// </summary>
    [HttpGet("timetable")]
    [ProducesResponseType<MyTeachingTimetable>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetTimetable([FromQuery] int? semesterId)
    {
        if (await user.GetLecturerIdAsync() is not { } lecturerId)
            return Forbid();

        var semester = semesterId is not null
            ? await db.Semesters.AsNoTracking().FirstOrDefaultAsync(s => s.Id == semesterId)
            : await db.CourseSections.AsNoTracking().Where(s => s.LecturerId == lecturerId)
                .Select(s => s.Semester).Distinct()
                .OrderByDescending(s => s.IsCurrent).ThenByDescending(s => s.StartDate).FirstOrDefaultAsync();
        if (semester is null)
            return NotFound();

        var sections = db.CourseSections.AsNoTracking().Where(s => s.LecturerId == lecturerId && s.SemesterId == semester.Id);
        var unscheduled = await sections.CountAsync(s => s.Weekday == null);
        var rows = await sections.Where(s => s.Weekday != null)
            .OrderBy(s => s.Weekday).ThenBy(s => s.StartPeriod)
            .Select(s => new
            {
                s.Id, s.Code, CourseCode = s.Course.Code, s.Course.Name, s.Course.Credits, StudentCount = s.Enrollments.Count,
                s.Weekday, s.StartPeriod, s.PeriodCount, Room = s.Room!.Code, s.Room.Building, s.Room.Floor,
                s.ExamDate, s.ExamStartTime, ExamRoom = s.ExamRoom!.Code, ExamBuilding = s.ExamRoom.Building, ExamFloor = (int?)s.ExamRoom.Floor,
            })
            .ToListAsync();

        var items = rows.Select(r =>
        {
            var (start, end) = Timetable.Range(r.StartPeriod!.Value, r.PeriodCount!.Value);
            return new TeachingItem(r.Id, r.Code, r.CourseCode, r.Name, r.Credits, r.StudentCount, r.Weekday!.Value,
                r.StartPeriod.Value, r.PeriodCount.Value, start, end, r.Room, r.Building, r.Floor,
                r.ExamDate, r.ExamStartTime, r.ExamRoom, r.ExamBuilding, r.ExamFloor);
        }).ToList();
        return Ok(new MyTeachingTimetable(semester.Id, semester.Name, Timetable.AcademicYear(semester.StartDate), unscheduled, items));
    }

    /// <summary>
    /// Lịch dạy theo ngày trong khoảng from..to (mặc định tuần hiện tại, thứ hai đến chủ nhật; tối đa 92 ngày). Mỗi dòng là một buổi dạy cụ thể
    /// với số buổi (SessionNo) của lớp trong học kỳ. Chỉ tính các ngày nằm trong học kỳ và không vượt tổng số buổi của lớp.
    /// </summary>
    [HttpGet("schedule")]
    [ProducesResponseType<IReadOnlyList<TeachingSession>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> GetSchedule([FromQuery] DateOnly? from, [FromQuery] DateOnly? to)
    {
        if (await user.GetLecturerIdAsync() is not { } lecturerId)
            return Forbid();

        var today = DateOnly.FromDateTime(DateTime.Today);
        var start = from ?? today.AddDays(-(Timetable.Weekday(today) - 2));
        var end = to ?? start.AddDays(6);
        if (end < start)
            return InvalidField("to", "Ngày kết thúc phải sau hoặc bằng ngày bắt đầu");
        if (end.DayNumber - start.DayNumber > 91)
            return InvalidField("to", "Khoảng thời gian tối đa 92 ngày");

        var sections = await db.CourseSections.AsNoTracking()
            .Where(s => s.LecturerId == lecturerId && s.Weekday != null && s.Semester.StartDate <= end && s.Semester.EndDate >= start)
            .Select(s => new
            {
                s.Id, s.Code, s.Course.Name, s.Weekday, s.StartPeriod, s.PeriodCount, s.TotalSessions,
                SemesterStart = s.Semester.StartDate, SemesterEnd = s.Semester.EndDate,
                Room = s.Room!.Code, s.Room.Building, s.Room.Floor,
            })
            .ToListAsync();

        var items = new List<TeachingSession>();
        foreach (var s in sections)
        {
            var (startTime, endTime) = Timetable.Range(s.StartPeriod!.Value, s.PeriodCount!.Value);
            var first = s.SemesterStart;
            while (Timetable.Weekday(first) != s.Weekday)
                first = first.AddDays(1);

            var date = start > first ? first.AddDays((start.DayNumber - first.DayNumber + 6) / 7 * 7) : first;
            for (; date <= end && date <= s.SemesterEnd; date = date.AddDays(7))
            {
                var sessionNo = (date.DayNumber - first.DayNumber) / 7 + 1;
                if (sessionNo > s.TotalSessions)
                    break;
                items.Add(new TeachingSession(date, s.Weekday!.Value, sessionNo, s.TotalSessions, s.Id, s.Code, s.Name,
                    startTime, endTime, s.Room, s.Building, s.Floor));
            }
        }
        return Ok(items.OrderBy(i => i.Date).ThenBy(i => i.StartTime).ToList());
    }
}
