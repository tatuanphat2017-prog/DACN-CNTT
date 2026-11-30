import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ChevronRight, Search, Users, X } from "lucide-react";
import type { Row } from "../types";
import { request } from "../lib/api";
import { cn, date, riskName } from "../lib/format";

export function useLoad<T>(path: string, token: string, deps: any[] = []) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(true);
  const key = JSON.stringify(deps);
  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      let result: any = await request<T>(path, token);
      // API phân trang tối đa 100 dòng/trang: nếu còn trang sau thì tải nốt để không bị cắt dữ liệu.
      if (
        result &&
        Array.isArray(result.items) &&
        result.totalItems > result.items.length
      ) {
        const pages = Math.ceil(result.totalItems / result.pageSize);
        const rest = await Promise.all(
          Array.from({ length: pages - 1 }, (_, i) =>
            request<any>(path.replace(/page=\d+/, `page=${i + 2}`), token),
          ),
        );
        result = {
          ...result,
          items: [...result.items, ...rest.flatMap((r) => r.items)],
        };
      }
      setData(result as T);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [path, token, key]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, error, busy, load, setData };
}

export function Status({ label, value }: { label: string; value?: boolean }) {
  return (
    <div className="health-item">
      <span>{label}</span>
      <b className={value ? "text-green" : "text-muted"}>
        {value === undefined
          ? "Đang kiểm tra"
          : value
            ? "Đang hoạt động"
            : "Không kết nối"}
      </b>
    </div>
  );
}

export function SectionCard({ s, onClick }: { s: Row; onClick: () => void }) {
  return (
    <button className="section-card" onClick={onClick}>
      <div className="section-card-top">
        <span className="section-code">{s.code}</span>
        <span className="arrow-circle">
          <ChevronRight size={17} />
        </span>
      </div>
      <h3>{s.courseName}</h3>
      <p>{s.semesterName}</p>
      <div className="card-divider" />
      <div className="section-card-foot">
        <span>
          <Users size={15} />
          {s.studentCount} sinh viên
        </span>
        <span>{s.lecturerName}</span>
      </div>
    </button>
  );
}

export function Stat({
  label,
  value,
  icon,
  accent = false,
}: {
  label: string;
  value: any;
  icon: any;
  accent?: boolean;
}) {
  return (
    <div className={cn("stat-card", accent && "stat-alert")}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-icon">{icon}</div>
    </div>
  );
}

export function RiskBadge({ level }: { level?: string | null }) {
  return level ? (
    <span className={`risk-badge risk-${level.toLowerCase()}`}>
      <i />
      {riskName[level] || level}
    </span>
  ) : (
    <span className="risk-badge risk-none">Chưa dự đoán</span>
  );
}

export function Table({
  columns,
  rows,
  onRow,
}: {
  columns: { key: string; label: string; render?: (v: any, r: Row) => any }[];
  rows: Row[];
  onRow?: (r: Row) => void;
}) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={r.id ?? r.enrollmentId ?? r.studentId ?? r.sectionId ?? i}
              className={onRow ? "clickable" : ""}
              onClick={() => onRow?.(r)}
            >
              {columns.map((c) => (
                <td key={c.key}>
                  {c.render ? c.render(r[c.key], r) : (r[c.key] ?? "—")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && (
        <Empty
          title="Chưa có dữ liệu"
          text="Thử thay đổi bộ lọc hoặc quay lại sau."
        />
      )}
    </div>
  );
}

export function Loading() {
  return (
    <div className="loading">
      <span className="spinner" />
      Đang tải dữ liệu…
    </div>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <div className="error-box">
      <AlertTriangle size={18} />
      <span>{message}</span>
    </div>
  );
}

export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty">
      <div className="empty-mark">
        <Search size={20} />
      </div>
      <b>{title}</b>
      <span>{text}</span>
    </div>
  );
}

export function Panel({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: any;
  children: any;
}) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h3>{title}</h3>
          {description && <p>{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Button({
  children,
  onClick,
  kind = "primary",
  disabled = false,
}: {
  children: any;
  onClick?: () => void;
  kind?: "primary" | "outline" | "quiet" | "danger";
  disabled?: boolean;
}) {
  return (
    <button
      type={onClick ? "button" : "submit"}
      disabled={disabled}
      onClick={onClick}
      className={`button button-${kind}`}
    >
      {children}
    </button>
  );
}

export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: any;
}) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal">
        <div className="modal-head">
          <div>
            <div className="eyebrow">HỌC VỤ · THAO TÁC</div>
            <h2>{title}</h2>
          </div>
          <button className="icon-button" onClick={close}>
            <X size={19} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: any }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
