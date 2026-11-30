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
