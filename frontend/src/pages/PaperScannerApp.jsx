import { useState } from "react";
import { Camera, LogOut } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { fileUrl } from "../lib/api";
import PaperScanner from "./dash/PaperScanner";

/**
 * Standalone mobile-first Teacher Question Paper & Notes Scanner App (no full Dashboard sidebar/header).
 * Opens directly from MathEmpire-Paper-Scanner.apk (#/paper-scanner-app).
 */
export default function PaperScannerApp() {
  const { user, logout, login } = useAuth();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      await login(email.trim(), pw);
    } catch (er) {
      setErr(er?.response?.data?.detail || "Invalid credentials");
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#f3f5f9] flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-6 shadow-lg space-y-4">
          <div className="text-center space-y-2">
            <img src={fileUrl("/brand/logo.png")} alt="Math Empire" className="w-16 h-16 mx-auto rounded-full" />
            <h1 className="font-display text-2xl font-bold text-slate-900">ME Paper Scanner</h1>
            <p className="text-xs text-slate-500">Sign in with Teacher or Staff account</p>
          </div>
          {err && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg p-2.5">{err}</p>}
          <form onSubmit={handleLogin} className="space-y-3">
            <input
              type="email"
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900"
              placeholder="Teacher / Staff email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <input
              type="password"
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900"
              placeholder="Password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              required
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-[#0f766e] hover:bg-[#0d655e] text-white text-sm font-semibold"
            >
              {busy ? "Signing in…" : "Open Paper Scanner"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f3f5f9] text-slate-900">
      <header className="sticky top-0 z-40 h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <img src={fileUrl("/brand/logo.png")} alt="Math Empire" className="w-8 h-8 rounded-full" />
          <span className="font-bold text-sm truncate flex items-center gap-1.5">
            <Camera size={15} className="text-[#0f766e]" /> ME Paper Scanner
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/dashboard" className="text-[11px] font-semibold text-[#0f766e] hover:underline">Dashboard</Link>
          <button type="button" onClick={logout} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100" title="Sign out">
            <LogOut size={16} />
          </button>
        </div>
      </header>
      <main className="p-4 max-w-3xl mx-auto">
        <PaperScanner />
      </main>
    </div>
  );
}
