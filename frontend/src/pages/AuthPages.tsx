import React, { useState } from "react";
import {
  AlertTriangle,
  ChevronRight,
  GraduationCap,
  Shield,
} from "lucide-react";
import type { Session } from "../types";
import { request, send } from "../lib/api";
import { Button, ErrorBox, Field, Modal } from "../components/shared";

export function Login({ onLogin }: { onLogin: (s: Session) => void }) {
  const [username, setUsername] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const s = await request<Session>(
        "/auth/login",
        undefined,
        send("POST", { username, password }),
      );
      onLogin(s);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="login-page">
      <div className="login-visual">
        <div className="login-brand">
          <span className="brand-mark">D</span> HỌC TẬP
        </div>
        <div className="login-feature">
          <div className="eyebrow light">CỔNG HỌC TẬP SỐ</div>
          <h1>
            Mỗi bước tiến
            <br />
            đều có ý nghĩa.
          </h1>
          <p>
            Một không gian thống nhất để theo dõi lớp học, tiến độ và những hỗ
            trợ cần thiết.
          </p>
          <div className="login-art">
            <div className="art-orbit orbit-one" />
            <div className="art-orbit orbit-two" />
            <div className="art-center">
              <GraduationCap size={44} />
            </div>
            <span className="art-tag tag-a">TIẾN ĐỘ HỌC TẬP</span>
            <span className="art-tag tag-b">HỖ TRỢ KỊP THỜI</span>
          </div>
        </div>
        <div className="login-visual-foot">
          HỆ THỐNG HỖ TRỢ HỌC TẬP <span>01 / 03</span>
        </div>
      </div>
      <div className="login-form-side">
        <div className="login-card">
          <div className="eyebrow">CHÀO MỪNG BẠN</div>
          <h2>Đăng nhập</h2>
          <p className="muted">Sử dụng tài khoản được cấp để tiếp tục.</p>
          <form onSubmit={submit}>
            <label>
              Tên đăng nhập
              <input
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="MSSV, mã giảng viên hoặc admin"
                required
              />
            </label>
            <label>
              Mật khẩu
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
                required
              />
            </label>
            {error && (
              <div className="form-error">
                <AlertTriangle size={16} />
                {error}
              </div>
            )}
            <button
              className="button button-primary button-wide"
              disabled={busy}
            >
              {busy ? "Đang đăng nhập…" : "Đăng nhập"}
              <ChevronRight size={17} />
            </button>
          </form>
          <div className="login-security">
            <Shield size={15} /> Kết nối được bảo vệ bằng xác thực JWT
          </div>
        </div>
        <div className="login-side-foot">
          © {new Date().getFullYear()} · Hệ thống học tập
        </div>
      </div>
    </div>
  );
}

export function ChangePassword({
  session,
  close,
  done,
}: {
  session: Session;
  close: () => void;
  done: (s: string) => void;
}) {
  const [current, setCurrent] = useState(""),
    [next, setNext] = useState(""),
    [error, setError] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await request(
        "/auth/change-password",
        session.accessToken,
        send("POST", { currentPassword: current, newPassword: next }),
      );
      done("Đã đổi mật khẩu");
      close();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Modal title="Đổi mật khẩu" close={close}>
      <form onSubmit={submit}>
        <Field label="Mật khẩu hiện tại">
          <input
            type="password"
            required
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </Field>
        <Field label="Mật khẩu mới · ít nhất 8 ký tự">
          <input
            type="password"
            minLength={8}
            required
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
        </Field>
        {error && <ErrorBox message={error} />}
        <div className="modal-actions">
          <Button kind="outline" onClick={close}>
            Hủy
          </Button>
          <Button>Cập nhật mật khẩu</Button>
        </div>
      </form>
    </Modal>
  );
}
