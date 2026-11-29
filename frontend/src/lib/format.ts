import type { Row } from "../types";

export const cn = (...v: (string | false | undefined)[]) =>
  v.filter(Boolean).join(" ");
export const roleName: Record<string, string> = {
  Admin: "Qu?n tr? vi?n",
  Lecturer: "Gi?ng vi?n",
  Student: "Sinh vi?n",
};
export const riskName: Record<string, string> = {
  Low: "Th?p",
  Medium: "Trung b?nh",
  High: "Cao",
};
export const date = (v?: string | null) =>
  v ? new Date(v).toLocaleDateString("vi-VN") : "?";
export const num = (v: any, digits = 1) =>
  v == null ? "?" : Number(v).toFixed(digits);
