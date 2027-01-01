import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BookOpen,
  ChevronRight,
  Users,
} from "lucide-react";
import type { Row, Session } from "../types";
import { request } from "../lib/api";
import { hm } from "../lib/format";
import {
  Empty,
  ErrorBox,
  Loading,
  Panel,
  Stat,
  useLoad,
} from "../components/shared";
import { Place } from "../components/place";

const weekdayName = (n: number) =>
  n === 8
    ? "Chủ nhật"
    : ["", "", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"][
        n
      ];

/** Tổng quan của giảng viên: lớp đang dạy học kỳ hiện tại, lịch dạy hôm nay, số sinh viên và sinh viên nguy cơ cao. */
export function LecturerDashboard({
  session,
  onSection,
}: {
  session: Session;
  onSection: (s: Row) => void;
}) {
  const token = session.accessToken;
  const { data, busy, error } = useLoad<any>(
    "/sections?page=1&pageSize=100",
    token,
  );
  const { data: semesters } = useLoad<Row[]>("/semesters", token);
  const all: Row[] = Array.isArray(data) ? data : data?.items || [];
  const currentSemester = semesters?.find((s) => s.isCurrent);
  const current = currentSemester
    ? all.filter((s) => s.semesterId === currentSemester.id)
    : all;
  const past = all.length - current.length;

  // Lịch (thứ, giờ, phòng) và tóm tắt rủi ro của từng lớp hiện tại
  const [extra, setExtra] = useState<
    Record<number, { schedule?: Row; risk?: Row }>
  >({});
  const key = current.map((s) => s.id).join(",");
  useEffect(() => {
    let alive = true;
    Promise.all(
      current.map(async (s) => {
        const [detail, risk] = await Promise.all([
          request<Row>(`/sections/${s.id}`, token).catch(() => null),
          request<Row>(`/sections/${s.id}/risk-summary`, token).catch(
            () => null,
          ),
        ]);
        return [s.id, { schedule: detail?.schedule, risk }] as const;
      }),
    ).then((list) => alive && setExtra(Object.fromEntries(list)));
    return () => {
      alive = false;
    };
  }, [key, token]);

  const todayWeekday = new Date().getDay() === 0 ? 8 : new Date().getDay() + 1;
  // Mỗi buổi học hôm nay là một dòng (một lớp có thể có nhiều buổi trong tuần)
  const today = current
    .flatMap((s) =>
      ((extra[s.id]?.schedule?.meetings as Row[]) || [])
        .filter((m) => m.weekday === todayWeekday)
        .map((m) => ({ s, m })),
    )
    .sort((a, b) => String(a.m.startTime).localeCompare(String(b.m.startTime)));
  const totalStudents = current.reduce((n, s) => n + (s.studentCount || 0), 0);
  const highRisk = current.reduce(
    (n, s) => n + (extra[s.id]?.risk?.high || 0),
    0,
  );

  return (
    <>
      <div className="welcome-band">
        <div>
          <h2>Chào mừng trở lại</h2>
          <p>Chọn một lớp để điểm danh, cập nhật kết quả và hỗ trợ sinh viên.</p>
        </div>
        <div className="welcome-icon">
          <Activity size={28} />
        </div>
      </div>
      <div className="stats-grid">
        <Stat
          label="LỚP ĐANG DẠY"
          value={busy ? "—" : current.length}
          icon={<BookOpen />}
        />
        <Stat
          label="TỔNG SINH VIÊN"
          value={busy ? "—" : totalStudents}
          icon={<Users />}
        />
        <Stat
          label="NGUY CƠ RỚT CAO"
          value={highRisk}
          icon={<AlertTriangle />}
          accent
        />
      </div>

      <Panel
        title="Lịch dạy hôm nay"
        description={`${weekdayName(todayWeekday)}, ${new Date().toLocaleDateString("vi-VN")}`}
      >
        {today.length ? (
          <div className="today-list">
            {today.map(({ s, m: sch }) => {
              return (
                <button
                  className="today-row"
                  key={`${s.id}-${sch.startPeriod}`}
                  onClick={() => onSection(s)}
                >
                  <b className="today-time">
                    {hm(sch.startTime)} — {hm(sch.endTime)}
                  </b>
                  <span className="today-name">
                    {s.courseName}
                    <small>{s.code}</small>
                  </span>
                  <span className="today-room">
                    Phòng <b>{sch.roomCode}</b> · Tòa {sch.building} · Lầu{" "}
                    {sch.floor}
                  </span>
                  <ChevronRight size={16} />
                </button>
              );
            })}
          </div>
        ) : (
          <Empty
            title="Hôm nay không có lớp"
            text="Bạn không có buổi dạy nào trong ngày hôm nay."
          />
        )}
      </Panel>

      <div className="section-title-row">
        <div>
          <div className="eyebrow">
            {currentSemester
              ? currentSemester.name.toUpperCase()
              : "KHÔNG GIAN ĐÀO TẠO"}
          </div>
          <h2>Lớp đang giảng dạy</h2>
        </div>
        <span className="subtle-count">
          {current.length} LỚP
          {past > 0 ? ` · ${past} lớp học kỳ trước ở mục Lớp giảng dạy` : ""}
        </span>
      </div>
      <div className="section-grid">
        {busy ? (
          <Loading />
        ) : error ? (
          <ErrorBox message={error} />
        ) : current.length ? (
          current.map((s) => {
            const sch = extra[s.id]?.schedule;
            const risk = extra[s.id]?.risk;
            return (
              <button
                className="section-card"
                key={s.id}
                onClick={() => onSection(s)}
              >
                <div className="section-card-top">
                  <span className="section-code">{s.code}</span>
                  <span className="arrow-circle">
                    <ChevronRight size={17} />
                  </span>
                </div>
                <h3>{s.courseName}</h3>
                {sch?.meetings?.length ? (
                  <div className="course-schedule">
                    {(sch.meetings as Row[]).map((m, i) => (
                      <div key={i}>
                        <span>
                          <b>
                            {weekdayName(m.weekday)} · {hm(m.startTime)}–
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
                <div className="card-divider" />
                <div className="section-card-foot">
                  <span>
                    <Users size={15} />
                    {s.studentCount} sinh viên
                  </span>
                  <span>
                    {risk?.lastPredictedAt
                      ? `${risk.high} nguy cơ cao`
                      : "Chưa dự đoán"}
                  </span>
                </div>
              </button>
            );
          })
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
