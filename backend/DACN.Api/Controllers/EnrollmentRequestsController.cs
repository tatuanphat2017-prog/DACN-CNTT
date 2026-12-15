using DACN.Api.Auth;
using DACN.Api.Data;
using DACN.Api.Dtos;
using DACN.Api.Entities;
using DACN.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DACN.Api.Controllers;

/// <summary>Đề nghị thêm sinh viên vào lớp: giảng viên gửi, Admin duyệt hoặc từ chối.</summary>
[ApiController]
[Route("api/enrollment-requests")]
[Authorize(Roles = Roles.AdminOrLecturer)]
public class EnrollmentRequestsController(
    AppDbContext db, ICurrentUser user, SectionAccessService access, GpaService gpa,
    IPasswordHasher<User> hasher, IConfiguration config) : ApiControllerBase
{
    /// <summary>Mật khẩu ban đầu của tài khoản sinh viên tạo khi duyệt (đổi bằng cấu hình Requests:InitialPassword).</summary>
    private string InitialPassword =>
        config["Requests:InitialPassword"] is { Length: >= 8 } configured ? configured : "123456789";

    /// <summary>Danh sách đề nghị, mới nhất trước. Giảng viên chỉ thấy đề nghị của lớp mình dạy.</summary>
    [HttpGet]
    [ProducesResponseType<PagedResult<EnrollmentRequestItem>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> List([FromQuery] RequestStatus? status, [FromQuery] int? sectionId, [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = db.EnrollmentRequests.AsNoTracking();
        if (user.Role == UserRole.Lecturer)
        {
            var lecturerId = await user.GetLecturerIdAsync();
            query = query.Where(r => r.CourseSection.LecturerId == lecturerId);
        }
        if (status is not null)
            query = query.Where(r => r.Status == status);
        if (sectionId is not null)
            query = query.Where(r => r.CourseSectionId == sectionId);

        var total = await query.CountAsync();
        var items = await query.OrderByDescending(r => r.Id).Skip((page - 1) * pageSize).Take(pageSize)
            .Select(r => new EnrollmentRequestItem(r.Id, r.CourseSectionId, r.CourseSection.Code, r.CourseSection.Course.Name,
                r.CourseSection.Lecturer.User.FullName, r.StudentCode, r.FullName, r.Email, r.ClassName, r.EnrollmentYear,
                r.Status, r.RejectReason, r.CreatedAt, r.ReviewedAt,
                db.Students.Where(s => s.StudentCode == r.StudentCode).Select(s => s.User.FullName).FirstOrDefault()))
            .ToListAsync();
        return Ok(new PagedResult<EnrollmentRequestItem>(items, page, pageSize, total));
    }

    /// <summary>
    /// Gửi đề nghị thêm sinh viên vào lớp mình dạy. Chưa tạo tài khoản nào cho tới khi Admin duyệt.
    /// Trả 409 nếu học kỳ đã kết thúc, sinh viên đã trong lớp hoặc đã có đề nghị đang chờ.
    /// </summary>
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create(CreateEnrollmentRequest request)
    {
        if (Reject(await access.GetAsync(request.SectionId)) is { } denied)
            return denied;
        if (string.IsNullOrWhiteSpace(request.FullName))
            return InvalidField("FullName", "Hãy nhập họ tên");
        if (string.IsNullOrWhiteSpace(request.ClassName))
            return InvalidField("ClassName", "Hãy nhập lớp hành chính");

        var item = new EnrollmentRequest
        {
            CourseSectionId = request.SectionId,
            StudentCode = request.StudentCode.Trim(),
            FullName = request.FullName.Trim(),
            Email = string.IsNullOrWhiteSpace(request.Email) ? null : request.Email.Trim(),
            ClassName = request.ClassName.Trim(),
            EnrollmentYear = request.EnrollmentYear,
        };
        if (await Problems(item) is { } problem)
            return problem;
        if (await db.EnrollmentRequests.AnyAsync(r => r.CourseSectionId == item.CourseSectionId
                                                     && r.StudentCode == item.StudentCode && r.Status == RequestStatus.Pending))
            return ConflictProblem("Đã có đề nghị đang chờ duyệt cho sinh viên này trong lớp");

        db.EnrollmentRequests.Add(item);
        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            return ConflictProblem("Đã có đề nghị đang chờ duyệt cho sinh viên này trong lớp");
        }
        return StatusCode(StatusCodes.Status201Created);
    }

    /// <summary>
    /// Duyệt đề nghị. Sinh viên chưa có tài khoản thì tạo (username = mã sinh viên, mật khẩu ban đầu mặc định 123456789,
    /// khoa theo giảng viên của lớp) rồi thêm vào lớp; đã có thì chỉ thêm vào lớp, mật khẩu giữ nguyên.
    /// </summary>
    [HttpPost("{id:int}/approve")]
    [Authorize(Roles = Roles.Admin)]
    [ProducesResponseType<ApproveEnrollmentResult>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Approve(int id)
    {
        var item = await db.EnrollmentRequests
            .Include(r => r.CourseSection).ThenInclude(s => s.Semester)
            .Include(r => r.CourseSection).ThenInclude(s => s.Lecturer)
            .FirstOrDefaultAsync(r => r.Id == id);
        if (item is null)
            return NotFound();
        if (item.Status != RequestStatus.Pending)
            return ConflictProblem("Đề nghị này đã được xử lý");
        if (await Problems(item) is { } problem)
            return problem;

        var section = item.CourseSection;
        var student = await db.Students.FirstOrDefaultAsync(s => s.StudentCode == item.StudentCode);
        var created = student is null;
        if (student is null)
        {
            var account = new User { Username = item.StudentCode, FullName = item.FullName, Email = item.Email, Role = UserRole.Student };
            account.PasswordHash = hasher.HashPassword(account, InitialPassword);
            student = new Student
            {
                User = account, StudentCode = item.StudentCode, DepartmentId = section.Lecturer.DepartmentId,
                ClassName = item.ClassName, EnrollmentYear = item.EnrollmentYear,
            };
            db.Students.Add(student);
        }

        db.Enrollments.Add(new Enrollment
        {
            CourseSectionId = section.Id,
            Student = student,
            PriorGpa = created ? null : await gpa.PriorGpaAsync(student.Id, section.Semester.StartDate),
        });
        item.Status = RequestStatus.Approved;
        item.ReviewedAt = DateTime.UtcNow;
        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            return ConflictProblem("Dữ liệu bị trùng, vui lòng thử lại");
        }
        return Ok(new ApproveEnrollmentResult(created, student.StudentCode, created ? InitialPassword : null));
    }

    /// <summary>Từ chối đề nghị, bắt buộc ghi lý do để giảng viên biết.</summary>
    [HttpPost("{id:int}/reject")]
    [Authorize(Roles = Roles.Admin)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> RejectRequest(int id, RejectEnrollmentRequest request)
    {
        var item = await db.EnrollmentRequests.FirstOrDefaultAsync(r => r.Id == id);
        if (item is null)
            return NotFound();
        if (item.Status != RequestStatus.Pending)
            return ConflictProblem("Đề nghị này đã được xử lý");
        if (string.IsNullOrWhiteSpace(request.Reason))
            return InvalidField("Reason", "Hãy ghi lý do từ chối");

        item.Status = RequestStatus.Rejected;
        item.RejectReason = request.Reason.Trim();
        item.ReviewedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return NoContent();
    }

    /// <summary>Các điều kiện phải đúng cả khi gửi lẫn khi duyệt.</summary>
    private async Task<ObjectResult?> Problems(EnrollmentRequest item)
    {
        var endDate = await db.CourseSections.Where(s => s.Id == item.CourseSectionId).Select(s => s.Semester.EndDate).FirstAsync();
        if (endDate < DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7)))
            return ConflictProblem("Học kỳ của lớp đã kết thúc, không thêm sinh viên được");

        var student = await db.Students.AsNoTracking().Where(s => s.StudentCode == item.StudentCode)
            .Select(s => new { s.Id, s.User.IsActive }).FirstOrDefaultAsync();
        if (student is null)
        {
            if (await db.Users.AnyAsync(u => u.Username == item.StudentCode))
                return ConflictProblem("Mã này đã được dùng làm tên đăng nhập của tài khoản khác");
            if (item.Email is not null && await db.Users.AnyAsync(u => u.Email == item.Email))
                return ConflictProblem("Email đã được dùng");
            return null;
        }
        if (!student.IsActive)
            return ConflictProblem("Tài khoản sinh viên này đang bị khóa");
        if (await db.Enrollments.AnyAsync(e => e.CourseSectionId == item.CourseSectionId && e.StudentId == student.Id))
            return ConflictProblem("Sinh viên đã có trong lớp");
        return null;
    }
}
