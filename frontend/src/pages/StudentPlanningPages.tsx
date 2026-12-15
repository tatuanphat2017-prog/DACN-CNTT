import { useEffect, useMemo, useRef, useState } from "react";
import type { Row, Session } from "../types";
import {
  useLoad,
  Empty,
  ErrorBox,
  Loading,
  Panel,
  Table,
} from "../components/shared";
import { BarChart, HBarChart, LineChart } from "../components/charts";
import { date, hm, num, periodsOf } from "../lib/format";
import { Place } from "../components/place";

const weekdayNames: Record<number, string> = {
  2: "Thứ hai",
  3: "Thứ ba",
  4: "Thứ tư",
  5: "Thứ năm",
  6: "Thứ sáu",
  7: "Thứ bảy",
  8: "Chủ nhật",
};

const weekdayOf = (d: Date) => (d.getDay() === 0 ? 8 : d.getDay() + 1);

function localDate(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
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

/** Lịch theo ngày: 30 ngày đã qua và 60 ngày tới, cuộn ngang, ngày hôm nay được làm nổi bật. */
const PAST_DAYS = 30;
const FUTURE_DAYS = 60;

function DailyTimeline({
  session,
  teaching = false,
}: {
  session: Session;
  teaching?: boolean;
}) {
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const days = useMemo(
    () =>
      Array.from({ length: PAST_DAYS + FUTURE_DAYS + 1 }, (_, i) => {
        const d = new Date(today);
        d.setDate(d.getDate() - PAST_DAYS + i);
        return d;
      }),
    [today],
  );
  const from = localDate(days[0]);
  const to = localDate(days[days.length - 1]);
  const { data, busy, error } = useLoad<Row[]>(
    `/${teaching ? "lecturers" : "students"}/me/schedule?from=${from}&to=${to}`,
    session.accessToken,
  );
  const scroller = useRef<HTMLDivElement>(null);
  const todayKey = localDate(today);

  const scrollToToday = (smooth: boolean) => {
    const box = scroller.current;
    const el = box?.querySelector<HTMLElement>(".tl-day.today");
    if (box && el)
      box.scrollTo({
        left: Math.max(el.offsetLeft - 40, 0),
        behavior: smooth ? "smooth" : "auto",
      });
  };
  useEffect(() => {
    if (data) scrollToToday(false);
  }, [data]);

  const byDate = useMemo(() => {
    const map = new Map<string, Row[]>();
    (data || []).forEach((item) => {
      const list = map.get(item.date) || [];
      list.push(item);
      map.set(item.date, list);
    });
    map.forEach((list) =>
      list.sort((a, b) =>
        String(a.startTime).localeCompare(String(b.startTime)),
      ),
    );
    return map;
  }, [data]);

  const now = new Date();
  const nowHm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const isDone = (key: string, endTime: string) =>
    key < todayKey || (key === todayKey && hm(endTime) < nowHm);

  const doneCount = (data || []).filter((i) =>
    isDone(i.date, i.endTime),
  ).length;
  const upcomingCount = (data || []).length - doneCount;

  return (
    <>
      <div className="planner-block-title">
        <h4>
          {teaching
            ? "Lịch theo ngày: đã dạy và sắp dạy"
            : "Lịch theo ngày: đã học và sắp học"}
        </h4>
        <button className="text-action" onClick={() => scrollToToday(true)}>
          Về hôm nay
        </button>
      </div>
      <div className="tl-legend">
        <span>
          <i style={{ background: "#c9a8ff" }} />
          {teaching ? "Sắp dạy" : "Sắp học"}: {upcomingCount} buổi
        </span>
        <span>
          <i style={{ background: "#ffffff55" }} />
          {teaching ? "Đã dạy" : "Đã học"}: {doneCount} buổi
        </span>
        <span>
          Từ {days[0].toLocaleDateString("vi-VN")} đến{" "}
          {days[days.length - 1].toLocaleDateString("vi-VN")} · kéo thanh cuộn
          ngang bên dưới để xem tiếp
        </span>
      </div>
      {busy ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : (
        <div className="tl-scroll" ref={scroller}>
          <div className="tl-track">
            {days.map((day, index) => {
              const key = localDate(day);
              const items = byDate.get(key) || [];
              const isToday = key === todayKey;
              const newMonth = index === 0 || day.getDate() === 1;
              return (
                <div key={key} style={{ display: "contents" }}>
                  {newMonth && (
                    <div className="tl-month">
                      Tháng {day.getMonth() + 1}/{day.getFullYear()}
                    </div>
                  )}
                  <section
                    className={`tl-day${items.length || isToday ? "" : " empty"}${isToday ? " today" : ""}`}
                  >
                    <header>
                      <b>{weekdayNames[weekdayOf(day)]}</b>
                      <span>
                        {day.getDate()}/{day.getMonth() + 1}
                        {isToday ? " · Hôm nay" : ""}
                      </span>
                    </header>
                    {items.map((item) => {
                      const done = isDone(key, item.endTime);
                      return (
                        <article
                          className={`tl-event ${done ? "done" : "upcoming"}`}
                          key={`${item.sectionId}-${item.sessionNo}`}
                        >
                          <span className="tl-tag">
                            {done
                              ? teaching
                                ? "Đã dạy"
                                : "Đã học"
                              : teaching
                                ? "Sắp dạy"
                                : "Sắp học"}
                          </span>
                          <span className="tl-time">
                            {hm(item.startTime)} — {hm(item.endTime)}
                          </span>
                          <b className="tl-name">{item.courseName}</b>
                          <Place
                            building={item.building}
                            floor={item.floor}
                            room={item.roomCode}
                            from={periodsOf(item.startTime, item.endTime)?.from}
                            to={periodsOf(item.startTime, item.endTime)?.to}
                          />
                          <small>
                            {teaching
                              ? `Buổi ${item.sessionNo}/${item.totalSessions} · ${item.sectionCode}`
                              : `Buổi ${item.sessionNo} · GV: ${item.lecturerName}`}
                          </small>
                        </article>
                      );
                    })}
                    {!items.length && isToday && (
                      <div className="tl-none">Hôm nay không có buổi học</div>
                    )}
                  </section>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}

/** Thời khóa biểu: lịch cố định theo tuần và lịch theo ngày (đã gộp lịch học tuần này). */
export function TimetablePage({
  session,
  teaching = false,
}: {
  session: Session;
  teaching?: boolean;
}) {
  const [semesterId, setSemesterId] = useState("");
  const path = `/${teaching ? "lecturers" : "students"}/me/timetable${semesterId ? `?semesterId=${semesterId}` : ""}`;
  const { data, busy, error } = useLoad<Row>(path, session.accessToken);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => i + 2), []);
  return (
    <Panel
      title={teaching ? "Lịch dạy" : "Thời khóa biểu"}
      description={
        teaching
          ? "Lịch dạy cố định theo tuần và lịch từng ngày, có tòa, lầu, phòng học, tiết học và sĩ số."
          : "Lịch cố định theo tuần và lịch từng ngày, có tòa, lầu, phòng học và tiết học."
      }
      action={
        <SemesterSelect
          session={session}
          value={semesterId}
          onChange={setSemesterId}
        />
      }
    >
      <div className="planner-block-title" style={{ marginTop: 16 }}>
        <h4>{teaching ? "Lịch dạy cố định theo tuần" : "Lịch cố định theo tuần"}</h4>
        {data && (
          <span>
            {data.semesterName} · Năm học {data.academicYear}
          </span>
        )}
      </div>
      {busy ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : !data?.items?.length ? (
        <Empty
          title={teaching ? "Chưa có lịch dạy" : "Chưa có thời khóa biểu"}
          text={
            teaching
              ? "Học kỳ này bạn chưa có lớp nào được xếp lịch."
              : "Các lớp chưa được xếp lịch hoặc học kỳ này chưa có đăng ký."
          }
        />
      ) : (
        <div className="week-scroll">
          <div className="week-grid">
            {days.map((day) => {
              const items = data.items.filter(
                (item: Row) => item.weekday === day,
              );
              return (
                <section className="week-day" key={day}>
                  <header>
                    <b>{weekdayNames[day]}</b>
                    <span>
                      {items.length} {teaching ? "lớp" : "môn"}
                    </span>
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
                        <Place
                          building={item.building}
                          floor={item.floor}
                          room={item.roomCode}
                          from={item.startPeriod}
                          to={item.startPeriod + item.periodCount - 1}
                        />
                        {teaching ? (
                          <>
                            <small>
                              {item.studentCount} sinh viên · {item.credits} tín
                              chỉ
                            </small>
                            {item.examDate && (
                              <small>
                                Thi {date(item.examDate)} {hm(item.examStartTime)}
                                {item.examRoomCode
                                  ? ` · P.${item.examRoomCode}`
                                  : ""}
                              </small>
                            )}
                          </>
                        ) : (
                          <small>GV: {item.lecturerName}</small>
                        )}
                      </article>
                    ))
                  ) : (
                    <div className="day-empty">Không có lớp</div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}
      {teaching && (data?.unscheduledCount ?? 0) > 0 && (
        <p className="muted">
          {data?.unscheduledCount} lớp của học kỳ này chưa được xếp lịch nên chưa
          hiển thị ở trên.
        </p>
      )}
      <DailyTimeline session={session} teaching={teaching} />
    </Panel>
  );
}

function examState(row: Row): "none" | "soon" | "done" {
  if (!row.examDate) return "none";
  const d = new Date(`${row.examDate}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return d < today ? "done" : "soon";
}

export function ExamsPage({ session }: { session: Session }) {
  const [semesterId, setSemesterId] = useState("");
  const path = `/students/me/exams${semesterId ? `?semesterId=${semesterId}` : ""}`;
  const { data, busy, error } = useLoad<Row[]>(path, session.accessToken);
  const rows = data || [];
  const byDate = [...rows].sort((a, b) =>
    String(b.examDate || "9999").localeCompare(String(a.examDate || "9999")),
  );
  const picker = (
    <SemesterSelect
      session={session}
      value={semesterId}
      onChange={setSemesterId}
      includeAll
    />
  );
  if (busy) return <Loading />;
  if (error) return <ErrorBox message={error} />;
  return (
    <>
      <Panel
        title="Lịch thi"
        description="Ngày, giờ và phòng thi của từng môn. Môn chưa thi hiển thị là sắp thi."
        action={picker}
      >
        <Table
          rows={byDate}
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
            { key: "semesterName", label: "HỌC KỲ" },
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
                  ? `Phòng ${row.roomCode} · Tòa ${row.building} · Lầu ${row.floor}`
                  : "—",
            },
            {
              key: "status",
              label: "TÌNH TRẠNG",
              render: (_: unknown, row: Row) => {
                const state = examState(row);
                return state === "none" ? (
                  <span className="chip chip-none">Chưa xếp lịch</span>
                ) : state === "soon" ? (
                  <span className="chip chip-soon">Sắp thi</span>
                ) : (
                  <span className="chip chip-done">Đã thi</span>
                );
              },
            },
          ]}
        />
      </Panel>
      <Panel
        title="Điểm thi"
        description="Môn đã thi và có điểm sẽ hiển thị điểm thi và kết quả. Môn chưa thi ghi là chưa có điểm."
      >
        <Table
          rows={byDate}
          columns={[
            {
              key: "courseCode",
              label: "MÔN HỌC",
              render: (_: unknown, row: Row) => (
                <div className="two-line-cell">
                  <b>{row.courseName}</b>
                  <small>{row.semesterName}</small>
                </div>
              ),
            },
            {
              key: "examDate",
              label: "NGÀY THI",
              render: (v: string | null) => (v ? date(v) : "—"),
            },
            {
              key: "finalScore",
              label: "ĐIỂM THI",
              render: (v: number | null) =>
                v == null ? (
                  <span className="muted">Chưa có điểm</span>
                ) : (
                  <span className="score-big">{num(v)}</span>
                ),
            },
            {
              key: "totalScore",
              label: "ĐIỂM TỔNG KẾT",
              render: (v: number | null) =>
                v == null ? (
                  <span className="muted">Chưa có điểm</span>
                ) : (
                  <span className="score-big">{num(v)}</span>
                ),
            },
            {
              key: "isPassed",
              label: "KẾT QUẢ",
              render: (v: boolean | null) =>
                v == null ? (
                  <span className="muted">Chưa có kết quả</span>
                ) : (
                  <span className={v ? "text-green" : "danger-text"}>
                    {v ? "Đạt" : "Không đạt"}
                  </span>
                ),
            },
          ]}
        />
      </Panel>
    </>
  );
}

/** Danh sách năm học (tối thiểu 4 năm, đủ liên tiếp), sắp tăng dần. */
function yearSlots(years: string[]): string[] {
  const sorted = [...new Set(years)].sort();
  if (!sorted.length) return [];
  const slots = [...sorted];
  while (slots.length < 4) {
    const start = Number(slots[slots.length - 1].split("-")[0]) + 1;
    slots.push(`${start}-${start + 1}`);
  }
  return slots;
}

const semesterOrder = (a: Row, b: Row) =>
  String(a.semesterName).localeCompare(String(b.semesterName));

export function TranscriptPage({ session }: { session: Session }) {
  const { data, busy, error } = useLoad<Row>(
    "/students/me/transcript",
    session.accessToken,
  );
  const [picked, setPicked] = useState("");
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

  const semesters: Row[] = data.semesters || [];
  const yearGpa = new Map<string, Row>(
    (data.years || []).map((y: Row) => [y.academicYear, y]),
  );
  const slots = yearSlots([
    ...semesters.map((s) => s.academicYear),
    ...(data.years || []).map((y: Row) => y.academicYear),
  ]);
  const hasData = (year: string) =>
    semesters.some((s) => s.academicYear === year);
  const latest =
    [...slots].reverse().find((y) => yearGpa.get(y)?.gpa != null) ||
    [...slots].reverse().find(hasData) ||
    slots[0];
  const active = picked || latest;
  const yearSemesters = semesters
    .filter((s) => s.academicYear === active)
    .sort(semesterOrder);
  const courses: Row[] = yearSemesters.flatMap((s) => s.courses || []);
  const passed = courses.filter((c) => c.result === "Đạt").length;
  const failed = courses.filter((c) => c.result === "Không đạt").length;
  const studying = courses.length - passed - failed;
  const activeYear = yearGpa.get(active);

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

      <section className="chart-card" style={{ marginBottom: 15 }}>
        <h3>GPA qua 4 năm học</h3>
        <p>
          Xu hướng GPA từng năm học (thang 4). Năm chưa có điểm tổng kết để
          trống.
        </p>
        <LineChart
          width={1200}
          height={250}
          data={slots.map((year, i) => ({
            label: `Năm ${i + 1}`,
            hint: year,
            value: yearGpa.get(year)?.gpa ?? null,
          }))}
        />
      </section>

      <div className="year-tabs">
        {slots.map((year, i) => (
          <button
            key={year}
            className={`${year === active ? "active" : ""}${hasData(year) ? "" : " nodata"}`}
            onClick={() => setPicked(year)}
          >
            Năm {i + 1}
            <small>
              {year}
              {hasData(year) ? "" : " · chưa có dữ liệu"}
            </small>
          </button>
        ))}
      </div>

      {hasData(active) ? (
        <>
          <div className="kpi-grid">
            <div className="kpi-tile">
              <span>GPA NĂM HỌC</span>
              <b>
                {activeYear?.gpa == null
                  ? "—"
                  : Number(activeYear.gpa).toFixed(2)}
              </b>
              <small>
                {activeYear?.gpa == null ? "Chưa có điểm tổng kết" : "Thang 4"}
              </small>
            </div>
            <div className="kpi-tile">
              <span>TÍN CHỈ ĐẠT</span>
              <b>{activeYear?.creditsPassed ?? 0}</b>
              <small>Trong năm {active}</small>
            </div>
            <div className="kpi-tile">
              <span>SỐ MÔN HỌC</span>
              <b>{courses.length}</b>
              <small>{yearSemesters.length} học kỳ</small>
            </div>
            <div className="kpi-tile">
              <span>KẾT QUẢ</span>
              <b>{passed} đạt</b>
              <small>
                {failed} không đạt · {studying} đang học
              </small>
            </div>
          </div>
          <div className="chart-grid">
            <section className="chart-card">
              <h3>GPA từng học kỳ</h3>
              <p>Năm học {active}</p>
              <BarChart
                data={yearSemesters.map((s) => ({
                  label: String(s.semesterName).split(" ")[0],
                  hint: s.isFinished ? "đã kết thúc" : "đang học",
                  value: s.gpa ?? null,
                }))}
              />
            </section>
            <section className="chart-card">
              <h3>Điểm tổng kết từng môn</h3>
              <p>Thang 10; môn đang học chưa có điểm tổng kết.</p>
              {courses.length ? (
                <HBarChart
                  data={courses.map((c) => ({
                    label: c.courseName,
                    value: c.totalScore ?? null,
                    bad: c.result === "Không đạt",
                  }))}
                />
              ) : (
                <div className="chart-empty">Chưa có môn học</div>
              )}
            </section>
          </div>
          <Panel
            title={`Bảng điểm chi tiết năm học ${active}`}
            description="Điểm thành phần, điểm tổng và GPA của từng học kỳ."
          >
            <div className="transcript-semesters">
              {yearSemesters.map((semester: Row) => (
                <details
                  className="transcript-semester"
                  key={semester.semesterId}
                  open
                >
                  <summary>
                    <div>
                      <b>{semester.semesterName}</b>
                      <span>
                        {semester.isFinished ? "Đã kết thúc" : "Đang học"}
                      </span>
                    </div>
                    <div className="semester-summary-metrics">
                      <span>
                        GPA <b>{value(semester.gpa)}</b>
                      </span>
                      <span>
                        {semester.creditsPassed}/{semester.creditsRegistered}{" "}
                        tín chỉ đạt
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
                              {row.courseCode} · {row.sectionCode} ·{" "}
                              {row.credits} tín chỉ
                            </small>
                          </div>
                        ),
                      },
                      {
                        key: "attendanceScore",
                        label: "CHUYÊN CẦN",
                        render: (v: number | null) =>
                          v == null ? "—" : num(v),
                      },
                      {
                        key: "assignmentScore",
                        label: "BÀI TẬP",
                        render: (v: number | null) =>
                          v == null ? "—" : num(v),
                      },
                      {
                        key: "midtermScore",
                        label: "GIỮA KỲ",
                        render: (v: number | null) =>
                          v == null ? "—" : num(v),
                      },
                      {
                        key: "finalScore",
                        label: "CUỐI KỲ",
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
          </Panel>
        </>
      ) : (
        <Empty
          title={`Năm học ${active} chưa có dữ liệu`}
          text="Bảng điểm và biểu đồ sẽ hiển thị khi sinh viên có đăng ký học phần trong năm này."
        />
      )}
    </>
  );
}
