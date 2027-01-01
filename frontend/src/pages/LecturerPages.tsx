import React, { useCallback, useEffect, useState } from "react";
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
import { SectionRequests } from "./RequestPages";
import { request, send } from "../lib/api";
import {
  date,
  hm,
  num,
  roleName,
  riskName,
  cn,
  missingNames,
} from "../lib/format";
import {
  useLoad,
  Status,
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

export function SectionsPage({
  session,
  onSection,
}: {
  session: Session;
  onSection: (s: Row) => void;
}) {
  const { data, error, busy, load } = useLoad<any>(
    "/sections?page=1&pageSize=100",
    session.accessToken,
  );
  const rows = Array.isArray(data) ? data : data?.items || [];
  const { data: semesters } = useLoad<Row[]>("/semesters", session.accessToken);
  // Trạng thái lớp suy ra từ ngày bắt đầu và kết thúc của học kỳ
  const teachingStatus = (semesterId: number) => {
    const semester = semesters?.find((s) => s.id === semesterId);
    if (!semester) return "—";
    const today = new Date().toLocaleDateString("sv-SE"); // yyyy-MM-dd theo giờ máy
    if (semester.endDate < today)
      return <span className="text-muted">Hoàn thành giảng dạy</span>;
    if (semester.startDate > today) return "Chưa bắt đầu";
    return <span className="state-active">Đang giảng dạy</span>;
  };
  const [query, setQuery] = useState(""),
    [edit, setEdit] = useState<Row | null | false>(false),
    [notice, setNotice] = useState("");
  const filtered = rows.filter((r: Row) =>
    `${r.code} ${r.courseName} ${r.semesterName} ${r.lecturerName}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const editSection = async (r: Row) => {
    try {
      setEdit(await request<Row>(`/sections/${r.id}`, session.accessToken));
    } catch (e) {
      setNotice((e as Error).message);
    }
  };
  const del = async (r: Row) => {
    if (!confirm(`Xóa lớp ${r.code}?`)) return;
    try {
      await request(`/sections/${r.id}`, session.accessToken, send("DELETE"));
      load();
      setNotice("Đã xóa lớp học phần");
    } catch (e) {
      setNotice((e as Error).message);
    }
  };
  return (
    <Panel
      title="Danh sách lớp học phần"
      description="Mở một lớp để xem điểm danh, bảng điểm và hoạt động hỗ trợ."
      action={
        session.user.role === "Admin" ? (
          <CreateSection session={session} saved={() => load()} />
        ) : null
      }
    >
      <div className="toolbar">
        <div className="searchbox">
          <Search size={16} />
          <input
            placeholder="Tìm lớp, môn học hoặc giảng viên"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>
      {notice && <div className="inline-message">{notice}</div>}
      {busy ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : (
        <Table
          rows={filtered}
          onRow={onSection}
          columns={[
            { key: "code", label: "MÃ LỚP" },
            { key: "courseName", label: "MÔN HỌC" },
            { key: "semesterName", label: "HỌC KỲ" },
            { key: "lecturerName", label: "GIẢNG VIÊN" },
            { key: "studentCount", label: "SĨ SỐ" },
            {
              key: "semesterId",
              label: "TRẠNG THÁI",
              render: teachingStatus,
            },
            {
              key: "actions",
              label: "",
              render: (_: any, r: Row) =>
                session.user.role === "Admin" ? (
                  <div
                    className="row-actions"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      className="text-action"
                      onClick={() => editSection(r)}
                    >
                      Sửa
                    </button>
                    <button
                      className="text-action danger-text"
                      onClick={() => del(r)}
                    >
                      Xóa
                    </button>
                  </div>
                ) : (
                  <ChevronRight size={16} />
                ),
            },
          ]}
        />
      )}
      {edit !== false && (
        <CreateSection
          key={(edit as Row).id}
          session={session}
          initial={edit as Row}
          saved={() => {
            setEdit(false);
            load();
          }}
          close={() => setEdit(false)}
        />
      )}
    </Panel>
  );
}

export function CreateSection({
  session,
  initial,
  saved,
  close,
}: {
  session: Session;
  initial?: Row;
  saved?: () => void;
  close?: () => void;
}) {
  const [open, setOpen] = useState(!!initial),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState("");
  const [form, setForm] = useState<any>(
    initial
      ? {
          ...initial,
          courseId: String(initial.courseId),
          semesterId: String(initial.semesterId),
          lecturerId: String(initial.lecturerId),
          totalSessions: initial.totalSessions,
          schedule: {
            meetings: (initial.schedule?.meetings || []).map((m: Row) => ({
              weekday: String(m.weekday),
              startPeriod: String(m.startPeriod),
              periodCount: String(m.periodCount),
              roomId: String(m.roomId),
            })),
            examDate: initial.schedule?.examDate ?? "",
            examStartTime: initial.schedule?.examStartTime ?? "",
            examRoomId: initial.schedule?.examRoomId ?? "",
          },
        }
      : {
          code: "",
          courseId: "",
          semesterId: "",
          lecturerId: "",
          totalSessions: 15,
          weights: {
            attendanceWeight: 0.1,
            assignmentWeight: 0.2,
            midtermWeight: 0.3,
            finalWeight: 0.4,
          },
          schedule: {
            meetings: [],
            examDate: "",
            examStartTime: "",
            examRoomId: "",
          },
        },
  );
  const [courses, setCourses] = useState<Row[]>([]),
    [semesters, setSemesters] = useState<Row[]>([]),
    [lecturers, setLecturers] = useState<Row[]>([]),
    [rooms, setRooms] = useState<Row[]>([]);
  useEffect(() => {
    if (open) {
      Promise.all([
        request<any>("/courses?page=1&pageSize=100", session.accessToken),
        request<Row[]>("/semesters", session.accessToken),
        request<Row[]>("/lecturers", session.accessToken),
        request<Row[]>("/rooms", session.accessToken),
      ])
        .then(([c, s, l, r]) => {
          setCourses(c.items || c);
          setSemesters(s);
          setLecturers(l);
          setRooms(r);
        })
        .catch((e) => setMsg(e.message));
    }
  }, [open]);
  const dismiss = () => {
    setOpen(false);
    close?.();
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const schedule = form.schedule;
    const meetings: Row[] = schedule.meetings;
    if (
      meetings.some(
        (m) => !m.weekday || !m.startPeriod || !m.periodCount || !m.roomId,
      )
    ) {
      setMsg(
        "Mỗi buổi học cần chọn đủ thứ, tiết bắt đầu, số tiết và phòng; hoặc xóa buổi chưa điền.",
      );
      return;
    }
    if ((schedule.examStartTime || schedule.examRoomId) && !schedule.examDate) {
      setMsg("Chọn ngày thi khi nhập giờ thi hoặc phòng thi.");
      return;
    }
    setBusy(true);
    try {
      await request(
        initial ? `/sections/${initial.id}` : "/sections",
        session.accessToken,
        send(initial ? "PUT" : "POST", {
          ...form,
          courseId: +form.courseId,
          semesterId: +form.semesterId,
          lecturerId: +form.lecturerId,
          totalSessions: +form.totalSessions,
          schedule:
            meetings.length ||
            schedule.examDate ||
            schedule.examStartTime ||
            schedule.examRoomId
              ? {
                  meetings: meetings.map((m) => ({
                    weekday: Number(m.weekday),
                    startPeriod: Number(m.startPeriod),
                    periodCount: Number(m.periodCount),
                    roomId: Number(m.roomId),
                  })),
                  examDate: schedule.examDate || null,
                  examStartTime: schedule.examStartTime || null,
                  examRoomId:
                    schedule.examRoomId === ""
                      ? null
                      : Number(schedule.examRoomId),
                }
              : null,
        }),
      );
      dismiss();
      saved?.();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {!initial && (
        <Button onClick={() => setOpen(true)}>+ Mở lớp học phần</Button>
      )}
      {open && (
        <Modal
          title={initial ? "Cập nhật lớp học phần" : "Mở lớp học phần"}
          close={dismiss}
        >
          <form onSubmit={submit}>
            <div className="form-grid">
              <Field label="Mã lớp">
                <input
                  required
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                />
              </Field>
              <Field label="Môn học">
                <select
                  required
                  value={form.courseId}
                  onChange={(e) =>
                    setForm({ ...form, courseId: e.target.value })
                  }
                >
                  <option value="">Chọn môn học</option>
                  {courses.map((x) => (
                    <option value={x.id} key={x.id}>
                      {x.code} · {x.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Học kỳ">
                <select
                  required
                  value={form.semesterId}
                  onChange={(e) =>
                    setForm({ ...form, semesterId: e.target.value })
                  }
                >
                  <option value="">Chọn học kỳ</option>
                  {semesters.map((x) => (
                    <option value={x.id} key={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Giảng viên">
                <select
                  required
                  value={form.lecturerId}
                  onChange={(e) =>
                    setForm({ ...form, lecturerId: e.target.value })
                  }
                >
                  <option value="">Chọn giảng viên</option>
                  {lecturers.map((x) => (
                    <option value={x.id} key={x.id}>
                      {x.lecturerCode} · {x.fullName}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Số buổi">
                <input
                  type="number"
                  min="1"
                  value={form.totalSessions}
                  onChange={(e) =>
                    setForm({ ...form, totalSessions: e.target.value })
                  }
                />
              </Field>
              {[
                ["attendanceWeight", "Chuyên cần"],
                ["assignmentWeight", "Bài tập"],
                ["midtermWeight", "Giữa kỳ"],
                ["finalWeight", "Cuối kỳ"],
              ].map(([k, l]) => (
                <Field label={`${l} · trọng số`} key={k}>
                  <input
                    type="number"
                    min="0"
                    max="1"
                    step=".05"
                    value={form.weights[k]}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        weights: {
                          ...form.weights,
                          [k]: Number(e.target.value),
                        },
                      })
                    }
                  />
                </Field>
              ))}
            </div>
            <p className="muted">
              Tổng 4 trọng số:{" "}
              {Math.round(
                Object.values<number>(form.weights).reduce(
                  (a, b) => a + Number(b),
                  0,
                ) * 1000,
              ) / 1000}{" "}
              (phải bằng 1)
            </p>
            <div className="schedule-form-section">
              <div className="eyebrow">LỊCH HỌC HẰNG TUẦN</div>
              {form.schedule.meetings.length === 0 && (
                <p className="form-hint">
                  Chưa xếp lịch học. Bấm “Thêm buổi học” để chọn thứ, tiết và
                  phòng; một lớp có thể học nhiều thứ trong tuần.
                </p>
              )}
              {form.schedule.meetings.map((m: Row, idx: number) => {
                const setMeeting = (patch: Row) =>
                  setForm({
                    ...form,
                    schedule: {
                      ...form.schedule,
                      meetings: form.schedule.meetings.map(
                        (x: Row, i: number) =>
                          i === idx ? { ...x, ...patch } : x,
                      ),
                    },
                  });
                return (
                  <div className="meeting-row" key={idx}>
                    <div className="meeting-row-head">
                      <b>Buổi {idx + 1}</b>
                      <button
                        type="button"
                        className="link-danger"
                        onClick={() =>
                          setForm({
                            ...form,
                            schedule: {
                              ...form.schedule,
                              meetings: form.schedule.meetings.filter(
                                (_: Row, i: number) => i !== idx,
                              ),
                            },
                          })
                        }
                      >
                        Xóa buổi này
                      </button>
                    </div>
                    <div className="form-grid">
                      <Field label="Thứ">
                        <select
                          value={m.weekday}
                          onChange={(e) =>
                            setMeeting({ weekday: e.target.value })
                          }
                        >
                          <option value="">Chọn thứ</option>
                          {[
                            [2, "Thứ hai"],
                            [3, "Thứ ba"],
                            [4, "Thứ tư"],
                            [5, "Thứ năm"],
                            [6, "Thứ sáu"],
                            [7, "Thứ bảy"],
                            [8, "Chủ nhật"],
                          ].map(([v, l]) => (
                            <option value={v} key={v}>
                              {l}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Tiết bắt đầu">
                        <input
                          type="number"
                          min="1"
                          max="12"
                          value={m.startPeriod}
                          onChange={(e) =>
                            setMeeting({ startPeriod: e.target.value })
                          }
                          placeholder="1–12"
                        />
                      </Field>
                      <Field label="Số tiết">
                        <input
                          type="number"
                          min="1"
                          max="12"
                          value={m.periodCount}
                          onChange={(e) =>
                            setMeeting({ periodCount: e.target.value })
                          }
                          placeholder="Số tiết liên tiếp"
                        />
                      </Field>
                      <Field label="Phòng học">
                        <select
                          value={m.roomId}
                          onChange={(e) =>
                            setMeeting({ roomId: e.target.value })
                          }
                        >
                          <option value="">Chọn phòng</option>
                          {rooms.map((room) => (
                            <option value={room.id} key={room.id}>
                              {room.code} · {room.building}, tầng {room.floor}{" "}
                              · {room.capacity} chỗ
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>
                  </div>
                );
              })}
              {form.schedule.meetings.length < 7 && (
                <button
                  type="button"
                  className="button button-outline add-meeting"
                  onClick={() =>
                    setForm({
                      ...form,
                      schedule: {
                        ...form.schedule,
                        meetings: [
                          ...form.schedule.meetings,
                          {
                            weekday: "",
                            startPeriod: "",
                            periodCount: "3",
                            roomId: "",
                          },
                        ],
                      },
                    })
                  }
                >
                  + Thêm buổi học
                </button>
              )}
              <div className="eyebrow">LỊCH THI CUỐI KỲ</div>
              <div className="form-grid">
                <Field label="Ngày thi">
                  <input
                    type="date"
                    value={form.schedule.examDate}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        schedule: {
                          ...form.schedule,
                          examDate: e.target.value,
                        },
                      })
                    }
                  />
                </Field>
                <Field label="Giờ thi">
                  <input
                    type="time"
                    value={form.schedule.examStartTime}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        schedule: {
                          ...form.schedule,
                          examStartTime: e.target.value,
                        },
                      })
                    }
                  />
                </Field>
                <Field label="Phòng thi">
                  <select
                    value={form.schedule.examRoomId}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        schedule: {
                          ...form.schedule,
                          examRoomId: e.target.value,
                        },
                      })
                    }
                  >
                    <option value="">Chưa xếp phòng thi</option>
                    {rooms.map((room) => (
                      <option value={room.id} key={room.id}>
                        {room.code} · {room.building}, tầng {room.floor}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </div>
            {msg && <ErrorBox message={msg} />}
            <div className="modal-actions">
              <Button kind="outline" onClick={dismiss}>
                Hủy
              </Button>
              <Button disabled={busy}>
                {busy ? "Đang lưu…" : initial ? "Lưu thay đổi" : "Tạo lớp"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

export function SectionDetail({
  session,
  section,
  notice,
  reload,
}: {
  session: Session;
  section: Row;
  notice: (s: string) => void;
  reload: () => void;
}) {
  const [tab, setTab] = useState("students");
  const [detail, setDetail] = useState<Row | null>(null);
  const [busy, setBusy] = useState(true),
    [error, setError] = useState("");
  const role = session.user.role;
  const load = useCallback(async () => {
    setBusy(true);
    try {
      setDetail(
        await request<Row>(`/sections/${section.id}`, session.accessToken),
      );
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [section.id, session.accessToken]);
  useEffect(() => {
    load();
  }, [load]);
  return (
    <>
      <div className="detail-banner">
        <div>
          <span className="section-code">{section.code}</span>
          <h2>{section.courseName}</h2>
          <p>
            {section.semesterName} ·{" "}
            {detail?.lecturerName || section.lecturerName}
          </p>
        </div>
        <div className="detail-banner-meta">
          <span>{detail?.studentCount ?? section.studentCount} sinh viên</span>
          <span>{detail?.totalSessions ?? section.totalSessions} buổi học</span>
        </div>
      </div>
      {(detail?.schedule?.meetings?.length || detail?.schedule?.examDate) && (
        <div className="section-schedule-strip">
          {detail.schedule.meetings?.length > 0 && (
            <span>
              <b>LỊCH HỌC</b>
              {detail.schedule.meetings.map((m: Row, i: number) => (
                <span key={i} className="meeting-chip">
                  {
                    [
                      "",
                      "",
                      "Thứ hai",
                      "Thứ ba",
                      "Thứ tư",
                      "Thứ năm",
                      "Thứ sáu",
                      "Thứ bảy",
                      "Chủ nhật",
                    ][m.weekday]
                  }{" "}
                  · {hm(m.startTime)}–{hm(m.endTime)} · {m.roomCode},{" "}
                  {m.building}, tầng {m.floor}
                </span>
              ))}
            </span>
          )}
          {detail.schedule.examDate && (
            <span>
              <b>LỊCH THI</b>
              {date(detail.schedule.examDate)}
              {detail.schedule.examStartTime
                ? ` · ${hm(detail.schedule.examStartTime)}`
                : ""}
              {detail.schedule.examRoomCode
                ? ` · ${detail.schedule.examRoomCode}, ${detail.schedule.examBuilding}, tầng ${detail.schedule.examFloor}`
                : ""}
            </span>
          )}
        </div>
      )}
      <div className="tabbar">
        {[
          ["students", "Sinh viên"],
          ["attendance", "Điểm danh"],
          ["grades", "Bảng điểm"],
          ["risks", "Phân tích rủi ro"],
          ["warnings", "Cảnh báo"],
        ].map(([key, label]) => (
          <button
            className={tab === key ? "tab-active" : ""}
            key={key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {busy ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : tab === "students" ? (
        <>
          {role === "Lecturer" && (
            <SectionRequests
              session={session}
              section={section}
              notice={notice}
            />
          )}
          <SectionStudents
            session={session}
            section={section}
            notice={notice}
          />
        </>
      ) : tab === "attendance" ? (
        <Attendance session={session} section={section} notice={notice} />
      ) : tab === "grades" ? (
        <Grades session={session} section={section} notice={notice} />
      ) : tab === "risks" ? (
        <RiskPage session={session} section={section} />
      ) : (
        <SectionWarnings session={session} section={section} />
      )}
    </>
  );
}

export function SectionStudents({
  session,
  section,
  notice,
}: {
  session: Session;
  section: Row;
  notice: (s: string) => void;
}) {
  const { data, error, busy, load } = useLoad<Row[]>(
    `/sections/${section.id}/students`,
    session.accessToken,
  );
  const [show, setShow] = useState(false),
    [ids, setIds] = useState<number[]>([]),
    [students, setStudents] = useState<Row[]>([]),
    [query, setQuery] = useState("");
  const admin = session.user.role === "Admin";
  useEffect(() => {
    if (show && admin) {
      (async () => {
        try {
          const first = await request<any>(
            "/students?page=1&pageSize=100",
            session.accessToken,
          );
          const pages = await Promise.all(
            Array.from(
              { length: Math.max(0, Math.ceil(first.totalItems / 100) - 1) },
              (_, i) =>
                request<any>(
                  `/students?page=${i + 2}&pageSize=100`,
                  session.accessToken,
                ),
            ),
          );
          setStudents([
            ...(first.items || []),
            ...pages.flatMap((p) => p.items || []),
          ]);
        } catch {
          setStudents([]);
        }
      })();
    }
  }, [show, admin, session.accessToken]);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const r = await request<any>(
        `/sections/${section.id}/students`,
        session.accessToken,
        send("POST", { studentIds: ids }),
      );
      notice(
        `Đã thêm ${r.enrolled} sinh viên · ${r.alreadyEnrolled} đã có trong lớp`,
      );
      setShow(false);
      setIds([]);
      load();
    } catch (e) {
      notice((e as Error).message);
    }
  };
  const remove = async (r: Row) => {
    if (!confirm(`Xóa ${r.fullName} khỏi lớp?`)) return;
    try {
      await request(
        `/sections/${section.id}/students/${r.enrollmentId}`,
        session.accessToken,
        send("DELETE"),
      );
      notice("Đã xóa sinh viên khỏi lớp");
      load();
    } catch (e) {
      notice((e as Error).message);
    }
  };
  const visible = students.filter((s) =>
    `${s.studentCode} ${s.fullName} ${s.className}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <Panel
      title="Sinh viên trong lớp"
      description="Danh sách đăng ký học phần."
    >
      {admin && (
        <div className="toolbar">
          <Button onClick={() => setShow(true)}>+ Thêm sinh viên</Button>
        </div>
      )}
      {busy ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : (
        <Table
          rows={data || []}
          columns={[
            { key: "studentCode", label: "MSSV" },
            { key: "fullName", label: "HỌ VÀ TÊN" },
            { key: "className", label: "LỚP HÀNH CHÍNH" },
            { key: "enrollmentId", label: "MÃ ĐĂNG KÝ" },
            ...(admin
              ? [
                  {
                    key: "remove",
                    label: "",
                    render: (_: any, r: Row) => (
                      <button
                        className="text-action danger-text"
                        onClick={(e) => {
                          e.stopPropagation();
                          remove(r);
                        }}
                      >
                        Xóa
                      </button>
                    ),
                  },
                ]
              : []),
          ]}
        />
      )}{" "}
      {show && (
        <Modal title="Thêm sinh viên vào lớp" close={() => setShow(false)}>
          <form onSubmit={add}>
            <div className="searchbox student-search">
              <Search size={16} />
              <input
                placeholder="Tìm mã sinh viên, họ tên hoặc lớp"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="student-picker">
              {visible.map((s) => (
                <label key={s.id}>
                  <input
                    type="checkbox"
                    checked={ids.includes(s.id)}
                    onChange={(e) =>
                      setIds(
                        e.target.checked
                          ? [...ids, s.id]
                          : ids.filter((id) => id !== s.id),
                      )
                    }
                  />
                  <span>
                    <b>{s.fullName}</b>
                    <small>
                      {s.studentCode} · {s.className} · {s.departmentName}
                    </small>
                  </span>
                </label>
              ))}
            </div>
            <div className="modal-actions">
              <span className="picker-count">Đã chọn {ids.length}</span>
              <Button kind="outline" onClick={() => setShow(false)}>
                Hủy
              </Button>
              <Button disabled={!ids.length}>Thêm vào lớp</Button>
            </div>
          </form>
        </Modal>
      )}
    </Panel>
  );
}

export function Attendance({
  session,
  section,
  notice,
}: {
  session: Session;
  section: Row;
  notice: (s: string) => void;
}) {
  const {
    data: sessions,
    busy,
    error,
    load: reloadSessions,
  } = useLoad<Row[]>(`/sections/${section.id}/attendance`, session.accessToken);
  const [selected, setSelected] = useState(1);
  const [sheet, setSheet] = useState<Row | null>(null),
    [dateVal, setDateVal] = useState(new Date().toISOString().slice(0, 10));
  const role = session.user.role;
  useEffect(() => {
    request<Row>(
      `/sections/${section.id}/attendance/${selected}`,
      session.accessToken,
    )
      .then((s) => {
        setSheet(s);
        if (s.date) setDateVal(s.date);
      })
      .catch(() => setSheet(null));
  }, [section.id, selected, session.accessToken]);
  const mark = (id: number, status: string) =>
    setSheet((s) =>
      s
        ? {
            ...s,
            entries: s.entries.map((r: Row) =>
              r.enrollmentId === id ? { ...r, status } : r,
            ),
          }
        : s,
    );
  const markAll = () =>
    setSheet((s) =>
      s
        ? {
            ...s,
            entries: s.entries.map((r: Row) => ({ ...r, status: "Present" })),
          }
        : s,
    );
  const save = async () => {
    if (!sheet?.entries) return;
    try {
      await request(
        `/sections/${section.id}/attendance/${selected}`,
        session.accessToken,
        send("PUT", {
          date: dateVal,
          marks: sheet.entries.map((r: Row) => ({
            enrollmentId: r.enrollmentId,
            status: r.status,
          })),
        }),
      );
      notice("Đã lưu điểm danh và cập nhật điểm chuyên cần");
      reloadSessions();
    } catch (e) {
      notice((e as Error).message);
    }
  };
  return (
    <div className="split-content">
      <Panel
        title="Các buổi điểm danh"
        description={`${sessions?.length || section.totalSessions} buổi trong học phần`}
      >
        {busy ? (
          <Loading />
        ) : error ? (
          <ErrorBox message={error} />
        ) : (
          <div className="session-list">
            {sessions?.map((s) => (
              <button
                key={s.sessionNo}
                onClick={() => setSelected(s.sessionNo)}
                className={cn(
                  "session-row",
                  selected === s.sessionNo && "session-selected",
                )}
              >
                <span className="session-number">
                  {String(s.sessionNo).padStart(2, "0")}
                </span>
                <span>
                  <b>Buổi {s.sessionNo}</b>
                  <small>{date(s.date)}</small>
                </span>
                <span className="session-attendance">
                  {s.present ?? 0} có mặt
                </span>
                <ChevronRight size={15} />
              </button>
            ))}
          </div>
        )}
      </Panel>
      <Panel
        title={`Điểm danh · Buổi ${selected}`}
        description="Chọn trạng thái cho từng sinh viên."
      >
        <div className="attendance-tools">
          <label>
            Ngày học
            <input
              type="date"
              value={dateVal}
              onChange={(e) => setDateVal(e.target.value)}
            />
          </label>
          {role === "Lecturer" && (
            <Button kind="outline" onClick={markAll}>
              <Check size={15} /> Tất cả có mặt
            </Button>
          )}
          <div className="legend">
            <span className="legend-present">Có mặt</span>
            <span className="legend-absent">Vắng</span>
            <span className="legend-late">Trễ</span>
            <span className="legend-excused">Có phép</span>
          </div>
        </div>
        {sheet?.entries ? (
          <>
            <div className="attendance-list">
              {sheet.entries.map((r: Row) => (
                <div className="attendance-person" key={r.enrollmentId}>
                  <div>
                    <b>{r.fullName}</b>
                    <small>{r.studentCode}</small>
                  </div>
                  {role === "Lecturer" ? (
                    <select
                      value={r.status}
                      onChange={(e) => mark(r.enrollmentId, e.target.value)}
                    >
                      <option value="Present">Có mặt</option>
                      <option value="Absent">Vắng</option>
                      <option value="Late">Đi trễ</option>
                      <option value="Excused">Có phép</option>
                    </select>
                  ) : (
                    <span>{r.status}</span>
                  )}
                </div>
              ))}
            </div>
            {role === "Lecturer" && (
              <div className="panel-bottom">
                <Button onClick={save}>Lưu điểm danh</Button>
              </div>
            )}
          </>
        ) : (
          <Loading />
        )}
      </Panel>
    </div>
  );
}

export function Grades({
  session,
  section,
  notice,
}: {
  session: Session;
  section: Row;
  notice: (s: string) => void;
}) {
  const { data, error, busy, load } = useLoad<Row>(
    `/sections/${section.id}/grades`,
    session.accessToken,
  );
  const [rows, setRows] = useState<Row[]>([]);
  const [absence, setAbsence] = useState<{
    name: string;
    items: Row[] | null;
    error: string;
  } | null>(null);
  useEffect(() => {
    if (data?.rows) setRows(data.rows);
  }, [data]);
  const editable = session.user.role === "Lecturer";
  // Toàn bộ các buổi của sinh viên (có mặt, vắng, trễ, có phép; buổi chưa học ghi "Chưa diễn ra")
  const openAbsence = async (row: Row) => {
    setAbsence({
      name: `${row.fullName} (${row.studentCode})`,
      items: null,
      error: "",
    });
    try {
      const sessions = await request<Row[]>(
        `/sections/${section.id}/attendance`,
        session.accessToken,
      );
      const held = sessions.filter((x) => x.date);
      const sheets = await Promise.all(
        held.map((x) =>
          request<Row>(
            `/sections/${section.id}/attendance/${x.sessionNo}`,
            session.accessToken,
          ),
        ),
      );
      const statusOf = new Map<number, string>(
        sheets.map((sheet, i) => [
          held[i].sessionNo,
          sheet.entries?.find((e: Row) => e.enrollmentId === row.enrollmentId)
            ?.status ?? "Pending",
        ]),
      );
      const items = sessions.map((x) => ({
        sessionNo: x.sessionNo,
        date: x.date,
        status: x.date ? (statusOf.get(x.sessionNo) ?? "Pending") : "Pending",
      }));
      setAbsence({
        name: `${row.fullName} (${row.studentCode})`,
        items,
        error: "",
      });
    } catch (e) {
      setAbsence({
        name: `${row.fullName} (${row.studentCode})`,
        items: [],
        error: (e as Error).message,
      });
    }
  };
  const statusLabel: Record<string, string> = {
    Present: "Có mặt",
    Absent: "Vắng",
    Late: "Đi trễ",
    Excused: "Có phép",
    Pending: "Chưa diễn ra",
  };
  const countOf = (status: string) =>
    absence?.items?.filter((x) => x.status === status).length ?? 0;
  const update = (id: number, key: string, v: string) =>
    setRows((r) =>
      r.map((x) =>
        x.enrollmentId === id
          ? { ...x, [key]: v === "" ? null : Number(v) }
          : x,
      ),
    );
  const save = async () => {
    try {
      const out = await request<any>(
        `/sections/${section.id}/grades`,
        session.accessToken,
        send("PUT", {
          rows: rows.map((r) => ({
            enrollmentId: r.enrollmentId,
            assignmentScore: r.assignmentScore,
            midtermScore: r.midtermScore,
            finalScore: r.finalScore,
          })),
        }),
      );
      setRows(out.rows || rows);
      notice("Đã lưu bảng điểm và tính lại kết quả");
      load();
    } catch (e) {
      notice((e as Error).message);
    }
  };
  const field = (key: string) => (v: any, r: Row) =>
    editable ? (
      <input
        aria-label={key}
        className="score-input"
        type="number"
        min="0"
        max="10"
        step=".1"
        value={r[key] ?? ""}
        onChange={(e) => update(r.enrollmentId, key, e.target.value)}
      />
    ) : (
      num(v)
    );
  return (
    <>
      <Panel
        title="Bảng điểm"
        description="Điểm chuyên cần, tổng kết và kết quả được hệ thống tự tính."
        action={editable ? <Button onClick={save}>Lưu thay đổi</Button> : null}
      >
        {busy ? (
          <Loading />
        ) : error ? (
          <ErrorBox message={error} />
        ) : (
          <Table
            rows={rows}
            columns={[
              { key: "studentCode", label: "MSSV" },
              { key: "fullName", label: "HỌ VÀ TÊN" },
              {
                key: "absentCount",
                label: "VẮNG",
                render: (v: number, r: Row) => (
                  <button
                    className="absent-link"
                    title="Bấm để xem tất cả các buổi và trạng thái điểm danh"
                    onClick={() => openAbsence(r)}
                  >
                    {v}
                  </button>
                ),
              },
              {
                key: "attendanceScore",
                label: "CHUYÊN CẦN",
                // Điểm chuyên cần luôn tự tính từ điểm danh nên chỉ xem, không nhập tay
                render: (v: any) => num(v),
              },
              {
                key: "assignmentScore",
                label: "BÀI TẬP",
                render: field("assignmentScore"),
              },
              {
                key: "midtermScore",
                label: "GIỮA KỲ",
                render: field("midtermScore"),
              },
              {
                key: "finalScore",
                label: "CUỐI KỲ",
                render: field("finalScore"),
              },
              {
                key: "totalScore",
                label: "TỔNG KẾT",
                render: (v) => <b>{num(v)}</b>,
              },
              {
                key: "isPassed",
                label: "KẾT QUẢ",
                render: (v) =>
                  v == null ? (
                    "Chưa đủ điểm"
                  ) : (
                    <span className={v ? "text-green" : "danger-text"}>
                      {v ? "Đạt" : "Chưa đạt"}
                    </span>
                  ),
              },
            ]}
          />
        )}
      </Panel>
      {absence && (
        <Modal
          title={`Điểm danh · ${absence.name}`}
          close={() => setAbsence(null)}
        >
          {absence.items === null ? (
            <Loading />
          ) : absence.error ? (
            <ErrorBox message={absence.error} />
          ) : (
            <>
              <div className="att-summary">
                <span className="att-chip att-Present">
                  Có mặt {countOf("Present")}
                </span>
                <span className="att-chip att-Absent">
                  Vắng {countOf("Absent")}
                </span>
                <span className="att-chip att-Late">
                  Đi trễ {countOf("Late")}
                </span>
                <span className="att-chip att-Excused">
                  Có phép {countOf("Excused")}
                </span>
                <span className="att-chip att-Pending">
                  Chưa diễn ra {countOf("Pending")}
                </span>
              </div>
              <Table
                rows={absence.items}
                columns={[
                  {
                    key: "sessionNo",
                    label: "BUỔI",
                    render: (v: number) => `Buổi ${v}`,
                  },
                  {
                    key: "date",
                    label: "NGÀY",
                    render: (v: string | null) => (v ? date(v) : "—"),
                  },
                  {
                    key: "status",
                    label: "TRẠNG THÁI",
                    render: (v: string) => (
                      <span className={`att-chip att-${v}`}>
                        {statusLabel[v] ?? v}
                      </span>
                    ),
                  },
                ]}
              />
            </>
          )}
        </Modal>
      )}
    </>
  );
}

export function RiskPage({
  session,
  section,
}: {
  session: Session;
  section: Row;
}) {
  const {
    data: summary,
    busy,
    error,
    load,
  } = useLoad<Row>(`/sections/${section.id}/risk-summary`, session.accessToken);
  const { data: risks, load: loadRisks } = useLoad<Row[]>(
    `/sections/${section.id}/risks`,
    session.accessToken,
  );
  const [filter, setFilter] = useState(""),
    [history, setHistory] = useState<Row[] | null>(null),
    [historyName, setHistoryName] = useState("");
  const [run, setRun] = useState(false),
    [message, setMessage] = useState("");
  const canPredict = session.user.role === "Lecturer";
  const predict = async () => {
    if (!canPredict) return;
    setRun(true);
    setMessage("");
    try {
      await request(
        `/sections/${section.id}/predict`,
        session.accessToken,
        send("POST", {}),
      );
      await load();
      await loadRisks();
      setMessage("Đã cập nhật dự đoán mới nhất.");
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setRun(false);
    }
  };
  const showHistory = async (r: Row) => {
    setHistoryName(r.fullName);
    try {
      setHistory(
        await request<Row[]>(
          `/enrollments/${r.enrollmentId}/risk-history`,
          session.accessToken,
        ),
      );
    } catch (e) {
      setMessage((e as Error).message);
    }
  };
  const shown = (risks || []).filter((r) => !filter || r.riskLevel === filter);
  return (
    <>
      <div className="risk-summary-grid">
        {[
          ["Tổng số", summary?.total ?? "—", "neutral"],
          ["Nguy cơ thấp", summary?.low ?? "—", "low"],
          ["Cần theo dõi", summary?.medium ?? "—", "medium"],
          ["Nguy cơ cao", summary?.high ?? "—", "high"],
        ].map(([l, v, k]) => (
          <div className={`risk-summary risk-summary-${k}`} key={String(l)}>
            <span>{l}</span>
            <b>{v}</b>
          </div>
        ))}
      </div>
      <Panel
        title="Kết quả dự đoán"
        description={
          summary?.lastPredictedAt
            ? `Lần cập nhật gần nhất ${date(summary.lastPredictedAt)} · Mô hình ${summary.modelVersion || "—"}`
            : "Chưa có lần dự đoán nào."
        }
        action={
          canPredict ? (
            <Button onClick={predict} disabled={run}>
              <Sparkles size={15} />
              {run ? "Đang phân tích…" : "Chạy dự đoán"}
            </Button>
          ) : null
        }
      >
        {message && <div className="inline-message">{message}</div>}
        {busy ? (
          <Loading />
        ) : error ? (
          <ErrorBox message={error} />
        ) : (
          <>
            <div className="toolbar">
              <div className="filter-pills">
                {[
                  ["", "Tất cả"],
                  ["High", "Cao"],
                  ["Medium", "Trung bình"],
                  ["Low", "Thấp"],
                ].map(([v, l]) => (
                  <button
                    key={v}
                    className={filter === v ? "filter-active" : ""}
                    onClick={() => setFilter(v)}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <Table
              rows={shown}
              columns={[
                { key: "studentCode", label: "MSSV" },
                { key: "fullName", label: "HỌ VÀ TÊN" },
                {
                  key: "probability",
                  label: "XÁC SUẤT RỚT",
                  render: (v) => (
                    <div className="probability">
                      <div>
                        <i style={{ width: `${Math.round(v * 100)}%` }} />
                      </div>
                      <b>{Math.round(v * 100)}%</b>
                    </div>
                  ),
                },
                {
                  key: "riskLevel",
                  label: "MỨC ĐỘ",
                  render: (v) => <RiskBadge level={v} />,
                },
                {
                  key: "missingInputs",
                  label: "DỮ LIỆU",
                  render: (v: string[]) => <MissingNote missing={v} />,
                },
                {
                  key: "topFactors",
                  label: "YẾU TỐ CHÍNH",
                  render: (v) => (
                    <span className="muted">
                      {v
                        ?.slice(0, 2)
                        .map((x: Row) => x.label)
                        .join(" · ") || "—"}
                    </span>
                  ),
                },
                {
                  key: "history",
                  label: "",
                  render: (_: any, r: Row) => (
                    <button
                      className="text-action"
                      onClick={() => showHistory(r)}
                    >
                      Lịch sử
                    </button>
                  ),
                },
              ]}
            />
          </>
        )}
        {history && (
          <Modal
            title={`Lịch sử dự đoán · ${historyName}`}
            close={() => setHistory(null)}
          >
            <RiskTrend history={history} />
            <Table
              rows={history}
              columns={[
                {
                  key: "predictedAt",
                  label: "THỜI ĐIỂM",
                  render: (v) => new Date(v).toLocaleString("vi-VN"),
                },
                {
                  key: "probability",
                  label: "XÁC SUẤT RỚT",
                  render: (v) => `${Math.round(v * 100)}%`,
                },
                {
                  key: "riskLevel",
                  label: "MỨC ĐỘ",
                  render: (v) => <RiskBadge level={v} />,
                },
              ]}
            />
          </Modal>
        )}
      </Panel>
    </>
  );
}

/** Dự đoán vẫn chạy khi thiếu điểm; chỉ cần nói rõ đang thiếu gì để người xem biết độ chắc chắn. */
export function MissingNote({ missing }: { missing?: string[] }) {
  if (!missing?.length) return <span className="muted">Đủ dữ liệu</span>;
  return (
    <span
      className="muted"
      title={`Dự đoán dựa trên dữ liệu hiện có. Chưa có: ${missing.map((m) => missingNames[m] || m).join(", ")}`}
    >
      Chưa có {missing.map((m) => missingNames[m] || m).join(", ")}
    </span>
  );
}

export function RiskTrend({ history }: { history: Row[] }) {
  const width = 700;
  const left = 44;
  const right = 18;
  const top = 14;
  const bottom = 34;
  const plotHeight = 145;
  const span = width - left - right;
  const points: {
    predictedAt: string;
    probability: number;
    x: number;
    y: number;
  }[] = history.map((item, index) => ({
    predictedAt: String(item.predictedAt),
    probability: Number(item.probability),
    x: left + (span * index) / Math.max(history.length - 1, 1),
    y: top + (1 - Number(item.probability)) * plotHeight,
  }));
  const labels = [
    ...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1]),
  ]
    .filter((i) => i >= 0)
    .map((i) => points[i]);

  return (
    <div className="risk-chart">
      <svg
        viewBox="0 0 700 200"
        role="img"
        aria-label="Xu hướng xác suất rớt qua các lần dự đoán"
      >
        {[0, 0.5, 1].map((value) => {
          const y = top + (1 - value) * plotHeight;
          return (
            <g key={value}>
              <line
                x1={left}
                x2={width - right}
                y1={y}
                y2={y}
                stroke="#ececef"
                strokeDasharray="3 4"
              />
              <text
                x={left - 9}
                y={y + 3}
                textAnchor="end"
                className="chart-label"
              >
                {Math.round(value * 100)}%
              </text>
            </g>
          );
        })}
        {points.length > 1 && (
          <polyline
            points={points.map((p) => `${p.x},${p.y}`).join(" ")}
            fill="none"
            stroke="#003c33"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
        {points.map((p) => (
          <circle
            key={`${p.predictedAt}-${p.x}`}
            cx={p.x}
            cy={p.y}
            r="4"
            fill="#fff"
            stroke="#003c33"
            strokeWidth="2"
          >
            <title>{`${new Date(p.predictedAt).toLocaleString("vi-VN")}: ${Math.round(p.probability * 100)}%`}</title>
          </circle>
        ))}
        {labels.map((p) => (
          <text
            key={`label-${p.predictedAt}`}
            x={p.x}
            y="190"
            textAnchor="middle"
            className="chart-label"
          >
            {new Date(p.predictedAt).toLocaleDateString("vi-VN", {
              day: "numeric",
              month: "short",
            })}
          </text>
        ))}
      </svg>
    </div>
  );
}

export function SectionWarnings({
  session,
  section,
}: {
  session: Session;
  section: Row;
}) {
  const { data, busy, error, load } = useLoad<Row[]>(
    `/sections/${section.id}/warnings`,
    session.accessToken,
  );
  const [students, setStudents] = useState<Row[]>([]),
    [target, setTarget] = useState(""),
    [message, setMessage] = useState(""),
    [notice, setNotice] = useState("");
  useEffect(() => {
    if (session.user.role === "Lecturer")
      request<Row[]>(`/sections/${section.id}/students`, session.accessToken)
        .then(setStudents)
        .catch(() => {});
  }, [section.id, session]);
  const sendWarning = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await request(
        "/warnings",
        session.accessToken,
        send("POST", { enrollmentId: +target, message }),
      );
      setMessage("");
      setNotice("Đã gửi cảnh báo");
      await load();
    } catch (e) {
      setNotice((e as Error).message);
    }
  };
  return (
    <>
      <Panel
        title="Gửi cảnh báo"
        description="Gửi hướng dẫn hoặc nhắc nhở riêng cho sinh viên trong lớp."
      >
        {session.user.role === "Lecturer" ? (
          <form className="warning-form" onSubmit={sendWarning}>
            <Field label="Sinh viên">
              <select
                required
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              >
                <option value="">Chọn sinh viên</option>
                {students.map((s) => (
                  <option key={s.enrollmentId} value={s.enrollmentId}>
                    {s.studentCode} · {s.fullName}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Nội dung">
              <textarea
                maxLength={1000}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Nội dung hỗ trợ (tối đa 1000 ký tự)"
              />
            </Field>
            <div className="form-foot">
              <span>{message.length}/1000 ký tự</span>
              <Button>Gửi cảnh báo</Button>
            </div>
          </form>
        ) : (
          <p className="muted">Cảnh báo từ giảng viên và hệ thống.</p>
        )}
        {notice && <div className="inline-message">{notice}</div>}
      </Panel>
      <Panel title="Lịch sử cảnh báo">
        {busy ? (
          <Loading />
        ) : error ? (
          <ErrorBox message={error} />
        ) : (
          <Table
            rows={data || []}
            columns={[
              {
                key: "createdAt",
                label: "THỜI GIAN",
                render: (v) => new Date(v).toLocaleString("vi-VN"),
              },
              { key: "studentName", label: "SINH VIÊN" },
              {
                key: "senderName",
                label: "NGƯỜI GỬI",
                render: (v) => v || "Hệ thống",
              },
              { key: "message", label: "NỘI DUNG" },
            ]}
          />
        )}
      </Panel>
    </>
  );
}

export function WarningsPage({ session }: { session: Session }) {
  const {
    data: sections,
    busy: sectionBusy,
    error: sectionError,
  } = useLoad<any>("/sections?page=1&pageSize=100", session.accessToken);
  const rows = Array.isArray(sections) ? sections : sections?.items || [];
  const [selected, setSelected] = useState("");
  const [data, setData] = useState<Row[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    if (!selected) {
      setData([]);
      return;
    }
    setBusy(true);
    request<Row[]>(`/sections/${selected}/warnings`, session.accessToken)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setBusy(false));
  }, [selected, session.accessToken]);
  return (
    <Panel
      title="Cảnh báo theo lớp"
      description="Theo dõi các thông báo của giảng viên và hệ thống."
    >
      <div className="toolbar">
        <label className="field inline-field">
          <span>Chọn lớp học phần</span>
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">Chọn lớp</option>
            {rows.map((s: Row) => (
              <option key={s.id} value={s.id}>
                {s.code} · {s.courseName}
              </option>
            ))}
          </select>
        </label>
      </div>
      {sectionBusy ? (
        <Loading />
      ) : sectionError ? (
        <ErrorBox message={sectionError} />
      ) : !selected ? (
        <Empty
          title="Chọn lớp để xem cảnh báo"
          text="Các cảnh báo được nhóm theo lớp học phần."
        />
      ) : busy ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : (
        <Table
          rows={data}
          columns={[
            {
              key: "createdAt",
              label: "THỜI GIAN",
              render: (v) => new Date(v).toLocaleString("vi-VN"),
            },
            { key: "courseName", label: "MÔN HỌC" },
            { key: "studentName", label: "SINH VIÊN" },
            { key: "message", label: "NỘI DUNG" },
            {
              key: "senderName",
              label: "NGƯỜI GỬI",
              render: (v) => v || "Hệ thống",
            },
          ]}
        />
      )}
    </Panel>
  );
}
