import { useMemo, useState } from "react";
import type { Row, Session } from "../types";
import {
  useLoad,
  Empty,
  ErrorBox,
  Loading,
  Panel,
  RiskBadge,
  Table,
} from "../components/shared";
import { date, hm, num } from "../lib/format";

const weekdayNames: Record<number, string> = {
  2: "Thứ hai",
  3: "Thứ ba",
  4: "Thứ tư",
  5: "Thứ năm",
  6: "Thứ sáu",
  7: "Thứ bảy",
  8: "Chủ nhật",
};

function localDate(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function weekStart(value: Date) {
  const start = new Date(value);
  const offset = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - offset);
  start.setHours(0, 0, 0, 0);
  return start;
}

function WeekControls({
  value,
  onChange,
}: {
  value: Date;
  onChange: (date: Date) => void;
}) {
  const start = weekStart(value);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const shift = (by: number) => {
    const next = new Date(start);
    next.setDate(next.getDate() + by * 7);
    onChange(next);
  };
  return (
    <div className="week-controls">
      <button className="button button-outline" onClick={() => shift(-1)}>
        ← Tuần trước
      </button>
      <b>
        {start.toLocaleDateString("vi-VN", { day: "numeric", month: "short" })}{" "}
        —{" "}
        {end.toLocaleDateString("vi-VN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}
      </b>
      <button className="button button-outline" onClick={() => shift(1)}>
        Tuần sau →
      </button>
      <button className="text-action" onClick={() => onChange(new Date())}>
        Tuần này
      </button>
    </div>
  );
}

function SemesterSelect({
  session,
  value,
  onChange,
  includeAll = false,
}: {
  session: Session;
  value: string;
  onChange: (value: string) => void;
  includeAll?: boolean;
}) {
  const { data } = useLoad<Row[]>("/semesters", session.accessToken);
  return (
    <label className="semester-select">
      <span>HỌC KỲ</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {includeAll && <option value="">Tất cả học kỳ</option>}
        {(data || []).map((semester) => (
          <option value={semester.id} key={semester.id}>
            {semester.name}
            {semester.isCurrent ? " · Hiện tại" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}

export function TimetablePage({ session }: { session: Session }) {
  const [semesterId, setSemesterId] = useState("");
  const path = `/students/me/timetable${semesterId ? `?semesterId=${semesterId}` : ""}`;
  const { data, busy, error } = useLoad<Row>(path, session.accessToken);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => i + 2), []);
  return (
    <Panel
      title="Thời khóa biểu tuần"
      description="Lịch cố định theo học kỳ, có phòng học, tòa nhà và tầng."
    >
      <div className="planner-toolbar">
        <SemesterSelect
          session={session}
          value={semesterId}
          onChange={setSemesterId}
        />
      </div>
      {data && (
        <div className="planner-caption">
          <b>{data.semesterName}</b>
          <span>Năm học {data.academicYear}</span>
        </div>
      )}
      {busy ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : !data?.items?.length ? (
        <Empty
          title="Chưa có thời khóa biểu"
          text="Các lớp chưa được xếp lịch hoặc học kỳ này chưa có đăng ký."
        />
      ) : (
        <div className="week-grid">
          {days.map((day) => {
            const items = data.items.filter(
              (item: Row) => item.weekday === day,
            );
            return (
              <section className="week-day" key={day}>
                <header>
                  <b>{weekdayNames[day]}</b>
                  <span>{items.length} môn</span>
                </header>
                {items.length ? (
                  items.map((item: Row) => (
                    <article className="schedule-card" key={item.sectionId}>
                      <div className="schedule-time">
                        {hm(item.startTime)} — {hm(item.endTime)}
                      </div>
                      <h4>{item.courseName}</h4>
                      <span>
                        {item.courseCode} · {item.sectionCode}
                      </span>
                      <span>
                        {item.startPeriod}–
                        {item.startPeriod + item.periodCount - 1} ·{" "}
                        {item.periodCount} tiết
                      </span>
                      <div className="schedule-room">
                        <b>{item.roomCode}</b>
                        <span>
                          {item.building} · Tầng {item.floor}
                        </span>
                      </div>
                      <small>{item.lecturerName}</small>
                    </article>
                  ))
                ) : (
                  <div className="day-empty">Không có lớp</div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

export function WeeklySchedulePage({ session }: { session: Session }) {
  const [anchor, setAnchor] = useState(() => new Date());
  const start = weekStart(anchor);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const from = localDate(start);
  const to = localDate(end);
  const { data, busy, error } = useLoad<Row[]>(
    `/students/me/schedule?from=${from}&to=${to}`,
    session.accessToken,
  );
  const days = Array.from({ length: 7 }, (_, index) => {
    const d = new Date(start);
    d.setDate(d.getDate() + index);
    return d;
  });
  return (
    <Panel
      title="Lịch học theo ngày"
      description="Các buổi học cụ thể trong tuần, tính theo ngày trong học kỳ."
    >
      <WeekControls value={anchor} onChange={setAnchor} />
      {busy ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : !data?.length ? (
        <Empty
          title="Tuần này chưa có buổi học"
          text="Thử chuyển tuần hoặc kiểm tra thời khóa biểu của học kỳ."
        />
      ) : (
        <div className="daily-schedule">
          {days.map((day) => {
            const items = data.filter((item) => item.date === localDate(day));
            return (
              <section className="daily-group" key={localDate(day)}>
                <div className="daily-date">
                  <b>
                    {weekdayNames[day.getDay() === 0 ? 8 : day.getDay() + 1]}
                  </b>
                  <span>
                    {day.toLocaleDateString("vi-VN", {
                      day: "numeric",
                      month: "long",
                    })}
                  </span>
                </div>
                <div className="daily-events">
                  {items.length ? (
                    items.map((item) => (
                      <article
                        className="daily-event"
                        key={`${item.sectionId}-${item.sessionNo}`}
                      >
                        <div className="daily-event-time">
                          <b>{hm(item.startTime)}</b>
                          <span>{hm(item.endTime)}</span>
                        </div>
                        <div className="daily-event-copy">
                          <b>{item.courseName}</b>
                          <span>
                            {item.sectionCode} · Buổi {item.sessionNo} ·{" "}
                            {item.lecturerName}
                          </span>
                        </div>
                        <div className="daily-event-room">
                          <b>{item.roomCode}</b>
                          <span>
                            {item.building} · Tầng {item.floor}
                          </span>
                        </div>
                      </article>
                    ))
                  ) : (
                    <span className="day-empty">Không có buổi học</span>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

export function ExamsPage({ session }: { session: Session }) {
  const [semesterId, setSemesterId] = useState("");
  const path = `/students/me/exams${semesterId ? `?semesterId=${semesterId}` : ""}`;
  const { data, busy, error } = useLoad<Row[]>(path, session.accessToken);
  return (
    <Panel
      title="Lịch thi và điểm thi"
      description="Theo dõi phòng thi, thời gian thi và kết quả cuối kỳ."
      action={
        <SemesterSelect
          session={session}
          value={semesterId}
          onChange={setSemesterId}
          includeAll
        />
      }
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
              key: "courseCode",
              label: "MÔN HỌC",
              render: (_: unknown, row: Row) => (
                <div className="two-line-cell">
                  <b>{row.courseName}</b>
          <small>
            {row.sectionCode} · {row.credits} tín chỉ
          </small>
                </div>
              ),
            },
            {
              key: "semesterName",
              label: "HỌC KỲ",
              render: (_: unknown, row: Row) => (
                <div className="two-line-cell">
                  <b>{row.semesterName}</b>
                  <small>{row.academicYear}</small>
                </div>
              ),
            },
            {
              key: "examDate",
              label: "NGÀY THI",
              render: (v: string | null) =>
                v ? date(v) : <span className="muted">Chưa xếp lịch</span>,
            },
            {
              key: "examStartTime",
              label: "GIỜ THI",
              render: (v: string | null) => hm(v),
            },
            {
              key: "roomCode",
              label: "PHÒNG THI",
              render: (_: unknown, row: Row) =>
                row.roomCode
                  ? `${row.roomCode} · ${row.building}, tầng ${row.floor}`
                  : "—",
            },
            {
              key: "finalScore",
              label: "ĐIỂM THI",
              render: (v: number | null) =>
                v == null ? (
                  <span className="muted">Chưa có điểm</span>
                ) : (
                  num(v)
                ),
            },
            {
              key: "totalScore",
              label: "TỔNG KẾT",
              render: (v: number | null) => (v == null ? "—" : num(v)),
            },
            {
              key: "isPassed",
              label: "KẾT QUẢ",
              render: (v: boolean | null) =>
                v == null ? (
                  "Đang học"
                ) : (
                  <span className={v ? "text-green" : "danger-text"}>
                    {v ? "Đạt" : "Không đạt"}
                  </span>
                ),
            },
          ]}
        />
      )}
    </Panel>
  );
}

export function TranscriptPage({ session }: { session: Session }) {
  const { data, busy, error } = useLoad<Row>(
    "/students/me/transcript",
    session.accessToken,
  );
  if (busy) return <Loading />;
  if (error) return <ErrorBox message={error} />;
  if (!data)
    return (
      <Empty
        title="Chưa có bảng điểm"
        text="Thông tin kết quả học tập sẽ xuất hiện tại đây."
      />
    );
  const value = (n: number | null | undefined) =>
    n == null ? "Chưa có dữ liệu" : Number(n).toFixed(2);
  return (
    <>
      <section className="transcript-hero">
        <div>
          <div className="eyebrow light">BẢNG ĐIỂM TOÀN KHÓA</div>
          <h2>{data.fullName}</h2>
          <p>
            {data.studentCode} · GPA tính theo tín chỉ; môn chưa có kết quả chưa
            được tính.
          </p>
        </div>
        <div className="transcript-cumulative">
          <span>GPA TÍCH LŨY</span>
          <b>{value(data.cumulativeGpa)}</b>
          <small>{data.creditsPassed} tín chỉ đạt</small>
        </div>
      </section>
      <Panel
        title="GPA theo năm học"
        description="GPA và số tín chỉ đạt của từng năm."
      >
        <div className="year-gpa-grid">
          {data.years?.length ? (
            data.years.map((year: Row) => (
              <article className="year-gpa-card" key={year.academicYear}>
                <span>NĂM HỌC {year.academicYear}</span>
                <b>{value(year.gpa)}</b>
                <small>{year.creditsPassed} tín chỉ đạt</small>
              </article>
            ))
          ) : (
            <Empty
              title="Chưa có kết quả cuối kỳ"
              text="GPA theo năm sẽ hiển thị khi có điểm tổng kết."
            />
          )}
        </div>
      </Panel>
      <Panel
        title="Kết quả theo học kỳ"
        description="Điểm thành phần, điểm tổng và GPA của mỗi học kỳ."
      >
        {data.semesters?.length ? (
          <div className="transcript-semesters">
            {data.semesters.map((semester: Row, index: number) => (
              <details
                className="transcript-semester"
                key={semester.semesterId}
                open={index === 0}
              >
                <summary>
                  <div>
                    <b>{semester.semesterName}</b>
                    <span>
                      {semester.academicYear} ·{" "}
                      {semester.isFinished ? "Đã kết thúc" : "Đang học"}
                    </span>
                  </div>
                  <div className="semester-summary-metrics">
                    <span>
                      GPA <b>{value(semester.gpa)}</b>
                    </span>
                    <span>
                      {semester.creditsPassed}/{semester.creditsRegistered} tín
                      chỉ đạt
                    </span>
                  </div>
                </summary>
                <Table
                  rows={semester.courses || []}
                  columns={[
                    {
                      key: "courseCode",
                      label: "MÔN HỌC",
                      render: (_: unknown, row: Row) => (
                        <div className="two-line-cell">
                          <b>{row.courseName}</b>
                          <small>
                            {row.courseCode} · {row.sectionCode} · {row.credits}{" "}
                            tín chỉ
                          </small>
                        </div>
                      ),
                    },
                    {
                      key: "attendanceScore",
                      label: "CHUYÊN CẦN",
                      render: (v: number | null) => (v == null ? "—" : num(v)),
                    },
                    {
                      key: "assignmentScore",
                      label: "BÀI TẬP",
                      render: (v: number | null) => (v == null ? "—" : num(v)),
                    },
                    {
                      key: "midtermScore",
                      label: "GIỮA KỲ",
                      render: (v: number | null) => (v == null ? "—" : num(v)),
                    },
                    {
                      key: "finalScore",
                      label: "CUỐI KỲ",
                      render: (v: number | null) => (v == null ? "—" : num(v)),
                    },
                    {
                      key: "totalScore",
                      label: "TỔNG KẾT",
                      render: (v: number | null) =>
                        v == null ? "Đang học" : num(v),
                    },
                    {
                      key: "gradePoint",
                      label: "THANG 4",
                      render: (v: number | null) =>
                        v == null ? "—" : num(v, 2),
                    },
                    {
                      key: "result",
                      label: "KẾT QUẢ",
                      render: (v: string) => (
                        <span
                          className={
                            v === "Đạt"
                              ? "text-green"
                              : v === "Không đạt"
                                ? "danger-text"
                                : "muted"
                          }
                        >
                          {v}
                        </span>
                      ),
                    },
                  ]}
                />
              </details>
            ))}
          </div>
        ) : (
          <Empty
            title="Chưa có học kỳ"
            text="Bảng điểm sẽ được cập nhật khi bạn đăng ký lớp học phần."
          />
        )}
      </Panel>
    </>
  );
}
