import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Loader2, Eye, EyeOff, Copy, Clock, ScanFace, Sparkles, ShieldCheck, GraduationCap } from "lucide-react";
import { useAuth } from "../lib/auth";
import { api, errMsg, fileUrl } from "../lib/api";
import FaceId3DOverlay from "../components/FaceId3DOverlay";

export const AuthShell = ({ title, sub, children }) => (
  <div className="min-h-screen grid lg:grid-cols-2 bg-gradient-to-br from-[#f6f7fb] via-[#f1efff] to-[#ecfdf5] text-[#0f172a] me-auth-light">
    <style>{`
      .me-auth-light .me-btn {
        background: linear-gradient(135deg, #7c6dfa 0%, #5b47e0 100%) !important;
        color: #ffffff !important;
        border: none !important;
        border-radius: 16px !important;
        padding: 13px 20px !important;
        font-weight: 600 !important;
        box-shadow: 0 12px 26px -8px rgba(124, 109, 250, 0.5) !important;
        transition: transform 0.15s ease, box-shadow 0.15s ease, filter 0.15s ease !important;
      }
      .me-auth-light .me-btn:hover:not(:disabled) {
        transform: translateY(-1px);
        filter: brightness(1.04);
        box-shadow: 0 16px 30px -8px rgba(124, 109, 250, 0.6) !important;
      }
      .me-auth-light .me-btn-ghost {
        background: #ffffff !important;
        color: #334155 !important;
        border: 1px solid #dbe2ee !important;
        box-shadow: 0 4px 12px -4px rgba(15, 23, 42, 0.08) !important;
      }
      .me-auth-light .me-btn-ghost:hover:not(:disabled) {
        background: #f5f3ff !important;
        border-color: #c4b5fd !important;
        color: #5b47e0 !important;
      }
    `}</style>

    <div className="hidden lg:flex p-8 xl:p-12 items-stretch justify-center">
      <div className="relative w-full rounded-[32px] overflow-hidden bg-gradient-to-br from-[#7c6dfa] via-[#6366f1] to-[#0f9d8a] p-10 xl:p-14 flex flex-col justify-between text-white shadow-[0_28px_70px_-18px_rgba(99,102,241,0.45)]">
        <img
          src={fileUrl("/brand/founder.jpg")}
          alt="Dr. Subrata Saha"
          className="absolute inset-0 w-full h-full object-cover object-top opacity-20 mix-blend-luminosity"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(circle at 18% 15%, rgba(255,255,255,0.22), transparent 45%), linear-gradient(180deg, rgba(124,109,250,0.35) 0%, rgba(15,157,138,0.68) 100%)",
          }}
        />
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/95 p-1.5 shadow-md flex items-center justify-center">
              <img src={fileUrl("/brand/logo.png")} alt="Math Empire logo" className="w-full h-full object-contain" />
            </div>
            <div>
              <p className="font-display text-lg font-bold tracking-wide text-white leading-none">MATH EMPIRE</p>
              <p className="text-[11px] uppercase tracking-[0.22em] text-white/80 mt-1">A School of Mathematics</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur px-3.5 py-1.5 text-xs font-semibold text-white border border-white/25">
            <Sparkles size={13} /> Smart Portal 2026
          </span>
        </div>

        <div className="relative space-y-6">
          <p className="font-display text-4xl xl:text-5xl font-bold text-white leading-[1.12] tracking-tight">
            Building Mathematical Minds,<br />Inspiring Future Excellence.
          </p>
          <p className="text-white/90 text-sm font-medium">
            Dr. Subrata Saha · Founder & Principal Educator, Math Empire
          </p>
          <div className="grid grid-cols-3 gap-3 pt-2">
            {[
              [Sparkles, "3D AI Math Bot", "Photo & video solver"],
              [ScanFace, "3D Face Unlock", "Quick portal sign-in"],
              [GraduationCap, "Live Scorecards", "Top 3 ranks & tests"],
            ].map(([Icon, titleTxt, subTxt]) => (
              <div
                key={titleTxt}
                className="rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 p-3.5 text-white"
              >
                <Icon size={18} className="text-white mb-2" />
                <p className="text-xs font-bold leading-tight">{titleTxt}</p>
                <p className="text-[11px] text-white/80 mt-0.5">{subTxt}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>

    <div className="flex items-center justify-center p-5 sm:p-8 lg:p-10">
      <div className="w-full max-w-md bg-white rounded-[28px] border border-slate-200/80 shadow-[0_24px_64px_-18px_rgba(15,23,42,0.1)] p-6 sm:p-9">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#f5f3ff] hover:bg-[#ede9fe] px-3.5 py-1.5 text-xs font-semibold text-[#5b47e0] transition-colors"
            data-testid="back-to-site"
          >
            ← Back to Website
          </Link>
          <img src={fileUrl("/brand/logo.png")} alt="Math Empire" className="w-9 h-9 rounded-xl lg:hidden object-contain" />
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0f172a] mt-6 tracking-tight">{title}</h1>
        <p className="text-sm text-slate-500 mt-2 mb-7 leading-relaxed">{sub}</p>
        {children}
      </div>
    </div>
  </div>
);

export const inCls =
  "w-full bg-[#f8fafc] border border-slate-200 focus:border-[#7c6dfa] focus:bg-white focus:ring-4 focus:ring-[#7c6dfa]/10 outline-none px-4 py-3 rounded-2xl text-sm text-[#0f172a] placeholder:text-slate-400 transition-all";

export function PasswordInput({ className = inCls, ...props }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        {...props}
        type={show ? "text" : "password"}
        className={`${className} pr-11`}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        title={show ? "Hide password" : "Show password"}
        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#7c6dfa] transition-colors"
        tabIndex={-1}
      >
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

const fmtCountdown = (sec) => {
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${m}:${s}`;
};

export default function Login() {
  const { login, refresh } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [tempCode, setTempCode] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [newPw, setNewPw] = useState("");
  const [newPw2, setNewPw2] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [faceAnim, setFaceAnim] = useState(false);
  const [faceAnimStatus, setFaceAnimStatus] = useState("scanning");
  const savedFaceId = typeof window !== "undefined" ? localStorage.getItem("me_face_id") : "";
  const savedFaceCred = typeof window !== "undefined" ? localStorage.getItem("me_face_cred") : "";

  const handleFaceUnlockLogin = async () => {
    const targetId = (id || savedFaceId || "").trim();
    if (!targetId || !savedFaceCred) {
      toast.info("Enable Face Unlock from inside Student Portal → Face Unlock first.");
      return;
    }
    setBusy(true);
    setFaceAnim(true);
    setFaceAnimStatus("scanning");
    try {
      const { data } = await api.post("/auth/face-unlock-login", {
        identifier: targetId,
        credential_id: savedFaceCred,
      });
      localStorage.setItem("me_token", data.token);
      setFaceAnimStatus("success");
      await new Promise((r) => setTimeout(r, 850));
      await refresh();
      toast.success("Unlocked with 3D Face ID!");
      nav(data.user?.role === "student" ? "/student" : "/dashboard");
    } catch (er) {
      setFaceAnim(false);
      toast.error(errMsg(er));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!tempCode || secondsLeft <= 0) return undefined;
    const t = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTempCode("");
          setCodeInput("");
          toast.info("Temporary reset code expired. Please request a new one.");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [tempCode, secondsLeft]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (forgot && tempCode) {
        if (newPw.length < 8) {
          toast.error("New password must be at least 8 characters");
          return;
        }
        if (newPw !== newPw2) {
          toast.error("Passwords do not match");
          return;
        }
        await api.post("/auth/reset-password", {
          identifier: id,
          code: codeInput.trim(),
          new_password: newPw,
        });
        toast.success("Password updated! Please sign in with your new password.");
        setTempCode("");
        setCodeInput("");
        setNewPw("");
        setNewPw2("");
        setSecondsLeft(0);
        setForgot(false);
      } else if (forgot) {
        const { data } = await api.post("/auth/forgot-password", { identifier: id });
        if (data.temp_code) {
          setTempCode(data.temp_code);
          setCodeInput(data.temp_code);
          setSecondsLeft(data.expires_in_seconds || 300);
          toast.success(data.message);
        } else {
          toast.info(data.message);
        }
      } else {
        const u = await login(id, pw);
        nav(u.must_change_password ? "/change-password" : u.role === "student" ? "/student" : "/dashboard");
      }
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setBusy(false);
    }
  };

  const resetForgotState = () => {
    setForgot(!forgot);
    setTempCode("");
    setCodeInput("");
    setNewPw("");
    setNewPw2("");
    setSecondsLeft(0);
  };

  return (
    <AuthShell
      title={forgot ? "Reset password" : "Welcome back"}
      sub={
        forgot
          ? tempCode
            ? "Use this temporary reset number before the timer expires to set a new password."
            : "Enter your email or Student ID to receive a 5-minute temporary reset code."
          : "Sign in with your Email or Student ID (ME-STU-…) to open your portal."
      }
    >
      {params.get("expired") && (
        <div
          className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800"
          data-testid="session-expired"
        >
          Your session expired. Please sign in again.
        </div>
      )}

      {forgot && tempCode && (
        <div
          className="mb-6 rounded-2xl border border-[#7c6dfa]/30 bg-[#f5f3ff] p-4 space-y-2.5"
          data-testid="temp-reset-code-box"
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#5b47e0]">
            <span>Temporary Reset Number</span>
            <span
              className="inline-flex items-center gap-1 rounded-full bg-[#7c6dfa] px-2.5 py-0.5 font-mono-me text-white"
              data-testid="temp-code-timer"
            >
              <Clock size={12} /> {fmtCountdown(secondsLeft)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono-me text-3xl font-bold tracking-[0.25em] text-[#0f172a]" data-testid="temp-reset-code">
              {tempCode}
            </p>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(tempCode);
                toast.success("Temporary number copied");
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#7c6dfa]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#5b47e0] hover:bg-[#ede9fe]"
            >
              <Copy size={13} /> Copy
            </button>
          </div>
          <p className="text-xs text-slate-600">
            This temporary screen disappears automatically when the timer reaches 00:00.
          </p>
        </div>
      )}

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">Email or Student ID</label>
          <input
            className={inCls}
            placeholder="e.g. ME-STU-2026-0001 or you@domain.com"
            value={id}
            onChange={(e) => setId(e.target.value)}
            required
            disabled={forgot && !!tempCode}
            data-testid="login-identifier-input"
            aria-label="Email or Student ID"
          />
        </div>

        {!forgot && (
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Password</label>
            <PasswordInput
              placeholder="Enter your password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              required
              data-testid="login-password-input"
              aria-label="Password"
            />
          </div>
        )}

        {forgot && tempCode && (
          <>
            <input
              className={`${inCls} font-mono-me tracking-widest`}
              placeholder="Enter 6-digit temporary number"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              required
              data-testid="reset-code-input"
              aria-label="Temporary reset number"
            />
            <PasswordInput
              placeholder="New password (min 8 characters)"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              required
              data-testid="forgot-new-password-input"
              aria-label="New password"
            />
            <PasswordInput
              placeholder="Confirm new password"
              value={newPw2}
              onChange={(e) => setNewPw2(e.target.value)}
              required
              data-testid="forgot-confirm-password-input"
              aria-label="Confirm new password"
            />
          </>
        )}

        <button className="me-btn w-full justify-center flex items-center gap-2 mt-2" disabled={busy} data-testid="login-submit-btn">
          {busy && <Loader2 size={16} className="animate-spin" />}
          {forgot ? (tempCode ? "Save new password" : "Get temporary code") : "Sign in"}
        </button>

        {!forgot && savedFaceCred && (
          <button
            type="button"
            disabled={busy}
            onClick={handleFaceUnlockLogin}
            className="me-btn me-btn-ghost w-full justify-center flex items-center gap-2"
            data-testid="login-face-unlock-btn"
          >
            <ScanFace size={18} className="text-[#7c6dfa]" /> Unlock with Face ID {savedFaceId ? `(${savedFaceId})` : ""}
          </button>
        )}
      </form>

      <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between gap-3">
        <button
          type="button"
          className="text-xs font-semibold text-[#5b47e0] hover:underline"
          onClick={resetForgotState}
          data-testid="forgot-password-toggle"
        >
          {forgot ? "← Back to sign in" : "Forgot password?"}
        </button>
        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
          <ShieldCheck size={13} className="text-[#0f9d8a]" /> Encrypted login
        </span>
      </div>
      <FaceId3DOverlay open={faceAnim} status={faceAnimStatus} label="Scanning 3D Face ID…" />
    </AuthShell>
  );
}
