import React, { useEffect, useState } from "react";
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
  Search,
  Shield,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import type { Row, Session } from "../types";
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
import { Place } from "../components/place";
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

export function StudentDashboard({ session }: { session: Session }) {
  const {
    data: sections,
    busy,
    error,
  } = useLoad<Row[]>("/students/me/sections", session.accessToken);
  const { data: risks } = useLoad<Row[]>(
    "/students/me/risks",
    session.accessToken,
  );
  // Lịch học (thứ, giờ, phòng, tòa, lầu) của học kỳ hiện tại để hiện trên thẻ lớp.
  const { data: timetable } = useLoad<Row>(
    "/students/me/timetable",
    session.accessToken,
  );
  const scheduleOf = new Map<number, Row[]>();
  for (const i of (timetable?.items || []) as Row[])
    scheduleOf.set(i.sectionId, [...(scheduleOf.get(i.sectionId) || []), i]);
  const weekday = (n: number) =>
    n === 8
      ? "Chủ nhật"
      : `Thứ ${n === 2 ? "hai" : n === 3 ? "ba" : n === 4 ? "tư" : n === 5 ? "năm" : n === 6 ? "sáu" : "bảy"}`;
  // Tổng quan chỉ nói về học kỳ hiện tại; các học kỳ cũ xem ở "Lớp học của tôi" và "Bảng điểm".
  const current = timetable?.semesterName
    ? sections?.filter((s) => s.semesterName === timetable.semesterName)
    : sections;
  const scores = current?.filter((s) => s.totalScore != null) || [];
  const avg = scores.length
    ? scores.reduce((a, s) => a + Number(s.totalScore), 0) / scores.length
    : null;
  return (
    <>
      <div className="welcome-band student-band">
        <div>
          <h2>Tiến bộ bắt đầu từ hôm nay.</h2>
          <p>Đây là bức tranh hiện tại về các lớp học và hoạt động của bạn.</p>
        </div>
        <div className="welcome-icon">
          <GraduationCap size={30} />
        </div>
      </div>
      <div className="stats-grid">
        <Stat
          label="LỚP ĐANG HỌC"
          value={current?.length ?? "—"}
          icon={<BookOpen />}
        />
        <Stat
          label="ĐIỂM TRUNG BÌNH"
          value={avg == null ? "—" : num(avg)}
          icon={<Activity />}
        />
        <Stat
          label="CẦN QUAN TÂM"
          value={risks?.filter((r) => r.riskLevel === "High").length ?? 0}
          icon={<AlertTriangle />}
          accent
        />
      </div>
      <div className="section-title-row">
        <div>
          <div className="eyebrow">HỌC KỲ HIỆN TẠI</div>
          <h2>Lớp học của tôi</h2>
        </div>
      </div>
      {busy ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : (
        <div className="section-grid">
          {current?.map((s) => {
            const sch = scheduleOf.get(s.sectionId);
            return (
              <div className="student-course" key={s.sectionId}>
                <div className="section-code">{s.sectionCode}</div>
                <h3>{s.courseName}</h3>
                <p>
                  {s.semesterName} · {s.lecturerName}
                </p>
                {sch?.length ? (
                  <div className="course-schedule">
                    {sch.map((m, i) => (
                      <div key={i}>
                        <span>
                          <b>
                            {weekday(m.weekday)} · {hm(m.startTime)}–
                            {hm(m.endTime)}
                          </b>
                        </span>
                        <Place
                          building={m.building}
                          floor={m.floor}
                          room={m.roomCode}
                          from={m.startPeriod}
                          to={m.startPeriod + m.periodCount - 1}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="course-schedule">
                    <em>Chưa xếp lịch học</em>
                  </div>
                )}
                <div className="student-course-meta">
                  <span>
                    Chuyên cần{" "}
                    <b>
                      {s.absentCount}/{s.totalSessions} vắng
                    </b>
                  </span>
                  <span>
                    Điểm tổng <b>{num(s.totalScore)}</b>
                  </span>
                </div>
                <RiskBadge level={s.riskLevel} />
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

export function MySections({ session }: { session: Session }) {
  const { data, busy, error } = useLoad<Row[]>(
    "/students/me/sections",
    session.accessToken,
  );
  // Lịch học hằng tuần của học kỳ hiện tại: mỗi lớp một thẻ, các buổi trong tuần ghi chung trong thẻ đó
  const { data: timetable } = useLoad<Row>(
    "/students/me/timetable",
    session.accessToken,
  );
  const meetingsOf = new Map<number, Row[]>();
  for (const i of (timetable?.items || []) as Row[])
    meetingsOf.set(i.sectionId, [...(meetingsOf.get(i.sectionId) || []), i]);
  const dayName = (n: number) =>
    n === 8
      ? "Chủ nhật"
      : `Thứ ${["", "", "hai", "ba", "tư", "năm", "sáu", "bảy"][n]}`;
  const [active, setActive] = useState<Row | null>(null);
  const [detail, setDetail] = useState<Row | null>(null);
  useEffect(() => {
    if (active)
      request<Row>(
        `/students/me/sections/${active.sectionId}`,
        session.accessToken,
      )
        .then(setDetail)
        .catch(() => setDetail(null));
  }, [active, session.accessToken]);
  if (active)
    return (
      <>
        <button
          className="back-link"
          onClick={() => {
            setActive(null);
            setDetail(null);
          }}
        >
          ← Tất cả lớp học
        </button>
        {detail ? (
          <div className="split-content">
            <Panel
              title="Kết quả học tập"
              description={`${active.courseName} · ${active.semesterName}`}
            >
              <div className="grade-breakdown">
                {[
                  [
                    "Chuyên cần",
                    detail.attendanceScore,
                    detail.weights?.attendanceWeight,
                  ],
                  [
                    "Bài tập",
                    detail.assignmentScore,
                    detail.weights?.assignmentWeight,
                  ],
                  [
                    "Giữa kỳ",
                    detail.midtermScore,
                    detail.weights?.midtermWeight,
                  ],
                  ["Cuối kỳ", detail.finalScore, detail.weights?.finalWeight],
                ].map(([l, v, w]) => (
                  <div key={String(l)}>
                    <span>
                      {l}
                      <small>Trọng số {Math.round(Number(w) * 100)}%</small>
                    </span>
                    <b>{num(v)}</b>
                  </div>
                ))}
              </div>
              <div className="total-grade">
                <span>Điểm tổng kết</span>
                <b>{num(detail.totalScore)}</b>
                <span
                  className={detail.isPassed ? "text-green" : "danger-text"}
                >
                  {detail.isPassed == null
                    ? "Đang cập nhật"
                    : detail.isPassed
                      ? "Đạt"
                      : "Chưa đạt"}
                </span>
              </div>
            </Panel>
            <Panel title="Lịch sử điểm danh">
              <Table
                rows={detail.attendance || []}
                columns={[
                  { key: "sessionNo", label: "BUỔI" },
                  { key: "date", label: "NGÀY", render: (v) => date(v) },
                  {
                    key: "status",
                    label: "TRẠNG THÁI",
                    render: (v) => attendanceLabel(v),
                  },
                ]}
              />
            </Panel>
          </div>
        ) : (
          <Loading />
        )}
      </>
    );
  return (
    <Panel
      title="Các lớp đã đăng ký"
      description="Chọn một học phần để xem điểm số và lịch sử điểm danh."
    >
      {busy ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : (
        <div className="section-grid">
          {data?.map((s) => (
            <button
              className="student-course course-click"
              key={s.sectionId}
              onClick={() => setActive(s)}
            >
              <div className="section-code">{s.sectionCode}</div>
              <h3>{s.courseName}</h3>
              <p>
                {s.semesterName} · {s.lecturerName}
              </p>
              {meetingsOf.get(s.sectionId)?.length ? (
                <div className="course-schedule">
                  <span>
                    <b>{meetingsOf.get(s.sectionId)!.length} buổi/tuần</b>
                  </span>
                  {meetingsOf.get(s.sectionId)!.map((m, i) => (
                    <div key={i} className="meeting-line">
                      {dayName(m.weekday)} · {hm(m.startTime)}–{hm(m.endTime)}{" "}
                      · {m.roomCode}
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="student-course-meta">
                <span>
                  Vắng{" "}
                  <b>
                    {s.absentCount}/{s.totalSessions}
                  </b>
                </span>
                <span>
                  Tổng điểm <b>{num(s.totalScore)}</b>
                </span>
              </div>
              {s.isFinished ? (
                <span className="finished-badge">✓ Đã hoàn thành học phần</span>
              ) : (
                <RiskBadge level={s.riskLevel} />
              )}
            </button>
          ))}
        </div>
      )}
    </Panel>
  );
}

export function attendanceLabel(v: string) {
  return (
    (
      {
        Present: "Có mặt",
        Absent: "Vắng",
        Late: "Đi trễ",
        Excused: "Có phép",
      } as any
    )[v] || v
  );
}

export function MyRisks({ session }: { session: Session }) {
  const { data, busy, error, load } = useLoad<Row[]>(
    "/students/me/risks",
    session.accessToken,
  );
  const { data: classes, load: loadClasses } = useLoad<Row[]>(
    "/students/me/sections",
    session.accessToken,
  );
  const [running, setRunning] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const ongoing = (classes || []).filter((c) => !c.isFinished);
  const predict = async (sectionId: number) => {
    setRunning(sectionId);
    setMessage("");
    try {
      await request(
        `/students/me/sections/${sectionId}/predict`,
        session.accessToken,
        send("POST", {}),
      );
      await Promise.all([load(), loadClasses()]);
      setMessage("Đã cập nhật dự đoán mới nhất cho môn này.");
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setRunning(null);
    }
  };
  return (
    <>
      {ongoing.length > 0 && (
        <Panel
          title="Tự dự đoán cho tôi"
          description="Không cần chờ giảng viên và không cần có đủ điểm: hệ thống dùng chuyên cần và những điểm đã có, điểm nào chưa có thì bỏ qua."
        >
          {message && <div className="inline-message">{message}</div>}
          <Table
            rows={ongoing}
            columns={[
              {
                key: "courseName",
                label: "MÔN HỌC",
                render: (_: unknown, c: Row) => (
                  <div className="two-line-cell">
                    <b>{c.courseName}</b>
                    <small>
                      {c.sectionCode} · {c.semesterName}
                    </small>
                  </div>
                ),
              },
              {
                key: "riskLevel",
                label: "MỨC HIỆN TẠI",
                render: (v: string | null) =>
                  v ? (
                    <RiskBadge level={v} />
                  ) : (
                    <span className="muted">Chưa dự đoán</span>
                  ),
              },
              {
                key: "sectionId",
                label: "",
                render: (id: number) => (
                  <Button
                    onClick={() => predict(id)}
                    disabled={running !== null}
                  >
                    {running === id ? "Đang phân tích…" : "Dự đoán cho tôi"}
                  </Button>
                ),
              },
            ]}
          />
        </Panel>
      )}
      <MyRiskCards busy={busy} error={error} data={data} />
    </>
  );
}

function MyRiskCards({
  busy,
  error,
  data,
}: {
  busy: boolean;
  error: string;
  data: Row[] | null;
}) {
  return (
    <Panel
      title="Nguy cơ học tập"
      description="Kết quả dự đoán mới nhất, các yếu tố ảnh hưởng và gợi ý cải thiện."
    >
      {busy ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : !data?.length ? (
        <Empty
          title="Chưa có kết quả dự đoán"
          text={"Bấm nút Dự đoán cho tôi ở trên, hoặc chờ giảng viên cập nhật kết quả cho lớp."}
        />
      ) : (
        <div className="risk-cards">
          {data.map((r) => (
            <article className="risk-card" key={r.sectionId}>
              <div className="risk-card-head">
                <div>
                  <span className="section-code">{r.sectionCode}</span>
                  <h3>{r.courseName}</h3>
                </div>
                <RiskBadge level={r.riskLevel} />
              </div>
              <div className="risk-score">
                <b>{Math.round(r.probability * 100)}%</b>
                <span>khả năng cần hỗ trợ</span>
                <div className="risk-progress">
                  <i style={{ width: `${Math.round(r.probability * 100)}%` }} />
                </div>
              </div>
              <h4>Yếu tố đang ảnh hưởng</h4>
              <div className="factor-list">
                {r.topFactors?.map((f: Row) => (
                  <div key={f.feature}>
                    <span>{f.label}</span>
                    <b
                      className={
                        f.direction === "increase"
                          ? "danger-text"
                          : "text-green"
                      }
                    >
                      {f.direction === "increase" ? "↑" : "↓"}{" "}
                      {Math.round(f.impact * 100)}%
                    </b>
                  </div>
                ))}
              </div>
              <h4>Gợi ý cải thiện</h4>
              <ul className="suggestions">
                {r.suggestions?.map((s: string, i: number) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
              {r.missingInputs?.length > 0 && (
                <p className="muted">
                  Dự đoán dựa trên dữ liệu hiện có (chưa có{" "}
                  {r.missingInputs
                    .map((m: string) => missingNames[m] || m)
                    .join(", ")}
                  ). Kết quả sẽ chính xác hơn khi có thêm điểm.
                </p>
              )}
              <small className="muted">Cập nhật {date(r.predictedAt)}</small>
            </article>
          ))}
        </div>
      )}
    </Panel>
  );
}

export function Notifications({
  session,
  reload,
}: {
  session: Session;
  reload: () => void;
}) {
  const { data, busy, error, load } = useLoad<Row[]>(
    "/warnings/me",
    session.accessToken,
  );
  const read = async (id: number) => {
    try {
      await request(
        `/warnings/${id}/read`,
        session.accessToken,
        send("PUT", {}),
      );
      load();
      reload();
    } catch {}
  };
  return (
    <Panel
      title="Thông báo học tập"
      description="Cảnh báo và thông tin được gửi tới bạn."
    >
      {busy ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : (
        <div className="notification-list">
          {data?.map((w) => (
            <article
              className={cn(
                "notification-row",
                !w.isRead && "notification-unread",
              )}
              key={w.id}
            >
              <div className="notice-symbol">
                <Bell size={17} />
              </div>
              <div className="notification-copy">
                <div className="notification-meta">
                  <b>{w.courseName}</b>
                  <span>{date(w.createdAt)}</span>
                </div>
                <p>{w.message}</p>
                <small>{w.senderName || "Thông báo tự động từ hệ thống"}</small>
              </div>
              {!w.isRead && (
                <button className="text-action" onClick={() => read(w.id)}>
                  Đánh dấu đã đọc
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </Panel>
  );
}
