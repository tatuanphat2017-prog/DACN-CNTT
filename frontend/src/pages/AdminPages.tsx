import React, { useEffect, useState } from "react";
import {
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
  Search,
  Shield,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import type { Row, Session } from "../types";
import { request, send } from "../lib/api";
import { date, num, roleName, riskName, cn } from "../lib/format";
import {
  useLoad,
  SectionCard,
  Stat,
  RiskBadge,
  Table,
  Loading,
  ErrorBox,
  Empty,
  Panel,
  Button,
  Modal,
  Field,
} from "../components/shared";

export function UsersPage({
  session,
  notice,
}: {
  session: Session;
  notice: (s: string) => void;
}) {
  const { data, busy, error, load } = useLoad<any>(
    "/users?page=1&pageSize=100",
    session.accessToken,
  );
  const users = (Array.isArray(data) ? data : data?.items || []).filter(
    (u: Row) => u.role !== "Admin",
  );
  const [query, setQuery] = useState(""),
    [role, setRole] = useState(""),
    [edit, setEdit] = useState<Row | null | false>(false);
  const [detail, setDetail] = useState<Row | null>(null);
  const countRole = (r: string) =>
    users.filter((u: Row) => u.role === r).length;
  const locked = users.filter((u: Row) => !u.isActive).length;
  const rows = users.filter(
    (u: Row) =>
      (!role || u.role === role) &&
      `${u.username} ${u.fullName} ${u.email || ""}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const open = async (u: Row) => {
    try {
      setDetail(await request<Row>(`/users/${u.id}`, session.accessToken));
    } catch (e) {
      notice((e as Error).message);
    }
  };
  return (
    <>
      <div className="user-stats">
        <Stat
          label="TỔNG TÀI KHOẢN"
          value={busy ? "—" : users.length}
          icon={<Users />}
        />
        <Stat
          label="GIẢNG VIÊN"
          value={busy ? "—" : countRole("Lecturer")}
          icon={<BookOpen />}
        />
        <Stat
          label="SINH VIÊN"
          value={busy ? "—" : countRole("Student")}
          icon={<GraduationCap />}
        />
      </div>
      <Panel
        title="Tài khoản người dùng"
        description="Quản lý quyền truy cập, hồ sơ và trạng thái tài khoản."
        action={<Button onClick={() => setEdit(null)}>+ Tạo tài khoản</Button>}
      >
        <div className="toolbar">
          <div className="searchbox">
            <Search size={16} />
            <input
              placeholder="Tìm username, họ tên hoặc email"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            className="toolbar-select"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            <option value="">Tất cả vai trò</option>
            <option value="Lecturer">Giảng viên</option>
            <option value="Student">Sinh viên</option>
          </select>
          <span className="toolbar-count">
            Hiển thị {rows.length}/{users.length} tài khoản
            {locked > 0 ? ` · ${locked} đã khóa` : ""}
          </span>
        </div>
        {busy ? (
          <Loading />
        ) : error ? (
          <ErrorBox message={error} />
        ) : (
          <Table
            rows={rows}
            onRow={open}
            columns={[
              { key: "username", label: "TÀI KHOẢN" },
              { key: "fullName", label: "HỌ VÀ TÊN" },
              { key: "email", label: "EMAIL" },
              {
                key: "role",
                label: "VAI TRÒ",
                render: (v) => roleName[v] || v,
              },
              {
                key: "isActive",
                label: "TRẠNG THÁI",
                render: (v) => (
                  <span className={v ? "state-active" : "state-inactive"}>
                    {v ? "Đang hoạt động" : "Đã khóa"}
                  </span>
                ),
              },
              { key: "createdAt", label: "NGÀY TẠO", render: (v) => date(v) },
            ]}
          />
        )}
      </Panel>
      {edit !== false && (
        <UserForm
          session={session}
          initial={edit}
          close={() => setEdit(false)}
          saved={() => {
            setEdit(false);
            load();
            notice("Đã lưu tài khoản");
          }}
        />
      )}
      {detail && (
        <UserDetail
          session={session}
          user={detail}
          close={() => setDetail(null)}
          reload={() => {
            setDetail(null);
            load();
          }}
          notice={notice}
        />
      )}
    </>
  );
}

export function UserForm({
  session,
  initial,
  close,
  saved,
}: {
  session: Session;
  initial: Row | null;
  close: () => void;
  saved: () => void;
}) {
  const [form, setForm] = useState<any>(
    initial || {
      username: "",
      password: "",
      fullName: "",
      email: "",
      role: "Student",
      isActive: true,
      student: {
        studentCode: "",
        departmentId: "",
        className: "",
        enrollmentYear: new Date().getFullYear(),
      },
      lecturer: { lecturerCode: "", departmentId: "" },
    },
  );
  const [departments, setDepartments] = useState<Row[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    request<Row[]>("/departments", session.accessToken)
      .then(setDepartments)
      .catch(() => {});
  }, [session.accessToken]);
  const setProfile = (p: string, k: string, v: any) =>
    setForm({ ...form, [p]: { ...form[p], [k]: v } });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = {
        ...form,
        email: form.email || null,
        student:
          form.role === "Student"
            ? {
                ...form.student,
                departmentId: +form.student.departmentId,
                enrollmentYear: +form.student.enrollmentYear,
              }
            : null,
        lecturer:
          form.role === "Lecturer"
            ? { ...form.lecturer, departmentId: +form.lecturer.departmentId }
            : null,
      };
      if (initial)
        await request(
          `/users/${initial.id}`,
          session.accessToken,
          send("PUT", body),
        );
      else await request("/users", session.accessToken, send("POST", body));
      saved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title={initial ? "Cập nhật tài khoản" : "Tạo tài khoản"}
      close={close}
    >
      <form onSubmit={submit}>
        <div className="form-grid">
          <Field label="Tên đăng nhập">
            <input
              required
              disabled={!!initial}
              value={form.username || ""}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
            />
          </Field>
          {!initial && (
            <Field label="Mật khẩu ban đầu">
              <input
                type="password"
                minLength={8}
                required
                value={form.password || ""}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </Field>
          )}
          <Field label="Họ và tên">
            <input
              required
              value={form.fullName || ""}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </Field>
          <Field label="Email">
            <input
              type="email"
              value={form.email || ""}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </Field>
          {!initial && (
            <Field label="Vai trò">
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="Student">Sinh viên</option>
                <option value="Lecturer">Giảng viên</option>
              </select>
            </Field>
          )}
          {initial && (
            <Field label="Trạng thái">
              <select
                value={String(form.isActive)}
                onChange={(e) =>
                  setForm({ ...form, isActive: e.target.value === "true" })
                }
              >
                <option value="true">Đang hoạt động</option>
                <option value="false">Khóa tài khoản</option>
              </select>
            </Field>
          )}
          {form.role === "Student" && (
            <>
              <Field label="Mã sinh viên">
                <input
                  required
                  value={form.student?.studentCode || ""}
                  onChange={(e) =>
                    setProfile("student", "studentCode", e.target.value)
                  }
                />
              </Field>
              <Field label="Khoa">
                <select
                  required
                  value={form.student?.departmentId || ""}
                  onChange={(e) =>
                    setProfile("student", "departmentId", e.target.value)
                  }
                >
                  <option value="">Chọn khoa</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Lớp hành chính">
                <input
                  required
                  value={form.student?.className || ""}
                  onChange={(e) =>
                    setProfile("student", "className", e.target.value)
                  }
                />
              </Field>
              <Field label="Năm nhập học">
                <input
                  type="number"
                  required
                  value={form.student?.enrollmentYear || ""}
                  onChange={(e) =>
                    setProfile("student", "enrollmentYear", e.target.value)
                  }
                />
              </Field>
            </>
          )}
          {form.role === "Lecturer" && (
            <>
              <Field label="Mã giảng viên">
                <input
                  required
                  value={form.lecturer?.lecturerCode || ""}
                  onChange={(e) =>
                    setProfile("lecturer", "lecturerCode", e.target.value)
                  }
                />
              </Field>
              <Field label="Khoa">
                <select
                  required
                  value={form.lecturer?.departmentId || ""}
                  onChange={(e) =>
                    setProfile("lecturer", "departmentId", e.target.value)
                  }
                >
                  <option value="">Chọn khoa</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </Field>
            </>
          )}
        </div>
        {error && <ErrorBox message={error} />}
        <div className="modal-actions">
          <Button kind="outline" onClick={close}>
            Hủy
          </Button>
          <Button disabled={busy}>
            {busy ? "Đang lưu…" : "Lưu tài khoản"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function UserDetail({
  session,
  user,
  close,
  reload,
  notice,
}: {
  session: Session;
  user: Row;
  close: () => void;
  reload: () => void;
  notice: (s: string) => void;
}) {
  const [reset, setReset] = useState(false),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [working, setWorking] = useState(false);
  // Khóa hoặc mở khóa: giữ nguyên dữ liệu, chỉ đổi trạng thái đăng nhập
  const toggleActive = async () => {
    setWorking(true);
    setError("");
    try {
      await request(
        `/users/${user.id}`,
        session.accessToken,
        send("PUT", {
          fullName: user.fullName,
          email: user.email,
          isActive: !user.isActive,
        }),
      );
      notice(user.isActive ? "Đã khóa tài khoản" : "Đã mở khóa tài khoản");
      reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setWorking(false);
    }
  };
  // Chỉ xóa được tài khoản chưa có dữ liệu học tập; tài khoản đã có dữ liệu thì khóa
  const remove = async () => {
    if (
      !window.confirm(
        `Xóa tài khoản ${user.username} (${user.fullName})? Thao tác này không thể hoàn tác.`,
      )
    )
      return;
    setWorking(true);
    setError("");
    try {
      await request(`/users/${user.id}`, session.accessToken, send("DELETE"));
      notice("Đã xóa tài khoản");
      reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setWorking(false);
    }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await request(
        `/users/${user.id}/reset-password`,
        session.accessToken,
        send("POST", { newPassword: password }),
      );
      notice("Đã đặt lại mật khẩu");
      setReset(false);
      setPassword("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Modal title="Thông tin tài khoản" close={close}>
      <div className="user-detail">
        <div className="avatar avatar-large">{user.fullName?.slice(0, 1)}</div>
        <h3>{user.fullName}</h3>
        <p>
          {user.username} · {roleName[user.role]}
        </p>
        <div className="detail-grid">
          <span>Email</span>
          <b>{user.email || "Chưa cập nhật"}</b>
          <span>Trạng thái</span>
          <b>{user.isActive ? "Đang hoạt động" : "Đã khóa"}</b>
          {user.student && (
            <>
              <span>Mã sinh viên</span>
              <b>{user.student.studentCode}</b>
              <span>Lớp</span>
              <b>{user.student.className}</b>
            </>
          )}
          {user.lecturer && (
            <>
              <span>Mã giảng viên</span>
              <b>{user.lecturer.lecturerCode}</b>
            </>
          )}
        </div>
      </div>
      {reset ? (
        <form onSubmit={submit}>
          <Field label="Mật khẩu mới">
            <input
              type="password"
              minLength={8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          {error && <ErrorBox message={error} />}
          <div className="modal-actions">
            <Button kind="outline" onClick={() => setReset(false)}>
              Hủy
            </Button>
            <Button>Đặt lại mật khẩu</Button>
          </div>
        </form>
      ) : (
        <>
          {error && <ErrorBox message={error} />}
          <div className="modal-actions">
            <Button kind="outline" onClick={close}>
              Đóng
            </Button>
            <Button kind="danger" disabled={working} onClick={remove}>
              Xóa tài khoản
            </Button>
            <Button kind="outline" disabled={working} onClick={toggleActive}>
              {user.isActive ? "Khóa tài khoản" : "Mở khóa"}
            </Button>
            <Button onClick={() => setReset(true)}>Đặt lại mật khẩu</Button>
          </div>
        </>
      )}
    </Modal>
  );
}

export function CatalogPage({
  session,
  notice,
}: {
  session: Session;
  notice: (s: string) => void;
}) {
  const [tab, setTab] = useState("departments");
  return (
    <>
      <div className="tabbar tabbar-in-panel">
        <button
          className={tab === "departments" ? "tab-active" : ""}
          onClick={() => setTab("departments")}
        >
          Khoa
        </button>
        <button
          className={tab === "courses" ? "tab-active" : ""}
          onClick={() => setTab("courses")}
        >
          Môn học
        </button>
      </div>
      {tab === "departments" ? (
        <DepartmentManager session={session} notice={notice} />
      ) : (
        <CourseManager session={session} notice={notice} />
      )}
    </>
  );
}

export function DepartmentManager({
  session,
  notice,
}: {
  session: Session;
  notice: (s: string) => void;
}) {
  const { data, busy, error, load } = useLoad<Row[]>(
    "/departments",
    session.accessToken,
  );
  const [edit, setEdit] = useState<Row | null | false>(false);
  const [form, setForm] = useState<any>({ code: "", name: "" }),
    [err, setErr] = useState("");
  const open = (r?: Row) => {
    setForm(r ? { ...r } : { code: "", name: "" });
    setEdit(r || null);
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await request(
        edit ? `/departments/${(edit as Row).id}` : "/departments",
        session.accessToken,
        send(edit ? "PUT" : "POST", { code: form.code, name: form.name }),
      );
      setEdit(false);
      load();
      notice("Đã lưu khoa");
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const del = async (r: Row) => {
    if (!confirm(`Xóa khoa ${r.name}?`)) return;
    try {
      await request(
        `/departments/${r.id}`,
        session.accessToken,
        send("DELETE"),
      );
      load();
      notice("Đã xóa khoa");
    } catch (e) {
      notice((e as Error).message);
    }
  };
  return (
    <Panel
      title="Danh mục khoa"
      action={<Button onClick={() => open()}>+ Thêm khoa</Button>}
    >
      {busy ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : (
        <Table
          rows={data || []}
          columns={[
            { key: "code", label: "MÃ KHOA" },
            { key: "name", label: "TÊN KHOA" },
            {
              key: "actions",
              label: "",
              render: (_: any, r: Row) => (
                <div className="row-actions">
                  <button className="text-action" onClick={() => open(r)}>
                    Sửa
                  </button>
                  <button
                    className="text-action danger-text"
                    onClick={() => del(r)}
                  >
                    Xóa
                  </button>
                </div>
              ),
            },
          ]}
        />
      )}
      {edit !== false && (
        <Modal
          title={edit ? "Sửa khoa" : "Thêm khoa"}
          close={() => setEdit(false)}
        >
          <form onSubmit={save}>
            <Field label="Mã khoa">
              <input
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
              />
            </Field>
            <Field label="Tên khoa">
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            {err && <ErrorBox message={err} />}
            <div className="modal-actions">
              <Button kind="outline" onClick={() => setEdit(false)}>
                Hủy
              </Button>
              <Button>Lưu</Button>
            </div>
          </form>
        </Modal>
      )}
    </Panel>
  );
}

export function CourseManager({
  session,
  notice,
}: {
  session: Session;
  notice: (s: string) => void;
}) {
  const { data, busy, error, load } = useLoad<any>(
    "/courses?page=1&pageSize=100",
    session.accessToken,
  );
  const rows = Array.isArray(data) ? data : data?.items || [];
  const { data: deps } = useLoad<Row[]>("/departments", session.accessToken);
  const [edit, setEdit] = useState<Row | null | false>(false),
    [form, setForm] = useState<any>({
      code: "",
      name: "",
      credits: 3,
      departmentId: "",
    }),
    [err, setErr] = useState("");
  const open = (r?: Row) => {
    setForm(
      r ? { ...r } : { code: "", name: "", credits: 3, departmentId: "" },
    );
    setEdit(r || null);
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await request(
        edit ? `/courses/${(edit as Row).id}` : "/courses",
        session.accessToken,
        send(edit ? "PUT" : "POST", {
          ...form,
          credits: +form.credits,
          departmentId: +form.departmentId,
        }),
      );
      setEdit(false);
      load();
      notice("Đã lưu môn học");
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const del = async (r: Row) => {
    if (!confirm(`Xóa môn ${r.name}?`)) return;
    try {
      await request(`/courses/${r.id}`, session.accessToken, send("DELETE"));
      load();
      notice("Đã xóa môn học");
    } catch (e) {
      notice((e as Error).message);
    }
  };
  return (
    <Panel
      title="Danh mục môn học"
      description="Quản lý mã môn, tín chỉ và khoa phụ trách."
      action={<Button onClick={() => open()}>+ Thêm môn học</Button>}
    >
      {busy ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : (
        <Table
          rows={rows}
          columns={[
            { key: "code", label: "MÃ MÔN" },
            { key: "name", label: "TÊN MÔN HỌC" },
            { key: "credits", label: "TÍN CHỈ" },
            { key: "departmentName", label: "KHOA" },
            {
              key: "actions",
              label: "",
              render: (_: any, r: Row) => (
                <div className="row-actions">
                  <button className="text-action" onClick={() => open(r)}>
                    Sửa
                  </button>
                  <button
                    className="text-action danger-text"
                    onClick={() => del(r)}
                  >
                    Xóa
                  </button>
                </div>
              ),
            },
          ]}
        />
      )}
      {edit !== false && (
        <Modal
          title={edit ? "Sửa môn học" : "Thêm môn học"}
          close={() => setEdit(false)}
        >
          <form onSubmit={save}>
            <div className="form-grid">
              <Field label="Mã môn">
                <input
                  required
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                />
              </Field>
              <Field label="Tên môn">
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </Field>
              <Field label="Số tín chỉ">
                <input
                  type="number"
                  min="1"
                  max="20"
                  required
                  value={form.credits}
                  onChange={(e) =>
                    setForm({ ...form, credits: e.target.value })
                  }
                />
              </Field>
              <Field label="Khoa">
                <select
                  required
                  value={form.departmentId}
                  onChange={(e) =>
                    setForm({ ...form, departmentId: e.target.value })
                  }
                >
                  <option value="">Chọn khoa</option>
                  {deps?.map((d) => (
                    <option value={d.id} key={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {err && <ErrorBox message={err} />}
            <div className="modal-actions">
              <Button kind="outline" onClick={() => setEdit(false)}>
                Hủy
              </Button>
              <Button>Lưu môn học</Button>
            </div>
          </form>
        </Modal>
      )}
    </Panel>
  );
}

export function SemestersPage({
  session,
  notice,
}: {
  session: Session;
  notice: (s: string) => void;
}) {
  const { data, busy, error, load } = useLoad<Row[]>(
    "/semesters",
    session.accessToken,
  );
  const { data: current } = useLoad<Row>(
    "/semesters/current",
    session.accessToken,
  );
  const [edit, setEdit] = useState<Row | null | false>(false);
  const [form, setForm] = useState<any>({
      name: "",
      startDate: "",
      endDate: "",
      isCurrent: false,
    }),
    [err, setErr] = useState("");
  const open = (r?: Row) => {
    setForm(
      r
        ? {
            ...r,
            startDate: r.startDate?.slice(0, 10),
            endDate: r.endDate?.slice(0, 10),
          }
        : { name: "", startDate: "", endDate: "", isCurrent: false },
    );
    setEdit(r || null);
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await request(
        edit ? `/semesters/${(edit as Row).id}` : "/semesters",
        session.accessToken,
        send(edit ? "PUT" : "POST", form),
      );
      setEdit(false);
      load();
      notice("Đã lưu học kỳ");
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const del = async (r: Row) => {
    if (!confirm(`Xóa ${r.name}?`)) return;
    try {
      await request(`/semesters/${r.id}`, session.accessToken, send("DELETE"));
      load();
      notice("Đã xóa học kỳ");
    } catch (e) {
      notice((e as Error).message);
    }
  };
  return (
    <Panel
      title="Danh sách học kỳ"
      description={
        current
          ? `Học kỳ hiện tại: ${current.name}. Chọn học kỳ hiện tại để hệ thống ưu tiên trong các màn hình học vụ.`
          : "Chưa thiết lập học kỳ hiện tại."
      }
      action={<Button onClick={() => open()}>+ Tạo học kỳ</Button>}
    >
      {busy ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : (
        <Table
          rows={data || []}
          columns={[
            { key: "name", label: "TÊN HỌC KỲ" },
            { key: "startDate", label: "BẮT ĐẦU", render: (v) => date(v) },
            { key: "endDate", label: "KẾT THÚC", render: (v) => date(v) },
            {
              key: "isCurrent",
              label: "TRẠNG THÁI",
              render: (v) =>
                v ? (
                  <span className="risk-badge risk-low">Đang diễn ra</span>
                ) : (
                  "Đã lưu"
                ),
            },
            {
              key: "actions",
              label: "",
              render: (_: any, r: Row) => (
                <div className="row-actions">
                  <button className="text-action" onClick={() => open(r)}>
                    Sửa
                  </button>
                  <button
                    className="text-action danger-text"
                    onClick={() => del(r)}
                  >
                    Xóa
                  </button>
                </div>
              ),
            },
          ]}
        />
      )}
      {edit !== false && (
        <Modal
          title={edit ? "Cập nhật học kỳ" : "Tạo học kỳ"}
          close={() => setEdit(false)}
        >
          <form onSubmit={save}>
            <Field label="Tên học kỳ">
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <div className="form-grid">
              <Field label="Ngày bắt đầu">
                <input
                  type="date"
                  required
                  value={form.startDate}
                  onChange={(e) =>
                    setForm({ ...form, startDate: e.target.value })
                  }
                />
              </Field>
              <Field label="Ngày kết thúc">
                <input
                  type="date"
                  required
                  value={form.endDate}
                  onChange={(e) =>
                    setForm({ ...form, endDate: e.target.value })
                  }
                />
              </Field>
            </div>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={form.isCurrent}
                onChange={(e) =>
                  setForm({ ...form, isCurrent: e.target.checked })
                }
              />{" "}
              Đặt làm học kỳ hiện tại
            </label>
            {err && <ErrorBox message={err} />}
            <div className="modal-actions">
              <Button kind="outline" onClick={() => setEdit(false)}>
                Hủy
              </Button>
              <Button>Lưu học kỳ</Button>
            </div>
          </form>
        </Modal>
      )}
    </Panel>
  );
}

export function ImportPage({
  session,
  notice,
}: {
  session: Session;
  notice: (s: string) => void;
}) {
  const [file, setFile] = useState<File | null>(null),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState<Row | null>(null),
    [error, setError] = useState("");
  const upload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError("");
    const fd = new FormData();
    fd.append("file", file);
    try {
      setResult(
        await request<Row>("/import/students", session.accessToken, {
          method: "POST",
          body: fd,
        }),
      );
      notice("Đã xử lý file nhập sinh viên");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="import-layout">
      <Panel
        title="Nhập danh sách sinh viên"
        description="Tải file Excel theo mẫu để tạo tài khoản hàng loạt."
      >
        <div className="import-hint">
          <FileSpreadsheet size={22} />
          <div>
            <b>Định dạng .xlsx · tối đa 5 MB</b>
            <span>
              Tối đa 500 dòng. Cột bắt buộc: MSSV, Họ tên, Mã khoa, Lớp, Năm
              nhập học. Email không bắt buộc.
            </span>
          </div>
        </div>
        <form onSubmit={upload}>
          <label className="file-drop">
            <input
              type="file"
              accept=".xlsx"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
            <div className="upload-icon">
              <FileSpreadsheet />
            </div>
            <b>{file ? file.name : "Chọn file Excel từ thiết bị"}</b>
            <span>
              {file ? "Nhấn để chọn file khác" : "hoặc kéo thả file vào đây"}
            </span>
            <span className="file-button">Chọn tệp</span>
          </label>
          {error && <ErrorBox message={error} />}
          <Button disabled={!file || busy}>
            {busy ? "Đang nhập dữ liệu…" : "Tải lên và nhập"}
          </Button>
        </form>
        {result && (
          <div className="import-result">
            <div className="result-stats">
              <div>
                <b>{result.totalRows}</b>
                <span>Tổng dòng</span>
              </div>
              <div>
                <b className="text-green">{result.created}</b>
                <span>Đã tạo</span>
              </div>
              <div>
                <b>{result.skipped}</b>
                <span>Bỏ qua</span>
              </div>
              <div>
                <b className="danger-text">{result.errors?.length || 0}</b>
                <span>Lỗi</span>
              </div>
            </div>
            {result.errors?.length > 0 && (
              <Table
                rows={result.errors}
                columns={[
                  { key: "row", label: "DÒNG" },
                  { key: "message", label: "LỖI" },
                ]}
              />
            )}
          </div>
        )}
      </Panel>
      <Panel
        title="Quy trình nhập"
        description="Một vài điểm cần chuẩn bị trước khi tải lên."
      >
        <ol className="steps">
          <li>
            <b>Kiểm tra tiêu đề cột</b>
            <span>
              Giữ đúng tên cột theo hướng dẫn để hệ thống nhận diện dữ liệu.
            </span>
          </li>
          <li>
            <b>Đối chiếu mã khoa</b>
            <span>Mã khoa trong file cần tồn tại trong danh mục hiện tại.</span>
          </li>
          <li>
            <b>Rà soát kết quả</b>
            <span>
              Các dòng hợp lệ vẫn được tạo dù một số dòng khác gặp lỗi.
            </span>
          </li>
        </ol>
      </Panel>
    </div>
  );
}

export function ModelsPage({
  session,
  notice,
}: {
  session: Session;
  notice: (s: string) => void;
}) {
  const { data, busy, error, load } = useLoad<Row[]>(
    "/ml/models",
    session.accessToken,
  );
  const { data: status, load: loadStatus } = useLoad<Row>(
    "/ml/retrain/status",
    session.accessToken,
  );
  const [working, setWorking] = useState(false),
    [showData, setShowData] = useState(false),
    [training, setTraining] = useState<Row[] | null>(null),
    [trainingError, setTrainingError] = useState("");
  useEffect(() => {
    if (status?.status !== "Running") return;
    const timer = window.setInterval(() => void loadStatus(), 2500);
    return () => window.clearInterval(timer);
  }, [status?.status, loadStatus]);
  useEffect(() => {
    if (status?.status === "Succeeded") void load();
  }, [status?.status, load]);
  const retrain = async () => {
    setWorking(true);
    try {
      await request("/ml/retrain", session.accessToken, send("POST", {}));
      notice("Đã bắt đầu huấn luyện nền");
      loadStatus();
    } catch (e) {
      notice((e as Error).message);
    } finally {
      setWorking(false);
    }
  };
  const activate = async (id: number) => {
    if (!confirm("Chuyển sang sử dụng phiên bản mô hình này?")) return;
    try {
      await request(
        `/ml/models/${id}/activate`,
        session.accessToken,
        send("POST", {}),
      );
      notice("Đã kích hoạt mô hình");
      load();
    } catch (e) {
      notice((e as Error).message);
    }
  };
  const previewData = async () => {
    setShowData(true);
    setTrainingError("");
    try {
      setTraining(
        await request<Row[]>("/ml/training-data", session.accessToken),
      );
    } catch (e) {
      setTrainingError((e as Error).message);
    }
  };
  return (
    <>
      <div className="model-status">
        <div>
          <div className="eyebrow">HUẤN LUYỆN MÔ HÌNH</div>
          <h3>
            {status?.status === "Running"
              ? "Đang huấn luyện…"
              : status?.status === "Failed"
                ? "Lần huấn luyện gần nhất thất bại"
                : status?.status === "Succeeded"
                  ? "Đã hoàn tất huấn luyện"
                  : "Sẵn sàng cập nhật"}
          </h3>
          <p>
            {status?.message ||
              "Dữ liệu lịch sử từ hệ thống sẽ được dùng để tạo phiên bản mới."}
          </p>
        </div>
        <div className="model-actions">
          <Button kind="outline" onClick={previewData}>
            Xem dữ liệu huấn luyện
          </Button>
          <Button
            onClick={retrain}
            disabled={working || status?.status === "Running"}
          >
            <Sparkles size={16} />
            {working || status?.status === "Running"
              ? "Đang xử lý"
              : "Huấn luyện lại"}
          </Button>
        </div>
      </div>
      <Panel
        title="Các phiên bản mô hình"
        description="Mô hình mới được tự kích hoạt theo tiêu chí đánh giá của backend."
      >
        {busy ? (
          <Loading />
        ) : error ? (
          <ErrorBox message={error} />
        ) : (
          <Table
            rows={data || []}
            columns={[
              {
                key: "version",
                label: "PHIÊN BẢN",
                render: (v, r) => (
                  <div>
                    <b>{v}</b>
                    {r.isActive && (
                      <span className="active-label">ĐANG DÙNG</span>
                    )}
                  </div>
                ),
              },
              { key: "algorithm", label: "THUẬT TOÁN" },
              { key: "accuracy", label: "ACCURACY", render: (v) => num(v, 3) },
              {
                key: "precision",
                label: "PRECISION",
                render: (v) => num(v, 3),
              },
              { key: "recall", label: "RECALL", render: (v) => num(v, 3) },
              { key: "f1", label: "F1", render: (v) => num(v, 3) },
              {
                key: "rocAuc",
                label: "ROC-AUC",
                render: (v) => <b>{num(v, 3)}</b>,
              },
              { key: "trainedAt", label: "HUẤN LUYỆN", render: (v) => date(v) },
              {
                key: "actions",
                label: "",
                render: (_: any, r: Row) =>
                  r.isActive ? (
                    ""
                  ) : (
                    <button
                      className="text-action"
                      onClick={() => activate(r.id)}
                    >
                      Kích hoạt
                    </button>
                  ),
              },
            ]}
          />
        )}
      </Panel>
      {showData && (
        <Modal title="Dữ liệu huấn luyện" close={() => setShowData(false)}>
          {trainingError ? (
            <ErrorBox message={trainingError} />
          ) : training ? (
            <>
              <div className="inline-message">
                {training.length} bản ghi · dữ liệu không chứa thông tin nhận
                dạng sinh viên.
              </div>
              <Table
                rows={training.slice(0, 50)}
                columns={[
                  { key: "enrollmentId", label: "MÃ ĐĂNG KÝ" },
                  {
                    key: "absentRate",
                    label: "TỶ LỆ VẮNG",
                    render: (v) => num(v, 2),
                  },
                  {
                    key: "lateRate",
                    label: "TỶ LỆ TRỄ",
                    render: (v) => num(v, 2),
                  },
                  {
                    key: "assignmentScore",
                    label: "BÀI TẬP",
                    render: (v) => num(v),
                  },
                  {
                    key: "midtermScore",
                    label: "GIỮA KỲ",
                    render: (v) => num(v),
                  },
                  {
                    key: "priorGpa",
                    label: "GPA TRƯỚC ĐÓ",
                    render: (v) => num(v, 2),
                  },
                  {
                    key: "failed",
                    label: "Nhãn rớt",
                    render: (v) => (v ? "Rớt" : "Qua"),
                  },
                ]}
              />
              {training.length > 50 && (
                <p className="muted">Đang hiển thị 50 dòng đầu.</p>
              )}
            </>
          ) : (
            <Loading />
          )}
        </Modal>
      )}
    </>
  );
}

export function AdminOverview({ session }: { session: Session }) {
  const {
    data: trend,
    busy: trendBusy,
    error: trendError,
  } = useLoad<Row>("/stats/trend", session.accessToken);
  const [semesterId, setSemesterId] = useState("");
  const path = `/stats/overview${semesterId ? `?semesterId=${semesterId}` : ""}`;
  const {
    data: overview,
    busy,
    error,
  } = useLoad<Row>(path, session.accessToken);
  const semesters = trend?.years?.flatMap((year: Row) => year.semesters) || [];
  const summary = overview?.summary;
  const scoreBands = overview?.scoreDistribution || [];
  const gpaBands = overview?.gpaDistribution || [];
  const maxScore = Math.max(1, ...scoreBands.map((x: Row) => x.count));
  const maxGpa = Math.max(1, ...gpaBands.map((x: Row) => x.count));
  const metric = (v: unknown, suffix = "") =>
    v == null ? "Chưa có dữ liệu" : `${v}${suffix}`;
  const percent = (v: number | null) =>
    v == null ? "Chưa có dữ liệu" : `${(v * 100).toFixed(1)}%`;
  return (
    <>
      <div className="welcome-band">
        <div>
          <div className="eyebrow light">TỔNG QUAN ĐÀO TẠO</div>
          <h2>Theo dõi chất lượng học tập.</h2>
          <p>
            Chọn học kỳ để xem kết quả; các giá trị chưa có điểm cuối kỳ được
            hiển thị là chưa có dữ liệu.
          </p>
        </div>
        <div className="welcome-icon">
          <Sparkles size={28} />
        </div>
      </div>
      <Panel
        title="Tổng quan học kỳ"
        description="Số liệu điểm và GPA chỉ tính các đăng ký đã có kết quả cuối."
        action={
          <label className="semester-select">
            <span>CHỌN HỌC KỲ</span>
            <select
              value={semesterId}
              onChange={(e) => setSemesterId(e.target.value)}
            >
              <option value="">Học kỳ hiện tại / gần nhất</option>
              {semesters.map((s: Row) => (
                <option key={s.semesterId} value={s.semesterId}>
                  {s.semesterName} · {s.academicYear}
                </option>
              ))}
            </select>
          </label>
        }
      >
        {busy ? (
          <Loading />
        ) : error ? (
          <ErrorBox message={error} />
        ) : summary ? (
          <>
            <div className="admin-stat-grid">
              {[
                ["LỚP HỌC PHẦN", summary.sections],
                ["SINH VIÊN", summary.students],
                ["LƯỢT ĐĂNG KÝ", summary.enrollments],
                ["ĐÃ CÓ KẾT QUẢ", summary.graded],
                [
                  "ĐIỂM TRUNG BÌNH",
                  summary.averageScore == null
                    ? null
                    : num(summary.averageScore),
                ],
                [
                  "GPA TRUNG BÌNH",
                  summary.averageGpa == null
                    ? null
                    : num(summary.averageGpa, 2),
                ],
                [
                  "TỶ LỆ ĐẠT",
                  summary.passRate == null ? null : percent(summary.passRate),
                ],
                ["CẢNH BÁO", overview.warnings],
              ].map(([label, value]) => (
                <div className="admin-stat" key={String(label)}>
                  <span>{label}</span>
                  <b>{value == null ? "Chưa có dữ liệu" : value}</b>
                </div>
              ))}
            </div>
            <div className="stats-panels">
              <Panel
                title="Phân bố điểm tổng"
                description="Điểm tổng của các đăng ký đã được chấm."
              >
                <div className="bar-list">
                  {scoreBands.map((band: Row) => (
                    <div className="bar-row" key={band.label}>
                      <span>{band.label}</span>
                      <div>
                        <i
                          style={{ width: `${(band.count / maxScore) * 100}%` }}
                        />
                      </div>
                      <b>{band.count}</b>
                    </div>
                  ))}
                </div>
              </Panel>
              <Panel
                title="Phân bố GPA"
                description="GPA học kỳ theo nhóm xếp loại."
              >
                <div className="bar-list">
                  {gpaBands.map((band: Row) => (
                    <div className="bar-row" key={band.label}>
                      <span>{band.label}</span>
                      <div>
                        <i
                          style={{ width: `${(band.count / maxGpa) * 100}%` }}
                        />
                      </div>
                      <b>{band.count}</b>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
            <div className="stats-panels">
              <Panel
                title="Phân bố rủi ro"
                description="Dựa trên kết quả dự đoán mới nhất trong học kỳ."
              >
                <div className="risk-stat-bars">
                  {[
                    ["Thấp", overview.risk.low, "low"],
                    ["Trung bình", overview.risk.medium, "medium"],
                    ["Cao", overview.risk.high, "high"],
                    ["Chưa dự đoán", overview.risk.notPredicted, "none"],
                  ].map(([label, count, kind]) => (
                    <div
                      className={`risk-stat risk-stat-${kind}`}
                      key={String(label)}
                    >
                      <span>{label}</span>
                      <b>{count}</b>
                    </div>
                  ))}
                </div>
              </Panel>
              <Panel title="Thống kê theo lớp hành chính">
                <Table
                  rows={overview.classes || []}
                  columns={[
                    { key: "className", label: "LỚP" },
                    { key: "students", label: "SINH VIÊN" },
                    {
                      key: "averageGpa",
                      label: "GPA TB",
                      render: (v: number | null) =>
                        metric(v == null ? null : num(v, 2)),
                    },
                    {
                      key: "passRate",
                      label: "TỶ LỆ ĐẠT",
                      render: (v: number | null) => percent(v),
                    },
                  ]}
                />
              </Panel>
            </div>
            <Panel title="Kết quả theo môn học">
              <Table
                rows={overview.courses || []}
                columns={[
                  { key: "courseCode", label: "MÃ MÔN" },
                  { key: "courseName", label: "MÔN HỌC" },
                  { key: "graded", label: "ĐÃ CHẤM" },
                  {
                    key: "averageScore",
                    label: "ĐIỂM TB",
                    render: (v: number | null) =>
                      metric(v == null ? null : num(v)),
                  },
                  {
                    key: "passRate",
                    label: "TỶ LỆ ĐẠT",
                    render: (v: number | null) => percent(v),
                  },
                  {
                    key: "high",
                    label: "RỦI RO CAO",
                    render: (v: number) =>
                      v > 0 ? <span className="danger-text">{v}</span> : v,
                  },
                  { key: "medium", label: "RỦI RO TB" },
                  { key: "low", label: "RỦI RO THẤP" },
                ]}
              />
            </Panel>
          </>
        ) : (
          <Empty
            title="Chưa có dữ liệu thống kê"
            text="Học kỳ chưa có đăng ký học phần."
          />
        )}
      </Panel>
      <Panel
        title="Xu hướng theo năm học"
        description="Tổng hợp số liệu từng năm và từng học kỳ. Học kỳ đang học có thể chưa có điểm/GPA."
      >
        {trendBusy ? (
          <Loading />
        ) : trendError ? (
          <ErrorBox message={trendError} />
        ) : !trend?.years?.length ? (
          <Empty
            title="Chưa có năm học"
            text="Thống kê sẽ xuất hiện khi có học kỳ."
          />
        ) : (
          <div className="year-trend-list">
            {trend.years.map((year: Row) => (
              <details className="year-trend" key={year.academicYear}>
                <summary>
                  <b>Năm học {year.academicYear}</b>
                  <span>{year.students} sinh viên</span>
                  <span>{year.graded} kết quả</span>
                  <span>
                    Điểm TB{" "}
                    {metric(
                      year.averageScore == null ? null : num(year.averageScore),
                    )}
                  </span>
                  <span>
                    GPA TB{" "}
                    {metric(
                      year.averageGpa == null ? null : num(year.averageGpa, 2),
                    )}
                  </span>
                  <span>Tỷ lệ đạt {percent(year.passRate)}</span>
                </summary>
                <Table
                  rows={year.semesters || []}
                  columns={[
                    { key: "semesterName", label: "HỌC KỲ" },
                    { key: "sections", label: "LỚP" },
                    { key: "students", label: "SINH VIÊN" },
                    { key: "graded", label: "ĐÃ CHẤM" },
                    {
                      key: "averageScore",
                      label: "ĐIỂM TB",
                      render: (v: number | null) =>
                        metric(v == null ? null : num(v)),
                    },
                    {
                      key: "averageGpa",
                      label: "GPA TB",
                      render: (v: number | null) =>
                        metric(v == null ? null : num(v, 2)),
                    },
                    {
                      key: "passRate",
                      label: "TỶ LỆ ĐẠT",
                      render: (v: number | null) => percent(v),
                    },
                  ]}
                />
              </details>
            ))}
          </div>
        )}
      </Panel>
    </>
  );
}

export function RoomsPage({
  session,
  notice,
}: {
  session: Session;
  notice: (message: string) => void;
}) {
  const { data, busy, error, load } = useLoad<Row[]>(
    "/rooms",
    session.accessToken,
  );
  const [edit, setEdit] = useState<Row | null | false>(false);
  const [form, setForm] = useState<Row>({
    code: "",
    building: "",
    floor: 1,
    capacity: 40,
  });
  const [formError, setFormError] = useState("");
  const open = (room?: Row) => {
    setForm(
      room ? { ...room } : { code: "", building: "", floor: 1, capacity: 40 },
    );
    setFormError("");
    setEdit(room || null);
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await request(
        edit ? `/rooms/${(edit as Row).id}` : "/rooms",
        session.accessToken,
        send(edit ? "PUT" : "POST", {
          ...form,
          floor: Number(form.floor),
          capacity: Number(form.capacity),
        }),
      );
      setEdit(false);
      await load();
      notice("Đã lưu phòng học");
    } catch (e) {
      setFormError((e as Error).message);
    }
  };
  const remove = async (room: Row) => {
    if (!confirm(`Xóa phòng ${room.code}?`)) return;
    try {
      await request(`/rooms/${room.id}`, session.accessToken, send("DELETE"));
      await load();
      notice("Đã xóa phòng học");
    } catch (e) {
      notice((e as Error).message);
    }
  };
  return (
    <Panel
      title="Phòng học"
      description="Quản lý mã phòng, tòa nhà, tầng và sức chứa."
      action={<Button onClick={() => open()}>+ Thêm phòng</Button>}
    >
      {busy ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : (
        <Table
          rows={data || []}
          columns={[
            { key: "code", label: "MÃ PHÒNG" },
            { key: "building", label: "TÒA" },
            { key: "floor", label: "TẦNG" },
            { key: "capacity", label: "SỨC CHỨA" },
            {
              key: "actions",
              label: "",
              render: (_: unknown, room: Row) => (
                <div className="row-actions">
                  <button className="text-action" onClick={() => open(room)}>
                    Sửa
                  </button>
                  <button
                    className="text-action danger-text"
                    onClick={() => remove(room)}
                  >
                    Xóa
                  </button>
                </div>
              ),
            },
          ]}
        />
      )}
      {edit !== false && (
        <Modal
          title={edit ? "Sửa phòng học" : "Thêm phòng học"}
          close={() => setEdit(false)}
        >
          <form onSubmit={save}>
            <div className="form-grid">
              <Field label="Mã phòng">
                <input
                  required
                  maxLength={20}
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                />
              </Field>
              <Field label="Tòa nhà">
                <input
                  required
                  maxLength={20}
                  value={form.building}
                  onChange={(e) =>
                    setForm({ ...form, building: e.target.value })
                  }
                />
              </Field>
              <Field label="Tầng">
                <input
                  type="number"
                  min="0"
                  max="50"
                  required
                  value={form.floor}
                  onChange={(e) => setForm({ ...form, floor: e.target.value })}
                />
              </Field>
              <Field label="Sức chứa">
                <input
                  type="number"
                  min="1"
                  max="1000"
                  required
                  value={form.capacity}
                  onChange={(e) =>
                    setForm({ ...form, capacity: e.target.value })
                  }
                />
              </Field>
            </div>
            {formError && <ErrorBox message={formError} />}
            <div className="modal-actions">
              <Button kind="outline" onClick={() => setEdit(false)}>
                Hủy
              </Button>
              <Button>Lưu phòng</Button>
            </div>
          </form>
        </Modal>
      )}
    </Panel>
  );
}
