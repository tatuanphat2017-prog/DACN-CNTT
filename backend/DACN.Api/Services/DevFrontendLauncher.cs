using System.Diagnostics;

namespace DACN.Api.Services;

/// <summary>
/// Chỉ dùng khi phát triển: bấm F5 với profile "http + frontend" thì tự chạy <c>npm run dev</c> cho thư mục frontend
/// (proxy /api về chính backend này) và tắt nó khi backend dừng. Không đăng ký ở môi trường khác.
/// </summary>
public sealed class DevFrontendLauncher(IWebHostEnvironment env, IConfiguration config, ILogger<DevFrontendLauncher> logger)
    : IHostedService
{
    private Process? _process;

    public Task StartAsync(CancellationToken cancellationToken)
    {
        var dir = Path.GetFullPath(Path.Combine(env.ContentRootPath, "..", "..", "frontend"));
        if (!Directory.Exists(dir))
        {
            logger.LogWarning("Không thấy thư mục frontend: {Dir}", dir);
            return Task.CompletedTask;
        }

        var backendUrl = config["DevFrontend:BackendUrl"] ?? "http://localhost:5148";
        var info = new ProcessStartInfo("cmd.exe", "/c npm run dev")
        {
            WorkingDirectory = dir,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
        };
        info.Environment["VITE_PROXY_TARGET"] = backendUrl;

        try
        {
            _process = Process.Start(info);
            if (_process is null)
                return Task.CompletedTask;
            _process.OutputDataReceived += (_, e) => { if (e.Data is not null) logger.LogInformation("[frontend] {Line}", e.Data); };
            _process.ErrorDataReceived += (_, e) => { if (e.Data is not null) logger.LogWarning("[frontend] {Line}", e.Data); };
            _process.BeginOutputReadLine();
            _process.BeginErrorReadLine();
            logger.LogInformation("Đã chạy frontend (npm run dev) tại http://localhost:5173, proxy /api về {Backend}", backendUrl);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Không chạy được frontend. Cần cài Node.js và chạy 'npm install' trong thư mục frontend");
        }
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken)
    {
        try
        {
            if (_process is { HasExited: false })
                _process.Kill(entireProcessTree: true);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Không tắt được tiến trình frontend");
        }
        return Task.CompletedTask;
    }
}
