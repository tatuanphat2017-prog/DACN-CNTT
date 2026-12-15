namespace DACN.Api.Dtos;

/// <summary>Một lớp trong lịch dạy hằng tuần của giảng viên: môn, thứ, tiết, giờ, phòng (tòa, lầu), sĩ số và lịch thi.</summary>
public record TeachingItem(
    int SectionId, string SectionCode, string CourseCode, string CourseName, int Credits, int StudentCount,
    int Weekday, int StartPeriod, int PeriodCount, TimeOnly StartTime, TimeOnly EndTime,
    string RoomCode, string Building, int Floor,
    DateOnly? ExamDate, TimeOnly? ExamStartTime, string? ExamRoomCode, string? ExamBuilding, int? ExamFloor);

/// <summary>Lịch dạy của giảng viên trong một học kỳ. UnscheduledCount là số lớp của học kỳ này chưa được xếp lịch (không nằm trong Items).</summary>
public record MyTeachingTimetable(int SemesterId, string SemesterName, string AcademicYear, int UnscheduledCount, List<TeachingItem> Items);

/// <summary>Một buổi dạy cụ thể theo ngày. SessionNo là buổi thứ mấy của lớp trong học kỳ.</summary>
public record TeachingSession(
    DateOnly Date, int Weekday, int SessionNo, int TotalSessions,
    int SectionId, string SectionCode, string CourseName,
    TimeOnly StartTime, TimeOnly EndTime, string RoomCode, string Building, int Floor);
