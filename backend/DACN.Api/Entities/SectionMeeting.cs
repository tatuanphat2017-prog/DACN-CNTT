namespace DACN.Api.Entities;

/// <summary>Một buổi học cố định hằng tuần của lớp học phần. Một lớp có thể có nhiều buổi mỗi tuần (mỗi buổi một thứ, ca tiết và phòng riêng).</summary>
public class SectionMeeting
{
    public int Id { get; set; }
    public int CourseSectionId { get; set; }
    public int Weekday { get; set; }        // 2..8 = Thứ hai..Chủ nhật
    public int StartPeriod { get; set; }    // 1..12
    public int PeriodCount { get; set; }
    public int RoomId { get; set; }

    public CourseSection CourseSection { get; set; } = null!;
    public Room Room { get; set; } = null!;
}
