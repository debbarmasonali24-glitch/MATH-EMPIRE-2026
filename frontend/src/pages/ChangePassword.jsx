import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { api, errMsg } from "../lib/api";
import { useAuth } from "../lib/auth";
import { AuthShell, inCls } from "./Login";

export function PasswordForm({ onDone }) {
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    if (pw.length < 8) return toast.error("New password must be at least 8 characters");
    if (pw !== pw2) return toast.error("Passwords do not match");
    try {
      await api.post("/auth/change-password", { current_password: cur, new_password: pw });
      toast.success("Password changed");
      setCur(""); setPw(""); setPw2("");
      onDone?.();
    } catch (er) { toast.error(errMsg(er)); }
  };
  return (
    <form onSubmit={submit} className="space-y-4 max-w-md">
      <input className={inCls} type="password" placeholder="Current / temporary password" value={cur} onChange={(e) => setCur(e.target.value)} data-testid="current-password-input" aria-label="Current password" />
      <input className={inCls} type="password" placeholder="New password (min 8)" value={pw} onChange={(e) => setPw(e.target.value)} data-testid="new-password-input" aria-label="New password" />
      <input className={inCls} type="password" placeholder="Confirm new password" value={pw2} onChange={(e) => setPw2(e.target.value)} data-testid="confirm-password-input" aria-label="Confirm new password" />
      <button className="me-btn" data-testid="change-password-submit">Change password</button>
    </form>
  );
}

export default function ChangePassword() {
  const { user, refresh } = useAuth();
  const nav = useNavigate();
  if (user === false) return <Navigate to="/login" replace />;
  if (!user) return null;
  return (
    <AuthShell title="Change your password" sub="For your security, replace the temporary password before continuing.">
      <PasswordForm onDone={async () => { await refresh(); nav(user.role === "student" ? "/student" : "/dashboard"); }} />
    </AuthShell>
  );
}
