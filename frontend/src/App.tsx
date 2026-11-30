import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import type { Row, Session, User } from "./types";
import { request } from "./lib/api";
import { cn, date, roleName } from "./lib/format";
import {
  useLoad,
  SectionCard,
  Loading,
  ErrorBox,
  Empty,
} from "./components/shared";
import { Login, ChangePassword } from "./pages/AuthPages";
import { ProfilePage } from "./pages/ProfilePage";
import {
  StudentDashboard,
  MySections,
  MyRisks,
  Notifications,
} from "./pages/StudentPages";
import {
  SectionsPage,
  SectionDetail,
  WarningsPage,
} from "./pages/LecturerPages";
import {
  AdminOverview,
  UsersPage,
  ImportPage,
  CatalogPage,
  SemestersPage,
  ModelsPage,
  RoomsPage,
} from "./pages/AdminPages";
import {
  TimetablePage,
  ExamsPage,
  TranscriptPage,
} from "./pages/StudentPlanningPages";

const menus = {
  Admin: [
    ["Tổng quan", "overview", LayoutDashboard],
    ["Tài khoản", "users", Users],
    ["Nhập sinh viên", "import", FileSpreadsheet],
    ["Khoa & môn học", "catalogs", Building2],
    ["Học kỳ", "semesters", CalendarDays],
    ["Phòng học", "rooms", Building2],
    ["Lớp học phần", "sections", BookOpen],
    ["Mô hình dự đoán", "models", Sparkles],
  ],
  Lecturer: [
    ["Tổng quan", "overview", LayoutDashboard],
    ["Lớp giảng dạy", "sections", BookOpen],
    ["Cảnh báo", "warnings", Bell],
  ],
  Student: [
    ["Tổng quan", "overview", LayoutDashboard],
    ["Lớp học của tôi", "my-sections", GraduationCap],
    ["Thời khóa biểu", "timetable", CalendarDays],
    ["Lịch thi & điểm thi", "exams", BookOpen],
    ["Bảng điểm & GPA", "transcript", Activity],
    ["Nguy cơ học tập", "my-risks", Activity],
    ["Thông báo", "notifications", Bell],
  ],
} as const;

export default function App() {
  const [session, setSession] = useState<Session | null>(() => {
    try {
      return JSON.parse(localStorage.getItem("dacn-session") || "null");
    } catch {
      return null;
    }
  });
  const [nav, setNav] = useState("overview"),
    [section, setSection] = useState<Row | null>(null),
    [mobile, setMobile] = useState(false);
  const [toast, setToast] = useState(""),
    [unread, setUnread] = useState(0),
    [refresh, setRefresh] = useState(0);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const notify = (s: string) => {
    setToast(s);
    window.setTimeout(() => setToast(""), 4000);
  };
  const logout = () => {
    localStorage.removeItem("dacn-session");
    setSession(null);
    setNav("overview");
    setSection(null);
  };
  const onLogin = (s: Session) => {
    localStorage.setItem("dacn-session", JSON.stringify(s));
    setSession(s);
    setNav("overview");
  };
  const reload = () => setRefresh((n) => n + 1);
  useEffect(() => {
    if (session?.user.role === "Student")
      request<{ count: number }>(
        "/warnings/me/unread-count",
        session.accessToken,
      )
        .then((x) => setUnread(x.count))
        .catch(() => {});
  }, [session, refresh]);
  useEffect(() => {
    const handleExpiredSession = () => logout();
    window.addEventListener("dacn-auth-expired", handleExpiredSession);
    return () =>
      window.removeEventListener("dacn-auth-expired", handleExpiredSession);
  }, []);
  useEffect(() => {
    if (!session?.accessToken) return;
    let active = true;
    request<User>("/auth/me", session.accessToken)
      .then((user) => {
        if (active)
          setSession((current) => (current ? { ...current, user } : current));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [session?.accessToken]);
  if (!session) return <Login onLogin={onLogin} />;
  const role = session.user.role;
  const navItems = menus[role] as readonly (readonly [string, string, any])[];
  const pageTitle = section
    ? `${section.courseName || section.code || "Lớp học phần"}`
    : nav === "profile"
      ? "Hồ sơ cá nhân"
      : navItems.find((x) => x[1] === nav)?.[0] || "Tổng quan";
  return (
    <div className="shell">
      <aside className={cn("sidebar", mobile && "sidebar-open")}>
        <div className="brand">
          <span className="brand-mark">D</span>
          <span>
            Học tập<span className="brand-sub">HỆ THỐNG HỌC VỤ</span>
          </span>
          <button
            className="icon-button mobile-close"
            onClick={() => setMobile(false)}
            aria-label="Đóng menu"
          >
            <X size={18} />
          </button>
        </div>
        <div className="side-label">KHÔNG GIAN LÀM VIỆC</div>
        <nav>
          {navItems.map(([label, key, Icon]) => (
            <button
              key={key}
              className={cn("nav-item", nav === key && !section && "active")}
              onClick={() => {
                setNav(key);
                setSection(null);
                setMobile(false);
              }}
            >
              <Icon size={18} />
              <span>{label}</span>
              {key === "notifications" && unread > 0 && (
                <b className="nav-count">{unread}</b>
              )}
            </button>
          ))}
        </nav>
        {role !== "Student" && (
          <>
            <div className="side-label side-label-lower">
              KHÔNG GIAN SINH VIÊN
            </div>
            <div className="side-note">
              <span className="dot-green" />
              Học kỳ đang hoạt động
            </div>
          </>
        )}
        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <CircleHelp size={16} />
            <span>Hỗ trợ sử dụng</span>
          </div>
          <div className="user-mini">
            <button
              className="user-mini-link"
              title="Xem hồ sơ cá nhân"
              onClick={() => {
                setNav("profile");
                setSection(null);
                setMobile(false);
              }}
            >
              <div className="avatar">{session.user.fullName.slice(0, 1)}</div>
              <div className="user-mini-copy">
                <b>{session.user.fullName}</b>
                <span>{roleName[role]}</span>
              </div>
            </button>
            <button className="icon-button" title="Đăng xuất" onClick={logout}>
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
      {mobile && (
        <button
          className="scrim"
          onClick={() => setMobile(false)}
          aria-label="Đóng menu"
        />
      )}
      <main className="main-area">
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            onClick={() => setMobile(true)}
            aria-label="Mở menu"
          >
            <Menu />
          </button>
          <div className="crumb">
            Không gian học tập <ChevronRight size={14} />{" "}
            <strong>{section ? "Lớp học phần" : pageTitle}</strong>
          </div>
          <div className="top-actions">
            <span className="today">
              {new Intl.DateTimeFormat("vi-VN", {
                weekday: "long",
                day: "numeric",
                month: "long",
              }).format(new Date())}
            </span>
            <button
              className="icon-button notification-button"
              aria-label="Thông báo"
              onClick={() => {
                if (role === "Student") setNav("notifications");
              }}
            >
              <Bell size={18} />
              {unread > 0 && <i />}
            </button>
            <button
              className="profile-chip"
              onClick={() => setPasswordOpen(true)}
            >
              <span className="avatar avatar-small">
                {session.user.fullName.slice(0, 1)}
              </span>
              <ChevronDown size={14} />
            </button>
          </div>
        </header>
        <div className="page-wrap">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                {roleName[role].toUpperCase()} · CỔNG HỌC TẬP
              </div>
              <h1>{pageTitle}</h1>
              <p>
                {section
                  ? `${section.code || ""} · ${section.semesterName || ""}`
                  : pageDescription(nav, role)}
              </p>
            </div>
            {section && (
              <button
                className="button button-quiet"
                onClick={() => setSection(null)}
              >
                ← Quay lại danh sách
              </button>
            )}
          </div>
          <Content
            key={`${role}-${nav}-${section?.id || ""}`}
            session={session}
            nav={section ? "section-detail" : nav}
            section={section}
            onSection={setSection}
            onNotice={notify}
            onReload={reload}
          />
          <footer className="page-footer">
            <span>HỆ THỐNG HỖ TRỢ HỌC TẬP</span>
            <span>DACN · {new Date().getFullYear()}</span>
          </footer>
        </div>
      </main>
      {passwordOpen && (
        <ChangePassword
          session={session}
          close={() => setPasswordOpen(false)}
          done={notify}
        />
      )}
      {toast && (
        <div className="toast">
          <Check size={17} />
          {toast}
        </div>
      )}
    </div>
  );
}

function pageDescription(nav: string, role: string) {
  const d: Record<string, string> = {
    overview: "Theo dõi tiến độ học tập và các hoạt động gần đây.",
    profile: "Thông tin cá nhân và thông tin liên hệ của bạn.",
    users: "Quản lý tài khoản và hồ sơ trong hệ thống.",
    import: "Tạo hồ sơ sinh viên từ bảng tính Excel.",
    catalogs: "Quản lý khoa và danh mục môn học.",
    semesters: "Thiết lập các học kỳ của chương trình.",
    rooms: "Quản lý phòng, tòa nhà, tầng và sức chứa.",
    sections: "Theo dõi lớp học phần, sĩ số và hoạt động học tập.",
    models: "Theo dõi chất lượng và phiên bản mô hình dự đoán.",
    warnings: "Gửi và theo dõi cảnh báo học tập.",
    "my-sections": "Điểm số, chuyên cần và thông tin các lớp đang học.",
    timetable: "Thời khóa biểu hằng tuần, bao gồm phòng học và tòa nhà.",
    schedule: "Các buổi học theo từng ngày trong tuần.",
    exams: "Lịch thi, phòng thi và điểm thi cuối kỳ.",
    transcript: "Điểm tổng kết và GPA theo học kỳ, năm học, toàn khóa.",
    "my-risks": "Các tín hiệu và gợi ý hỗ trợ cho từng môn học.",
    notifications: "Cập nhật từ giảng viên và hệ thống.",
  };
  return (
    d[nav] ||
    (role === "Student"
      ? "Tổng quan việc học của bạn."
      : "Tổng quan hoạt động đào tạo.")
  );
}

function Content({
  session,
  nav,
  section,
  onSection,
  onNotice,
  onReload,
}: {
  session: Session;
  nav: string;
  section: Row | null;
  onSection: (s: Row | null) => void;
  onNotice: (s: string) => void;
  onReload: () => void;
}) {
  if (nav === "overview")
    return <Dashboard session={session} onSection={onSection} />;
  if (nav === "users") return <UsersPage session={session} notice={onNotice} />;
  if (nav === "import")
    return <ImportPage session={session} notice={onNotice} />;
  if (nav === "catalogs")
    return <CatalogPage session={session} notice={onNotice} />;
  if (nav === "semesters")
    return <SemestersPage session={session} notice={onNotice} />;
  if (nav === "rooms") return <RoomsPage session={session} notice={onNotice} />;
  if (nav === "sections")
    return <SectionsPage session={session} onSection={onSection} />;
  if (nav === "section-detail" && section)
    return (
      <SectionDetail
        session={session}
        section={section}
        notice={onNotice}
        reload={onReload}
      />
    );
  if (nav === "models")
    return <ModelsPage session={session} notice={onNotice} />;
  if (nav === "warnings") return <WarningsPage session={session} />;
  if (nav === "profile")
    return <ProfilePage session={session} notice={onNotice} />;
  if (nav === "my-sections") return <MySections session={session} />;
  if (nav === "timetable") return <TimetablePage session={session} />;
  if (nav === "exams") return <ExamsPage session={session} />;
  if (nav === "transcript") return <TranscriptPage session={session} />;
  if (nav === "my-risks") return <MyRisks session={session} />;
  if (nav === "notifications")
    return <Notifications session={session} reload={onReload} />;
  return <Dashboard session={session} onSection={onSection} />;
}

function Dashboard({
  session,
  onSection,
}: {
  session: Session;
  onSection: (s: Row) => void;
}) {
  const role = session.user.role;
  if (role === "Student") return <StudentDashboard session={session} />;
  if (role === "Admin") return <AdminOverview session={session} />;
  const {
    data: sections,
    error,
    busy,
  } = useLoad<Row[]>("/sections?page=1&pageSize=100", session.accessToken);
  return (
    <>
      <div className="welcome-band">
        <div>
          <div className="eyebrow light">TỔNG QUAN HỌC VỤ</div>
          <h2>Chào mừng trở lại</h2>
          <p>
            Chọn một lớp để điểm danh, cập nhật kết quả và hỗ trợ sinh viên.
          </p>
        </div>
        <div className="welcome-icon">
          <Activity size={28} />
        </div>
      </div>
      <div className="section-title-row">
        <div>
          <div className="eyebrow">KHÔNG GIAN ĐÀO TẠO</div>
          <h2>Lớp đang giảng dạy</h2>
        </div>
        <span className="subtle-count">{sections?.length || 0} LỚP</span>
      </div>
      <div className="section-grid">
        {busy ? (
          <Loading />
        ) : error ? (
          <ErrorBox message={error} />
        ) : sections?.length ? (
          sections.map((s) => (
            <SectionCard key={s.id} s={s} onClick={() => onSection(s)} />
          ))
        ) : (
          <Empty
            title="Chưa có lớp học phần"
            text="Khi lớp học phần được tạo, danh sách sẽ xuất hiện ở đây."
          />
        )}
      </div>
    </>
  );
}
