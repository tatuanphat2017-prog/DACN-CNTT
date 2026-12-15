namespace DACN.Api.Entities;

public enum RequestStatus
{
    Pending,
    Approved,
    Rejected,
}

/// <summary>Giảng viên đề nghị thêm một sinh viên vào lớp mình dạy, Admin duyệt hoặc từ chối.</summary>
public class EnrollmentRequest
{
    public int Id { get; set; }
    public int CourseSectionId { get; set; }
    public string StudentCode { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string ClassName { get; set; } = string.Empty;
    public int EnrollmentYear { get; set; }
    public RequestStatus Status { get; set; }
    public string? RejectReason { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ReviewedAt { get; set; }

    public CourseSection CourseSection { get; set; } = null!;
}
