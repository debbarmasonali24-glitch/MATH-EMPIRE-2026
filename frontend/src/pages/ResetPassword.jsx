import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { api, errMsg } from "../lib/api";
import { AuthShell, inCls } from "./Login";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    if (pw.length < 8) return toast.error("Password must be at least 8 characters");
    if (pw !== pw2) return toast.error("Passwords do not match");
    try {
      await api.post("/auth/reset-password", { token: params.get("token"), new_password: pw });
      toast.success("Password set. Please sign in.");
      nav("/login");
    } catch (er) { toast.error(errMsg(er)); }
  };
  return (
    <AuthShell title="Set your password" sub="Choose a new password (minimum 8 characters).">
      <form onSubmit={submit} className="space-y-5">
        <input className={inCls} type="password" placeholder="New password" value={pw} onChange={(e) => setPw(e.target.value)} data-testid="reset-password-input" aria-label="New password" />
        <input className={inCls} type="password" placeholder="Confirm password" value={pw2} onChange={(e) => setPw2(e.target.value)} data-testid="reset-password-confirm" aria-label="Confirm password" />
        <button className="me-btn w-full justify-center" data-testid="reset-password-submit">Save password</button>
      </form>
    </AuthShell>
  );
}
