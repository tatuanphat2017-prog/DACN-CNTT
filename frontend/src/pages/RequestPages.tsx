import React, { useState } from "react";
import type { Row, Session } from "../types";
import { request, send } from "../lib/api";
import { date } from "../lib/format";
import {
  useLoad,
  Button,
  ErrorBox,
  Field,
  Loading,
  Modal,
  Panel,
  Table,
} from "../components/shared";

const statusName: Record<string, string> = {
  Pending: "Chờ duyệt",
  Approved: "Đã duyệt",
  Rejected: "Từ chối",
};

const statusCell = (v: string) => (
  <span className={v === "Rejected" ? "state-inactive" : "state-active"}>
    {statusName[v] || v}
  </span>
);

// Admin: duyệt hoặc từ chối đề nghị thêm sinh viên do giảng viên gửi
export function RequestsPage({
  session,
  notice,
  changed,
}: {
  session: Session;
  notice: (s: string) => void;
  changed: () => void;
}) {
  const [status, setStatus] = useState("Pending");
  const [rejecting, setRejecting] = useState<Row | null>(null);
  const [working, setWorking] = useState(false);
  const { data, error, busy, load } = useLoad<any>(
    `/enrollment-requests?page=1&pageSize=100${status && `&status=${status}`}`,
    session.accessToken,
  );
  const approve = async (r: Row) => {
    setWorking(true);
    try {
      const result = await request<any>(
        `/enrollment-requests/${r.id}/approve`,
        session.accessToken,
        send("POST"),
      );
      notice(
        result.accountCreated
          ? `Đã tạo tài khoản ${result.studentCode} (mật khẩu ${result.initialPassword}) và thêm vào lớp`
          : `Đã thêm ${result.studentCode} vào lớp (tài khoản có sẵn, giữ nguyên mật khẩu)`,
      );
      changed();
      load();
    } catch (e) {
      notice((e as Error).message);
    } finally {
      setWorking(false);
    }
  };
  return (
    <>
      <Panel
        title="Đề nghị thêm sinh viên"
        description="Duyệt đề nghị do giảng viên gửi. Sinh viên chưa có tài khoản sẽ được tạo với mật khẩu ban đầu 123456789."
      >
        <div className="toolbar">
          <select
            className="toolbar-select"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="Pending">Chờ duyệt</option>
            <option value="Approved">Đã duyệt</option>
            <option value="Rejected">Từ chối</option>
            <option value="">Tất cả</option>
          </select>
          <span className="toolbar-count">{data?.totalItems ?? 0} đề nghị</span>
        </div>
        {busy ? (
          <Loading />
        ) : error ? (
          <ErrorBox message={error} />
        ) : (
          <Table
            rows={data?.items || []}
            columns={[
              {
                key: "studentCode",
                label: "SINH VIÊN",
                render: (v, r) => (
                  <>
                    <b>{v}</b> · {r.fullName}
                    <br />
                    <small>
                      {r.className}
                      {r.email ? ` · ${r.email}` : ""}
                    </small>
                    {r.existingName && r.existingName !== r.fullName && (
                      <>
                        <br />
                        <small>Tài khoản có sẵn: {r.existingName}</small>
                      </>
                    )}
                  </>
                ),
              },
              {
                key: "sectionCode",
                label: "VÀO LỚP",
                render: (v, r) => (
                  <>
                    {v}
                    <br />
                    <small>{r.courseName}</small>
                  </>
                ),
              },
              {
                key: "lecturerName",
                label: "NGƯỜI GỬI",
                render: (v, r) => (
                  <>
                    {v}
                    <br />
                    <small>{date(r.createdAt)}</small>
                  </>
                ),
              },
              {
                key: "status",
                label: "TRẠNG THÁI",
                render: (v, r) =>
                  v === "Pending" ? (
                    <div className="row-actions">
                      <Button disabled={working} onClick={() => approve(r)}>
                        Duyệt
                      </Button>
                      <Button kind="outline" onClick={() => setRejecting(r)}>
                        Từ chối
                      </Button>
                    </div>
                  ) : (
                    <>
                      {statusCell(v)}
                      {r.rejectReason ? ` · ${r.rejectReason}` : ""}
                    </>
                  ),
              },
            ]}
          />
        )}
      </Panel>
      {rejecting && (
        <RejectModal
          session={session}
          item={rejecting}
          close={() => setRejecting(null)}
          done={() => {
            setRejecting(null);
            notice("Đã từ chối đề nghị");
            changed();
            load();
          }}
        />
      )}
    </>
  );
}

function RejectModal({
  session,
  item,
  close,
  done,
}: {
  session: Session;
  item: Row;
  close: () => void;
  done: () => void;
}) {
  const [reason, setReason] = useState(""),
    [error, setError] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await request(
        `/enrollment-requests/${item.id}/reject`,
        session.accessToken,
        send("POST", { reason }),
      );
      done();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Modal title="Từ chối đề nghị" close={close}>
      <form onSubmit={submit}>
        <Field label={`Lý do từ chối ${item.studentCode} · ${item.fullName}`}>
          <input
            required
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        {error && <ErrorBox message={error} />}
        <div className="modal-actions">
          <Button kind="outline" onClick={close}>
            Hủy
          </Button>
          <Button kind="primary">Từ chối</Button>
        </div>
      </form>
    </Modal>
  );
}

// Giảng viên: gửi đề nghị thêm sinh viên và theo dõi kết quả trong lớp của mình
export function SectionRequests({
  session,
  section,
  notice,
}: {
  session: Session;
  section: Row;
  notice: (s: string) => void;
}) {
  const blank = {
    studentCode: "",
    fullName: "",
    email: "",
    className: "",
    enrollmentYear: new Date().getFullYear(),
  };
  const [show, setShow] = useState(false),
    [form, setForm] = useState<any>(blank),
    [formError, setFormError] = useState(""),
    [sending, setSending] = useState(false);
  const { data, error, busy, load } = useLoad<any>(
    `/enrollment-requests?page=1&pageSize=100&sectionId=${section.id}`,
    session.accessToken,
  );
  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setFormError("");
    try {
      await request(
        "/enrollment-requests",
        session.accessToken,
        send("POST", {
          ...form,
          sectionId: section.id,
          email: form.email || null,
          enrollmentYear: +form.enrollmentYear,
        }),
      );
      notice("Đã gửi đề nghị, chờ quản trị viên duyệt");
      setShow(false);
      setForm(blank);
      load();
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setSending(false);
    }
  };
  return (
    <Panel
      title="Đề nghị thêm sinh viên"
      description="Gửi thông tin sinh viên cho quản trị viên duyệt vào lớp này."
      action={
        <Button onClick={() => setShow(true)}>+ Đề nghị thêm sinh viên</Button>
      }
    >
      {busy ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : (
        <Table
          rows={data?.items || []}
          columns={[
            { key: "createdAt", label: "NGÀY GỬI", render: (v) => date(v) },
            { key: "studentCode", label: "MSSV" },
            { key: "fullName", label: "HỌ VÀ TÊN" },
            { key: "status", label: "TRẠNG THÁI", render: statusCell },
            { key: "rejectReason", label: "LÝ DO TỪ CHỐI" },
          ]}
        />
      )}
      {show && (
        <Modal title="Đề nghị thêm sinh viên" close={() => setShow(false)}>
          <form onSubmit={submit}>
            <div className="form-grid">
              <Field label="Mã sinh viên">
                <input
                  required
                  minLength={3}
                  maxLength={20}
                  value={form.studentCode}
                  onChange={set("studentCode")}
                />
              </Field>
              <Field label="Họ và tên">
                <input
                  required
                  maxLength={100}
                  value={form.fullName}
                  onChange={set("fullName")}
                />
              </Field>
              <Field label="Email (không bắt buộc)">
                <input type="email" value={form.email} onChange={set("email")} />
              </Field>
              <Field label="Lớp hành chính">
                <input
                  required
                  maxLength={50}
                  value={form.className}
                  onChange={set("className")}
                />
              </Field>
              <Field label="Năm nhập học">
                <input
                  type="number"
                  required
                  min={2000}
                  max={2100}
                  value={form.enrollmentYear}
                  onChange={set("enrollmentYear")}
                />
              </Field>
            </div>
            {formError && <ErrorBox message={formError} />}
            <div className="modal-actions">
              <Button kind="outline" onClick={() => setShow(false)}>
                Hủy
              </Button>
              <Button disabled={sending}>
                {sending ? "Đang gửi…" : "Gửi đề nghị"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </Panel>
  );
}
