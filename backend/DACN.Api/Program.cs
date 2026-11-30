using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using DACN.Api.Auth;
using DACN.Api.Data;
using DACN.Api.Entities;
using DACN.Api.Services;
using DACN.Api.Swagger;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("Default"),
        sql => sql.EnableRetryOnFailure()));

// Chỉ khi phát triển bằng Visual Studio (profile "http + frontend"): tự chạy frontend cùng backend.
if (builder.Environment.IsDevelopment() && builder.Configuration["DACN_START_FRONTEND"] == "1")
    builder.Services.AddHostedService<DevFrontendLauncher>();

builder.Services.AddHttpClient<IMlClient, MlClient>(client =>
{
    client.BaseAddress = new Uri(builder.Configuration["MlService:BaseUrl"] ?? "http://localhost:8000");
    client.Timeout = TimeSpan.FromSeconds(builder.Configuration.GetValue("MlService:TimeoutSeconds", 120));
    var apiKey = builder.Configuration["MlService:ApiKey"];
    if (!string.IsNullOrEmpty(apiKey))
    {
        client.DefaultRequestHeaders.Add("X-API-Key", apiKey);
    }
});

builder.Services.AddCors(options =>
    options.AddDefaultPolicy(policy => policy
        .WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [])
        .AllowAnyHeader()
        .AllowAnyMethod()));

// Xác thực JWT
builder.Services.AddOptions<JwtOptions>()
    .Bind(builder.Configuration.GetSection(JwtOptions.SectionName))
    .Validate(o => Encoding.UTF8.GetByteCount(o.Key) >= 32, "Jwt:Key phải dài tối thiểu 32 ký tự")
    .ValidateOnStart();
var jwt = builder.Configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>() ?? new JwtOptions();

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        // Giữ nguyên tên claim ngắn (sub, name, role), không đổi sang dạng URI dài của .NET
        options.MapInboundClaims = false;
        options.Events = new JwtBearerEvents
        {
            // Tài khoản bị khóa (IsActive = false) hoặc đã xóa thì token cũ cũng hết hiệu lực ngay
            OnTokenValidated = async context =>
            {
                var sub = context.Principal?.FindFirstValue(JwtRegisteredClaimNames.Sub);
                var db = context.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
                if (!int.TryParse(sub, out var userId) || !await db.Users.AnyAsync(u => u.Id == userId && u.IsActive))
                {
                    context.Fail("Tài khoản không tồn tại hoặc đã bị khóa");
                }
            },
        };
        options.TokenValidationParameters = new TokenValidationParameters
        {
            NameClaimType = JwtRegisteredClaimNames.Name,
            RoleClaimType = TokenService.RoleClaim,
            ValidateIssuer = true,
            ValidIssuer = jwt.Issuer,
            ValidateAudience = true,
            ValidAudience = jwt.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1),
        };
    });
builder.Services.AddAuthorization();
builder.Services.AddScoped<TokenService>();
builder.Services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUser, CurrentUser>();
builder.Services.AddScoped<SectionAccessService>();
builder.Services.AddScoped<GpaService>();
builder.Services.AddScoped<GradingService>();
builder.Services.AddScoped<MlFeatureService>();
builder.Services.AddScoped<MlModelService>();
builder.Services.AddScoped<RiskService>();
builder.Services.AddSingleton<RetrainJob>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<RetrainJob>());

// Chống dò mật khẩu: tối đa 10 lần đăng nhập mỗi phút cho mỗi IP
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("login", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
});

// Khi chạy sau reverse proxy (Caddy) thì lấy IP thật của người dùng từ header X-Forwarded-For.
// Backend chỉ mở cổng cho localhost/mạng Docker nên tin header từ proxy là an toàn.
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

// Enum (UserRole, RiskLevel, AttendanceStatus) trả về dạng chữ ("Admin", "High", "Present") thay vì số
builder.Services.AddControllers().AddJsonOptions(options =>
    options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    // Mô tả tiếng Việt của từng API lấy từ comment /// trong code
    var xmlDoc = Path.Combine(AppContext.BaseDirectory, "DACN.Api.xml");
    if (File.Exists(xmlDoc))
    {
        options.IncludeXmlComments(xmlDoc);
    }
    options.OperationFilter<RoleDescriptionOperationFilter>();

    // Nút "Authorize" trên Swagger để dán token
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        Description = "Gọi POST /api/auth/login, copy accessToken rồi dán vào đây (không cần gõ chữ Bearer).",
    });
    // Ổ khóa chỉ gắn cho API có [Authorize] (xem RoleDescriptionOperationFilter), không gắn chung cho cả trang

    // Nhóm API trên Swagger đặt tên tiếng Việt, đúng thứ tự trong SwaggerTags.Order
    options.TagActionsBy(api => [SwaggerTags.For(api.ActionDescriptor.RouteValues["controller"])]);
    options.DocumentFilter<TagOrderDocumentFilter>();
});

var app = builder.Build();

// Tự tạo database, áp dụng migration và tạo admin mặc định khi khởi động
using (var scope = app.Services.CreateScope())
{
    scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.Migrate();
    await DbSeeder.SeedAdminAsync(scope.ServiceProvider);
    await DemoDataSeeder.SeedAsync(scope.ServiceProvider);
}

app.UseForwardedHeaders();

// Bật Swagger ở mọi môi trường để frontend tra cứu API
app.UseSwagger();
app.UseSwaggerUI(options => options.EnablePersistAuthorization());

app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
