import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Loader2, Eye, EyeOff, Copy, Clock, ScanFace } from "lucide-react";
import { useAuth } from "../lib/auth";
import { api, errMsg, fileUrl } from "../lib/api";
import FaceId3DOverlay from "../components/FaceId3DOverlay";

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
        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9AA3B8] hover:text-[#D4AF37] transition-colors"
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
      title={forgot ? "Reset password" : "Sign in"}
      sub={
        forgot
          ? tempCode
            ? "Use this temporary reset number before the timer expires to set a new password."
            : "Enter your email or Student ID to get a temporary reset number on screen (valid for 5 minutes)."
          : "Staff use their email. Students use their Student ID (ME-STU-…) or email."
      }
    >
      {params.get("expired") && (
        <p className="mb-6 text-sm text-amber-300" data-testid="session-expired">
          Your session expired. Please sign in again.
        </p>
      )}

      {forgot && tempCode && (
        <div
          className="mb-6 rounded-md border border-[#D4AF37]/50 bg-[#1C2541] p-5 space-y-3"
          data-testid="temp-reset-code-box"
        >
          <div className="flex items-center justify-between text-xs uppercase tracking-widest text-[#D4AF37]">
            <span>Temporary Reset Number</span>
            <span className="inline-flex items-center gap-1 font-mono-me text-amber-300" data-testid="temp-code-timer">
              <Clock size={13} /> {fmtCountdown(secondsLeft)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono-me text-3xl tracking-[0.25em] text-[#FFFFF0]" data-testid="temp-reset-code">
              {tempCode}
            </p>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(tempCode);
                toast.success("Temporary number copied");
              }}
              className="inline-flex items-center gap-1.5 rounded border border-[#D4AF37]/40 px-3 py-1.5 text-xs text-[#D4AF37] hover:bg-[#D4AF37]/10"
            >
              <Copy size={13} /> Copy
            </button>
          </div>
          <p className="text-xs text-[#9AA3B8]">
            This temporary screen disappears automatically when the timer reaches 00:00.
          </p>
        </div>
      )}

      <form onSubmit={submit} className="space-y-5">
        <input
          className={inCls}
          placeholder="Email or Student ID"
          value={id}
          onChange={(e) => setId(e.target.value)}
          required
          disabled={forgot && !!tempCode}
          data-testid="login-identifier-input"
          aria-label="Email or Student ID"
        />

        {!forgot && (
          <PasswordInput
            placeholder="Password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            required
            data-testid="login-password-input"
            aria-label="Password"
          />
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

        <button className="me-btn w-full justify-center" disabled={busy} data-testid="login-submit-btn">
          {busy && <Loader2 size={16} className="animate-spin" />}
          {forgot ? (tempCode ? "Save new password" : "Get temporary code") : "Sign in"}
        </button>

        {!forgot && savedFaceCred && (
          <button
            type="button"
            disabled={busy}
            onClick={handleFaceUnlockLogin}
            className="me-btn me-btn-ghost w-full justify-center"
            data-testid="login-face-unlock-btn"
          >
            <ScanFace size={18} /> Unlock with Face ID {savedFaceId ? `(${savedFaceId})` : ""}
          </button>
        )}
      </form>

      <button
        type="button"
        className="mt-6 text-sm text-[#9AA3B8] hover:text-[#D4AF37]"
        onClick={resetForgotState}
        data-testid="forgot-password-toggle"
      >
        {forgot ? "Back to sign in" : "Forgot password?"}
      </button>
      <FaceId3DOverlay open={faceAnim} status={faceAnimStatus} label="Scanning 3D Face ID…" />
    </AuthShell>
  );
}
