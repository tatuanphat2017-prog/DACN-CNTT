import { useEffect, useState } from "react";
import { Save, Undo2 } from "lucide-react";
import type { Row, Session } from "../types";
import { request, send } from "../lib/api";
import { roleName } from "../lib/format";
import {
  Button,
  ErrorBox,
  Field,
  Loading,
  Panel,
  useLoad,
} from "../components/shared";

type Form = {
  email: string;
  phoneNumber: string;
  dateOfBirth: string;
  address: string;
};

const toForm = (p: Row): Form => ({
  email: p.email ?? "",
  phoneNumber: p.phoneNumber ?? "",
  dateOfBirth: p.dateOfBirth ?? "",
  address: p.address ?? "",
});

function ReadonlyItem({ label, value }: { label: string; value: any }) {
  return (
    <div className="profile-item">
      <span>{label}</span>
      <b>{value || "—"}</b>
    </div>
  );
}

/** Hồ sơ của sinh viên: thông tin nhà trường quản lý (chỉ xem) và thông tin liên hệ (tự chỉnh sửa). */
function StudentProfile({
  session,
  notice,
}: {
  session: Session;
  notice: (message: string) => void;
}) {
  const { data, busy, error, setData } = useLoad<Row>(
    "/students/me/profile",
    session.accessToken,
  );
  const [form, setForm] = useState<Form>({
    email: "",
    phoneNumber: "",
    dateOfBirth: "",
    address: "",
  });
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    if (data) setForm(toForm(data));
  }, [data]);

  if (busy) return <Loading />;
  if (error) return <ErrorBox message={error} />;
  if (!data) return null;

  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(data));
  const set = (key: keyof Form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = async () => {
    setSaving(true);
    setProblem("");
    try {
      const saved = await request<Row>(
        "/students/me/profile",
        session.accessToken,
        send("PUT", {
          email: form.email.trim() || null,
          phoneNumber: form.phoneNumber.trim() || null,
          dateOfBirth: form.dateOfBirth || null,
          address: form.address.trim() || null,
        }),
      );
      setData(saved);
      notice("Đã lưu hồ sơ cá nhân");
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <section className="profile-hero">
        <div className="profile-avatar">{data.fullName.slice(0, 1)}</div>
        <div>
          <div className="eyebrow light">HỒ SƠ SINH VIÊN</div>
          <h2>{data.fullName}</h2>
          <p>
            MSSV {data.studentCode} · {data.className} · {data.departmentName}
          </p>
        </div>
      </section>

      <Panel
        title="Thông tin do nhà trường quản lý"
        description="Các thông tin này chỉ xem. Cần thay đổi, vui lòng liên hệ phòng đào tạo."
      >
        <div className="profile-grid">
          <ReadonlyItem label="MÃ SỐ SINH VIÊN" value={data.studentCode} />
          <ReadonlyItem label="HỌ VÀ TÊN" value={data.fullName} />
          <ReadonlyItem label="KHOA" value={data.departmentName} />
          <ReadonlyItem label="LỚP SINH HOẠT" value={data.className} />
          <ReadonlyItem
            label="KHÓA (NĂM NHẬP HỌC)"
            value={data.enrollmentYear}
          />
        </div>
      </Panel>

      <Panel
        title="Thông tin cá nhân"
        description="Bạn có thể chỉnh sửa các thông tin liên hệ bên dưới."
      >
        <div className="profile-form">
          <Field label="Email">
            <input
              type="email"
              value={form.email}
              onChange={set("email")}
              placeholder="ten@example.com"
              maxLength={100}
            />
          </Field>
          <Field label="Số điện thoại">
            <input
              value={form.phoneNumber}
              onChange={set("phoneNumber")}
              placeholder="Ví dụ 0901234567"
              maxLength={20}
            />
          </Field>
          <Field label="Ngày sinh">
            <input
              type="date"
              value={form.dateOfBirth}
              onChange={set("dateOfBirth")}
              max={new Date().toISOString().slice(0, 10)}
            />
          </Field>
          <Field label="Địa chỉ">
            <textarea
              value={form.address}
              onChange={set("address")}
              rows={3}
              maxLength={300}
              placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành"
            />
          </Field>
        </div>
        {problem && (
          <div style={{ padding: "0 21px 4px" }}>
            <ErrorBox message={problem} />
          </div>
        )}
        <div className="profile-actions">
          <Button
            kind="outline"
            disabled={!dirty || saving}
            onClick={() => {
              setForm(toForm(data));
              setProblem("");
            }}
          >
            <Undo2 size={15} /> Hoàn tác
          </Button>
          <Button kind="primary" disabled={!dirty || saving} onClick={save}>
            <Save size={15} /> {saving ? "Đang lưu…" : "Lưu thay đổi"}
          </Button>
        </div>
      </Panel>
    </>
  );
}

export function ProfilePage({
  session,
  notice,
}: {
  session: Session;
  notice: (message: string) => void;
}) {
  if (session.user.role === "Student")
    return <StudentProfile session={session} notice={notice} />;
  return (
    <>
      <section className="profile-hero">
        <div className="profile-avatar">
          {session.user.fullName.slice(0, 1)}
        </div>
        <div>
          <div className="eyebrow light">HỒ SƠ TÀI KHOẢN</div>
          <h2>{session.user.fullName}</h2>
          <p>{roleName[session.user.role]}</p>
        </div>
      </section>
      <Panel
        title="Thông tin tài khoản"
        description="Đổi mật khẩu bằng ảnh đại diện ở góc trên bên phải."
      >
        <div className="profile-grid">
          <ReadonlyItem label="TÊN ĐĂNG NHẬP" value={session.user.username} />
          <ReadonlyItem label="HỌ VÀ TÊN" value={session.user.fullName} />
          <ReadonlyItem label="VAI TRÒ" value={roleName[session.user.role]} />
          <ReadonlyItem label="EMAIL" value={session.user.email} />
        </div>
      </Panel>
    </>
  );
}
