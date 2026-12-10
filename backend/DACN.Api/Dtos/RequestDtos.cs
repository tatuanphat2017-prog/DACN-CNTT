using System.ComponentModel.DataAnnotations;
using DACN.Api.Entities;

namespace DACN.Api.Dtos;

public record CreateEnrollmentRequest(
    [Range(1, int.MaxValue)] int SectionId,
    [Required, RegularExpression(@"^[A-Za-z0-9._-]{3,20}$", ErrorMessage = "Mã sinh viên gồm 3–20 ký tự chữ, số, dấu chấm, gạch ngang hoặc gạch dưới")] string StudentCode,
    [Required, MaxLength(100)] string FullName,
    [EmailAddress, MaxLength(100)] string? Email,
    [Required, MaxLength(50)] string ClassName,
    [Range(2000, 2100)] int EnrollmentYear);

public record RejectEnrollmentRequest([Required, MaxLength(300)] string Reason);

/// <summary>ExistingName khác null nghĩa là mã sinh viên đã có tài khoản mang tên đó.</summary>
public record EnrollmentRequestItem(
    int Id, int SectionId, string SectionCode, string CourseName, string LecturerName,
    string StudentCode, string FullName, string? Email, string ClassName, int EnrollmentYear,
    RequestStatus Status, string? RejectReason, DateTime CreatedAt, DateTime? ReviewedAt, string? ExistingName);

/// <summary>InitialPassword chỉ có giá trị khi vừa tạo tài khoản mới.</summary>
public record ApproveEnrollmentResult(bool AccountCreated, string StudentCode, string? InitialPassword);
