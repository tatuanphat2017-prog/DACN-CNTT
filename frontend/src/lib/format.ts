import type { Row } from "../types";

export const cn = (...v: (string | false | undefined)[]) =>
  v.filter(Boolean).join(" ");
export const roleName: Record<string, string> = {
  Admin: "Quản trị viên",
  Lecturer: "Giảng viên",
  Student: "Sinh viên",
};
export const riskName: Record<string, string> = {
  Low: "Thấp",
  Medium: "Trung bình",
  High: "Cao",
};
export const date = (v?: string | null) =>
  v ? new Date(v).toLocaleDateString("vi-VN") : "—";
export const num = (v: any, digits = 1) =>
  v == null ? "—" : Number(v).toFixed(digits);

/** Rút giờ dạng HH:mm:ss của API thành HH:mm. */
export const hm = (v?: string | null) => (v ? v.slice(0, 5) : "—");

/** Đổi giờ bắt đầu, kết thúc của buổi học thành số tiết (tiết 1 bắt đầu 07:00, mỗi tiết 45 phút, nghỉ 5 phút). */
export const periodsOf = (start?: string | null, end?: string | null) => {
  if (!start || !end) return null;
  const minutes = (v: string) =>
    Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5));
  const from = Math.round((minutes(start) - 420) / 50) + 1;
  const to = Math.round((minutes(end) - 465) / 50) + 1;
  return from >= 1 && to >= from ? { from, to } : null;
};

/** Tên dễ đọc của các đầu vào dự đoán có thể chưa có. */
export const missingNames: Record<string, string> = {
  assignment_score: "điểm bài tập",
  midterm_score: "điểm giữa kỳ",
  prior_gpa: "GPA các kỳ trước",
};
