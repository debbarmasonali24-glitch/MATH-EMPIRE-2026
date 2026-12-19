import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { useAuth } from "../lib/auth";
import { api, errMsg, fileUrl } from "../lib/api";

export const AuthShell = ({ title, sub, children }) => (
  <div className="min-h-screen grid lg:grid-cols-2 bg-[#0B132B]">
    <div className="hidden lg:flex relative me-math-bg items-end p-16 overflow-hidden border-r border-[#D4AF37]/15">
      <img src={fileUrl("/brand/founder.jpg")} alt="Dr. Subrata Saha" className="absolute inset-0 w-full h-full object-cover object-top opacity-25" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B132B] via-[#0B132B]/70 to-transparent" />
      <div className="relative">
        <img src={fileUrl("/brand/logo.png")} alt="Math Empire logo" className="w-24 mb-8" />
        <p className="font-display text-5xl text-[#FFFFF0] leading-tight">Building Mathematical Minds,<br />Inspiring Future Excellence.</p>
        <p className="text-[#9AA3B8] mt-4">Dr. Subrata Saha · Founder, Math Empire</p>
      </div>
    </div>
    <div className="flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <Link to="/" className="text-xs uppercase tracking-[0.3em] text-[#D4AF37]" data-testid="back-to-site">← Math Empire</Link>
        <h1 className="font-display text-5xl text-[#FFFFF0] mt-6">{title}</h1>
        <p className="text-[#9AA3B8] mt-3 mb-10">{sub}</p>
        {children}
      </div>
    </div>
  </div>
);
export const inCls = "w-full bg-[#1C2541] border border-[#2a3558] focus:border-[#D4AF37] outline-none px-4 py-3 rounded-sm text-[#FFFFF0]";

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (forgot) {
        const { data } = await api.post("/auth/forgot-password", { identifier: id });
        toast.success(data.message);
        setForgot(false);
      } else {
        const u = await login(id, pw);
        nav(u.must_change_password ? "/change-password" : u.role === "student" ? "/student" : "/dashboard");
      }
    } catch (er) { toast.error(errMsg(er)); } finally { setBusy(false); }
  };
  return (
    <AuthShell title={forgot ? "Reset password" : "Sign in"} sub={forgot ? "Enter your email or Student ID. We'll email a reset link." : "Staff use their email. Students use their Student ID (ME-STU-…) or email."}>
      {params.get("expired") && <p className="mb-6 text-sm text-amber-300" data-testid="session-expired">Your session expired. Please sign in again.</p>}
      <form onSubmit={submit} className="space-y-5">
        <input className={inCls} placeholder="Email or Student ID" value={id} onChange={(e) => setId(e.target.value)} required data-testid="login-identifier-input" aria-label="Email or Student ID" />
        {!forgot && <input className={inCls} type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} required data-testid="login-password-input" aria-label="Password" />}
        <button className="me-btn w-full justify-center" disabled={busy} data-testid="login-submit-btn">{busy && <Loader2 size={16} className="animate-spin" />}{forgot ? "Send reset link" : "Sign in"}</button>
      </form>
      <button className="mt-6 text-sm text-[#9AA3B8] hover:text-[#D4AF37]" onClick={() => setForgot(!forgot)} data-testid="forgot-password-toggle">{forgot ? "Back to sign in" : "Forgot password?"}</button>
    </AuthShell>
  );
}
